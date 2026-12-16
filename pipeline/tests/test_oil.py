"""The original country series and field reports have different coverage and units."""

import json
from dataclasses import replace

import pytest

from prebuild import oil
from prebuild.hashing import sha256_bytes
from prebuild.profiles import Profile, make_context
from prebuild.records import read_record


def test_annual_oil_output(tmp_path):
    ctx = replace(
        make_context(Profile.FIXTURE, 1), out=tmp_path / "out", stages_dir=tmp_path / "records"
    )
    oil.run(ctx)
    record = read_record(ctx, "oil")
    data = (ctx.out / record["key"]).read_bytes()
    assert record == {"key": f"fd/oil/{sha256_bytes(data)[:16]}.json", "first": 1932, "last": 2000}
    series = json.loads(data)
    totals = {s["id"]: s for s in series["countries"]}
    assert totals["IRN"]["values"][1950 - 1932 : 1953 - 1932] == [33100000, 17400000, 1379781]
    assert totals["SUN"]["values"][1941 - 1932 : 1945 - 1932] == [None] * 4
    assert totals["SUN"]["first"] + len(totals["SUN"]["values"]) == totals["RUS"]["first"] == 1991
    norway = totals["NOR"]
    assert norway["values"][1970 - norway["first"] : 1972 - norway["first"]] == [0, 293000]

    fields = {s["id"]: s for s in series["fields"]}
    assert len(fields) == len(series["fields"]) == 44
    ekofisk = fields["43506"]
    assert ekofisk["name"] == "Ekofisk" and ekofisk["first"] == 1971
    assert ekofisk["values"][:2] == [357000, 1927000]
    assert ekofisk["at"] == pytest.approx([3.219, 56.540], abs=0.001)
    assert all(
        s["first"] + len(s["values"]) <= 2001 and any(s["values"])
        for rows in series.values()
        for s in rows
    )


def test_join_only_positive_oil_producers_by_field_id():
    def entry(key, year, amount):
        return {
            "prfNpdidInformationCarrier": key,
            "prfYear": str(year),
            "prfPrdOilNetMillSm3": amount,
        }

    rows = [
        entry("gas", 1980, "0"),
        entry("later", 2001, "2"),
        entry("field", 1979, "0.004"),
        entry("field", 1980, ""),
        entry("field", 1981, "0"),
    ]
    point = {"name": "A", "longitude": "1", "latitude": "60"}
    assert oil.fields(rows, {"field": point}) == [
        {"id": "field", "name": "A", "at": [1, 60], "first": 1979, "values": [4000, None, 0]}
    ]
    with pytest.raises(ValueError, match="Duplicate"):
        oil.fields([*rows, rows[-1]], {"field": point})
    with pytest.raises(KeyError, match="field"):
        oil.fields(rows, {})
