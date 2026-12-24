#!/usr/bin/env python3
"""Turn a folder of camera JPEGs into web-ready photos plus two manifests.

    pip install pillow
    python3 scripts/import-photos.py originals/

Put the camera files anywhere in the folder. If an edited copy of a frame sits in
a subfolder named "edited", the site shows the edit and takes the settings and the
time from the camera file.

What goes where:
  src/data/shoots.json    which frame numbers belong to which shoot, and how many
                          hours to add to the camera clock to get local time;
                          "fix" sets the time of a frame whose own clock is wrong
  src/data/captions.json  the featured photos: chapter and title
  src/data/hidden.json    frame numbers that must never be published
  src/data/photos.json    written here: the featured photos in full detail
  src/data/frames.json    written here: every other frame, one short row each
  public/photos/sheet.webp  written here: those frames as tiny tiles in one image,
                          in the same order, for the Rearrange section

The published copies carry no EXIF, so no GPS position gets out. Entries already in
the manifests are kept when their original is not in the folder.
"""
import argparse
import colorsys
import datetime as dt
import json
import re
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
OUT = ROOT / "public" / "photos"
FEATURED = {"s": (320, 70), "m": (1000, 76), "l": (2200, 80)}
ARCHIVE = {"s": (320, 62), "l": (1400, 66)}
SHEET = (48, 72, 48)  # columns, then tile width and height; matches src/components/Archive.tsx
LENSES = {
    "150-600mm F5-6.3 DG OS HSM | Contemporary 015": "Sigma 150-600mm Contemporary",
    "EF-S17-85mm f/4-5.6 IS USM": "Canon EF-S 17-85mm",
}


def load(name, default):
    path = DATA / name
    return json.loads(path.read_text()) if path.exists() else default


CAPTIONS = load("captions.json", {})
HIDDEN = set(load("hidden.json", []))
SHOOTS = load("shoots.json", [])


def shoot_of(frame):
    return next((s for s in SHOOTS if s["from"] <= int(frame) <= s["to"]), None)


def exif_info(im):
    top = im.getexif()
    ex = top.get_ifd(0x8769)
    info = {}
    if ex.get(37386):
        info["mm"] = round(float(ex[37386]))
    if ex.get(33437):
        info["f"] = round(float(ex[33437]), 1)
    if ex.get(33434):
        t = Fraction(float(ex[33434])).limit_denominator(8000)
        info["shutter"] = f"1/{round(1 / t)}" if t < 1 else f"{float(t):g}"
    if ex.get(34855) and "f" in info:
        info["iso"] = int(ex[34855])
    if "f" in info and ex.get(37380):
        info["ev"] = round(float(ex[37380]) * 3)  # thirds of a stop
    if (ex.get(37385) or 0) & 1:
        info["flash"] = 1
    if ex.get(42036):
        info["lens"] = LENSES.get(ex[42036], ex[42036])
    if top.get(272):
        info["camera"] = top[272].replace("REBEL", "Rebel")
    return info, ex.get(36867)


def colors(im):
    """Five palette colors by area, and the hue/chroma the eye reads first."""
    small = im.convert("RGB").resize((96, 96))
    q = small.quantize(5, method=Image.Quantize.MEDIANCUT, kmeans=3)
    pal = q.getpalette()
    counts = sorted(q.getcolors(), reverse=True)
    palette = ["#%02x%02x%02x" % tuple(pal[i * 3 : i * 3 + 3]) for _, i in counts]
    bins = [0.0] * 36
    total = 0.0
    lum = 0.0
    raw = small.tobytes()
    for r, g, b in zip(raw[0::3], raw[1::3], raw[2::3]):
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        w = s * v
        bins[int(h * 36) % 36] += w
        total += w
        lum += 0.2126 * r + 0.7152 * g + 0.0722 * b
    n = 96 * 96
    score = lambda i: bins[i - 1] + 2 * bins[i] + bins[(i + 1) % 36]
    hue = max(range(36), key=score) * 10 + 5
    return palette, hue, round(total / n, 3), round(lum / n / 255, 3)


def convert(item):
    frame, camera, edited = item
    with Image.open(camera) as raw:
        info, clock = exif_info(raw)
    shoot = shoot_of(frame)
    fix = shoot.get("fix", {}).get(frame)
    if not clock and not fix:
        return frame, None
    if fix:
        when = dt.datetime.fromisoformat(fix)
    else:
        when = dt.datetime.strptime(clock, "%Y:%m:%d %H:%M:%S") + dt.timedelta(hours=shoot["clock"])
    featured = frame in CAPTIONS
    with Image.open(edited or camera) as raw:
        icc = raw.info.get("icc_profile")
        if not featured:
            raw.draft("RGB", (2800, 2800))
        full = Image.open(edited or camera).size
        im = ImageOps.exif_transpose(raw).convert("RGB")
    w, h = (max(full), min(full)) if im.width >= im.height else (min(full), max(full))
    for tag, (edge, quality) in (FEATURED if featured else ARCHIVE).items():
        copy = im.copy()
        copy.thumbnail((edge, edge), Image.Resampling.LANCZOS)
        extra = {"icc_profile": icc} if icc and tag != "s" else {}
        copy.save(OUT / f"{frame}-{tag}.webp", quality=quality, method=4, **extra)
    palette, hue, chroma, light = colors(im)
    t = when.strftime("%Y-%m-%dT%H:%M:%S")
    if featured:
        return frame, {"id": frame, "t": t, "w": w, "h": h, "palette": palette, "hue": hue, "chroma": chroma, "light": light, **info}
    lens = info.get("lens")
    row = [frame, t, w, h, palette[0], info.get("mm", 0), info.get("f", 0), info.get("shutter", ""), info.get("iso", 0), lens or "", hue, chroma, light, info.get("ev", 0), info.get("flash", 0)]
    return frame, row


def write_sheet(rows):
    cols, tw, th = SHEET
    sheet = Image.new("RGB", (cols * tw, -(-len(rows) // cols) * th))
    for i, row in enumerate(rows):
        with Image.open(OUT / f"{row[0]}-s.webp") as im:
            tile = ImageOps.contain(im.convert("RGB"), (tw, th), Image.Resampling.LANCZOS)
        sheet.paste(tile, (i % cols * tw, i // cols * th))
    sheet.save(OUT / "sheet.webp", quality=72, method=6)


def write(name, rows):
    (DATA / name).write_text("[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows) + "\n]\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder", type=Path, help="folder of originals (searched recursively)")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)

    camera, edited, skipped = {}, {}, []
    for path in sorted(args.folder.rglob("*")):
        m = re.search(r"(\d{4})\.jpe?g$", path.name, re.I)
        if not m or m[1] in HIDDEN:
            continue
        if path.parent.name.lower() == "edited":
            edited[m[1]] = path
        elif shoot_of(m[1]):
            camera.setdefault(m[1], path)
        else:
            skipped.append(m[1])

    photos = {p["id"]: p for p in load("photos.json", [])}
    frames = {r[0]: r for r in load("frames.json", [])}
    jobs = [(f, path, edited.get(f)) for f, path in camera.items()]
    with ProcessPoolExecutor() as pool:
        for frame, entry in pool.map(convert, jobs, chunksize=4):
            if entry is None:
                skipped.append(frame)
            elif isinstance(entry, dict):
                photos[frame] = entry
            else:
                frames[frame] = entry

    photos = {f: p for f, p in photos.items() if f in CAPTIONS and f not in HIDDEN}
    frames = {f: r for f, r in frames.items() if f not in photos and f not in HIDDEN}
    write("photos.json", sorted(photos.values(), key=lambda p: (p["t"], p["id"])))
    archive = sorted(frames.values(), key=lambda r: (r[1], r[0]))
    write("frames.json", archive)
    write_sheet(archive)

    # drop published copies that no manifest mentions any more
    keep = {f"{f}-{t}.webp" for f in photos for t in FEATURED} | {f"{f}-{t}.webp" for f in frames for t in ARCHIVE}
    for path in OUT.glob("[0-9]*.webp"):
        if path.name not in keep:
            path.unlink()

    print(f"{len(jobs)} imported. Featured: {len(photos)}. Other frames: {len(frames)}. Hidden: {len(HIDDEN)}.")
    if skipped:
        print("no shoot or no capture time, skipped:", ", ".join(sorted(skipped)))
    missing = sorted(set(CAPTIONS) - set(photos) - HIDDEN)
    if missing:
        print("captioned but never imported:", ", ".join(missing))


if __name__ == "__main__":
    main()
