import { useEffect, useState } from "react";
import { useTheme } from "../hooks";
import Wordmark from "./Wordmark";

const LINKS = [
  ["#rearrange", "Rearrange"],
  ["#photos", "Photos"],
  ["#frames", "Every frame"],
  ["#about", "About"],
] as const;

export default function Nav() {
  const [theme, toggle] = useTheme();
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    // the bar stays clear over the opening scene, which is dark in both themes
    const on = () => {
      const hero = document.querySelector(".hero");
      setSolid(!hero || hero.getBoundingClientRect().bottom < 170);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  return (
    <header className={`nav ${solid ? "solid" : "over"}`}>
      <a href="#top" className="nav-mark" aria-label="Viraj Shah, back to the top">
        <img src="/lens.webp" alt="" width={900} height={462} />
        <Wordmark />
      </a>
      <nav aria-label="Sections">
        {LINKS.map(([href, label]) => (
          <a key={href} href={href}>{label}</a>
        ))}
      </nav>
      <button className="theme-btn" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
        <i aria-hidden="true" />
        <span>{theme === "dark" ? "Light" : "Dark"}</span>
      </button>
    </header>
  );
}
