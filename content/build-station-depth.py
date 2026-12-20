"""Validate researched platform depths and generate the atlas data scripts."""
import argparse
import collections
import json
import math
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
CITIES = ("moscow", "new-york", "beijing")
KINDS = {"underground", "at-grade", "elevated", "open-cut", "mixed", "unknown"}
PREFIX = "window.ATLAS_STATION_DEPTH="


def read_js(path, prefix):
    raw = path.read_text().strip()
    if not raw.startswith(prefix):
        raise ValueError(f"{path}: wrong data prefix")
    return json.loads(raw[len(prefix):].removesuffix(";"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def encode(data):
    return PREFIX + json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + ";\n"


def valid_depth(x):
    return type(x) in (float, int) and math.isfinite(x) and 0 < x <= 250


def validate(city, data, stop_ids):
    sources, rows = data["sources"], data["stations"]
    for entry in sources:
        url = urlparse(entry["url"])
        require(url.scheme == "https" and url.netloc and entry["label"], f"{city}: invalid source {entry}")
    require(set(rows) <= stop_ids, f"{city}: unknown stop IDs {set(rows) - stop_ids}")
    metrics = collections.Counter()
    for stop_id, row in rows.items():
        name = f"{city}/{stop_id}"
        kind = row["kind"]
        require(kind in KINDS, f"{name}: invalid platform type")
        metrics[kind] += 1
        index = row.get("source")
        if kind != "unknown" or index is not None:
            require(type(index) is int and 0 <= index < len(sources), f"{name}: missing source")
        if "meters" in row:
            require(kind == "underground" and valid_depth(row["meters"]), f"{name}: invalid depth")
            require("min" not in row and "max" not in row, f"{name}: depth and range both present")
            metrics["numeric"] += 1
        if "min" in row or "max" in row:
            require(kind == "underground" and valid_depth(row.get("min")) and valid_depth(row.get("max")) and row["min"] <= row["max"], f"{name}: invalid depth range")
            metrics["numeric"] += 1
        if "approx" in row:
            require(type(row["approx"]) is bool and ("meters" in row or "min" in row), f"{name}: precision flag without depth")
        if "note" in row:
            require(isinstance(row["note"], str) and 0 < len(row["note"]) <= 550, f"{name}: invalid note")
    metrics["unknown"] += len(stop_ids) - len(rows)
    return dict(metrics)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify without rewriting JavaScript")
    arguments = parser.parse_args()
    for city in CITIES:
        city_path = ROOT / "docs" / "cities" / city
        data = json.loads((ROOT / "content" / f"station-depth-{city}.json").read_text())
        stop_ids = {row[0] for row in read_js(city_path / "data.js", "window.METRO=")["stops"]}
        stats = validate(city, data, stop_ids)
        print(city, len(stop_ids), stats)
        generated = city_path / "station-depth-data.js"
        expected = encode(data)
        if arguments.check:
            require(generated.read_text() == expected, f"{city}: generated file is not current")
        else:
            generated.write_text(expected)


if __name__ == "__main__":
    main()
