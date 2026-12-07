"use client";
import { useEffect, useRef, useState } from "react";
import { rules, Rule } from "../../../../lib/exam/rules";
type Run = {
  runId: number;
  rules: Rule[];
  questions: { id: number; prompt: string; options: string[] }[];
};
function identifier(storage: Storage, key: string) {
  let value = storage.getItem(key);
  if (!value) {
    value = crypto.randomUUID();
    storage.setItem(key, value);
  }
  return value;
}
export default function Runner({
  id,
  final,
  active,
  closed,
}: {
  id: number;
  final: boolean;
  active: Rule[];
  closed: boolean;
}) {
  const [run, setRun] = useState<Run | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const identity = useRef({ tab: "", profile: "" });
  async function send(op: string, data: Record<string, unknown> = {}) {
    const r = await fetch("/api/exam", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, lessonId: id, ...identity.current, ...data }),
      keepalive: op === "event",
    });
    const body = await r.json();
    if (!r.ok) throw Error(body.error || "Нет связи с сервером.");
    return body;
  }
  async function start() {
    setBusy(true);
    setMessage("");
    try {
      try {
        identity.current = {
          tab: identifier(sessionStorage, "exam-tab"),
          profile: identifier(localStorage, "exam-profile"),
        };
      } catch {
        identity.current = {
          tab: crypto.randomUUID(),
          profile: crypto.randomUUID(),
        };
      }
      let full = false;
      if (active.includes("fullscreen")) {
        try {
          await document.documentElement.requestFullscreen();
          full = true;
        } catch {
          /* Record an unavailable fullscreen request below. */
        }
      }
      const result: Run = await send("start");
      try {
        setAnswers(
          JSON.parse(
            sessionStorage.getItem("exam-draft-" + result.runId) ?? "{}",
          ),
        );
      } catch {
        setAnswers({});
      }
      setRun(result);
      if (result.rules.includes("fullscreen") && !full) {
        setMessage("Полный экран недоступен. Состояние отмечено в журнале.");
        await send("event", { runId: result.runId, kind: "fullscreen" });
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Ошибка запуска.");
      if (document.fullscreenElement)
        await document.exitFullscreen().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!run) return;
    const controller = new AbortController(),
      options = { signal: controller.signal, capture: true };
    const recent = new Map<string, number>();
    function report(kind: Rule) {
      if (Date.now() - (recent.get(kind) ?? 0) < 1200) return;
      recent.set(kind, Date.now());
      void send("event", { runId: run!.runId, kind }).catch(() =>
        setMessage("Связь с сервером прервана. Проверьте подключение."),
      );
    }
    function block(event: Event, kind: Rule) {
      event.preventDefault();
      report(kind);
    }
    if (run.rules.includes("clipboard"))
      for (const e of ["copy", "paste", "cut"])
        document.addEventListener(
          e,
          (event) => block(event, "clipboard"),
          options,
        );
    if (run.rules.includes("context"))
      document.addEventListener(
        "contextmenu",
        (e) => block(e, "context"),
        options,
      );
    if (run.rules.includes("tabs")) {
      window.addEventListener("blur", () => report("tabs"), options);
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.hidden) report("tabs");
        },
        options,
      );
    }
    if (run.rules.includes("fullscreen"))
      document.addEventListener(
        "fullscreenchange",
        () => {
          if (!document.fullscreenElement) report("fullscreen");
        },
        options,
      );
    if (run.rules.includes("devtools"))
      document.addEventListener(
        "keydown",
        (e) => {
          if (
            e.key === "F12" ||
            (((e.ctrlKey && e.shiftKey) || (e.metaKey && e.altKey)) &&
              ["KeyI", "KeyJ", "KeyC"].includes(e.code))
          )
            report("devtools");
        },
        options,
      );
    if (run.rules.includes("devtools")) {
      const initialX = window.outerWidth - window.innerWidth;
      const initialY = window.outerHeight - window.innerHeight;
      let docked = false;
      window.addEventListener(
        "resize",
        () => {
          const reduced =
            window.outerWidth - window.innerWidth - initialX > 180 ||
            window.outerHeight - window.innerHeight - initialY > 180;
          if (reduced && !docked) report("devtools");
          docked = reduced;
        },
        options,
      );
    }
    const timer = window.setInterval(() => {
      void send("tick", { runId: run.runId }).catch(() =>
        setMessage(
          "Проверьте связь с сервером. Если попытка уже сдана в другом окне, обновите страницу.",
        ),
      );
    }, 15000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [run, id]);
  async function finish(event: React.FormEvent) {
    event.preventDefault();
    if (!run || busy) return;
    setBusy(true);
    try {
      await send("finish", { runId: run.runId, answers });
      try {
        sessionStorage.removeItem("exam-draft-" + run.runId);
      } catch {}
      setRun(null);
      window.history.replaceState(null, "", "/learn/" + id + "#results");
      window.location.reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Ошибка сохранения.");
      setBusy(false);
    }
  }
  if (closed)
    return (
      <section>
        <h2>Итоговый тест сдан</h2>
        <a href="#results">Посмотреть оценку</a>
      </section>
    );
  return (
    <section>
      <h2>{final ? "Итоговый тест" : "Тренировочный тест"}</h2>
      {message && <p role="status">{message}</p>}
      {run ? (
        <form onSubmit={finish}>
          {run.questions.map((q, i) => (
            <fieldset key={q.id}>
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              {q.options.map((o) => (
                <label className="option" key={o}>
                  <input
                    type="radio"
                    required
                    name={"q" + q.id}
                    checked={answers[q.id] === o}
                    onChange={() => {
                      const updated = { ...answers, [q.id]: o };
                      setAnswers(updated);
                      try {
                        sessionStorage.setItem(
                          "exam-draft-" + run.runId,
                          JSON.stringify(updated),
                        );
                      } catch {}
                    }}
                  />
                  {o}
                </label>
              ))}
            </fieldset>
          ))}
          <button disabled={busy}>Завершить и получить оценку</button>
        </form>
      ) : (
        <>
          <p>
            {final
              ? "Доступна одна завершённая попытка."
              : "Тест можно пройти повторно."}{" "}
            После обновления страницы начатую попытку можно продолжить.
          </p>
          <h3>Правила попытки</h3>
          {active.length ? (
            <ul>
              {active.map((k) => (
                <li key={k}>{rules[k][1]}</li>
              ))}
            </ul>
          ) : (
            <p>Проверки честности отключены.</p>
          )}
          <p>Преподаватель увидит события. На балл влияют только ответы.</p>
          <button onClick={start} disabled={busy}>
            {busy ? "Открываем…" : "Начать или продолжить тест"}
          </button>
        </>
      )}
    </section>
  );
}
