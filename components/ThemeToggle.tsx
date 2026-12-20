"use client";
import { useEffect, useState } from "react";
import Ico from "@/components/Ico";

/** Kunduzgi / tungi rejim. Tanlov shu qurilmada (localStorage) saqlanadi. */
type Theme = "light" | "dark";
const META: Record<Theme, string> = { light: "#f3f3fa", dark: "#20203f" };

function apply(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", META[t]));
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    const cur = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(cur);
    apply(cur);
  }, []);
  const set = (t: Theme) => {
    setTheme(t);
    apply(t);
    try {
      localStorage.setItem("theme", t);
    } catch {}
  };
  const dark = theme === "dark";
  return (
    <div className="themebar">
      <button type="button" className={`ti${dark ? " on" : ""}`} onClick={() => set("dark")} aria-label="Tungi rejim" title="Tungi rejim">
        <Ico name="moon" size={24} />
      </button>
      <button type="button" className="tsw" onClick={() => set(dark ? "light" : "dark")} role="switch" aria-checked={!dark} aria-label="Kunduzgi rejim" title={dark ? "Kunduzgi rejimga o'tish" : "Tungi rejimga o'tish"} />
      <button type="button" className={`ti${!dark ? " on" : ""}`} onClick={() => set("light")} aria-label="Kunduzgi rejim" title="Kunduzgi rejim">
        <Ico name="sun" size={24} />
      </button>
    </div>
  );
}
