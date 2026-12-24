import { useEffect, useRef } from "react";
import { createLens, TELE, toMm, TURN, WIDE } from "./lensArt";

const HOLD = 700; // long enough for the photos to clear
const SWEEP = 6000;

type Props = { w: number; h: number; radius: number; still: boolean; turn: number; onReach: (mm: number) => void };

/** The distance window and zoom ring of a lens. The ring turns from 17 to 600 mm, then can be turned by hand. */
export default function Lens({ w, h, radius, still, turn, onReach }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const read = useRef<HTMLElement>(null);
  const reach = useRef(onReach);
  reach.current = onReach;
  const st = useRef({ s: 0, focus: 0, sweep: true, drag: false, x: 0, wake: () => {} });

  useEffect(() => {
    st.current.s = still ? 1 : 0;
    st.current.sweep = !still;
  }, [turn, still]);

  useEffect(() => {
    const cv = canvas.current!;
    const k = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    const lens = createLens(cv);
    const v = st.current;
    if (!lens) {
      reach.current(TELE);
      return;
    }
    let raf = 0;
    let t0 = 0;
    let before = 0;
    let last = "";
    const frame = (t: number) => {
      raf = 0;
      t0 ||= t;
      const dt = Math.min(100, t - (before || t));
      before = t;
      if (v.sweep) {
        const p = Math.min(1, Math.max(0, (t - t0 - HOLD) / SWEEP));
        v.s = p * p * (3 - 2 * p) * 0.6 + p * 0.4;
        if (p === 1) v.sweep = false;
      }
      // the focus motor hunts after each move, then settles; longer lenses, farther subjects
      const aim = v.s;
      const pull = Math.sin(v.s * 17) * 0.16 * (1 - v.s) * (v.s > 0 ? 1 : 0);
      v.focus += (aim + pull - v.focus) * (still ? 1 : 1 - Math.exp(-dt / 140));
      const mm = Math.round(toMm(v.s));
      const key = `${v.s.toFixed(4)} ${v.focus.toFixed(3)}`;
      if (key !== last || Math.abs(aim + pull - v.focus) > 0.002) {
        last = key;
        lens.draw(v.s, v.focus, radius * k);
        read.current!.textContent = String(mm);
        range.current!.value = String(v.s);
        range.current!.setAttribute("aria-valuetext", `${mm} mm`);
        reach.current(mm);
        raf = requestAnimationFrame(frame);
      } else if (v.sweep || v.drag) raf = requestAnimationFrame(frame);
    };
    v.wake = () => {
      if (raf) return;
      before = 0;
      raf = requestAnimationFrame(frame);
    };
    // the ring waits until it is on screen
    const io = new IntersectionObserver((seen) => {
      if (!seen[seen.length - 1].isIntersecting) return;
      io.disconnect();
      v.wake();
    });
    io.observe(cv);
    document.fonts.load('500 40px "HNLT"').then(() => {
      lens.letter();
      last = "";
      if (t0) v.wake();
    });
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      v.wake = () => {};
    };
  }, [w, h, radius, still, turn]);

  const set = (s: number) => {
    st.current.sweep = false;
    st.current.s = Math.min(1, Math.max(0, s));
    st.current.wake();
  };

  return (
    <div
      className="lens"
      onPointerDown={(e) => {
        if (e.button) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current.drag = true;
        st.current.x = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!st.current.drag) return;
        e.stopPropagation();
        const dx = e.clientX - st.current.x;
        st.current.x = e.clientX;
        if (dx) set(st.current.s - dx / (radius * TURN));
      }}
      onPointerUp={() => (st.current.drag = false)}
      onPointerCancel={() => (st.current.drag = false)}
      onClick={(e) => e.stopPropagation()} // letting go over a photo must not open it
    >
      <input
        ref={range}
        type="range"
        min={0}
        max={1}
        step={0.01}
        defaultValue={0}
        aria-label="Focal length"
        onChange={(e) => set(+e.target.value)}
      />
      <canvas ref={canvas} style={{ width: w, height: h }} aria-hidden="true" />
      <p className="lens-mm" aria-hidden="true"><b ref={read}>{WIDE}</b> mm</p>
    </div>
  );
}
