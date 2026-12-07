import type { ReactNode } from "react";
import Link from "next/link";
import "./style.css";
import ThemeSwitch from "./ThemeSwitch";
export const metadata = {
  title: "CodeHub · Практикум Python",
  description: "Уроки, практика и прогресс в Python",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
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
            <Link href="/">Кабинет</Link>
            <Link href="/progress">Прогресс</Link>
            <Link href="/assistant" className="nav-ai">
              ✦ Помощник
            </Link>
            <ThemeSwitch />
          </nav>
        </header>
        <main>{children}</main>
        <footer>CodeHub · Практикум Python</footer>
      </body>
    </html>
  );
}
