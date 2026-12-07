"use client";
import { useEffect, useState } from "react";
type Theme = "system" | "light" | "dark";
export default function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("codehub-theme");
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.dataset.theme = saved;
      }
    } catch {}
  }, []);
  function change(value: Theme) {
    setTheme(value);
    if (value === "system")
      document.documentElement.removeAttribute("data-theme");
    else document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem("codehub-theme", value);
    } catch {}
  }
  return (
    <label className="theme-control">
      <span aria-hidden="true">
        {theme === "dark" ? "☾" : theme === "light" ? "☀" : "◐"}
      </span>
      <select
        aria-label="Тема оформления"
        value={theme}
        onChange={(e) => change(e.target.value as Theme)}
      >
        <option value="system">Системная</option>
        <option value="light">Светлая</option>
        <option value="dark">Тёмная</option>
      </select>
    </label>
  );
}
