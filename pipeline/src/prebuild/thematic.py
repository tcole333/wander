"""Cube-addressed WOT1 overlays (streaming.md 3.2) and the mineral point catalogue."""

import gzip
import struct

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

from prebuild import geography
from prebuild.border_fields import Polity, face_boxes
from prebuild.constants import FORMATS, LAYERS, SENTINELS
from prebuild.cube import (
    Tile,
    dir_to_lonlat,
    face_st,
    lonlat_to_dir,
    node_count,
    node_index,
    st_to_dir,
)
from prebuild.hashing import sha256_bytes
from prebuild.layers import publish, staging_folder, write_object
from prebuild.natural_earth import parts_of_dimension
from prebuild.profiles import Context, Profile
from prebuild.records import write_record
from prebuild.sources import load_sources
from prebuild.step_fields import equirect_ids
from prebuild.wst import predictor

TILE = 128
APRON = 2
REACH = 16
PAD = APRON + REACH + 1
SIZE = TILE + 2 * APRON
HEADER = struct.Struct("<4sBBBBHHH")
INDEX_HEADER = struct.Struct("<4sBBH")
EMPTY = SENTINELS["empty"]
FILE = SENTINELS["hasFileOrConstant"]


def raster(features: list[geography.Feature], width: int) -> np.ndarray:
    polygons = []
    for i, feature in enumerate(features, start=1):
        # Coordinates well below a source raster texel cannot affect a visitor's view.
        poly = shapely.simplify(feature.geometry, 45 / width, preserve_topology=False)
        for part in parts_of_dimension(poly, 2):
            polygons.append(Polity(i, part, part.area))
    return equirect_ids(polygons, width, width // 2)


def face_ids(image: np.ndarray, face: int, n: int) -> np.ndarray:
    """The face plus enough real neighboring geography for a saturated distance at its edge."""
    h, w = image.shape
    axis = -1 + (2 * np.arange(-PAD, n + PAD) + 1) / n
    ids = np.empty((len(axis), len(axis)), dtype=np.uint16)
    for start in range(0, len(axis), 64):
        lon, lat = dir_to_lonlat(st_to_dir(face, axis[None, :], axis[start : start + 64, None]))
        cols = (np.floor((lon + 180) * w / 360).astype(int)) % w
        rows = np.clip(np.floor((90 - lat) * h / 180).astype(int), 0, h - 1)
        ids[start : start + 64] = image[rows, cols]
    return ids


def spine_mask(features: list[geography.Feature], face: int, n: int) -> np.ndarray:
    image = Image.new("1", (n + 2 * PAD, n + 2 * PAD))
    draw = ImageDraw.Draw(image)
    for box in face_boxes(face, n):
        for feature in features:
            if feature.spine is None:
                continue
            lines = shapely.clip_by_rect(feature.spine, *box)
            for part in parts_of_dimension(lines, 1):
                xy = shapely.get_coordinates(shapely.segmentize(part, 0.1))
                s, t = face_st(face, lonlat_to_dir(xy[:, 0], xy[:, 1]))
                points = np.floor((np.column_stack((s, t)) + 1) * n / 2 + PAD).astype(int)
                draw.line([tuple(pair) for pair in points.tolist()], fill=1)
    return np.array(image)


def distance(mask: np.ndarray) -> np.ndarray:
    if not mask.any():
        return np.full((SIZE, SIZE), 255, dtype=np.uint8)
    inner = slice(PAD - APRON, PAD - APRON + SIZE)
    return np.clip(np.rint(16 * distance_transform_edt(~mask)[inner, inner]), 0, 255).astype(
        np.uint8
    )


def tile_bytes(t: Tile, layer_id: int, ids: np.ndarray, spine: np.ndarray | None) -> int | bytes:
    first = int(ids[0, 0])
    if np.all(ids == first) and (spine is None or not np.any(spine)):
        return first or EMPTY
    edge = np.zeros(ids.shape, dtype=bool)
    dx = ids[:, 1:] != ids[:, :-1]
    dy = ids[1:] != ids[:-1]
    edge[:, 1:] |= dx
    edge[:, :-1] |= dx
    edge[1:] |= dy
    edge[:-1] |= dy
    inner = slice(PAD - APRON, PAD - APRON + SIZE)
    tile = ids[inner, inner]
    planes = (
        tile.astype(np.uint8),
        (tile >> 8).astype(np.uint8),
        distance(edge),
        distance(spine) if spine is not None else np.zeros(tile.shape, dtype=np.uint8),
    )
    header = HEADER.pack(
        b"WOT1", FORMATS["overlayTile"]["version"], t.face, t.level, 0, t.x, t.y, layer_id
    )
    raw = b"".join((plane - predictor(plane)).astype(np.uint8).tobytes() for plane in planes)
    return gzip.compress(header + raw, compresslevel=6, mtime=0)


def bake(ctx: Context, layer: str, max_level: int) -> dict:
    features = geography.features(ctx, layer)
    image = raster(features, 4 * (TILE << max_level))
    root = ctx.out / "ov" / layer
    stage = staging_folder(root)
    digests = {}

    def write(name: str, data: bytes) -> None:
        path = stage / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        digests[name] = sha256_bytes(data)

    index = np.full(node_count(max_level), EMPTY, dtype="<u2")
    for level in range(max_level + 1):
        side = 1 << level
        for face in range(6):
            ids = face_ids(image, face, side * TILE)
            spines = spine_mask(features, face, side * TILE) if layer == "mountains" else None
            for y in range(side):
                for x in range(side):
                    t = Tile(face, level, x, y)
                    window = np.s_[
                        y * TILE : (y + 1) * TILE + 2 * PAD, x * TILE : (x + 1) * TILE + 2 * PAD
                    ]
                    value = tile_bytes(
                        t,
                        LAYERS.index(layer),
                        ids[window],
                        spines[window] if spines is not None else None,
                    )
                    index[node_index(t)] = FILE if isinstance(value, bytes) else value
                    if isinstance(value, bytes):
                        write(f"{level}/{face}/{x}/{y}.wot", value)
    write(
        "index.bin",
        gzip.compress(INDEX_HEADER.pack(b"WOI1", 1, max_level, 0) + index.tobytes(), mtime=0),
    )
    source = load_sources()[geography.SOURCES[layer][0]]
    meta = []
    for f in features:
        point = f.geometry.representative_point()
        meta.append({"at": [round(point.x, 5), round(point.y, 5)], **f.meta})
    write(
        "meta.json",
        geography.compact({"source": source.name, "license": source.license, "features": meta}),
    )
    return {"ver": publish(stage, root, digests), "maxLevel": max_level}


def run(ctx: Context) -> None:
    level = 2 if ctx.profile is Profile.FIXTURE else 5
    record = {}
    for layer in geography.NAMES:
        record[layer] = bake(ctx, layer, level)
        print(f"  {layer}: {record[layer]['ver']}", flush=True)
    write_record(ctx, "thematic", record)


def minerals(ctx: Context) -> None:
    data = geography.compact(geography.minerals(ctx))
    key = f"pt/{sha256_bytes(data)[:16]}.json"
    write_object(ctx.out / key, data)
    write_record(ctx, "minerals", {"key": key})
