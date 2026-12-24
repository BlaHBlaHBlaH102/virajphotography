/** The iris of the opening scene: nine curved blades of satin black metal, lit by the photo behind them. */
const BLADES = 9;
const STEP = (2 * Math.PI) / BLADES;
const BOW = 1.5; // how curved a blade's edge is, as a radius relative to the opening

type G = CanvasRenderingContext2D;
type RGB = readonly [number, number, number];
export type Iris = { w: number; h: number; cx: number; cy: number; r: number; turn: number; glow: RGB };

/** The brightest, most colorful tone in a photo, at full strength, for the light it throws on the blades. */
export function glowOf(palette: string[]): RGB {
  const best = palette
    .map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
    .sort((a, b) => 2 * Math.max(...b) - Math.min(...b) - 2 * Math.max(...a) + Math.min(...a))[0];
  const k = 255 / Math.max(...best);
  return [best[0] * k, best[1] * k, best[2] * k];
}

let grain: HTMLCanvasElement | null = null;
/** Blasted metal with a faint brushing along the blade. Made once, tiled over every blade. */
function metal() {
  if (grain) return grain;
  const n = 512;
  grain = document.createElement("canvas");
  grain.width = grain.height = n;
  const g = grain.getContext("2d")!;
  // the same numbers every time, so the blades do not change between visits
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const px = g.createImageData(n, n);
  const line = Array.from({ length: n }, rand);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = (rand() - 0.5) * 0.62 + (line[y] - 0.5) * 0.38;
      const i = (y * n + x) * 4;
      px.data[i] = px.data[i + 1] = px.data[i + 2] = v > 0 ? 255 : 0;
      px.data[i + 3] = Math.abs(v) * (v > 0 ? 46 : 120);
    }
  }
  g.putImageData(px, 0, 0);
  g.lineCap = "round";
  for (let i = 0; i < 70; i++) {
    const x = rand() * n;
    const y = rand() * n;
    const long = 20 + rand() * 150;
    g.strokeStyle = `rgba(255,255,255,${0.02 + rand() * 0.06})`;
    g.lineWidth = 0.4 + rand() * 0.7;
    // drawn again one tile over, so scratches carry across the seam
    for (const dx of [0, -n]) {
      g.beginPath();
      g.moveTo(x + dx, y);
      g.lineTo(x + dx + long, y + (rand() - 0.5) * 7);
      g.stroke();
    }
  }
  return grain;
}

/**
 * The cutting edge of blade i: an arc along one side of the opening that carries on past the corner,
 * then runs straight off the screen. `from` 1 starts it at the second corner.
 */
function edge(g: G, { cx, cy, r, turn }: Iris, i: number, far: number, from: 0 | 1, back = false) {
  const R = r * BOW;
  const half = Math.asin(Math.sin(STEP / 2) / BOW); // half the arc between two corners
  const mid = turn + (i + 0.5) * STEP;
  const off = r * Math.cos(STEP / 2) - R * Math.cos(half);
  const ox = cx + off * Math.cos(mid);
  const oy = cy + off * Math.sin(mid);
  const start = mid + (from ? half : -half);
  const end = mid + half * 3.4;
  const ex = ox + R * Math.cos(end);
  const ey = oy + R * Math.sin(end);
  const tx = ex - Math.sin(end) * far;
  const ty = ey + Math.cos(end) * far;
  if (back) {
    g.lineTo(tx, ty);
    g.lineTo(ex, ey);
    g.arc(ox, oy, R, end, start, true);
  } else {
    g.arc(ox, oy, R, start, end);
    g.lineTo(tx, ty);
  }
}

const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

export function drawIris(g: G, iris: Iris) {
  const { w, h, cx, cy, r, turn, glow } = iris;
  g.clearRect(0, 0, w, h);
  const far = Math.hypot(w, h) * 1.2;
  if (r * Math.cos(STEP / 2) > far) return;
  const unit = Math.min(w, h);
  const pattern = g.createPattern(metal(), "repeat")!;

  for (let i = 0; i < BLADES; i++) {
    // what shows of a blade lies between its own edge and the edge of the blade on top of it
    g.save();
    g.beginPath();
    edge(g, iris, i + 1, far, 0);
    edge(g, iris, i, far, 1, true);
    g.closePath();

    const a = turn + (i + 1.5) * STEP; // which way the blade faces out from the center
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const ex = cx + nx * r * 0.94;
    const ey = cy + ny * r * 0.94;
    // light from the upper left, so each blade catches it differently as the ring turns
    const lit = Math.pow(0.5 + 0.5 * Math.cos(a + STEP + Math.PI * 0.75), 1.5);
    const tone = 13 + lit * 25;
    const body = g.createLinearGradient(ex, ey, ex + nx * unit * 0.62, ey + ny * unit * 0.62);
    body.addColorStop(0, `rgb(${tone + 9},${tone + 9},${tone + 10})`);
    body.addColorStop(0.3, `rgb(${tone},${tone},${tone + 1.5})`);
    body.addColorStop(1, `rgb(${tone * 0.5},${tone * 0.5},${tone * 0.54})`);
    g.fillStyle = body;
    g.fill();
    g.strokeStyle = body; // closes the hairline between neighbours
    g.lineWidth = 1;
    g.stroke();
    g.clip();

    // a satin sheen lying across the blade, then the grain, both turning with it
    const along = a + Math.PI / 2;
    const sx = ex + Math.cos(along) * unit * (0.12 + lit * 0.2) + nx * unit * 0.2;
    const sy = ey + Math.sin(along) * unit * (0.12 + lit * 0.2) + ny * unit * 0.2;
    const sheen = g.createRadialGradient(sx, sy, 0, sx, sy, unit * 0.42);
    sheen.addColorStop(0, `rgba(205,212,225,${0.03 + lit * 0.12})`);
    sheen.addColorStop(1, "rgba(205,212,225,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(ex, ey);
    g.rotate(along);
    g.scale(0.8, 0.8);
    g.fillStyle = pattern;
    g.fillRect(-far * 1.25, -far * 1.25, far * 2.5, far * 2.5);
    g.restore();

    // rub marks left by the blade above sliding back and forth
    for (const [k, alpha] of [[0.045, 0.05], [0.06, 0.03], [0.1, 0.035], [0.17, 0.02]]) {
      g.beginPath();
      edge(g, { ...iris, r: r + unit * k * 1.3 }, i, far, 0);
      g.strokeStyle = `rgba(225,230,240,${alpha * (0.5 + lit)})`;
      g.lineWidth = 0.8 + k * 14;
      g.stroke();
    }

    // the shadow the blade above throws on this one
    for (const [width, alpha] of [[60, 0.07], [38, 0.1], [21, 0.14], [10, 0.2], [4, 0.34]]) {
      g.beginPath();
      edge(g, iris, i, far, 0);
      g.strokeStyle = `rgba(0,0,0,${alpha})`;
      g.lineWidth = (width * unit) / 800;
      g.stroke();
    }
    g.restore();
  }

  // the ground edge of each blade: a dark bevel with a fine bright line that fades along its length
  for (let i = 0; i < BLADES; i++) {
    const a = turn + (i + 0.5) * STEP;
    const lit = Math.pow(0.5 + 0.5 * Math.cos(a + Math.PI * 0.75), 1.5);
    const x = cx + r * Math.cos(turn + i * STEP);
    const y = cy + r * Math.sin(turn + i * STEP);
    const shine = g.createRadialGradient(x, y, 0, x, y, unit * 1.1);
    shine.addColorStop(0, `rgba(236,238,244,${0.34 + lit * 0.4})`);
    shine.addColorStop(0.45, `rgba(236,238,244,${0.13 + lit * 0.24})`);
    shine.addColorStop(1, "rgba(236,238,244,.05)");
    g.beginPath();
    edge(g, iris, i, far, 0);
    g.strokeStyle = shine;
    g.lineWidth = 1.1;
    g.stroke();
  }

  // from here on only what is already metal gets lit
  g.save();
  g.globalCompositeOperation = "source-atop";
  // light from the photo spilling over the edges of the opening
  const spill = g.createRadialGradient(cx, cy, r * 0.9, cx, cy, r + unit * 0.3);
  spill.addColorStop(0, rgba(glow, 0.3));
  spill.addColorStop(0.16, rgba(glow, 0.13));
  spill.addColorStop(0.5, rgba(glow, 0.035));
  spill.addColorStop(1, rgba(glow, 0));
  g.fillStyle = spill;
  g.fillRect(0, 0, w, h);
  // and leaking through the gap where one blade lifts off the next
  for (let i = 0; i < BLADES; i++) {
    const x = cx + r * Math.cos(turn + (i + 1) * STEP);
    const y = cy + r * Math.sin(turn + (i + 1) * STEP);
    const reach = unit * (0.17 + 0.09 * Math.sin(i * 2.4 + 1));
    for (const [width, alpha] of [[9, 0.1], [4, 0.2], [1.5, 0.85]]) {
      const leak = g.createRadialGradient(x, y, 0, x, y, reach);
      leak.addColorStop(0, rgba(glow, alpha));
      leak.addColorStop(0.35, rgba(glow, alpha * 0.4));
      leak.addColorStop(1, rgba(glow, 0));
      g.beginPath();
      edge(g, iris, i, far, 1);
      g.strokeStyle = leak;
      g.lineWidth = width;
      g.stroke();
    }
  }
  // stray light from outside the frame, as when the back of a camera is not quite shut
  g.globalCompositeOperation = "source-atop";
  const bx = w * 1.04;
  const by = h * (0.98 - turn * 0.06);
  const stray = g.createRadialGradient(bx, by, 0, bx, by, unit * 0.85);
  stray.addColorStop(0, "rgba(255,150,60,.34)");
  stray.addColorStop(0.28, "rgba(240,70,28,.17)");
  stray.addColorStop(0.62, "rgba(150,20,30,.06)");
  stray.addColorStop(1, "rgba(120,10,30,0)");
  g.fillStyle = stray;
  g.fillRect(0, 0, w, h);
  g.restore();

  // the blades stand a little in front of the photo and shade its rim
  g.save();
  g.globalCompositeOperation = "destination-over";
  const rim = g.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.04);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(0,0,0,.5)");
  g.fillStyle = rim;
  g.fillRect(0, 0, w, h);
  g.restore();
}
