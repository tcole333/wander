"""HYDE's one-degree land-use estimates and Reba, Reitsma and Seto's dated city observations."""

import csv
import gzip
import json
import math
import re
import shutil
import struct
import subprocess
import sys
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np

from prebuild.hashing import sha256_bytes
from prebuild.layers import write_object
from prebuild.paths import excerpts_dir
from prebuild.profiles import Context, Profile
from prebuild.records import write_record
from prebuild.sources import verified_path

HYDE = "hyde-3-2"
ARCHIVE = "HYDE3_2_1-baseline.zip"
CITY_SOURCE = "reba-historical-urban-population"
CITY_FILES = ("chandlerV2.csv", "modelskiAncientV2.csv", "modelskiModernV2.csv")
CHANNELS = (("pop", "popc_"), ("pop", "urbc_"), ("lu", "cropland"), ("lu", "grazing"))
# Per 1-degree cell. Counts and areas are summed before encoding. Longitude runs from -180,
# row 0 is 90 to 89 N. The Earth's area per cell shrinks toward the poles.
LAT_EDGES = np.deg2rad(np.arange(90, -91, -1))
AREA = 6371.0088**2 * math.radians(1) * -np.diff(np.sin(LAT_EDGES))
# A real excerpt about the Central Valley and Sierra Nevada, before and after the Gold Rush.
WEST, SOUTH, EAST, NORTH = -124, 35, -118, 41
SAMPLE_YEARS = (1500, 1840, 1850, 1900)
SAMPLE = "settlement"


def source_year(label: str) -> int:
    """Convert a HYDE label into the ruler's astronomical year, including the 0AD sample."""
    return 1 - int(label[:-2]) if label.endswith("BC") else int(label[:-2])


@contextmanager
def readable_archive(ctx: Context) -> Iterator[Path]:
    """Info-ZIP supports Deflate64. Repair the DANS Zip64 disk count in a private copy."""
    source = verified_path(ctx, HYDE, ARCHIVE)
    with TemporaryDirectory() as tmp:
        copy = Path(tmp) / ARCHIVE
        if sys.platform == "darwin":
            subprocess.run(["cp", "-c", source, copy], check=True)
        else:
            shutil.copyfile(source, copy)
        with copy.open("r+b") as stream:
            stream.seek(-42, 2)  # 20-byte Zip64 locator before the 22-byte EOCD (no comment)
            locator = stream.read(20)
            if locator[:4] != b"PK\x06\x07" or locator[-4:] not in (bytes(4), b"\x01\0\0\0"):
                raise ValueError("unexpected HYDE Zip64 locator")
            stream.seek(-4, 1)
            stream.write(b"\x01\0\0\0")
        yield copy


def hyde_labels(path: Path) -> list[str]:
    with ZipFile(path) as archive:
        labels = [
            m[1]
            for n in archive.namelist()
            if (m := re.fullmatch(r"baseline/asc/(\d+(?:AD|BC))_pop/popc_\1\.asc", n))
        ]
    if not labels:
        raise ValueError("no HYDE population samples found")
    return sorted(labels, key=source_year)


def grid(path: Path, label: str, group: str, channel: str) -> np.ndarray:
    member = f"baseline/asc/{label}_{group}/{channel}{label}.asc"
    with subprocess.Popen(["unzip", "-p", path, member], stdout=subprocess.PIPE) as proc:
        assert proc.stdout is not None
        header = dict(proc.stdout.readline().lower().split() for _ in range(6))
        if (
            (int(header[b"ncols"]), int(header[b"nrows"])) != (4320, 2160)
            or (float(header[b"xllcorner"]), float(header[b"yllcorner"])) != (-180.0, -90.0)
            or not math.isclose(float(header[b"cellsize"]), 1 / 12, abs_tol=1e-6)
        ):
            raise ValueError(f"unexpected HYDE grid in {member}")
        data = np.loadtxt(proc.stdout, dtype=np.float32)
        if proc.wait() or data.shape != (2160, 4320):
            raise ValueError(f"incomplete HYDE grid in {member}")
    data[data == float(header[b"nodata_value"])] = np.nan
    return data


def encode(raw: np.ndarray, north_row: int, channel: int) -> np.ndarray:
    """One byte per degree. Zero is missing, 1 is measured zero. A nonzero estimate begins at 2."""
    h, w = raw.shape
    blocks = raw.reshape(h // 12, 12, w // 12, 12)
    seen = np.isfinite(blocks).any(axis=(1, 3))
    if np.any(raw < 0):
        raise ValueError("negative HYDE estimate")
    density = (
        np.nansum(blocks, axis=(1, 3), dtype=np.float64)
        / AREA[north_row : north_row + h // 12, None]
    )
    scale = np.log1p(density) / np.log1p(10000) if channel < 2 else np.sqrt(density)
    strength = np.maximum(np.rint(254 * np.clip(scale, 0, 1)), density > 0)
    return np.where(seen, 1 + strength, 0).astype(np.uint8)


def city_rows(files: list[Path]) -> list[dict]:
    """Merge the same named site across collections. Overlapping estimates prefer Chandler."""
    cities = {}
    for path in files:
        with path.open(encoding="cp1252", newline="") as stream:
            for row in csv.DictReader(stream):
                at = (round(float(row["Longitude"]), 4), round(float(row["Latitude"]), 4))
                name = row["City"].strip()
                key = (name.casefold(), at)
                samples = {}
                for column, value in row.items():
                    if column.startswith(("AD_", "BC_")) and value.strip():
                        era, y = column.split("_")
                        year = int(y) if era == "AD" else 1 - int(y)
                        count = round(float(value))
                        if count > 0:
                            samples[year] = count
                if samples:
                    site = cities.setdefault(key, {"name": name, "at": at, "samples": {}})
                    for year, pop in samples.items():
                        site["samples"].setdefault(year, pop)
    return [
        {**site, "samples": sorted(site["samples"].items())} for _, site in sorted(cities.items())
    ]


def write_excerpt(ctx: Context) -> None:
    """Cut the native 5-minute source windows and a small selection of the original city rows."""
    folder = excerpts_dir(ctx.repo) / SAMPLE
    folder.mkdir(parents=True, exist_ok=True)
    with readable_archive(ctx) as path:
        for label in hyde_labels(path):
            year = source_year(label)
            if year in SAMPLE_YEARS:
                windows = [
                    grid(path, label, *source)[
                        (90 - NORTH) * 12 : (90 - SOUTH) * 12, (WEST + 180) * 12 : (EAST + 180) * 12
                    ].copy()
                    for source in CHANNELS
                ]
                np.savez_compressed(folder / f"{year}.npz", grids=np.stack(windows))
    for filename in CITY_FILES:
        source = verified_path(ctx, CITY_SOURCE, filename)
        with (
            source.open(encoding="cp1252", newline="") as incoming,
            (folder / filename).open("w", encoding="cp1252", newline="") as outgoing,
        ):
            reader = csv.DictReader(incoming)
            assert reader.fieldnames
            writer = csv.DictWriter(outgoing, reader.fieldnames)
            writer.writeheader()
            for row in reader:
                lon, lat = float(row["Longitude"]), float(row["Latitude"])
                if (WEST <= lon <= EAST and SOUTH <= lat <= NORTH) or row["City"] in (
                    "Rome",
                    "Paris",
                    "Beijing",
                    "Uruk",
                    "Cairo",
                    "London",
                    "Tenochtitlan",
                ):
                    writer.writerow(row)


def content_key(ctx: Context, data: bytes, suffix: str) -> str:
    key = f"fd/settlement/{sha256_bytes(data)[:16]}.{suffix}"
    write_object(ctx.out / key, data)
    return key


def frame(ctx: Context, year: int, codes: np.ndarray) -> str:
    data = struct.pack("<4shHH", b"WSL1", year, 360, 180) + codes.tobytes()
    return content_key(ctx, gzip.compress(data, compresslevel=6, mtime=0), "bin")


def run(ctx: Context) -> None:
    folder = excerpts_dir(ctx.repo) / SAMPLE
    if ctx.profile is Profile.FIXTURE:
        years = list(SAMPLE_YEARS)
        keys = []
        for year in years:
            codes = np.zeros((180, 360, 4), dtype=np.uint8)
            with np.load(folder / f"{year}.npz") as excerpt:
                for i, raw in enumerate(excerpt["grids"]):
                    codes[90 - NORTH : 90 - SOUTH, WEST + 180 : EAST + 180, i] = encode(
                        raw, 90 - NORTH, i
                    )
            keys.append(frame(ctx, year, codes))
        files = [folder / name for name in CITY_FILES]
    else:
        with readable_archive(ctx) as path:
            labels = hyde_labels(path)
            years = [source_year(label) for label in labels]

            def bake(label: str) -> str:
                codes = np.stack(
                    [encode(grid(path, label, *source), 0, i) for i, source in enumerate(CHANNELS)],
                    axis=-1,
                )
                return frame(ctx, source_year(label), codes)

            with ThreadPoolExecutor(max_workers=min(ctx.jobs, 4)) as pool:
                keys = list(pool.map(bake, labels))
        files = [verified_path(ctx, CITY_SOURCE, name) for name in CITY_FILES]
    cities = city_rows(files)
    city_key = content_key(
        ctx, json.dumps(cities, separators=(",", ":"), ensure_ascii=False).encode(), "json"
    )
    write_record(ctx, "settlement", {"years": years, "keys": keys, "cities": city_key})
