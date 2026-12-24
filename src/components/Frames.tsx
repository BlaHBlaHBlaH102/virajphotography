import { useMemo, useState } from "react";
import { usePref, useSize } from "../hooks";
import { DayRow, days, frames, hourOf, Photo, photos, shortDay, src, srcSet, time } from "../photos";
import { tile } from "../tiling";

const FROM = 7;
const TO = 22;
const pos = (hour: number) => ((hour - FROM) / (TO - FROM)) * 100;
const MARKS = [8, 10, 12, 14, 16, 18, 20];
const label = (h: number) => (h === 12 ? "noon" : `${h % 12} ${h < 12 ? "am" : "pm"}`);

const everyDay = days.map((d) => d.key);

/** Every photo from one day, with some of the featured ones larger. */
function Sheet({ items, onPick, onOpen }: { items: Photo[]; onPick: (p: Photo) => void; onOpen: (id: string) => void }) {
  const [box, { w }] = useSize<HTMLDivElement>();
  const row = w < 640 ? 74 : 100;
  const blocks = useMemo(() => tile(items, {
    width: w, gap: 4, row, block: row * 2.3, most: Math.max(3, Math.ceil(w / row)), narrow: 34, tallest: row * 1.35, star: (p) => p.featured,
  }), [items, w, row]);
  return (
    <div className="sheet" ref={box}>
      {blocks.map(({ cols }) => (
        <div key={cols[0][0][0].p.id}>
          {cols.map((lines) => (
            <div className="stack" key={lines[0][0].p.id}>
              {lines.map((line) => (
                <div key={line[0].p.id}>
                  {line.map(({ p, w, h }) => (
                    <button
                      key={p.id}
                      onClick={() => onOpen(p.id)}
                      onPointerEnter={() => onPick(p)}
                      onFocus={() => onPick(p)}
                      style={{ width: w - 0.01, height: h, backgroundColor: p.palette[0] }}
                    >
                      <img
                        src={src(p, "s")} srcSet={h > row * 1.5 ? srcSet(p) : undefined} sizes={`${Math.round(w)}px`}
                        alt={p.featured ? p.title : `${p.title}, ${time(p.at)}`} loading="lazy" decoding="async"
                      />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

type RowProps = { d: DayRow; on: Photo | null; open: boolean; onToggle: () => void; onPick: (p: Photo) => void; onOpen: (id: string) => void };

function Row({ d, on, open, onToggle, onPick, onOpen }: RowProps) {
  const nearest = (clientX: number, box: DOMRect) => {
    const h = FROM + ((clientX - box.left) / box.width) * (TO - FROM);
    return d.items.reduce((a, b) => (Math.abs(hourOf(b.at) - h) < Math.abs(hourOf(a.at) - h) ? b : a));
  };
  const name = shortDay(d.date);
  return (
    <div className="fday">
      <div className="frow">
        <button className="fday-btn" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} all ${d.items.length} frames from ${name}`} onClick={onToggle}>
          {name}
        </button>
        <div
          className="strip has"
          aria-hidden="true"
          onPointerMove={(e) => onPick(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
          onClick={(e) => onOpen(nearest(e.clientX, e.currentTarget.getBoundingClientRect()).id)}
        >
          {d.items.map((p) => (
            <i key={p.id} className={(p.featured ? "lit" : "") + (p === on ? " on" : "")} style={{ left: `${pos(hourOf(p.at))}%`, backgroundColor: p.palette[0] }} />
          ))}
        </div>
        <span>{d.items.length}</span>
      </div>
      {open && <Sheet items={d.items} onPick={onPick} onOpen={onOpen} />}
    </div>
  );
}

export default function Frames({ onOpen }: { onOpen: (id: string) => void }) {
  const [active, setActive] = useState<Photo>(photos.find((p) => p.id === "5553") ?? photos[0]);
  const [open, setOpen] = usePref<string[]>("days", [], Array.isArray);
  const all = everyDay.every((d) => open.includes(d));
  const toggle = (key: string) => {
    setOpen(open.includes(key) ? open.filter((d) => d !== key) : [...open, key]);
  };
  const trips = [...new Set(days.map((d) => d.trip))];
  return (
    <section className="sec frames" id="frames">
      <div className="wrap head">
        <h2 className="display-xl">Every frame</h2>
        <div>
          <p className="lede">
            All {frames.length.toLocaleString("en-US")} of them, each a line at the local time it was taken. Press a date to see that day in full.
          </p>
          <button className="link" onClick={() => setOpen(all ? [] : everyDay)}>{all ? "Close every day" : "Open every day"}</button>
        </div>
      </div>
      <div className="wrap frames-grid">
        <div className="frows">
          <div className="frow axis" aria-hidden="true">
            <b />
            <div className="strip">{MARKS.map((h) => <em key={h} style={{ left: `${pos(h)}%` }}>{label(h)}</em>)}</div>
            <span />
          </div>
          {trips.map((t) => (
            <div className="trip" key={t}>
              <h3>{t}</h3>
              {days.filter((d) => d.trip === t).map((d) => (
                <Row key={d.key} d={d} on={active} open={open.includes(d.key)} onToggle={() => toggle(d.key)} onPick={setActive} onOpen={onOpen} />
              ))}
            </div>
          ))}
        </div>
        <button className="peek" onClick={() => onOpen(active.id)}>
          <span className="peek-img" style={{ backgroundColor: active.palette[0] }}><img src={src(active, "s")} srcSet={active.featured ? `${src(active, "s")} 320w, ${src(active, "m")} 1000w` : undefined} sizes="300px" alt="" loading="lazy" /></span>
          <b>{active.title}</b>
          <span>{shortDay(active.at)}, {time(active.at)}</span>
        </button>
      </div>
    </section>
  );
}
