"use client";
import { useState } from "react";
import Link from "next/link";
export type ReviewAnswer = {
  question: string;
  value: string;
  correct: boolean;
};
type ReviewAttempt = {
  id: number;
  score: number;
  passed: boolean;
  createdAt: string;
  answers: ReviewAnswer[];
  feedback: string;
};
export function AnswerReview({
  answers,
  coding = false,
}: {
  answers: ReviewAnswer[];
  coding?: boolean;
}) {
  const [filter, setFilter] = useState<"all" | "errors" | "correct">("all");
  const items = answers.filter((a) => !coding || a.question !== "Код решения");
  const code = coding
    ? answers.find((a) => a.question === "Код решения")
    : undefined;
  const correct = items.filter((a) => a.correct).length;
  return (
    <>
      <div className="review-filter" role="group" aria-label="Фильтр ответов">
        {(
          [
            ["all", "Все", items.length],
            ["errors", "Ошибки", items.length - correct],
            ["correct", "Верные", correct],
          ] as const
        ).map(([key, label, count]) => (
          <button
            type="button"
            key={key}
            aria-pressed={filter === key}
            className={filter === key ? "selected" : ""}
            onClick={() => setFilter(key)}
          >
            {label} <span>{count}</span>
          </button>
        ))}
      </div>
      <div className="answer-list">
        {items
          .map((answer, index) => ({ answer, index }))
          .filter(
            ({ answer }) =>
              filter === "all" ||
              (filter === "correct" ? answer.correct : !answer.correct),
          )
          .map(({ answer, index }) => (
            <div
              key={index}
              className={
                "answer-row " + (answer.correct ? "correct" : "incorrect")
              }
            >
              <span className="answer-index">{index + 1}</span>
              <div>
                <strong>{answer.question}</strong>
                <div className="answer-value">
                  Ваш ответ <code>{answer.value}</code>
                </div>
              </div>
              <span className="answer-status">
                {answer.correct ? "✓ Верно" : "× Ошибка"}
              </span>
            </div>
          ))}
        {((filter === "errors" && correct === items.length) ||
          (filter === "correct" && correct === 0)) && (
          <p className="muted">Нет ответов в этой категории.</p>
        )}
      </div>
      {code && (
        <details>
          <summary>Код решения</summary>
          <pre>{code.value}</pre>
        </details>
      )}
    </>
  );
}
export default function Results({
  attempts,
  final,
  coding,
  nextHref,
  nextTitle,
}: {
  attempts: ReviewAttempt[];
  final: boolean;
  coding: boolean;
  nextHref?: string;
  nextTitle?: string;
}) {
  const [selected, setSelected] = useState(attempts[0]?.id);
  const latest = attempts.find((a) => a.id === selected) ?? attempts[0];
  if (!latest)
    return (
      <section id="results">
        <h2>Мои попытки</h2>
        <p className="muted">
          Первый результат появится после проверки ответов.
        </p>
      </section>
    );
  const items = latest.answers.filter(
    (a) => !coding || a.question !== "Код решения",
  );
  const correct = items.filter((a) => a.correct).length;
  return (
    <section id="results" className="results-section">
      <div className="results-heading">
        <div>
          <h2>Мои попытки</h2>
          <p className="muted">Результат и разбор ответов</p>
        </div>
        {attempts.length > 1 && (
          <label>
            Выбрать попытку
            <select
              value={latest.id}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {attempts.map((a, i) => (
                <option key={a.id} value={a.id}>
                  Попытка {attempts.length - i} · {a.score}%
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="result-overview">
        <div
          className="score-ring"
          style={{
            background:
              "conic-gradient(var(--score-accent) " +
              latest.score +
              "%, var(--line) 0)",
          }}
        >
          <div>
            <strong>{latest.score}%</strong>
            <span>Оценка</span>
          </div>
        </div>
        <div className="result-summary">
          <span
            className={"result-badge " + (latest.passed ? "passed" : "review")}
          >
            {latest.passed
              ? "✓ Урок пройден"
              : final
                ? "Тест завершён"
                : "Есть над чем поработать"}
          </span>
          <h3>
            {latest.passed ? "Отличный результат!" : "Ваш результат сохранён"}
          </h3>
          <p className="muted">
            <time dateTime={latest.createdAt}>
              {new Date(latest.createdAt).toLocaleString("ru-RU", {
                timeZone: "Asia/Qyzylorda",
              })}
            </time>
          </p>
          <div className="result-counts">
            <div>
              <strong>{items.length}</strong>
              <span>{coding ? "Проверки" : "Вопросы"}</span>
            </div>
            <div className="correct-count">
              <strong>{correct}</strong>
              <span>Верно</span>
            </div>
            <div className="incorrect-count">
              <strong>{items.length - correct}</strong>
              <span>Ошибки</span>
            </div>
          </div>
        </div>
      </div>
      <h3>Разбор ответов</h3>
      <AnswerReview key={latest.id} answers={latest.answers} coding={coding} />
      {latest.feedback && (
        <div className="feedback-card">
          <strong>Комментарий преподавателя</strong>
          <p>{latest.feedback}</p>
        </div>
      )}
      <div className="result-actions">
        <Link href="/">← Кабинет</Link>
        {nextHref && (
          <Link className="action-link" href={nextHref}>
            Следующий урок: {nextTitle} →
          </Link>
        )}
      </div>
    </section>
  );
}
