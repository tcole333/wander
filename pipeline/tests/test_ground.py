"""Geography and settlement from the committed, attributed source windows."""

import gzip
import json
from dataclasses import replace

import numpy as np

from prebuild import geography, settlement, thematic
from prebuild.cube import Tile, node_index
from prebuild.profiles import Profile, make_context
from prebuild.records import read_record
from prebuild.wst import unpredict


def test_thematic_tiles_preserve_feature_ids_and_the_real_apron(tmp_path):
    t = Tile(2, 1, 0, 1)
    side = thematic.TILE + 2 * thematic.PAD
    ids = np.full((side, side), 286, dtype=np.uint16)
    assert thematic.tile_bytes(t, 8, ids, None) == 286
    ids[:, side // 2 :] = 1
    stored = thematic.tile_bytes(t, 8, ids, None)
    raw = gzip.decompress(stored)
    assert thematic.HEADER.unpack_from(raw) == (b"WOT1", 1, 2, 1, 0, 0, 1, 8)
    planes = np.frombuffer(raw, np.uint8, offset=thematic.HEADER.size).reshape(4, 132, 132)
    lo, hi, dist, aux = (unpredict(p) % 256 for p in planes)
    expected = ids[thematic.PAD - 2 : thematic.PAD + 130, thematic.PAD - 2 : thematic.PAD + 130]
    np.testing.assert_array_equal(lo + 256 * hi, expected)
    assert dist[0, 65] == 0 and dist[0, 0] == 255 and not aux.any()


def test_geographic_catalogues_and_cube_index(tmp_path):
    ctx = replace(
        make_context(Profile.FIXTURE, 1), out=tmp_path / "out", stages_dir=tmp_path / "records"
    )
    overlay = thematic.bake(ctx, "mountains", 2)
    folder = ctx.out / "ov/mountains" / overlay["ver"]
    metadata = json.loads((folder / "meta.json").read_text())
    assert any(row["name"] == "Sierra Nevada" for row in metadata["features"])
    raw = gzip.decompress((folder / "index.bin").read_bytes())
    index = np.frombuffer(raw[8:], dtype="<u2")
    assert any(index == thematic.EMPTY) and any(index == thematic.FILE)
    paths = list(folder.rglob("*.wot"))
    assert len(paths) == np.sum(index == thematic.FILE)
    for path in paths:
        level, face, x, y = map(int, path.relative_to(folder).with_suffix("").parts)
        if index[node_index(Tile(face, level, x, y))] != thematic.FILE:
            raise AssertionError(path)
    cities = settlement.city_rows(
        [ctx.repo / "pipeline/tests/data/settlement" / f for f in settlement.CITY_FILES]
    )
    assert any(c["name"] == "Uruk" and c["samples"][0][0] < 0 for c in cities)
    assert all(c["samples"] == sorted(c["samples"]) for c in cities)
    assert any(
        "California" in m["name"] or -125 < m["at"][0] < -117 for m in geography.minerals(ctx)
    )


def test_california_is_inhabited_before_the_rush_and_changes_through_time(tmp_path):
    ctx = replace(
        make_context(Profile.FIXTURE, 1), out=tmp_path / "out", stages_dir=tmp_path / "records"
    )
    settlement.run(ctx)
    release = read_record(ctx, "settlement")

    def codes(year):
        key = release["keys"][release["years"].index(year)]
        raw = gzip.decompress((ctx.out / key).read_bytes())
        assert raw[:4] == b"WSL1"
        return np.frombuffer(raw[10:], np.uint8).reshape(180, 360, 4)

    before = codes(1840)
    later = codes(1900)
    # A cell around the Sacramento Valley. Read the count on the ground independent of farming.
    assert before[90 - 39, 180 - 122, 0] > 1
    assert before[90 - 40 : 90 - 35, 180 - 124 : 180 - 118, 2:].max() > 1
    assert np.any(before != later)
    assert np.array_equal(before[0, 0], [0, 0, 0, 0])
