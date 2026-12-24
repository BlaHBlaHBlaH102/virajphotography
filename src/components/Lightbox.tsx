import { useEffect, useRef, useState } from "react";
import { byId, day, frames, photos, settings, src, srcSet, time } from "../photos";
import { usePref } from "../hooks";
import Viewfinder, { FocusScreen } from "./Viewfinder";

export default function Lightbox({ id, all, onGo, onClose }: { id: string; all: boolean; onGo: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const p = byId.get(id)!;
  // opened from the archive, the arrows walk every frame; from anywhere else, only the featured photos
  const [list, setList] = useState(all || !p.featured ? frames : photos);
  if (!p.featured && list !== frames) setList(frames);
  const i = list.indexOf(p);
  const [points, setPoints] = usePref("focus-points", false);
  const [readout, setReadout] = usePref("readout", true);
  const go = (step: number) => onGo(list[(i + step + list.length) % list.length].id);

  useEffect(() => {
    const el = ref.current!;
    const back = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    el.focus();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      el.close();
      back?.focus?.({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    document.title = `${p.title} | Viraj Shah Photography`;
    for (const step of [1, -1]) {
      const n = list[(i + step + list.length) % list.length];
      const im = new Image();
      im.sizes = "100vw";
      im.srcset = srcSet(n);
    }
    return () => {
      document.title = "Viraj Shah Photography";
    };
  }, [i, p, list]);

  return (
    <dialog
      ref={ref}
      className="box"
      tabIndex={-1}
      aria-label={p.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div
        className="box-photo"
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onPointerDown={(e) => (start.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null)}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s || e.pointerType === "mouse") return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - s.y)) go(dx < 0 ? 1 : -1);
        }}
      >
        <img key={p.id} src={src(p, "l")} srcSet={srcSet(p)} sizes="100vw" width={p.w} height={p.h} alt={p.title} draggable={false} style={{ backgroundColor: p.palette[0] }} />
        {points && <FocusScreen key={`af${p.id}`} p={p} />}
      </div>
      <div className="box-bar">
        <div className="box-text">
          <h2>{p.title}</h2>
          <p>{day(p.at)}, {time(p.at)}</p>
          <p>{[...settings(p), p.lens].filter(Boolean).join("  ")}</p>
        </div>
        <div className="box-checks">
          <label><input type="checkbox" checked={points} onChange={(e) => setPoints(e.target.checked)} />Focus points on photo</label>
          <label><input type="checkbox" checked={readout} onChange={(e) => setReadout(e.target.checked)} />Viewfinder display</label>
        </div>
        <div className="swatches" aria-hidden="true">{p.palette.map((c) => <i key={c} style={{ background: c }} />)}</div>
        <div className="box-nav">
          <span>{(i + 1).toLocaleString("en-US")} / {list.length.toLocaleString("en-US")}</span>
          <button onClick={() => go(-1)}>Previous</button>
          <button onClick={() => go(1)}>Next</button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
      {readout && <Viewfinder p={p} />}
    </dialog>
  );
}
