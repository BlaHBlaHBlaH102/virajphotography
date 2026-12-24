import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { byId } from "./photos";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)");
export function useReducedMotion() {
  const [on, setOn] = useState(() => reduced().matches);
  useEffect(() => {
    const mq = reduced();
    const f = () => setOn(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return on;
}

/** State that survives a reload. Anything saved that no longer makes sense falls back to the default. */
export function usePref<T>(name: string, initial: T, valid: (v: T) => boolean = (v) => typeof v === typeof initial) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(name) ?? "null");
      return saved !== null && valid(saved) ? saved : initial;
    } catch {
      return initial;
    }
  });
  const save = useCallback((next: T) => {
    setValue(next);
    try {
      localStorage.setItem(name, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  }, [name]);
  return [value, save] as const;
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0A0A0B" : "#F1ECE0");
  }, [theme]);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* private mode */
    }
    setTheme(next);
  };
  return [theme, toggle] as const;
}

const read = () => {
  const id = location.hash.match(/^#\/p\/(\d+)$/)?.[1];
  return id && byId.has(id) ? id : null;
};

/** The open photo lives in the URL (#/p/5349), so it can be shared and Back closes it. */
export function usePhotoRoute() {
  const [id, setId] = useState(read);
  const pushed = useRef(false);
  useEffect(() => {
    const on = () => {
      const next = read();
      if (!next) pushed.current = false;
      setId(next);
    };
    window.addEventListener("popstate", on);
    window.addEventListener("hashchange", on);
    return () => {
      window.removeEventListener("popstate", on);
      window.removeEventListener("hashchange", on);
    };
  }, []);
  const open = useCallback((next: string) => {
    if (read()) history.replaceState(null, "", `#/p/${next}`);
    else {
      history.pushState(null, "", `#/p/${next}`);
      pushed.current = true;
    }
    setId(next);
  }, []);
  const close = useCallback(() => {
    if (pushed.current) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search);
      setId(null);
    }
  }, []);
  return { id, open, close };
}
