"use client";
import { useEffect, useState } from "react";
type Theme = "system" | "light" | "dark";
export default function ThemeSwitch({
  lang = "ru",
}: {
  lang?: "ru" | "kk" | "en";
}) {
  const labels = {
    ru: ["Тема оформления", "Системная", "Светлая", "Тёмная"],
    kk: ["Тақырып", "Жүйелік", "Ашық", "Қараңғы"],
    en: ["Theme", "System", "Light", "Dark"],
  }[lang];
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
        aria-label={labels[0]}
        value={theme}
        onChange={(e) => change(e.target.value as Theme)}
      >
        <option value="system">{labels[1]}</option>
        <option value="light">{labels[2]}</option>
        <option value="dark">{labels[3]}</option>
      </select>
    </label>
  );
}
