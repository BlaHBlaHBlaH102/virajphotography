# Viraj Shah Photography

The photography site: birds, Tanzania and California, sorted by when each frame was taken.

- **Opening**: a seven-blade iris, drawn in 3D, that you fly through onto the Golden Gate Bridge as you scroll. Tilting a phone or tablet shifts the view down the lens.
- **Rearrange**: one set of photos that moves between a sphere, days, hours, colors and focal lengths. For focal lengths, the photos run in one long row, and a slider scrolls through it from 17 to 600 mm.
- **Photos**: chapters in the order they were shot, never cropped.
- **Every frame**: the full archive on a timeline. Press a date to open that day’s photos.
- Any open photo has its own link, such as `/#/p/5349`.

## Run it

```bash
npm install
npm run dev
```

`npm run build` type-checks and writes `dist/`. It deploys on Vercel as is. For link previews on another host, set `SITE_URL` when building.

## Add photos

1. Put the camera JPEGs in `originals/` (ignored by git). Subfolders are fine. Put any edited copies, with the same file names, in a subfolder called `edited`: the site shows the edit and reads the settings and time from the camera file.
2. Make sure the frame numbers fall inside a shoot in `src/data/shoots.json`.
3. To feature a photo in a chapter, give it a line in `src/data/captions.json` with a `title` and a `set` (a chapter id from `src/photos.ts`). Everything else goes to the archive.
4. To keep a frame off the site, add its number to `src/data/hidden.json`. Frames with people in them are listed there.
5. Run the importer:

```bash
pip install pillow
python3 scripts/import-photos.py originals/
```

It writes the WebP copies to `public/photos/` and updates `src/data/photos.json` and `src/data/frames.json`. The published copies carry no EXIF, so any GPS position in the camera files stays private.

## About the times

`clock` in `src/data/shoots.json` is the number of hours added to the camera clock to get local time.

- Tanzania: the camera was still on US Eastern time, so those frames move 7 hours ahead. Unshifted, the clock puts daylight photos at 4 am.
- California: same clock, 3 hours back.
