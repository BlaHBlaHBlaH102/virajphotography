import { useEffect, useRef } from "react";
import { archive } from "../photos";
import { BASE, Spot } from "./Field";

const SHEET = { src: "/photos/sheet.webp", cols: 48, w: 72, h: 48 }; // written by scripts/import-photos.py
const MOVE = 1100;
const N = 4; // x, y, width, opacity

/**
 * The photos outside the chapters, as small tiles on one canvas. There are over a thousand,
 * too many to move smoothly as page elements. They leave when there are no spots for them.
 */
export default function Archive({ spots, w, h, still }: { spots: Map<string, Spot> | null; w: number; h: number; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef<Float32Array | null>(null);
  const goal = useRef<{ from: Float32Array; to: Float32Array; t0: Float64Array } | null>(null);
  const sheet = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d");
    if (!g || !w || (!spots && !now.current)) return;
    const k = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);

    const at = (now.current ??= new Float32Array(archive.length * N).map((_, i) => [w / 2, h / 2, 0, 0][i % N]));
    const { from, to, t0 } = (goal.current ??= { from: at.slice(), to: at.slice(), t0: new Float64Array(archive.length) });
    const start = performance.now();
    archive.forEach((p, i) => {
      const s = spots?.get(p.id);
      const next = s ? [s.x, s.y, BASE * s.s, 1] : [w / 2, h / 2, 0, 0];
      const j = i * N;
      // a photo already on its way keeps going; only a new destination starts a new move
      if (next.every((v, n) => Math.abs(v - to[j + n]) < 0.01)) return;
      from.set(at.subarray(j, j + N), j);
      to.set(next, j);
      t0[i] = start + (i % 24) * 9;
    });

    const draw = () => {
      const img = sheet.current;
      const ready = !!img?.complete && img.naturalWidth > 0;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, w, h);
      archive.forEach((p, i) => {
        const [x, y, tw, a] = at.subarray(i * N, i * N + N);
        if (a < 0.01 || tw < 0.5) return;
        const th = tw / p.ar;
        g.globalAlpha = a;
        if (ready) {
          const sw = Math.min(SHEET.w, SHEET.h * p.ar);
          g.drawImage(img, (i % SHEET.cols) * SHEET.w, Math.floor(i / SHEET.cols) * SHEET.h, Math.floor(sw), Math.floor(sw / p.ar), x - tw / 2, y - th / 2, tw, th);
        } else {
          g.fillStyle = p.palette[0];
          g.fillRect(x - tw / 2, y - th / 2, tw, th);
        }
      });
    };

    let raf = 0;
    const tick = (t: number) => {
      let moving = false;
      for (let i = 0; i < archive.length; i++) {
        const p = still ? 1 : Math.min(1, Math.max(0, (t - t0[i]) / MOVE));
        if (p < 1) moving = true;
        const e = 1 - Math.pow(1 - p, 4);
        for (let j = i * N; j < i * N + N; j++) at[j] = from[j] + (to[j] - from[j]) * e;
      }
      draw();
      if (moving) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    if (!sheet.current) {
      sheet.current = new Image();
      sheet.current.src = SHEET.src;
    }
    sheet.current.addEventListener("load", draw);
    return () => {
      cancelAnimationFrame(raf);
      sheet.current?.removeEventListener("load", draw);
    };
  }, [spots, w, h, still]);

  return <canvas ref={ref} className="archive" aria-hidden="true" />;
}
