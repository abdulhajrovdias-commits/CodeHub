import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import {
  manageCourse,
  addLesson,
  publish,
  comment,
} from "../../../lib/actions";
export default async function Manage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const c = await manageCourse(id);
  const lessons = await db.lesson.findMany({
    where: { courseId: id },
    orderBy: { id: "asc" },
    include: {
      questions: true,
      attempts: {
        orderBy: { id: "desc" },
        include: { student: { select: { id: true, name: true } } },
      },
    },
  });
  const roster = await db.enrollment.findMany({
    where: { courseId: id },
    include: { user: { select: { name: true, email: true } } },
  });
  return (
    <>
      <Link href="/">← Кабинет</Link>
      <h1>{c.title}</h1>
      <p>
        <Link href={"/manage/" + id + "/coding"}>
          Задания по программированию →
        </Link>
      </p>
      <p>
        <Link href={"/manage/" + id + "/tests"}>
          Тесты из Excel и проверка честности →
        </Link>
      </p>
      <section>
        <h2>Материалы</h2>
        {lessons.map((l) => (
          <details key={l.id}>
            <summary>{l.title}</summary>
            <p>
              <Link href={"/manage/" + id + "/edit/" + l.id}>
                Редактировать материал →
              </Link>
            </p>
            <p className="prose">{l.theory}</p>
            <pre>{l.example}</pre>
            {l.questions.map((q) => (
              <p key={q.id}>
                {q.prompt} · Ответ: {q.expected}
              </p>
            ))}
          </details>
        ))}
        <form action={publish.bind(null, id)}>
          <input
            type="hidden"
            value={c.published ? "off" : "on"}
            name="state"
          />
          <button disabled={!lessons.length}>
            {c.published ? "Снять с публикации" : "Опубликовать курс"}
          </button>
        </form>
      </section>
      <section>
        <details open={(await searchParams).error === "choices"}>
          <summary>Добавить урок</summary>
          <form action={addLesson.bind(null, id)}>
            {(
              [
                ["title", "Название урока", 160],
                ["theory", "Теория", 10000],
                ["example", "Пример Python", 4000],
                ["task", "Практическое задание с точным ответом", 500],
                ["expected", "Правильный ответ", 4000],
                ["quiz", "Вопрос теста", 500],
              ] as const
            ).map(([name, label, max]) => (
              <label key={name}>
                {label}
                <textarea required name={name} maxLength={max} />
              </label>
            ))}
            {(await searchParams).error === "choices" && (
              <p role="alert">Введите три разных варианта ответа.</p>
            )}
            {[1, 2, 3].map((n) => (
              <label key={n}>
                Вариант {n}
                <input required maxLength={200} name={"choice" + n} />
              </label>
            ))}
            <label>
              Номер правильного варианта
              <select name="correct">
                {[1, 2, 3].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button>Добавить урок</button>
          </form>
        </details>
      </section>
      <section>
        <h2>Журнал студентов</h2>
        {!roster.length && <p>Пока никто не записался.</p>}
        {roster.map((r) => (
          <p key={r.userId}>
            {r.user.name} · {r.user.email} — пройдено{" "}
            {
              lessons.filter((l) =>
                l.attempts.some((a) => a.studentId === r.userId && a.passed),
              ).length
            }{" "}
            из {lessons.length}
          </p>
        ))}
      </section>
      <section>
        <h2>Проверка попыток</h2>
        {lessons.flatMap((l) =>
          l.attempts.map((a) => (
            <details key={a.id}>
              <summary>
                {a.student.name} · {l.title} · {a.score}%
              </summary>
              <p>{a.createdAt.toISOString()}</p>
              {(
                a.answers as {
                  question: string;
                  value: string;
                  correct: boolean;
                }[]
              ).map((v, i) => (
                <p key={i}>
                  {v.correct ? "✓" : "✗"} {v.question} — {v.value}
                </p>
              ))}
              <form action={comment.bind(null, a.id)}>
                <label>
                  Комментарий к оценке
                  <textarea
                    name="feedback"
                    defaultValue={a.feedback}
                    maxLength={2000}
                  />
                </label>
                <button>Сохранить комментарий</button>
              </form>
            </details>
          )),
        )}
      </section>
    </>
  );
}
