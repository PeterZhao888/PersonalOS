"""Build the offline city directory and indexed globe mask from Natural Earth."""

import argparse
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw


def features(path):
    return json.loads(path.read_text(encoding="utf-8"))["features"]


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def country_atlas(countries):
    width, height = 2048, 1024
    atlas = Image.new("L", (width, height))
    codes = [None]

    def pixel(coordinate):
        longitude, latitude = coordinate[:2]
        return (longitude + 180) * (width - 1) / 360, (90 - latitude) * (height - 1) / 180

    for country in countries:
        props = country["properties"]
        code = "XK" if props["name"] == "Kosovo" else props.get("code") or ""
        if not re.fullmatch(r"[A-Z]{2}", code):
            continue
        geometry = country["geometry"]
        polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
        mask = Image.new("1", atlas.size)
        draw = ImageDraw.Draw(mask)
        for polygon in polygons:
            for index, ring in enumerate(polygon):
                draw.polygon([pixel(point) for point in ring], fill=int(index == 0))
        atlas.paste(len(codes), (0, 0), mask)
        codes.append(code)
    atlas.save("public/globe/country-ids.png", optimize=True)
    write_json(Path("public/globe/country-index.json"), codes)


def city_catalog(cities):
    records = []
    for city in cities:
        props = city["properties"]
        code = props["ISO_A2"]
        if not re.fullmatch(r"[A-Z]{2}", code):
            continue
        longitude, latitude = city["geometry"]["coordinates"]
        records.append({
            "id": str(props["NE_ID"]),
            "city": props["NAME_ZH"] or props["NAME"],
            "english": props["NAME_EN"] or props["NAME"],
            "alias": props["NAMEASCII"] or "",
            "countryCode": code,
            "region": props["ADM1NAME"] or "",
            "latitude": round(latitude, 5),
            "longitude": round(longitude, 5),
            "population": props["POP_MAX"],
        })
    records.sort(key=lambda record: (-record["population"], record["id"]))
    for record in records:
        del record["population"]
    write_json(Path("public/globe/cities.json"), records)
    print(f"Generated {len(records)} offline cities")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cities", type=Path)
    args = parser.parse_args()
    country_atlas(features(Path("public/globe/countries.geojson")))
    city_catalog(features(args.cities))
