"use client";
import { useEffect, useRef, useState } from "react";
import { rules, Rule } from "../../../../lib/exam/rules";
type Run = {
  runId: number;
  deadline: string | null;
  serverTime: string;
  draft: Record<string, string>;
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
  duration,
}: {
  id: number;
  final: boolean;
  active: Rule[];
  closed: boolean;
  duration: number;
}) {
  const [run, setRun] = useState<Run | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const expiresAt = useRef(0);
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
    if (body.expired) {
      window.history.replaceState(null, "", "/learn/" + id + "#results");
      window.location.reload();
      throw Error("Время закончилось.");
    }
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
      expiresAt.current = result.deadline
        ? Date.now() +
          new Date(result.deadline).getTime() -
          new Date(result.serverTime).getTime()
        : 0;
      setRemaining(
        result.deadline
          ? Math.max(0, Math.ceil((expiresAt.current - Date.now()) / 1000))
          : null,
      );
      try {
        setAnswers(
          JSON.parse(
            sessionStorage.getItem("exam-draft-" + result.runId) ?? "{}",
          ),
        );
      } catch {
        setAnswers({});
      }
      if (result.deadline) setAnswers(result.draft);
      setCurrent(0);
      setConfirm(false);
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
    let requestedExpiry = false;
    const clock = window.setInterval(() => {
      if (!run.deadline) return;
      const seconds = Math.max(
        0,
        Math.ceil((expiresAt.current - Date.now()) / 1000),
      );
      setRemaining(seconds);
      if (seconds === 0 && !requestedExpiry) {
        requestedExpiry = true;
        void send("tick", { runId: run.runId }).catch(() => {
          requestedExpiry = false;
        });
      }
    }, 1000);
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
      clearInterval(clock);
    };
  }, [run, id]);
  async function finish(event: React.FormEvent) {
    event.preventDefault();
    if (
      !run ||
      busy ||
      !run.questions.every((q) => q.options.includes(answers[q.id]))
    )
      return;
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
        <form onSubmit={finish} className="exam-form">
          {remaining !== null && (
            <p
              className={"exam-timer " + (remaining < 60 ? "urgent" : "")}
              role="timer"
            >
              Осталось {Math.floor(remaining / 60)}:
              {String(remaining % 60).padStart(2, "0")}
            </p>
          )}
          <div className="exam-progress">
            <span>
              Вопрос {current + 1} из {run.questions.length}
            </span>
            <span>
              Отвечено{" "}
              {
                run.questions.filter((q) => q.options.includes(answers[q.id]))
                  .length
              }{" "}
              из {run.questions.length}
            </span>
          </div>
          <progress
            aria-label="Заполненные ответы"
            value={
              run.questions.filter((q) => q.options.includes(answers[q.id]))
                .length
            }
            max={run.questions.length}
          />
          <div className="exam-layout">
            <div className="exam-question" key={run.questions[current].id}>
              <fieldset>
                <legend>{run.questions[current].prompt}</legend>
                {run.questions[current].options.map((option, i) => (
                  <label
                    className={
                      "exam-option " +
                      (answers[run.questions[current].id] === option
                        ? "chosen"
                        : "")
                    }
                    key={option}
                  >
                    <input
                      type="radio"
                      aria-label={option}
                      name={"q" + run.questions[current].id}
                      checked={answers[run.questions[current].id] === option}
                      disabled={busy || remaining === 0}
                      onChange={async () => {
                        const updated = {
                          ...answers,
                          [run.questions[current].id]: option,
                        };
                        if (run.deadline) {
                          setBusy(true);
                          try {
                            await send("save", {
                              runId: run.runId,
                              questionId: run.questions[current].id,
                              value: option,
                            });
                          } catch (e) {
                            setMessage(
                              e instanceof Error
                                ? e.message
                                : "Ответ не сохранён.",
                            );
                            return;
                          } finally {
                            setBusy(false);
                          }
                        }
                        setAnswers(updated);
                        setConfirm(false);
                        try {
                          sessionStorage.setItem(
                            "exam-draft-" + run.runId,
                            JSON.stringify(updated),
                          );
                        } catch {}
                      }}
                    />
                    <span className="option-letter">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span>{option}</span>
                  </label>
                ))}
              </fieldset>
              <div className="exam-navigation">
                <button
                  type="button"
                  className="quiet"
                  disabled={current === 0 || busy}
                  onClick={() => setCurrent((i) => i - 1)}
                >
                  ← Назад
                </button>
                {current < run.questions.length - 1 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setCurrent((i) => i + 1)}
                  >
                    Далее →
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !run.questions.every((q) =>
                        q.options.includes(answers[q.id]),
                      )
                    }
                    onClick={() => setConfirm(true)}
                  >
                    Завершить тест
                  </button>
                )}
              </div>
            </div>
            <aside className="exam-palette">
              <h3>Вопросы</h3>
              <div className="question-map">
                {run.questions.map((q, i) => (
                  <button
                    type="button"
                    key={q.id}
                    aria-label={
                      "Вопрос " +
                      (i + 1) +
                      (q.options.includes(answers[q.id]) ? ", отвечено" : "")
                    }
                    aria-current={i === current ? "step" : undefined}
                    className={
                      (i === current ? "active " : "") +
                      (q.options.includes(answers[q.id]) ? "answered" : "")
                    }
                    disabled={busy}
                    onClick={() => setCurrent(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <p className="muted">
                Зелёный цвет — ответ выбран. Можно вернуться к любому вопросу.
              </p>
              {run.questions.every((q) =>
                q.options.includes(answers[q.id]),
              ) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirm(true)}
                >
                  Проверить все ответы
                </button>
              )}
            </aside>
          </div>
          {confirm && (
            <div className="finish-confirm">
              <strong>Завершить попытку?</strong>
              <p>
                {final
                  ? "Итоговый тест можно сдать один раз."
                  : "Результат будет сохранён."}
              </p>
              <div className="inline">
                <button
                  type="button"
                  className="quiet"
                  disabled={busy}
                  onClick={() => setConfirm(false)}
                >
                  Вернуться к вопросам
                </button>
                <button type="submit" disabled={busy}>
                  {busy ? "Сохраняем…" : "Завершить и получить оценку"}
                </button>
              </div>
            </div>
          )}
        </form>
      ) : (
        <>
          <p>
            {final
              ? "Доступна одна завершённая попытка."
              : "Тест можно пройти повторно."}{" "}
            После обновления страницы начатую попытку можно продолжить.
          </p>
          {duration > 0 && (
            <p>
              <strong>Лимит времени: {duration} мин.</strong> Ответы сохраняются
              по мере выбора. По истечении времени засчитываются сохранённые
              ответы.
            </p>
          )}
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
