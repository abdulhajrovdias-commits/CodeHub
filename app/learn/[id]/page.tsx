import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { viewer } from "../../../lib/session";
import { submit } from "../../../lib/actions";
import Runner from "./exam/Runner";
import { Rule } from "../../../lib/exam/rules";
import Notebook from "./Notebook";
export default async function Lesson({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await viewer(),
    id = Number((await params).id);
  if (u.role !== "STUDENT" || !Number.isSafeInteger(id)) notFound();
  const l = await db.lesson.findFirst({
    where: {
      id,
      course: { published: true, enrollments: { some: { userId: u.id } } },
    },
    include: {
      course: true,
      coding: { select: { lessonId: true } },
      exam: {
        include: {
          runs: { where: { userId: u.id, attemptId: null }, take: 1 },
        },
      },
      questions: {
        orderBy: { id: "asc" },
        select: { id: true, prompt: true, options: true },
      },
      attempts: { where: { studentId: u.id }, orderBy: { id: "desc" } },
    },
  });
  if (!l) notFound();
  return (
    <>
      <Link href="/">← Кабинет</Link>
      <p>{l.course.title}</p>
      <h1>{l.title}</h1>
      {l.exam ? (
        <Runner
          id={id}
          final={(l.exam.runs[0] ?? l.exam).final}
          active={(l.exam.runs[0] ?? l.exam).rules as Rule[]}
          closed={l.exam.final && !l.exam.runs.length && l.attempts.length > 0}
        />
      ) : (
        <>
          <section>
            <h2>Разберём пример</h2>
            <p className="prose">{l.theory}</p>
            <pre>{l.example}</pre>
            <Notebook
              storageKey={"draft:" + u.id + ":" + id}
              example={l.example}
              lessonId={id}
              grading={Boolean(l.coding)}
            />
          </section>
          {!l.coding && (
            <section>
              <h2>Проверка знаний</h2>
              <p>
                Для завершения урока ответьте верно на все вопросы за одну
                попытку. Можно попробовать ещё раз.
              </p>
              <form action={submit.bind(null, id)}>
                {l.questions.map((q) => (
                  <fieldset key={q.id}>
                    <legend>{q.prompt}</legend>
                    {q.options.length ? (
                      q.options.map((o) => (
                        <label className="option" key={o}>
                          <input
                            type="radio"
                            name={"q" + q.id}
                            value={o}
                            required
                          />
                          {o}
                        </label>
                      ))
                    ) : (
                      <textarea
                        name={"q" + q.id}
                        aria-label={q.prompt}
                        required
                        maxLength={4000}
                        rows={2}
                      />
                    )}
                  </fieldset>
                ))}
                <button>Проверить ответы</button>
              </form>
            </section>
          )}
        </>
      )}
      <section id="results">
        <h2>Мои попытки</h2>
        {!l.attempts.length && <p>Ответов пока нет.</p>}
        {l.attempts.map((a) => (
          <article key={a.id}>
            <strong>
              {a.score}% ·{" "}
              {a.passed
                ? "Урок пройден"
                : l.exam?.final
                  ? "Тест завершён"
                  : "Попробуйте ещё раз"}
            </strong>
            <p>
              {a.createdAt.toLocaleString("ru-RU", { timeZone: "UTC" })} UTC
            </p>
            {(
              a.answers as {
                question: string;
                value: string;
                correct: boolean;
              }[]
            ).map((v, i) => (
              <p key={i}>
                {v.correct ? "✓" : "✗"} {v.question} — <code>{v.value}</code>
              </p>
            ))}
            {a.feedback && <p>Преподаватель: {a.feedback}</p>}
          </article>
        ))}
      </section>
    </>
  );
}
