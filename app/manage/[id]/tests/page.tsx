import Link from "next/link";
import { manageCourse } from "../../../../lib/actions";
import { db } from "../../../../lib/db";
import { keys, rules } from "../../../../lib/exam/rules";
import { createExam, updateExam } from "./actions";
import styles from "./tests.module.css";
function Rules({
  active,
  final,
  duration = 0,
}: {
  active: readonly string[];
  final: boolean;
  duration?: number;
}) {
  return (
    <>
      <label className="option">
        <input name="final" type="checkbox" defaultChecked={final} />
        Итоговый тест · одна завершённая попытка
      </label>
      <label>
        Время на тест, минут (0 — без ограничения)
        <input
          name="duration"
          type="number"
          min={0}
          max={180}
          step={1}
          defaultValue={duration}
          required
        />
      </label>
      <h3>Проверка честности</h3>
      <div className={styles.grid}>
        {keys.map((k) => (
          <label key={k} className={styles.rule}>
            <input
              name={k}
              type="checkbox"
              role="switch"
              defaultChecked={active.includes(k)}
            />
            <span>
              {rules[k][0]}
              <small>{rules[k][1]}</small>
            </span>
          </label>
        ))}
      </div>
    </>
  );
}
export default async function Tests({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const id = Number((await params).id);
  const course = await manageCourse(id);
  const exams = await db.exam.findMany({
    where: { lesson: { courseId: id } },
    include: {
      lesson: {
        select: { title: true, _count: { select: { questions: true } } },
      },
    },
    orderBy: { lessonId: "asc" },
  });
  const runs = await db.examRun.findMany({
    where: { exam: { lesson: { courseId: id } } },
    include: {
      user: { select: { name: true } },
      exam: { select: { lesson: { select: { title: true } } } },
      attempt: { select: { score: true } },
      events: { orderBy: { id: "asc" } },
    },
    orderBy: { id: "desc" },
  });
  const q = await searchParams;
  return (
    <>
      <Link href={"/manage/" + id}>← {course.title}</Link>
      <h1>Тесты курса</h1>
      {q.error && <p role="alert">{q.error}</p>}
      {q.saved && <p role="status">Настройки сохранены.</p>}
      <section>
        <h2>Новый тест</h2>
        <form action={createExam.bind(null, id)}>
          <label>
            Название теста
            <input name="title" required maxLength={160} />
          </label>
          <label>
            Выберите Excel-файл с тестом
            <input name="file" required type="file" accept=".xlsx" />
          </label>
          <p>
            <a href="/codehub-test.xlsx" download>
              Скачать шаблон Excel
            </a>{" "}
            · до 100 вопросов · 2–4 варианта
          </p>
          <Rules active={keys} final={false} />
          <button>Импортировать тест</button>
        </form>
      </section>
      {exams.map((e) => (
        <section key={e.lessonId}>
          <details>
            <summary>
              {e.lesson.title} · вопросов: {e.lesson._count.questions}
            </summary>
            <form action={updateExam.bind(null, id, e.lessonId)}>
              <p>Изменения действуют для новых попыток.</p>
              <label>
                Название теста
                <input
                  name="title"
                  defaultValue={e.lesson.title}
                  required
                  maxLength={160}
                />
              </label>
              <Rules
                active={e.rules}
                final={e.final}
                duration={e.durationMinutes}
              />
              <button>Сохранить настройки</button>
            </form>
          </details>
        </section>
      ))}
      <section>
        <h2>Журнал событий</h2>
        <p>
          Баллы зависят от ответов. События помогают преподавателю разобрать
          обстоятельства попытки.
        </p>
        {!runs.length && <p>Попыток пока нет.</p>}
        {runs.map((r) => (
          <details key={r.id}>
            <summary>
              {r.user.name} · {r.exam.lesson.title} ·{" "}
              {r.attempt ? r.attempt.score + "%" : "в процессе"} · событий:{" "}
              {r.events.length}
            </summary>
            <p>
              Начало: {r.started.toISOString()} ·{" "}
              {r.final ? "Итоговый" : "Тренировочный"}
            </p>
            {r.events.map((e) => (
              <p key={e.id}>
                {e.createdAt.toISOString()} ·{" "}
                {rules[e.kind as keyof typeof rules]?.[0] ?? e.kind}
              </p>
            ))}
          </details>
        ))}
      </section>
    </>
  );
}
