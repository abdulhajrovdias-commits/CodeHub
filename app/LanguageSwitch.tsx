"use client";
import { useRouter } from "next/navigation";
import type { Language } from "../lib/language";
export default function LanguageSwitch({ lang }: { lang: Language }) {
  const router = useRouter();
  return (
    <select
      className="language-control"
      aria-label="Language / Язык / Тіл"
      value={lang}
      onChange={(e) => {
        document.cookie =
          "codehub_language=" +
          e.target.value +
          "; path=/; max-age=31536000; SameSite=Lax";
        router.refresh();
      }}
    >
      <option value="ru">RU</option>
      <option value="kk">ҚАЗ</option>
      <option value="en">EN</option>
    </select>
  );
}
