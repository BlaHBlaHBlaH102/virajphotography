import { CSSProperties, useMemo } from "react";
import { useSize } from "../hooks";
import { byId, Chapter, chapters, day, Photo, photos, settings, src, srcSet, time } from "../photos";
import { tile } from "../tiling";

const CAPTION = 64; // height of a caption in a mixed block, as in the stylesheet

function Shot({ p, onOpen, sizes, style }: { p: Photo; onOpen: (id: string) => void; sizes: string; style?: CSSProperties }) {
  return (
    <figure className="shot" style={style}>
      <button onClick={() => onOpen(p.id)} style={{ aspectRatio: p.ar, backgroundColor: p.palette[0] }}>
        <img src={src(p, "m")} srcSet={srcSet(p)} sizes={sizes} width={p.w} height={p.h} alt={p.title} loading="lazy" decoding="async" />
      </button>
      <figcaption>
        <b>{p.title}</b>
        <span>{settings(p).map((s) => s.replace(" ", "\u00a0")).join("  ") || `${day(p.at)}, ${time(p.at)}`}</span>
      </figcaption>
    </figure>
  );
}

function ChapterView({ c, onOpen }: { c: Chapter; onOpen: (id: string) => void }) {
  const lead = byId.get(c.lead)!;
  const [box, { w }] = useSize<HTMLDivElement>();
  const phone = w < 640;
  const gap = phone ? 10 : 16;
  const tiles = useMemo(() => tile(photos.filter((p) => p.set === c.id && p.id !== c.lead), {
    width: w,
    gap,
    // phones have no room for captions beside a large photo, so there the rows alternate instead
    row: phone ? [w / 1.4, w / 2.9] : w / 3.6,
    block: w < 860 ? 0 : w * 0.44,
    caption: CAPTION,
    most: phone ? 2 : 5,
    narrow: 212,
  }), [c, w, gap, phone]);
  return (
    <article className="chapter" id={c.id}>
      <header className="wrap head">
        <h2 className="display-xl">{c.title}</h2>
        <div>
          <p className="when">{c.when}</p>
          <p className="lede">{c.note}</p>
        </div>
      </header>
      <div className="lead">
        <Shot p={lead} onOpen={onOpen} sizes="100vw" />
      </div>
      <div className="rows-wrap">
        <div className="rows" ref={box} style={{ gap }}>
          {tiles.map(({ cols, mixed }) => (
            <div className={mixed ? "row mixed" : "row"} key={cols[0][0][0].p.id} style={{ gap }}>
              {cols.map((lines) => (
                <div className="stack" key={lines[0][0].p.id} style={{ gap }}>
                  {lines.map((line) => (
                    <div className="row" key={line[0].p.id} style={{ gap }}>
                      {line.map(({ p, w }) => <Shot key={p.id} p={p} onOpen={onOpen} sizes={`${Math.round(w)}px`} style={{ width: w - 0.01 }} />)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

/** The one photo with no capture date, so it stays out of the dated views and the viewer. */
function LongExposure() {
  return (
    <article className="chapter" id="long-exposure">
      <header className="wrap head">
        <h2 className="display-xl">Long exposure</h2>
        <div>
          <p className="lede">Each shot brings an unpredictable magic that only reveals itself when the shutter clicks closed.</p>
        </div>
      </header>
      <div className="lead">
        <figure className="shot">
          <img
            src="/photos/streaks-m.webp" srcSet="/photos/streaks-m.webp 1000w, /photos/streaks-l.webp 2048w" sizes="100vw"
            width={2048} height={1312} alt="Headlight and taillight trails on a highway at night" loading="lazy" decoding="async"
          />
          <figcaption><b>Streaks of speed</b></figcaption>
        </figure>
      </div>
    </article>
  );
}

export default function Chapters({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <div id="photos">
      {chapters.map((c) => <ChapterView key={c.id} c={c} onOpen={onOpen} />)}
      <LongExposure />
    </div>
  );
}
