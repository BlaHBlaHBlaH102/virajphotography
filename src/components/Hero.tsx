import { useEffect, useRef } from "react";
import Wordmark from "./Wordmark";
import { useReducedMotion } from "../hooks";
import { byId, day, settings, src, srcSet, time } from "../photos";

const lion = byId.get("5349")!;
const EYE = { x: 0.375, y: 0.15 }; // where the lion's eye sits in the frame
const BLADES = 9;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Nine overlapping blades around a polygon opening of radius r. */
function drawIris(g: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, r: number, turn: number) {
  g.clearRect(0, 0, w, h);
  const far = Math.hypot(w, h) * 1.2;
  if (r * Math.cos(Math.PI / BLADES) > far) return;
  const at = (i: number) => {
    const a = turn + (i * 2 * Math.PI) / BLADES;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  const dir = (i: number) => turn + ((i + 0.5) * 2 * Math.PI) / BLADES + Math.PI / 2;
  for (let i = 0; i < BLADES; i++) {
    const [x, y] = at(i + 1);
    const a = dir(i);
    const b = dir(i + 1);
    const m = (a + b) / 2;
    // light from the upper left, so each blade catches it differently as the ring turns
    const lit = 0.5 + 0.5 * Math.cos(m + Math.PI * 0.75);
    const tone = 15 + lit * 24;
    const nx = Math.cos(b - Math.PI / 2);
    const ny = Math.sin(b - Math.PI / 2);
    const depth = Math.max(90, Math.min(w, h) * 0.4);
    const grad = g.createLinearGradient(x, y, x + nx * depth, y + ny * depth);
    grad.addColorStop(0, `rgb(${tone + 16},${tone + 15},${tone + 15})`);
    grad.addColorStop(0.12, `rgb(${tone + 3},${tone + 3},${tone + 4})`);
    grad.addColorStop(1, `rgb(${tone * 0.55},${tone * 0.55},${tone * 0.58})`);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    g.lineTo(x + Math.cos(b) * far, y + Math.sin(b) * far);
    g.closePath();
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = grad; // closes the hairline between neighbours
    g.lineWidth = 1;
    g.stroke();
  }
  for (let i = 0; i < BLADES; i++) {
    const [x, y] = at(i);
    const a = dir(i);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    g.strokeStyle = "rgba(255,255,255,.17)";
    g.lineWidth = 1.2;
    g.stroke();
  }
}

export default function Hero({ onOpen }: { onOpen: (id: string) => void }) {
  const still = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = root.current!;
    const cv = canvas.current!;
    const im = image.current!;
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

      const dpr = Math.min(2, devicePixelRatio || 1);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawIris(g, w, h, cx, cy, r, -0.9 + intro * 0.5 + open * 0.9);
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
