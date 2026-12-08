import Link from "next/link";
import { db } from "../../lib/db";
import { viewer } from "../../lib/session";
import styles from "./progress.module.css";

export default async function Progress() {
  const user = await viewer();
  const personal = user.role === "STUDENT";
  const courseFilter = personal
    ? { published: true, enrollments: { some: { userId: user.id } } }
    : user.role === "TEACHER"
      ? { ownerId: user.id }
      : {};

  const courses = await db.course.findMany({
    where: courseFilter,
    orderBy: { id: "asc" },
    select: {
      id: true,
      title: true,
      lessons: { select: { id: true, title: true }, orderBy: { id: "asc" } },
      enrollments: {
        where: personal ? { userId: user.id } : {},
        select: { user: { select: { id: true, name: true } } },
        orderBy: { userId: "asc" },
      },
    },
  });
  const attemptFilter = {
    lesson: { course: courseFilter },
    ...(personal ? { studentId: user.id } : {}),
  };
  const [attempts, passedLessons] = await Promise.all([
    db.attempt.groupBy({
      by: ["studentId", "lessonId"],
      where: attemptFilter,
      _count: { id: true },
      _max: { score: true },
      _sum: { score: true },
    }),
    db.attempt.groupBy({
      by: ["studentId", "lessonId"],
      where: { ...attemptFilter, passed: true },
    }),
  ]);
  const passed = new Set(
    passedLessons.map((row) => row.studentId + "/" + row.lessonId),
  );
  const results = new Map(
    attempts.map((row) => [row.studentId + "/" + row.lessonId, row]),
  );

  const totalAttempts = attempts.reduce((n, a) => n + a._count.id, 0);
  const scoreSum = attempts.reduce((n, a) => n + (a._sum.score ?? 0), 0);
  return (
    <>
      <Link href="/">← Кабинет</Link>
      <h1>{personal ? "Мой прогресс" : "Прогресс студентов"}</h1>
      <div className="metrics">
        {[
          ["Курсы", courses.length],
          ["Попытки", totalAttempts],
          [
            "Средний балл",
            totalAttempts ? Math.round(scoreSum / totalAttempts) + "%" : "—",
          ],
        ].map(([label, value]) => (
          <div className="metric" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {!courses.length && (
        <p>
          {personal
            ? "Запишитесь на курс в кабинете, чтобы здесь появился ваш прогресс."
            : "После создания курса здесь появится его журнал."}
        </p>
      )}
      {courses.map((course) => (
        <section key={course.id}>
          <h2>{course.title}</h2>
          <h3>
            {personal
              ? "Лучшие оценки по урокам"
              : "Среднее лучших оценок студентов"}
          </h3>
          <div className="analytics-bars">
            {course.lessons.map((l) => {
              const scores = course.enrollments
                .map((e) => results.get(e.user.id + "/" + l.id)?._max.score)
                .filter((n): n is number => n !== undefined && n !== null);
              const avg = scores.length
                ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
                : 0;
              return (
                <div key={l.id}>
                  <span>{l.title}</span>
                  <progress aria-label={l.title} value={avg} max={100} />
                  <strong>{scores.length ? avg + "%" : "—"}</strong>
                </div>
              );
            })}
          </div>
          {!course.enrollments.length && (
            <p>На курс пока никто не записался.</p>
          )}
          {course.enrollments.map(({ user: learner }) => {
            const lessons = course.lessons.map((lesson) => {
              const result = results.get(learner.id + "/" + lesson.id);
              return {
                ...lesson,
                passed: passed.has(learner.id + "/" + lesson.id),
                count: result?._count.id ?? 0,
                best: result?._max.score ?? null,
                total: result?._sum.score ?? 0,
              };
            });
            const completed = lessons.filter((l) => l.passed).length;
            const count = lessons.reduce((sum, l) => sum + l.count, 0);
            const total = lessons.reduce((sum, l) => sum + l.total, 0);
            const next = lessons.find((l) => !l.passed);
            return (
              <article key={learner.id}>
                {!personal && <h3>{learner.name}</h3>}
                <p>
                  Пройдено {completed} из {lessons.length}
                </p>
                <progress
                  aria-label="Пройденные уроки"
                  value={completed}
                  max={lessons.length || 1}
                />
                <p>
                  Попыток: {count} · Средний балл за попытку:{" "}
                  {count ? Math.round(total / count) + "%" : "—"}
                </p>
                {personal && next && (
                  <Link href={"/learn/" + next.id}>
                    Продолжить: {next.title} →
                  </Link>
                )}
                <details open={personal}>
                  <summary>Результаты по урокам</summary>
                  <div className={styles.scroll}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Урок</th>
                          <th>Попытки</th>
                          <th>Лучший балл</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lessons.map((l) => (
                          <tr key={l.id}>
                            <td>{l.title}</td>
                            <td>{l.count}</td>
                            <td>{l.best === null ? "—" : l.best + "%"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </article>
            );
          })}
          {!personal && (
            <Link href={"/manage/" + course.id}>
              Открыть попытки и комментарии →
            </Link>
          )}
        </section>
      ))}
    </>
  );
}
