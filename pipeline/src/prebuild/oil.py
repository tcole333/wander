"""Annual oil output, kept separate by reporting unit and by Norwegian offshore field."""

import csv
import io
import json
import zipfile
from collections import defaultdict
from collections.abc import Iterable, Iterator
from decimal import Decimal
from pathlib import Path
from typing import Any

import shapely

from prebuild.hashing import sha256_bytes
from prebuild.layers import write_object
from prebuild.paths import config_dir, excerpts_dir
from prebuild.profiles import Context, Profile
from prebuild.records import write_record
from prebuild.sources import verified_path

ROSS = "ross-mahdavi-2015"
SODIR = "sodir-20261213"
ANNUAL = "field_production_yearly.csv"
AREAS = "fldArea.zip"
SOURCES = [(ROSS, "oil.csv"), (SODIR, ANNUAL), (SODIR, AREAS)]
FIRST, LAST = 1932, 2000
SAMPLE = {"USA", "SUN", "RUS", "SAU", "IRN", "IRQ", "KWT", "QAT", "BHR", "NOR", "GBR", "GHA"}
type Row = dict[str, str]
type Series = dict[int, int]


def reporting_unit(row: Row, year: int) -> str | None:
    """Ross and Mahdavi report both units and some of their parts. Keep one level per year."""
    code = row["id"]
    if not code:
        # Separate France and Algeria, Pakistan and Bangladesh are already present.
        match row["cty_name"]:
            case "Federal Republic of Germany (West Germany)":
                return "FRG"
            case "Yemen Arab Rep. (North Yemen)":
                return "YEM" if year < 1990 else None
            case _:
                return None
    if year < 1991 and code in {
        "DEU",
        "RUS",
        "AZE",
        "KAZ",
        "TKM",
        "UZB",
        "KGZ",
        "BLR",
        "GEO",
        "TJK",
        "UKR",
    }:
        return None
    if 1940 <= year < 1991 and code in {"LTU", "EST", "LVA"}:
        return None
    if year < 1993 and code in {"SVK", "CZE"}:
        return None
    if year < 1992 and code in {"SVN", "HRV"}:
        return None
    if code == "SRB" or (code == "YEM" and year < 1990):
        return None
    if code == "SDN" and row["cty_name"] != "Sudan including South Sudan":
        return None
    return code


def observe(series: Series, year: int, value: int) -> None:
    if year in series or value < 0:
        raise ValueError(f"Duplicate or negative oil observation in {year}")
    series[year] = value


def pack(key: str, name: str, at: list[float], data: Series) -> dict[str, Any]:
    """A gap is a null. A zero in the source remains a zero."""
    if not (-180 <= at[0] <= 180 and -90 <= at[1] <= 90):
        raise ValueError(f"Bad label position for {name}")
    first = min(data)
    return {
        "id": key,
        "name": name,
        "at": at,
        "first": first,
        "values": [data.get(y) for y in range(first, max(data) + 1)],
    }


def countries(rows: Iterable[Row], labels: dict[str, Row]) -> list[dict[str, Any]]:
    totals: dict[str, Series] = defaultdict(dict)
    for row in rows:
        year = int(row["year"])
        raw = row["oil_prod32_14"]
        if not raw or not FIRST <= year <= LAST:
            continue
        code = reporting_unit(row, year)
        if code:
            observe(totals[code], year, round(Decimal(raw)))
    result = []
    for code, series in sorted(totals.items()):
        if not any(series.values()):
            continue
        label = labels[code]
        at = [float(label["longitude"]), float(label["latitude"])]
        result.append(pack(code, label["name"], at, series))
    return result


def field_points(source: Path) -> Iterator[Row]:
    """A point inside each footprint, independent of its operator or status today."""
    limit = csv.field_size_limit(8_000_000)
    try:
        with zipfile.ZipFile(source) as z, z.open("fldArea.csv") as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")):
                geom = shapely.from_wkt(row["fldAreaGeometryWKT"])
                # Some newer records have empty outlines. A producer needs a point in fields().
                if geom.is_empty:
                    continue
                point = geom.representative_point()
                yield {
                    "id": row["fldNpdidField"],
                    "name": row["fldName"].title(),
                    "longitude": f"{point.x:.5f}",
                    "latitude": f"{point.y:.5f}",
                }
    finally:
        csv.field_size_limit(limit)


def fields(rows: Iterable[Row], points: dict[str, Row]) -> list[dict[str, Any]]:
    output: dict[str, Series] = defaultdict(dict)
    for row in rows:
        year = int(row["prfYear"])
        raw = row["prfPrdOilNetMillSm3"]
        if not raw or not FIRST <= year <= LAST:
            continue
        key = row["prfNpdidInformationCarrier"]
        # Net oil alone. Gas, NGL, condensate and oil equivalents are separate columns.
        observe(output[key], year, round(Decimal(raw) * 1_000_000))
    result = []
    for key, series in sorted(output.items()):
        if not any(series.values()):
            continue
        point = points[key]
        at = [float(point["longitude"]), float(point["latitude"])]
        result.append(pack(key, point["name"], at, series))
    return result


def read(path: Path) -> Iterator[Row]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        yield from csv.DictReader(f)


def excerpt(path: Path, columns: list[str], rows: Iterable[Row]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, columns, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def write_excerpt(ctx: Context) -> None:
    folder = excerpts_dir(ctx.repo) / "oil"
    folder.mkdir(parents=True, exist_ok=True)
    excerpt(
        folder / "oil.csv",
        ["id", "cty_name", "year", "oil_prod32_14"],
        (
            r
            for r in read(verified_path(ctx, ROSS, "oil.csv"))
            if r["id"] in SAMPLE and int(r["year"]) <= LAST
        ),
    )
    rows = [r for r in read(verified_path(ctx, SODIR, ANNUAL)) if int(r["prfYear"]) <= LAST]
    excerpt(folder / ANNUAL, ["prfNpdidInformationCarrier", "prfYear", "prfPrdOilNetMillSm3"], rows)
    ids = {r["prfNpdidInformationCarrier"] for r in rows}
    excerpt(
        folder / "fields.csv",
        ["id", "name", "longitude", "latitude"],
        (p for p in field_points(verified_path(ctx, SODIR, AREAS)) if p["id"] in ids),
    )


def run(ctx: Context) -> None:
    labels = {r["id"]: r for r in read(config_dir(ctx.repo) / "oil-labels.csv")}
    if ctx.profile is Profile.FIXTURE:
        folder = excerpts_dir(ctx.repo) / "oil"
        totals, output = folder / "oil.csv", folder / ANNUAL
        points = read(folder / "fields.csv")
    else:
        totals = verified_path(ctx, ROSS, "oil.csv")
        output = verified_path(ctx, SODIR, ANNUAL)
        points = field_points(verified_path(ctx, SODIR, AREAS))
    catalog = {
        "countries": countries(read(totals), labels),
        "fields": fields(read(output), {p["id"]: p for p in points}),
    }
    data = json.dumps(catalog, ensure_ascii=False, separators=(",", ":")).encode()
    key = f"fd/oil/{sha256_bytes(data)[:16]}.json"
    write_object(ctx.out / key, data)
    write_record(ctx, "oil", {"key": key, "first": FIRST, "last": LAST})
