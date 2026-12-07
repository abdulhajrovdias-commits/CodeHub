"use client";
import { useEffect, useState } from "react";
export default function Notebook({
  storageKey,
  example,
  lessonId,
  grading,
}: {
  storageKey: string;
  example: string;
  lessonId: number;
  grading: boolean;
}) {
  const [text, setText] = useState(example),
    [stdin, setStdin] = useState(""),
    [output, setOutput] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    try {
      setText(localStorage.getItem(storageKey) ?? example);
    } catch {}
  }, [storageKey, example]);
  async function execute(mode: "run" | "grade") {
    setBusy(true);
    setOutput("Выполняется…");
    try {
      const response = await fetch("/api/python", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, code: text, stdin, mode }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "Ошибка запуска.");
      if (mode === "grade") {
        window.history.replaceState(
          null,
          "",
          "/learn/" + lessonId + "#results",
        );
        window.location.reload();
        return;
      }
      setOutput(
        (result.stdout || "") +
          (result.stderr ? "\n" + result.stderr : "") +
          (result.status !== "ok"
            ? "\nПрограмма остановлена: ошибка или ограничение времени/ресурсов."
            : "") || "Программа завершена без вывода.",
      );
    } catch (e) {
      setOutput(e instanceof Error ? e.message : "Ошибка запуска.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <label>
        Редактор Python
        <textarea
          className="code"
          rows={9}
          maxLength={8000}
          value={text}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            try {
              localStorage.setItem(storageKey, e.target.value);
            } catch {}
          }}
        />
      </label>
      <label>
        Входные данные (для input)
        <textarea
          rows={2}
          value={stdin}
          maxLength={4000}
          onChange={(e) => setStdin(e.target.value)}
        />
      </label>
      <div className="inline">
        <button disabled={busy} onClick={() => execute("run")}>
          Запустить Python
        </button>
        {grading && (
          <button disabled={busy} onClick={() => execute("grade")}>
            Проверить решение
          </button>
        )}
      </div>
      <h3>Консоль</h3>
      <pre role="status">{output || "Вывод программы появится здесь."}</pre>
    </>
  );
}
