import { CSSProperties } from "react";
import { useSize } from "../hooks";
import { byId, Chapter, chapters, day, Photo, photos, settings, src, srcSet, time } from "../photos";

/** Split photos, in order, into rows whose heights come out as even as possible. */
function rowsOf(items: Photo[], width: number, gap: number) {
  if (!width) return [];
  const target = width < 640 ? width / 1.5 : Math.min(430, width / 2.7);
  const n = items.length;
  const cost = Array(n + 1).fill(Infinity);
  const from = Array(n + 1).fill(0);
  cost[0] = 0;
  for (let end = 1; end <= n; end++) {
    let sum = 0;
    for (let start = end - 1; start >= 0 && end - start <= 5; start--) {
      sum += items[start].ar;
      const h = (width - gap * (end - start - 1)) / sum;
      const c = cost[start] + Math.pow(Math.log(h / target), 2);
      if (c < cost[end]) [cost[end], from[end]] = [c, start];
    }
  }
  const rows: { items: Photo[]; h: number }[] = [];
  for (let end = n; end > 0; end = from[end]) {
    const row = items.slice(from[end], end);
    rows.unshift({ items: row, h: (width - gap * (row.length - 1)) / row.reduce((s, p) => s + p.ar, 0) });
  }
  return rows;
}

function Shot({ p, onOpen, sizes, style }: { p: Photo; onOpen: (id: string) => void; sizes: string; style?: CSSProperties }) {
  return (
    <figure className="shot" style={style}>
      <button onClick={() => onOpen(p.id)} style={{ aspectRatio: p.ar, backgroundColor: p.palette[0] }}>
        <img src={src(p, "m")} srcSet={srcSet(p)} sizes={sizes} width={p.w} height={p.h} alt={p.title} loading="lazy" decoding="async" />
      </button>
      <figcaption>
        <b>{p.title}</b>
        <span>{settings(p).join("  ") || `${day(p.at)}, ${time(p.at)}`}</span>
      </figcaption>
    </figure>
  );
}

function ChapterView({ c, onOpen }: { c: Chapter; onOpen: (id: string) => void }) {
  const lead = byId.get(c.lead)!;
  const rest = photos.filter((p) => p.set === c.id && p !== lead);
  const [box, { w }] = useSize<HTMLDivElement>();
  const gap = w < 640 ? 10 : 16;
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
          {rowsOf(rest, w, gap).map((row) => (
            <div className="row" key={row.items[0].id} style={{ gap }}>
              {row.items.map((p) => (
                <Shot key={p.id} p={p} onOpen={onOpen} sizes={`${Math.round(row.h * p.ar)}px`} style={{ width: row.h * p.ar - 0.01 }} />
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
