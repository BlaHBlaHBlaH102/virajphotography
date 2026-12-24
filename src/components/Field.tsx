import { useEffect, useMemo, useRef, useState } from "react";
import { usePref, useReducedMotion, useSize } from "../hooks";
import Archive from "./Archive";
import { archive, frames, hourOf, Photo, photos, day, dayKey, shortDay, src } from "../photos";

const MODES = [
  ["sphere", "Sphere"],
  ["day", "Day"],
  ["hour", "Hour"],
  ["color", "Color"],
  ["lens", "Lens"],
] as const;
type Mode = (typeof MODES)[number][0];
export type Spot = { x: number; y: number; s: number; lon: number; lat: number; z: number };
type Label = { text: string; x: number; y: number; w: number; side?: boolean };
/** `long` is the length of a layout wider than the stage, and `starts` where each photo begins along it. */
type Layout = { spots: Map<string, Spot>; labels: Label[]; long?: number; starts?: Map<string, number> };
export type Pan = { x: number; aim: number; raf: number; draw: (() => void) | null };
type Group = { label: string; items: Photo[] };

export const BASE = 180; // tile width before scaling; matches .tile in the stylesheet
const GAP = 2;
const flat = (x: number, y: number, s: number): Spot => ({ x, y, s, lon: 0, lat: 0, z: 0 });
/** A photo's scale inside a 3:2 cell of the given width, never cropped. */
const fitted = (p: Photo, cell: number) => (Math.min(cell, (cell / 1.5) * p.ar) / BASE);

/** Bars made of photos: each group is as many tiles wide as it needs, all the same tile size. */
function bars(groups: Group[], w: number, h: number): Layout {
  const floor = h - 34;
  const between = w < 700 ? 6 : 16;
  const room = w - between * (groups.length - 1);
  let best = { cell: 0, rows: 1 };
  for (let rows = 1; rows <= frames.length; rows++) {
    const cols = groups.reduce((n, g) => n + Math.ceil(g.items.length / rows), 0);
    const cell = Math.min(room / cols - GAP, (floor / rows - GAP) * 1.5, 230);
    if (cell > best.cell) best = { cell, rows };
  }
  const { cell, rows } = best;
  const stepX = cell + GAP;
  const stepY = cell / 1.5 + GAP;
  const used = groups.reduce((n, g) => n + Math.ceil(g.items.length / rows) * stepX, 0) + between * (groups.length - 1);
  let x = (w - used) / 2;
  const spots = new Map<string, Spot>();
  const labels: Label[] = [];
  for (const g of groups) {
    const cols = Math.ceil(g.items.length / rows);
    g.items.forEach((p, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      spots.set(p.id, flat(x + (col + 0.5) * stepX, floor - (row + 0.5) * stepY, fitted(p, cell)));
    });
    labels.push({ text: g.label, x: x + (cols * stepX) / 2, y: floor + 12, w: cols * stepX });
    x += cols * stepX + between;
  }
  return { spots, labels };
}

/** The same bars lying on their side, which leaves far bigger tiles on a phone. */
function sideBars(groups: Group[], w: number, h: number): Layout {
  const left = 62;
  const between = 7;
  const room = h - between * (groups.length - 1);
  let best = { cell: 0, cols: 1 };
  for (let cols = 1; cols <= 40; cols++) {
    const lines = groups.reduce((n, g) => n + Math.ceil(g.items.length / cols), 0);
    const cell = Math.min((w - left) / cols - GAP, (room / lines - GAP) * 1.5);
    if (cell > best.cell) best = { cell, cols };
  }
  const { cell, cols } = best;
  const stepY = cell / 1.5 + GAP;
  const spots = new Map<string, Spot>();
  const labels: Label[] = [];
  let y = 0;
  for (const g of groups) {
    g.items.forEach((p, i) => {
      spots.set(p.id, flat(left + ((i % cols) + 0.5) * (cell + GAP), y + (Math.floor(i / cols) + 0.5) * stepY, fitted(p, cell)));
    });
    labels.push({ text: g.label, x: 0, y: y + stepY / 2, w: left - 6, side: true });
    y += Math.ceil(g.items.length / cols) * stepY + between;
  }
  return { spots, labels };
}

/** One block, filled column by column so the order reads left to right. */
function block(items: Photo[], w: number, h: number): Layout {
  let best = { cell: 0, rows: 1, cols: 1 };
  for (let rows = 1; rows <= items.length; rows++) {
    const cols = Math.ceil(items.length / rows);
    const cell = Math.min(w / cols - GAP, (h / rows - GAP) * 1.5);
    if (cell > best.cell) best = { cell, rows, cols };
  }
  const { cell, rows, cols } = best;
  const sx = cell + GAP;
  const sy = cell / 1.5 + GAP;
  const spots = new Map<string, Spot>();
  items.forEach((p, i) => {
    const col = Math.floor(i / rows);
    spots.set(p.id, flat((w - cols * sx) / 2 + (col + 0.5) * sx, (h - rows * sy) / 2 + ((i % rows) + 0.5) * sy, fitted(p, cell)));
  });
  return { spots, labels: [] };
}

/** One long row, several photos high, that runs off the side. Each photo joins whichever line is shortest. */
function strip(w: number, h: number): Layout {
  const lines = w < 700 ? 5 : 6;
  const tall = (h + GAP) / lines - GAP;
  const ends = Array<number>(lines).fill(0);
  const spots = new Map<string, Spot>();
  const starts = new Map<string, number>();
  for (const p of byFocal) {
    const x = Math.min(...ends);
    const line = ends.indexOf(x);
    const wide = tall * p.ar;
    starts.set(p.id, x);
    spots.set(p.id, flat(x + wide / 2, line * (tall + GAP) + tall / 2, wide / BASE));
    ends[line] = x + wide + GAP;
  }
  return { spots, labels: [], starts, long: Math.max(...ends) - GAP };
}

function sphere(w: number, h: number): Layout {
  // enough rings that 3:2 tiles close up the surface
  const rings = 2 * Math.floor(Math.sqrt(photos.length) / 2) + 1;
  const gap = 156 / (rings - 1);
  const lats = Array.from({ length: rings }, (_, i) => 78 - i * gap);
  const weight = lats.map((l) => Math.cos((l * Math.PI) / 180));
  const total = weight.reduce((a, b) => a + b);
  const counts = weight.map((v) => Math.floor((photos.length * v) / total));
  const inward = lats.map((_, i) => i).sort((a, b) => Math.abs(lats[a]) - Math.abs(lats[b]));
  for (let i = 0, left = photos.length - counts.reduce((a, b) => a + b); left > 0; left--, i++) counts[inward[i % rings]]++;
  const R = Math.min(w * 0.45, h * 0.46);
  const spots = new Map<string, Spot>();
  let n = 0;
  lats.forEach((lat, row) => {
    const step = 360 / counts[row];
    const width = ((2 * Math.PI * R * weight[row]) / counts[row]) * 0.96;
    const cell = Math.min(width, R * ((gap * Math.PI) / 180) * 0.94 * 1.5);
    for (let i = 0; i < counts[row]; i++) {
      const p = photos[n++];
      spots.set(p.id, { x: w / 2, y: h / 2, s: fitted(p, cell), lon: i * step + (row % 2) * step * 0.5, lat, z: R });
    }
  });
  return { spots, labels: [] };
}

const group = (key: (p: Photo) => string, items: Photo[]) => {
  const m = new Map<string, Photo[]>();
  for (const p of items) m.set(key(p), [...(m.get(key(p)) ?? []), p]);
  return m;
};
const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
const byDay = [...group((p) => dayKey(p.at), frames)].map(([, items]) => ({ label: shortDay(items[0].at), items }));
const byHour = [...group((p) => String(Math.floor(hourOf(p.at))), [...frames].sort((a, b) => hourOf(a.at) - hourOf(b.at)))].map(
  ([h, items]) => ({ label: clock(+h), items, hour: +h })
);
const recorded = frames.filter((p) => p.mm).sort((a, b) => a.mm! - b.mm!);
const byFocal = [...recorded, ...frames.filter((p) => !p.mm)];
const MARKS = [17, 24, 35, 50, 85, 150, 200, 300, 400, 600];
const GRAY = 0.055;
const byColor = [
  ...frames.filter((p) => p.chroma >= GRAY).sort((a, b) => a.hue - b.hue || a.light - b.light),
  ...frames.filter((p) => p.chroma < GRAY).sort((a, b) => a.light - b.light),
];
const busiest = byHour.reduce((a, b) => (b.items.length > a.items.length ? b : a));

/** Where each focal length starts along the slider, leaving out any that would run into the one before. */
function marks({ starts, long }: Layout, w: number) {
  const all = MARKS.map((mm) => ({ mm, at: starts!.get(recorded.find((p) => p.mm! >= mm)!.id)! / long! }));
  const last = all[all.length - 1];
  let end = -1;
  return all.filter((m) => {
    if (m !== last && ((m.at - end) * w < 34 || (last.at - m.at) * w < 34)) return false;
    end = m.at;
    return true;
  });
}

const NOTES: Record<Mode, string> = {
  sphere: "Drag to turn it. Press any photo to open it.",
  day: `${frames.length.toLocaleString("en-US")} photos from ${byDay.length} days of shooting.`,
  hour: `Local time of day. The busiest hour is ${clock(busiest.hour)}, with ${busiest.items.length} photos.`,
  color: "Sorted by the strongest color in each frame, with the grays at the end.",
  lens: `Slide from 17 to 600 mm, or drag the photos sideways. `
    + `${recorded.filter((p) => p.mm! >= 600).length} of the ${recorded.length.toLocaleString("en-US")} photos with a recorded focal length were taken at 600 mm.`,
};

export default function Field({ onOpen }: { onOpen: (id: string, every: boolean) => void }) {
  const still = useReducedMotion();
  const [mode, setMode] = usePref<Mode>("arrange", "sphere", (v) => MODES.some(([id]) => id === v));
  const [spin, setSpin] = usePref("spin", true);
  const [hover, setHover] = useState<Photo | null>(null);
  const [stage, { w, h }] = useSize<HTMLDivElement>();
  const world = useRef<HTMLDivElement>(null);
  const rot = useRef({ x: -8, y: 0, vx: 0, vy: 0, drag: false, moved: 0, hold: false });

  const pan = useRef<Pan>({ x: 0, aim: 0, raf: 0, draw: null });
  const slider = useRef<HTMLInputElement>(null);
  const readout = useRef<HTMLElement>(null);

  const layout = useMemo<Layout>(() => {
    if (!w) return { spots: new Map(), labels: [] };
    if (mode === "sphere") return sphere(w, h);
    if (mode === "color") return block(byColor, w, h);
    if (mode === "lens") return strip(w, h);
    return (w < 700 ? sideBars : bars)(mode === "day" ? byDay : byHour, w, h);
  }, [mode, w, h]);
  const long = layout.long ?? 0;
  const far = Math.max(1, long - w);

  /** Puts the row, the slider and the focal length where the pan is now. */
  const show = () => {
    const { x } = pan.current;
    const at = x / far;
    world.current!.style.transition = "none";
    world.current!.style.transform = `translateX(${-x}px)`;
    pan.current.draw?.();
    // reads the left edge at the start and the right edge at the end, so it runs the whole way from 17 to 600
    const mm = recorded[Math.max(0, recorded.filter((p) => layout.starts!.get(p.id)! <= at * long + 1).length - 1)].mm!;
    readout.current!.textContent = String(mm);
    slider.current!.setAttribute("aria-valuetext", `${mm} mm`);
    if (document.activeElement !== slider.current || !slider.current!.matches(":active")) slider.current!.value = String(at);
  };
  const panTo = (x: number, now = still) => {
    const p = pan.current;
    p.aim = Math.max(0, Math.min(far, x));
    if (now) p.x = p.aim;
    setHover(null);
    cancelAnimationFrame(p.raf);
    let last = performance.now();
    const step = (t: number) => {
      const gap = p.aim - p.x;
      p.x = Math.abs(gap) < 0.5 ? p.aim : p.x + gap * (1 - Math.exp(-Math.max(0, t - last) / 110));
      last = t;
      show();
      if (p.x !== p.aim) p.raf = requestAnimationFrame(step);
    };
    p.raf = requestAnimationFrame(step);
  };
  useEffect(() => {
    if (!long) return;
    const el = stage.current!;
    panTo(+slider.current!.value * far, true); // after a resize, the same place in the row
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      panTo(pan.current.aim + e.deltaX, true);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      cancelAnimationFrame(pan.current.raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [long, far]);

  // turn the globe while it is on screen; the flat layouts settle back to face the viewer
  useEffect(() => {
    const el = world.current!;
    const r = rot.current;
    if (mode !== "sphere") {
      r.y = Math.round(r.y / 360) * 360;
      r.x = 0;
      el.style.transition = still ? "none" : "transform 1.1s cubic-bezier(.2,.7,.1,1)";
      el.style.transform = `rotateX(0deg) rotateY(${r.y}deg)`;
      return;
    }
    r.x = -8;
    r.vx = r.vy = 0;
    el.style.transition = "none";
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(50, now - last) / 16.7;
      last = now;
      if (!r.drag) {
        r.y += r.vy * dt;
        r.x = Math.max(-32, Math.min(32, r.x + r.vx * dt));
        r.vy *= Math.pow(0.94, dt);
        r.vx *= Math.pow(0.94, dt);
        if (spin && !still && !r.hold) r.y += 0.09 * dt;
      }
      el.style.transform = `rotateX(${r.x}deg) rotateY(${r.y}deg)`;
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((entries) => {
      // several changes can arrive together on a slow load, so only the latest counts
      const e = entries[entries.length - 1];
      cancelAnimationFrame(raf);
      last = performance.now();
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(el.parentElement!);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [mode, spin, still]);

  const face = (p: Photo) => {
    const s = layout.spots.get(p.id);
    if (mode !== "sphere" || !s) return;
    const r = rot.current;
    r.y = -s.lon + 360 * Math.round((r.y + s.lon) / 360);
    r.x = -s.lat * 0.5;
    r.vx = r.vy = 0;
  };

  const flatMode = mode !== "sphere";
  /** The archive photo under the pointer; those are drawn on a canvas, not elements of their own. */
  const under = (e: React.MouseEvent<HTMLElement>) => {
    if (!flatMode || (e.target as Element).closest(".tile")) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left + pan.current.x;
    const y = e.clientY - box.top;
    return archive.find((p) => {
      const s = layout.spots.get(p.id);
      if (!s || s.s < 0.01) return false;
      const wide = BASE * s.s;
      return Math.abs(x - s.x) <= (wide + GAP) / 2 && Math.abs(y - s.y) <= (wide / p.ar + GAP) / 2;
    }) ?? null;
  };

  const spot = flatMode && hover ? layout.spots.get(hover.id) : undefined;
  let zoom: React.CSSProperties | null = null;
  if (hover && spot) {
    const zw = hover.ar < 1 ? 190 : 270;
    const zh = zw / hover.ar;
    const tile = (BASE * spot.s) / hover.ar / 2 + 10;
    zoom = {
      width: zw,
      aspectRatio: hover.ar,
      backgroundColor: hover.palette[0],
      left: Math.max(0, Math.min(w - zw, spot.x - pan.current.x - zw / 2)),
      top: spot.y - tile - zh > -60 ? spot.y - tile - zh : spot.y + tile,
    };
  }

  return (
    <section className="sec field" id="rearrange">
      <div className="wrap head">
        <h2 className="display-xl">Rearrange</h2>
        <div>
          <div className="modes" role="group" aria-label="Arrange the photos by">
            {MODES.map(([id, label]) => (
              <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
          <p className="field-note" aria-live="polite">{NOTES[mode]}</p>
        </div>
      </div>
      <div className="wrap">
        <div
          ref={stage}
          className={`stage stage-${mode}${flatMode && hover ? " on-photo" : ""}`}
          onClick={(e) => {
            if (rot.current.moved > 6 || (e.target as Element).closest(".tile")) return;
            // clicks are rounded to whole pixels, so at an edge go by the photo being shown
            const p = under(e) ?? (hover?.featured ? null : hover);
            if (p) onOpen(p.id, true);
          }}
          onPointerDown={(e) => {
            const r = rot.current;
            r.moved = 0;
            if ((mode !== "sphere" && !long) || e.button) return;
            r.drag = true;
            r.vx = r.vy = 0;
          }}
          onPointerMove={(e) => {
            const r = rot.current;
            if (long && r.drag) {
              r.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
              if (r.moved <= 6) return;
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
              r.vx = 0.7 * r.vx + 0.3 * e.movementX;
              panTo(pan.current.x - e.movementX, true);
              return;
            }
            if (flatMode) {
              if (e.pointerType !== "touch" && !(e.target as Element).closest(".tile")) setHover(under(e));
              return;
            }
            if (!r.drag) return;
            r.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
            // capture only once it is clearly a drag, so a plain press still reaches the photo
            if (r.moved > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
            const k = 90 / Math.max(200, Math.min(w, h) * 0.6);
            r.vy = e.movementX * k;
            r.vx = e.pointerType === "touch" ? 0 : -e.movementY * k;
            r.y += r.vy;
            r.x = Math.max(-32, Math.min(32, r.x + r.vx));
          }}
          onPointerUp={() => {
            const r = rot.current;
            if (long && r.drag && r.moved > 6) panTo(pan.current.x - r.vx * 14); // a flick keeps gliding
            r.drag = false;
          }}
          onPointerCancel={() => (rot.current.drag = false)}
          onPointerLeave={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) rot.current.drag = false;
            rot.current.hold = false;
            setHover(null);
          }}
        >
          <Archive spots={flatMode ? layout.spots : null} pan={pan} long={long} w={w} h={h} still={still} />
          <div className="world" ref={world}>
            {w > 0 && photos.map((p, i) => {
              const s = layout.spots.get(p.id)!;
              return (
                <button
                  key={p.id}
                  className="tile"
                  aria-label={p.title}
                  style={{
                    aspectRatio: p.ar,
                    backgroundColor: p.palette[0],
                    transitionDelay: still ? "0ms" : `${(i % 24) * 9}ms`,
                    transform: `translate(-50%,-50%) translate3d(${s.x - w / 2}px,${s.y - h / 2}px,0px) rotateY(${s.lon}deg) rotateX(${s.lat}deg) translateZ(${s.z}px) scale(${s.s})`,
                  }}
                  onClick={() => rot.current.moved <= 6 && onOpen(p.id, flatMode)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "touch") return;
                    rot.current.hold = true;
                    setHover(p);
                  }}
                  onFocus={(e) => {
                    if (!e.currentTarget.matches(":focus-visible")) return;
                    rot.current.hold = true;
                    setHover(p);
                    face(p);
                    if (long) panTo(s.x - w / 2, true);
                  }}
                  onBlur={() => {
                    rot.current.hold = false;
                    setHover(null);
                  }}
                >
                  <img src={src(p, "s")} alt="" loading="lazy" draggable={false} />
                </button>
              );
            })}
          </div>
          {layout.labels.map((l) => (
            <span className={l.side ? "bar-label side" : "bar-label"} key={l.text} style={{ left: l.x, top: l.y, maxWidth: Math.max(l.w + 6, 26) }}>{l.text}</span>
          ))}
          {zoom && <span className="zoom" style={zoom}><img key={hover!.id} src={src(hover!, "s")} alt="" /></span>}
        </div>
        {long > 0 && (
          <div className="focal">
            <p><b ref={readout}>{MARKS[0]}</b> mm</p>
            <div>
              <input
                ref={slider}
                type="range"
                min="0"
                max="1"
                step="any"
                defaultValue="0"
                aria-label="Focal length"
                onChange={(e) => panTo(+e.target.value * far)}
                onKeyDown={(e) => {
                  const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
                  if (!way) return;
                  e.preventDefault();
                  panTo(pan.current.aim + way * w * 0.5);
                }}
              />
              {marks(layout, w).map(({ mm, at }) => <span key={mm} style={{ "--at": at } as React.CSSProperties}>{mm}</span>)}
            </div>
          </div>
        )}
        <div className="field-foot">
          <span>{hover ? (hover.featured ? hover.title : `${hover.title}, ${day(hover.at)}`) + (mode === "lens" && hover.mm ? `, ${hover.mm} mm` : "") : ""}</span>
          {mode === "sphere" && !still && <button className="link" onClick={() => setSpin(!spin)}>{spin ? "Stop turning" : "Keep turning"}</button>}
        </div>
      </div>
    </section>
  );
}
