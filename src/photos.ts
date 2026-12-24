import captions from "./data/captions.json";
import rows from "./data/frames.json";
import manifest from "./data/photos.json";
import shoots from "./data/shoots.json";

export type SetId = "birds" | "moon" | "serengeti" | "ngorongoro" | "tarangire" | "bridge" | "coast" | "yosemite" | "city";

export type Photo = {
  id: string;
  title: string;
  set: SetId;
  w: number;
  h: number;
  ar: number;
  /** Local capture time, held in the UTC fields of the Date. */
  at: Date;
  palette: string[];
  hue: number;
  chroma: number;
  light: number;
  mm?: number;
  f?: number;
  shutter?: string;
  iso?: number;
  lens?: string;
  /** Exposure compensation, in thirds of a stop. */
  ev?: number;
  flash?: number;
  camera?: string;
  /** In a chapter and the rearranging field, not only in the full archive. */
  featured: boolean;
};

type Raw = Omit<Photo, "title" | "set" | "ar" | "at" | "featured"> & { t: string };
const words = captions as Record<string, { set: string; title: string }>;

/** Every photo on the site, oldest first. */
export const photos: Photo[] = (manifest as Raw[]).map(({ t, ...p }) => ({
  ...p,
  title: words[p.id].title,
  set: words[p.id].set as SetId,
  ar: p.w / p.h,
  at: new Date(`${t}Z`),
  featured: true,
}));

const shootOf = (id: string) => shoots.find((s) => +id >= s.from && +id <= s.to)!.id as SetId;
type Row = [id: string, t: string, w: number, h: number, color: string, mm: number, f: number, shutter: string, iso: number, lens: string, hue: number, chroma: number, light: number, ev: number, flash: number];

/** The frames outside the chapters, in the order of the tiles in sheet.webp. */
export const archive: Photo[] = (rows as unknown as Row[]).map(([id, t, w, h, color, mm, f, shutter, iso, lens, hue, chroma, light, ev, flash]) => ({
  id, w, h, mm, f, shutter, iso, lens, hue, chroma, light, ev, flash,
  title: `Frame ${id}`,
  set: shootOf(id),
  ar: w / h,
  at: new Date(`${t}Z`),
  palette: [color],
  featured: false,
}));

/** Every frame, featured or not, oldest first. */
export const frames: Photo[] = [...photos, ...archive].sort((a, b) => +a.at - +b.at || a.id.localeCompare(b.id));
export const byId = new Map(frames.map((p) => [p.id, p]));

export const src = (p: Photo, size: "s" | "m" | "l") => `/photos/${p.id}-${size}.webp`;
const longEdge = (p: Photo, max: number) => Math.round(Math.min(max, Math.max(p.w, p.h)) * Math.min(1, p.ar));
export const srcSet = (p: Photo) =>
  !p.featured ? `${src(p, "l")} ${longEdge(p, 1400)}w` : `${src(p, "m")} ${longEdge(p, 1000)}w, ${src(p, "l")} ${longEdge(p, 2200)}w`;

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o });
const DAY = fmt({ month: "long", day: "numeric", year: "numeric" });
const SHORT = fmt({ month: "short", day: "numeric" });
const TIME = fmt({ hour: "numeric", minute: "2-digit" });
export const day = (d: Date) => DAY.format(d);
export const shortDay = (d: Date) => SHORT.format(d);
export const time = (d: Date) => TIME.format(d).toLowerCase();
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export const settings = (p: Photo) =>
  [p.mm && `${p.mm} mm`, p.f && `f/${p.f}`, p.shutter && `${p.shutter} s`, p.iso && `ISO ${p.iso}`].filter(Boolean) as string[];

const TRIPS: Record<SetId, string> = {
  birds: "Birds", moon: "The moon",
  serengeti: "Tanzania", ngorongoro: "Tanzania", tarangire: "Tanzania",
  bridge: "California", coast: "California", yosemite: "California", city: "California",
};
export function hourOf(d: Date) {
  return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
}

/** Every frame, grouped by the day it was taken. */
export type DayRow = { key: string; date: Date; trip: string; items: Photo[] };
export const days: DayRow[] = (() => {
  const map = new Map<string, DayRow>();
  for (const p of frames) {
    const key = dayKey(p.at);
    if (!map.has(key)) map.set(key, { key, date: p.at, trip: TRIPS[p.set], items: [] });
    map.get(key)!.items.push(p);
  }
  return [...map.values()];
})();

export type Chapter = { id: SetId; when: string; title: string; note: string; lead: string };
export const chapters: Chapter[] = [
  { id: "birds", when: "April 2025", title: "Birds", note: "Photographing birds is equal parts patience and reward.", lead: "3395" },
  { id: "moon", when: "June 6, 2025", title: "The moon", note: "Two frames, an hour and a half apart, with a jet in the first.", lead: "4345" },
  { id: "serengeti", when: "July 2025, Tanzania", title: "Serengeti", note: "Photographing in the Serengeti felt like stepping into a living documentary.", lead: "5173" },
  { id: "ngorongoro", when: "July 4, 2025, Tanzania", title: "Ngorongoro", note: "Shooting in Ngorongoro Crater was like photographing inside nature’s grand amphitheater.", lead: "5542" },
  { id: "tarangire", when: "July 5, 2025, Tanzania", title: "Tarangire", note: "Every shot felt like uncovering a hidden treasure tucked inside Tanzania’s landscapes.", lead: "5612" },
  { id: "bridge", when: "August 8, 2026, San Francisco", title: "Fog", note: "About an hour at the Golden Gate Bridge.", lead: "7912" },
  { id: "coast", when: "August 11 and 12, 2026, California", title: "The coast", note: "Big Sur, then Santa Cruz.", lead: "8070" },
  { id: "yosemite", when: "August 13 and 14, 2026, California", title: "Yosemite", note: "Granite, water and giant sequoias.", lead: "8475" },
  { id: "city", when: "August 15, 2026, San Francisco", title: "Clear sky", note: "Back in the city, with the fog gone from the bridge.", lead: "8797" },
];
