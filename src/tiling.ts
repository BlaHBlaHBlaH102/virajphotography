import type { Photo } from "./photos";

/** Photos tiled edge to edge without cropping: blocks down the page, columns across a block, rows down a column. */
export type Tile = { p: Photo; w: number; h: number };
export type Block = { cols: Tile[][][]; mixed: boolean };
type Options = {
  width: number;
  gap: number;
  /** Heights to aim for: a plain row, and a block built around one large photo (0 for none). */
  row: number | number[];
  block: number;
  /** Room each photo in a mixed block needs under it for its caption. */
  caption?: number;
  /** Most photos in a row, narrowest tile in a mixed block, and tallest a plain row may grow to. */
  most: number;
  narrow: number;
  tallest?: number;
  /** Photos that make better large ones. */
  star?: (p: Photo) => boolean;
};

const off = (v: number, target: number) => Math.log(v / target) ** 2;

/** Cuts a list in two where the halves come out closest in length. */
function halve(items: Photo[]) {
  const total = items.reduce((n, p) => n + p.ar, 0);
  let sum = 0;
  for (let i = 0; i < items.length - 1; i++) {
    sum += items[i].ar;
    if (sum + items[i + 1].ar / 2 >= total / 2) return [items.slice(0, i + 1), items.slice(i + 1)];
  }
  return [items.slice(0, -1), items.slice(-1)];
}

/** Sizes the columns so they share one height and fill the width together. */
function fit(cols: Photo[][][], { width, gap, caption = 0 }: Options) {
  // a column's width is a straight line in the block's height: w = a * height + b
  const lines = cols.map((rows) => {
    let inverse = 0;
    let fixed = rows.length * caption + (rows.length - 1) * gap;
    for (const r of rows) {
      const s = r.reduce((n, p) => n + p.ar, 0);
      inverse += 1 / s;
      fixed -= (gap * (r.length - 1)) / s;
    }
    return { a: 1 / inverse, b: -fixed / inverse };
  });
  const room = width - gap * (cols.length - 1) - lines.reduce((n, l) => n + l.b, 0);
  const height = room / lines.reduce((n, l) => n + l.a, 0);
  const tiles = cols.map((rows, i) => {
    const w = lines[i].a * height + lines[i].b;
    return rows.map((r) => {
      const h = (w - gap * (r.length - 1)) / r.reduce((n, p) => n + p.ar, 0);
      return r.map((p) => ({ p, w: h * p.ar, h }));
    });
  });
  return { tiles, height };
}

/** Finds the run of rows and blocks, in order, that sits closest to the sizes asked for without repeating itself. */
export function tile(items: Photo[], o: Options): Block[] {
  if (!o.width || !items.length) return [];
  const targets = [o.row].flat();
  // the shape of the last block is part of the state, so that neighbours differ
  const shapes = ["row", "left", "right", "middle"] as const;
  type Step = { cost: number; from: number; was: number; line: number; block?: Block };
  const best: Step[][] = Array.from({ length: items.length + 1 }, () => shapes.map(() => ({ cost: Infinity, from: 0, was: 0, line: 0 })));
  best[0][0] = { cost: 0, from: 0, was: 0, line: 0 };

  const offer = (start: number, end: number, shape: number, price: (line: number) => number, make: () => Block) => {
    best[start].forEach((prev, was) => {
      if (prev.cost === Infinity) return;
      const again = start && was === shape ? (shape ? 1.2 : targets.length > 1 ? 0 : 0.25) : 0;
      const cost = prev.cost + price(prev.line) + again;
      if (cost < best[end][shape].cost) best[end][shape] = { cost, from: start, was, line: prev.line + 1, block: make() };
    });
  };

  for (let start = 0; start < items.length; start++) {
    if (best[start].every((b) => b.cost === Infinity)) continue;
    for (let n = 1; n <= o.most * 2 + 1 && start + n <= items.length; n++) {
      const run = items.slice(start, start + n);
      if (n <= o.most) {
        const ar = run.reduce((s, p) => s + p.ar, 0);
        const full = (o.width - o.gap * (n - 1)) / ar;
        const h = Math.min(full, o.tallest ?? Infinity);
        // only the last row may stop short of the edge
        if (h === full || start + n === items.length) {
          offer(start, start + n, 0, (line) => off(h, targets[line % targets.length]) * 2 + (targets.length > 1 ? 0 : 0.12), () => ({ cols: run.map((p) => [[{ p, w: h * p.ar, h }]]), mixed: false }));
        }
      }
      if (!o.block || n < 3) continue;
      const total = run.reduce((s, p) => s + p.ar, 0);
      const stars = run.filter((p) => o.star?.(p));
      const bigs = stars.length ? stars : n < 8 ? run : [run[0], run[n >> 1], run[n - 1]];
      bigs.forEach((big) => {
        // the large photo spans two rows of small ones; skip runs that could never come out near the right height
        const guess = (o.block * (big.ar + (total - big.ar) / 4)) / o.width;
        if (guess < 0.6 || guess > 1.7) return;
        const i = run.indexOf(big);
        const rest = run.filter((p) => p !== big);
        const plans: [number, Photo[][][]][] = [[1, [[[big]], halve(rest)]], [2, [halve(rest), [[big]]]]];
        if (i > 1 && n - i > 2) plans.push([3, [halve(run.slice(0, i)), [[big]], halve(run.slice(i + 1))]]);
        for (const [shape, cols] of plans) {
          const { tiles, height } = fit(cols, o);
          const all = tiles.flat(2);
          if (all.some((t) => !(t.w >= (t.p === big ? o.narrow * 1.5 : o.narrow)))) continue;
          const small = tiles.flat().filter((r) => r[0].p !== big).map((r) => r[0].h);
          const mean = small.reduce((a, b) => a + b) / small.length;
          const uneven = small.reduce((s, h) => s + off(h, mean), 0);
          const price = off(height, o.block) * 2 + uneven * 0.8 + (o.star && !o.star(big) ? 0.35 : 0) + (big.ar < 1 ? 0.05 : 0);
          offer(start, start + n, shape, () => price, () => ({ cols: tiles, mixed: true }));
        }
      });
    }
  }

  const out: Block[] = [];
  let end = items.length;
  let shape = best[end].reduce((m, b, i, all) => (b.cost < all[m].cost ? i : m), 0);
  while (end > 0) {
    const s = best[end][shape];
    out.unshift(s.block!);
    [end, shape] = [s.from, s.was];
  }
  return out;
}
