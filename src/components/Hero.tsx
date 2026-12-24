import { useEffect, useRef } from "react";
import { drawIris, glowOf } from "./iris";
import Wordmark from "./Wordmark";
import { useReducedMotion } from "../hooks";
import { byId, day, settings, src, srcSet, time } from "../photos";

const lion = byId.get("5349")!;
const EYE = { x: 0.375, y: 0.15 }; // where the lion's eye sits in the frame
const DETAIL = 0.15; // half the width of the sharp patch around the eye, from scripts/hero-detail.py
const GLOW = glowOf(lion.palette);

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export default function Hero({ onOpen }: { onOpen: (id: string) => void }) {
  const still = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const detail = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = root.current!;
    const cv = canvas.current!;
    const im = image.current!;
    const fine = detail.current;
    const g = cv.getContext("2d");
    if (still || !g) {
      cv.width = 0;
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
      const fullW = Math.max(w, h * lion.ar);
      const fullH = fullW / lion.ar;
      const ph = fullH * mix(phone ? 1.15 : 1.6, 1, open);
      const pw = ph * lion.ar;
      const endX = Math.min(0, Math.max(w - fullW, w * 0.5 - EYE.x * fullW));
      const x = Math.max(w - pw, Math.min(mix(cx - EYE.x * pw, endX, open), Math.max(0, cx - r)));
      const y = Math.max(h - ph, Math.min(mix(cy - EYE.y * ph, (h - fullH) * 0.2, open), Math.max(0, cy - r)));
      im.style.cssText = `width:${pw}px;height:${ph}px;transform:translate3d(${x}px,${y}px,0)`;
      const side = 2 * DETAIL * pw;
      if (fine) fine.style.cssText = `width:${side}px;height:${side}px;transform:translate3d(${x + EYE.x * pw - side / 2}px,${y + EYE.y * ph - side / 2}px,0)`;

      const dpr = Math.min(2, devicePixelRatio || 1);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawIris(g, { w, h, cx, cy, r, turn: -0.9 + intro * 0.5 + open * 0.9, glow: GLOW });
      el.style.setProperty("--open", String(clamp((p - 0.55) / 0.2)));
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
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = w * dpr;
      cv.height = h * dpr;
      // resizing wipes the canvas, so redraw now: waiting a frame would flash the bare photo
      cancelAnimationFrame(raf);
      draw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stick);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", queue);
    };
  }, [still]);

  return (
    <section className={`hero ${still ? "hero-still" : ""}`} id="top" ref={root}>
      <div className="hero-stick">
        <img ref={image} src={src(lion, "l")} srcSet={srcSet(lion)} sizes="120vw" alt="A male lion lying in dry grass, looking past the camera" fetchPriority="high" />
        {!still && <img ref={detail} className="hero-detail" src="/photos/hero-detail.webp" alt="" />}
        <canvas ref={canvas} aria-hidden="true" />
        <div className="hero-name">
          <h1><Wordmark /></h1>
        </div>
        <button className="hero-cap" onClick={() => onOpen(lion.id)}>
          <b>{lion.title}</b>
          <span>{day(lion.at)}, {time(lion.at)}</span>
          <span>{settings(lion).join("  ")}</span>
        </button>
        <span className="hero-cue" aria-hidden="true">Scroll to open</span>
      </div>
    </section>
  );
}
