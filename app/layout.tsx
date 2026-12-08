import type { ReactNode } from "react";
import Link from "next/link";
import "./style.css";
import ThemeSwitch from "./ThemeSwitch";
import LanguageSwitch from "./LanguageSwitch";
import { language } from "../lib/language";
export const metadata = {
  title: "CodeHub · Python",
  description: "Уроки, практика и прогресс в Python",
};
export default async function Layout({ children }: { children: ReactNode }) {
  const { lang, t } = await language();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var t=localStorage.getItem("codehub-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}',
          }}
        />
      </head>
      <body>
        <header>
          <Link className="brand" href="/">
            <b>›_</b> CodeHub
          </Link>
          <nav className="top-nav">
            <Link href="/">{t.home}</Link>
            <Link href="/progress">{t.progress}</Link>
            <Link href="/assistant" className="nav-ai">
              ✦ {t.assistant}
            </Link>
            <LanguageSwitch lang={lang} />
            <ThemeSwitch lang={lang} />
          </nav>
        </header>
        <main>{children}</main>
        <footer>CodeHub · Практикум Python</footer>
      </body>
    </html>
  );
}
