"""RESOLVE ecoregions, USGS assessment provinces and deposits, and the selected GMBA ranges."""

import json
from dataclasses import dataclass

import numpy as np
import shapely
from pyogrio.raw import read

from prebuild.paths import excerpts_dir
from prebuild.profiles import Context, Profile
from prebuild.sources import verified_path

NAMES = ("ecoregions", "petroleum", "mountains")
SOURCES = {
    "ecoregions": ("resolve-ecoregions-2017", "Ecoregions2017.zip"),
    "petroleum": ("usgs-world-petroleum-provinces-2000", "WEP_PRVG.SHP"),
    "mountains": ("gmba-major-ranges", "world-major-ranges-v1.json"),
    "minerals": ("usgs-critical-minerals-2017", "PP1802_Global_CriticalMinerals_gdb.zip"),
}
WINDOWS = [(-125, 34, -117, 42), (7, 45, 12, 48), (115, -10, 120, -7)]


@dataclass
class Feature:
    geometry: shapely.Geometry
    meta: dict
    spine: shapely.Geometry | None = None


def features(ctx: Context, layer: str) -> list[Feature]:
    if ctx.profile is Profile.FIXTURE:
        rows = json.loads((excerpts_dir(ctx.repo) / "geography" / f"{layer}.json").read_bytes())
        return [
            Feature(
                shapely.from_geojson(r["shape"]),
                r["meta"],
                shapely.from_geojson(r["spine"]) if r.get("spine") else None,
            )
            for r in rows
        ]
    path = verified_path(ctx, *SOURCES[layer])
    if layer == "mountains":
        source = json.loads(path.read_bytes())
        parts = {
            (f["properties"]["range_id"], f["properties"]["kind"]): f["geometry"]
            for f in source["features"]
            if f["properties"]["kind"] in {"mass", "spine"}
        }
        return [
            Feature(
                shapely.geometry.shape(parts[r["range_id"], "mass"]),
                {"name": r["name"], "at": r["focus_center"]},
                shapely.geometry.shape(parts[r["range_id"], "spine"]),
            )
            for r in source["metadata"]["ranges"]
        ]
    if layer == "ecoregions":
        fields = ["ECO_ID", "ECO_NAME", "BIOME_NUM", "BIOME_NAME"]
    else:
        fields = ["CODE", "NAME", "REG"]
    info, _, wkb, columns = read(path, columns=fields)
    attrs = dict(zip(info["fields"], columns, strict=True))
    shapes = shapely.from_wkb(wkb)
    ids = attrs["CODE" if layer == "petroleum" else "ECO_ID"]
    result = []
    for code in np.unique(ids):
        indices = np.flatnonzero(ids == code)
        i = indices[0]
        if layer == "petroleum" and attrs["REG"][i] == 0:
            continue
        # A feature can have several rows (islands of the same province). Keep every piece.
        geometry = (
            shapely.geometry.GeometryCollection(shapes[indices].tolist())
            if len(indices) > 1
            else shapes[i]
        )
        meta = {"name": str(attrs["NAME" if layer == "petroleum" else "ECO_NAME"][i]).strip()}
        if layer == "ecoregions":
            meta.update(
                biome=int(attrs["BIOME_NUM"][i]), biomeName=str(attrs["BIOME_NAME"][i]).strip()
            )
        result.append(Feature(geometry, meta))
    return result


def minerals(ctx: Context) -> list[dict]:
    if ctx.profile is Profile.FIXTURE:
        return json.loads((excerpts_dir(ctx.repo) / "geography/minerals.json").read_bytes())
    path = verified_path(ctx, *SOURCES["minerals"])
    folder = "PP1802_Global_CriticalMinerals/PP1802_Global_CriticalMinerals.gdb"
    meta, _, wkb, columns = read(
        f"/vsizip/{path}/{folder}",
        layer="PP1802_CritMin_pts",
        columns=["DEPOSIT_NAME", "CRITICAL_MINERAL"],
    )
    attrs = dict(zip(meta["fields"], columns, strict=True))
    return [
        {
            "name": str(name).strip(),
            "mineral": str(mineral).strip(),
            "at": [round(lon, 5), round(lat, 5)],
        }
        for name, mineral, (lon, lat) in zip(
            attrs["DEPOSIT_NAME"],
            attrs["CRITICAL_MINERAL"],
            shapely.get_coordinates(shapely.from_wkb(wkb)),
            strict=True,
        )
    ]


def write_excerpt(ctx: Context) -> None:
    folder = excerpts_dir(ctx.repo) / "geography"
    folder.mkdir(parents=True, exist_ok=True)
    clip = shapely.union_all([shapely.box(*bounds) for bounds in WINDOWS])
    for layer in NAMES:
        rows = []
        for f in features(ctx, layer):
            if not shapely.intersects(f.geometry, clip):
                continue
            geom = shapely.simplify(f.geometry, 0.035, preserve_topology=False)
            geom = shapely.intersection(shapely.make_valid(geom), clip)
            if geom.is_empty:
                continue
            row = {"shape": shapely.to_geojson(geom), "meta": f.meta}
            if f.spine is not None:
                row["spine"] = shapely.to_geojson(shapely.intersection(f.spine, clip))
            rows.append(row)
        (folder / f"{layer}.json").write_bytes(compact(rows))
    points = [m for m in minerals(ctx) if shapely.covers(clip, shapely.Point(*m["at"]))]
    (folder / "minerals.json").write_bytes(compact(points))


def compact(value: object) -> bytes:
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
