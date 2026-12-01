"""Build local globe textures from Natural Earth's Admin 0 countries GeoJSON."""

import argparse
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


def map_assets(source: Path, output: Path, satellite: Path | None) -> None:
    width, height = 3072, 1536
    countries = json.loads(source.read_text(encoding="utf-8"))["features"]
    land = Image.new("L", (width, height))
    border = Image.new("L", land.size)
    land_draw, border_draw = ImageDraw.Draw(land), ImageDraw.Draw(border)

    def pixel(coordinate):
        longitude, latitude = coordinate[:2]
        return (longitude + 180) * (width - 1) / 360, (90 - latitude) * (height - 1) / 180

    cleaned = []
    for feature in countries:
        data = feature["geometry"]
        polygons = data["coordinates"] if data["type"] == "MultiPolygon" else [data["coordinates"]]
        for polygon in polygons:
            for index, ring in enumerate(polygon):
                path = [pixel(point) for point in ring]
                land_draw.polygon(path, fill=255 if index == 0 else 0)
                border_draw.line(path, fill=165, width=2, joint="curve")
        properties = feature["properties"]
        cleaned.append({
            "type": "Feature",
            "properties": {
                "code": properties.get("ISO_A2_EH"),
                "name": properties.get("NAME"),
            },
            "geometry": {
                "type": data["type"],
                "coordinates": [[
                    [[round(v, 4) for v in point[:2]] for point in ring]
                    for ring in polygon
                ] for polygon in polygons] if data["type"] == "MultiPolygon" else [
                    [[round(v, 4) for v in point[:2]] for point in ring]
                    for ring in data["coordinates"]
                ],
            },
        })

    output.mkdir(parents=True, exist_ok=True)
    (output / "countries.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": cleaned}, separators=(",", ":"), ensure_ascii=False),
        encoding="utf-8",
    )
    border.save(output / "boundaries.png", optimize=True)

    noise = random.Random(23)
    fine = Image.frombytes("L", land.size, noise.randbytes(width * height))
    coastline = land.filter(ImageFilter.GaussianBlur(4))
    continents, coast, grit = [item.load() for item in (land, coastline, fine)]
    satellite_map = Image.open(satellite).convert("RGB").resize(land.size, Image.Resampling.LANCZOS) if satellite else None
    photo = satellite_map.load() if satellite_map else None
    graticule = width // 24
    texture = Image.new("RGB", land.size)
    pixels = texture.load()
    for y in range(height):
        latitude = 90 - 180 * y / (height - 1)
        snow = max(0, min(1, (abs(latitude) - 58) / 27))
        desert = math.exp(-((abs(latitude) - 25) / 15) ** 2)
        for x in range(width):
            shore = coast[x, y] / 255
            detail = (grit[x, y] - 128) * 0.07
            if photo:
                red, green, blue = photo[x, y]
                luminance = red * 0.21 + green * 0.72 + blue * 0.07
                terrain = (30 + 0.34 * red, 58 + 0.36 * green, 74 + 0.23 * blue + 0.10 * luminance)
                ocean = (5 + 0.23 * red, 18 + 0.34 * green, 33 + 0.39 * blue)
                color = tuple(water + (earth - water) * shore for earth, water in zip(terrain, ocean))
            elif continents[x, y]:
                edge = (1 - shore) * 44
                color = (39 + 16 * desert, 82 + 3 * desert, 98 - 10 * desert)
                level = detail + edge + snow * 48
                color = tuple(channel + level for channel in color)
            else:
                color = (9 + detail * .27 + shore * 32, 26 + detail * .58 + shore * 73, 45 + detail * .86 + shore * 79)
            grid = 6 if x % graticule == 0 or y % graticule == 0 else 0
            pixels[x, y] = tuple(max(0, min(255, round(channel + grid))) for channel in color)
    texture.save(output / "earth.webp", quality=86, method=6)


def stars(output: Path) -> None:
    generator = random.Random(57)
    sky = Image.new("RGBA", (1200, 720))
    draw = ImageDraw.Draw(sky)
    for _ in range(360):
        x, y = generator.randrange(sky.width), generator.randrange(sky.height)
        alpha = generator.randrange(25, 119)
        draw.point((x, y), fill=(157, 202, 244, alpha))
    for _ in range(17):
        x, y = generator.randrange(3, sky.width - 3), generator.randrange(3, sky.height - 3)
        draw.line((x - 2, y, x + 2, y), fill=(141, 190, 238, 51))
        draw.line((x, y - 2, x, y + 2), fill=(141, 190, 238, 43))
        draw.point((x, y), fill=(182, 219, 252, 145))
    sky.save(output / "stars.png", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("geojson", type=Path)
    parser.add_argument("--satellite", type=Path, help="Optional full-world equirectangular NASA SVS image")
    parser.add_argument("--output", type=Path, default=Path("public/globe"))
    args = parser.parse_args()
    map_assets(args.geojson, args.output, args.satellite)
    stars(args.output)
