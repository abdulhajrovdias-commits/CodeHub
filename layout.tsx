import type { ReactNode } from "react";
import Link from "next/link";
import "./style.css";
export const metadata = {
  title: "CodeHub · Практикум Python",
  description: "Уроки, практика и прогресс в Python",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <header>
          <Link className="brand" href="/">
            <b>›_</b> CodeHub
          </Link>
          <span>Практикум Python</span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
