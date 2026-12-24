import { CSSProperties, useEffect, useState } from "react";
import { DayRow, days, frames, hourOf, Photo, photos, shortDay, src, time } from "../photos";

const FROM = 7;
const TO = 22;
const pos = (hour: number) => ((hour - FROM) / (TO - FROM)) * 100;
const MARKS = [8, 10, 12, 14, 16, 18, 20];
const label = (h: number) => (h === 12 ? "noon" : `${h % 12} ${h < 12 ? "am" : "pm"}`);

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
      {open && (
        <div className="sheet">
          {d.items.map((p) => (
            <button
              key={p.id}
              onClick={() => onOpen(p.id)}
              onPointerEnter={() => onPick(p)}
              onFocus={() => onPick(p)}
              style={{ "--ar": p.ar, backgroundColor: p.palette[0] } as CSSProperties}
            >
              <img src={src(p, "s")} alt={p.featured ? p.title : `${p.title}, ${time(p.at)}`} loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Frames({ onOpen }: { onOpen: (id: string) => void }) {
  const [active, setActive] = useState<Photo>(photos.find((p) => p.id === "5553") ?? photos[0]);
  const [open, setOpen] = useState<Set<string>>(new Set(["2025-07-04"]));
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (all) setOpen(new Set(days.map((d) => d.key)));
  }, [all]);
  const toggle = (key: string) => {
    const next = new Set(open);
    if (!next.delete(key)) next.add(key);
    setOpen(next);
    setAll(next.size === days.length);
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
          <button className="link" onClick={() => (all ? (setAll(false), setOpen(new Set())) : setAll(true))}>{all ? "Close every day" : "Open every day"}</button>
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
                <Row key={d.key} d={d} on={active} open={open.has(d.key)} onToggle={() => toggle(d.key)} onPick={setActive} onOpen={onOpen} />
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
