import { useEffect, useRef, useState } from "react";
import { createIris, glowOf } from "./iris";
import Wordmark from "./Wordmark";
import { useReducedMotion } from "../hooks";
import { byId, day, settings, src, srcSet, time } from "../photos";

const cover = byId.get("8879")!;
const EYE = { x: 0.49, y: 0.45 }; // the part of the photo behind the opening: the roadway under the tower
const REST = 0.35; // how far down the photo the frame settles, from 0 at its top to 1 at its foot
const DETAIL = 0.15; // half the width of the sharp patch there, from scripts/hero-detail.py
const GLOW = glowOf(cover.palette);

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export default function Hero({ onOpen }: { onOpen: (id: string) => void }) {
  const calm = useReducedMotion();
  const [plain, setPlain] = useState(false); // no WebGL, so just the photo
  const still = calm || plain;
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const detail = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = root.current!;
    const cv = canvas.current!;
    const im = image.current!;
    const fine = detail.current;
    let iris = still ? null : createIris(cv, GLOW);
    if (!iris) {
      if (!still) setPlain(true);
      im.removeAttribute("style");
      el.style.setProperty("--open", "1");
      el.classList.add("opened");
      return;
    }
    const stick = cv.parentElement!;
    let raf = 0;
    let w = 0;
    let h = 0;
    let intro = 0;
    const t0 = performance.now();

    const draw = () => {
      raf = 0;
      intro = clamp((performance.now() - t0 - 150) / 1100);
      const p = clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - h));
      const open = smooth(clamp(p / 0.72));
      const phone = w < 760;
      const cx = w * (phone ? 0.5 : 0.75);
      const cy = h * (phone ? 0.34 : 0.43);
      const start = Math.min(w, h) * (phone ? 0.31 : 0.27) * (1 - Math.pow(1 - intro, 3));
      const r = start + Math.pow(open, 2.2) * Math.hypot(w, h) * 1.15;

      // photo: starts pushed in with the eye behind the opening, ends as a plain cover fit,
      // and never lets its own edge show inside the opening on the way
      const fullW = Math.max(w, h * cover.ar);
      const fullH = fullW / cover.ar;
      const ph = fullH * mix(phone ? 1.1 : 1.3, 1, open);
      const pw = ph * cover.ar;
      const endX = Math.min(0, Math.max(w - fullW, w * 0.5 - EYE.x * fullW));
      const x = Math.max(w - pw, Math.min(mix(cx - EYE.x * pw, endX, open), Math.max(0, cx - r)));
      const y = Math.max(h - ph, Math.min(mix(cy - EYE.y * ph, (h - fullH) * REST, open), Math.max(0, cy - r)));
      im.style.cssText = `width:${pw}px;height:${ph}px;transform:translate3d(${x}px,${y}px,0)`;
      const side = 2 * DETAIL * pw;
      if (fine) fine.style.cssText = `width:${side}px;height:${side}px;transform:translate3d(${x + EYE.x * pw - side / 2}px,${y + EYE.y * ph - side / 2}px,0)`;

      iris!({
        cx, cy, r,
        turn: -0.62 + intro * 0.5 + open * 1.1,
        depth: Math.sqrt(1 - open),
        sun: intro * (1 - smooth(clamp((p - 0.3) / 0.3))),
      }, cv.width / w);
      el.style.setProperty("--open", String(clamp((p - 0.55) / 0.2)));
      el.style.setProperty("--top", String(clamp((p - 0.24) / 0.12)));
      el.style.setProperty("--name", String(1 - clamp((p - 0.12) / 0.3)));
      el.classList.toggle("opened", p > 0.56);
      if (intro < 1) queue();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const resize = () => {
      w = stick.clientWidth;
      h = stick.clientHeight;
      // full sharpness on ordinary screens, a little less on huge ones so it stays smooth
      const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(6e6 / Math.max(1, w * h)));
      cv.width = w * dpr;
      cv.height = h * dpr;
      // resizing wipes the canvas, so redraw now: waiting a frame would flash the bare photo
      cancelAnimationFrame(raf);
      draw();
    };
    // browsers may drop the graphics context of a tab left in the background
    const lost = (e: Event) => e.preventDefault();
    const restored = () => {
      iris = createIris(cv, GLOW) ?? iris;
      draw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stick);
    window.addEventListener("scroll", queue, { passive: true });
    cv.addEventListener("webglcontextlost", lost);
    cv.addEventListener("webglcontextrestored", restored);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", queue);
      cv.removeEventListener("webglcontextlost", lost);
      cv.removeEventListener("webglcontextrestored", restored);
    };
  }, [still]);

  return (
    <section className={`hero ${still ? "hero-still" : ""}`} id="top" ref={root}>
      <div className="hero-stick">
        <img ref={image} src={src(cover, "l")} srcSet={srcSet(cover)} sizes="120vw" alt="The Golden Gate Bridge seen straight down its roadway, with traffic running under the tower" fetchPriority="high" />
        {!still && <img ref={detail} className="hero-detail" src="/photos/hero-detail.webp" alt="" />}
        <canvas ref={canvas} aria-hidden="true" />
        <div className="hero-name">
          <h1><Wordmark /></h1>
        </div>
        <button className="hero-cap" onClick={() => onOpen(cover.id)}>
          <b>{cover.title}</b>
          <span>{day(cover.at)}, {time(cover.at)}</span>
          <span>{settings(cover).join("  ")}</span>
        </button>
        <span className="hero-cue" aria-hidden="true">Scroll to open</span>
      </div>
    </section>
  );
}
