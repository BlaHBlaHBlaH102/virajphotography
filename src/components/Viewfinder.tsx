import { useLayoutEffect, useRef, useState } from "react";
import { Photo } from "../photos";

// Laid out like the Canon EOS Rebel T4i's finder. Parts the camera file says nothing about stay unlit.
const POINTS = [[0, 0], [0, -47], [0, 47], [-51, -25], [51, -25], [-51, 25], [51, 25], [-86, 0], [86, 0]];

/** The nine AF points and the metering circle, which flash red as if focusing, then stay over the photo. */
export function FocusScreen({ p }: { p: Photo }) {
  const ref = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState<React.CSSProperties>({ display: "none" });
  useLayoutEffect(() => {
    const img = ref.current!.parentElement!.querySelector("img")!;
    const fit = () => setBox({ left: img.offsetLeft, top: img.offsetTop, width: img.offsetWidth, height: img.offsetHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(img);
    ro.observe(img.parentElement!);
    return () => ro.disconnect();
  }, [p]);
  const tall = p.ar < 1;
  return (
    <svg ref={ref} className="af" style={box} viewBox={tall ? "-100 -150 200 300" : "-150 -100 300 200"} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle r="28" />
      {POINTS.map(([x, y]) => (
        <g key={`${x} ${y}`} transform={tall ? `translate(${y} ${x})` : `translate(${x} ${y})`}>
          <rect x="-4.5" y="-3.5" width="9" height="7" />
          <rect className="dot" x="-.7" y="-.7" width="1.4" height="1.4" />
        </g>
      ))}
    </svg>
  );
}

const Digits = ({ text, blank }: { text: string; blank: string }) => (
  <span className="seg" data-blank={blank}><span>{text}</span></span>
);

export default function Viewfinder({ p }: { p: Photo }) {
  const speed = p.shutter?.replace("1/", "") ?? "";
  const stop = p.f ? (p.f < 10 ? p.f.toFixed(1) : String(p.f)) : "";
  const ev = Math.max(-6, Math.min(6, p.ev ?? 0));
  const on = (v: unknown) => (v ? "on" : undefined);
  const thirds = Math.abs(ev) % 3;
  const words = ev ? `${ev < 0 ? "minus" : "plus"} ${[Math.floor(Math.abs(ev) / 3) || "", thirds ? `${thirds}/3` : ""].filter(Boolean).join(" ")} stop` : "zero";
  const label = p.f ? `Viewfinder: shutter ${p.shutter} second, aperture f/${p.f}, exposure compensation ${words}, ISO ${p.iso}${p.flash ? ", flash fired" : ""}` : "Viewfinder: no settings recorded";
  return (
    <div className="finder" role="img" aria-label={label}>
      <div className="finder-row" aria-hidden="true">
        <svg className="ico" viewBox="0 0 74 24">
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" className="line" />
          <path d="M34 2l-7 11h5l-3 9 9-12h-5l4-8z" className={on(p.flash)} />
          <path d="M45 1l-4 7h3l-2 5 6-7h-3l2-5zM43 15v8M48 15v8M43 19h5" className="fine" />
          <rect x="54" y="4" width="19" height="16" rx="2" />
          <path d="M60 6l-3 5h2l-1 5 4-6h-2l1-4zM65 9h5M67.5 6.5v5M65 16h5" className="hole" />
        </svg>
        <Digits text={speed} blank="8888" />
        <Digits text={stop} blank="8.8" />
        <svg className="scale" viewBox="0 0 130 24">
          {[-2, -1, 1, 2].map((n) => <text key={n} x={65 + n * 27} y="10" className="on">{Math.abs(n)}</text>)}
          <path d="M-3 6.5h5M126 6.5h6M129 3.5v6" className="fine on" />
          <path d="M61 3h8l-4 7z" className="on" />
          {Array.from({ length: 13 }, (_, i) => i - 6).map((n) => (
            <g key={n}>
              {n % 3 !== 0 && <rect x={64 + n * 9} y="6" width="2" height="3" className="on" />}
              <rect x={63 + n * 9} y="13" width="4" height="9" className={on(p.f && n === ev)} />
            </g>
          ))}
        </svg>
        <span className="tags"><b className={on(p.iso)}>ISO</b><b>D+</b></span>
        <Digits text={p.iso ? String(p.iso) : ""} blank="8888" />
        <span className="tags"><b>WB</b><b>B/W</b></span>
        <Digits text="" blank="8" />
        <svg className="lock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" className="on" /></svg>
      </div>
    </div>
  );
}
