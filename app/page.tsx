import Link from "next/link";
import { db } from "../lib/db";
import { viewer } from "../lib/session";
import { createCourse, enroll, logout, setRole } from "../lib/actions";
export const dynamic = "force-dynamic";
const roles = {
  ADMIN: "Администратор",
  TEACHER: "Преподаватель",
  STUDENT: "Студент",
};
export default async function Home() {
  const u = await viewer(),
    student = u.role === "STUDENT";
  const courses = await db.course.findMany({
    where: student
      ? { published: true }
      : u.role === "TEACHER"
        ? { ownerId: u.id }
        : {},
    orderBy: { id: "asc" },
    include: {
      lessons: {
        orderBy: { id: "asc" },
        include: {
          attempts: {
            where: { studentId: u.id },
            select: { passed: true, score: true },
          },
        },
      },
      enrollments: { where: { userId: u.id } },
      _count: { select: { enrollments: true } },
    },
  });
  const users =
    u.role === "ADMIN"
      ? await db.user.findMany({
          orderBy: { id: "asc" },
          select: { id: true, name: true, email: true, role: true },
        })
      : [];
  const enrolled = student ? courses.filter(c=>c.enrollments.length) : courses;
  const total = enrolled.reduce((n,c)=>n+c.lessons.length,0);
  const completed = enrolled.reduce((n,c)=>n+c.lessons.filter(l=>l.attempts.some(a=>a.passed)).length,0);
  const enrollmentCount = courses.reduce((n,c)=>n+c._count.enrollments,0);
  return (
    <>
      <div className="bar">
        <span>
          {roles[u.role]} · {u.name}
        </span>
        <Link href="/progress">Прогресс</Link>
        <form action={logout}>
          <button className="quiet">Выйти</button>
        </form>
      </div>
      <div className="dashboard-hero"><div><small>PYTHON / {roles[u.role].toUpperCase()}</small><h1>{student ? "Моё обучение" : "Управление курсами"}</h1><p>{student?"Продолжайте учиться в своём темпе.":"Учебные материалы и результаты в одном кабинете."}</p></div><Link className="hero-action" href="/assistant">✦ Помощник Python →</Link></div>
      <div className="metrics">{(student ? [["Мои курсы",enrolled.length],["Уроки пройдены",completed+" / "+total],["Прогресс",total?Math.round(completed*100/total)+"%":"0%"]] : [["Курсы",courses.length],["Уроки и задания",total],["Записи студентов",enrollmentCount]]).map(([label,value])=><div key={label} className="metric"><small>{label}</small><strong>{value}</strong></div>)}</div>
      {u.role==="ADMIN"&&<section className="data-card"><div><h2>База данных PostgreSQL</h2><p>Пользователи, учебные материалы, попытки и журнал событий.</p></div><Link href="/database">Открыть статистику →</Link></section>}
      {!student && (
        <section>
          <h2>Новый курс</h2>
          <form className="inline" action={createCourse}>
            <input
              aria-label="Название курса"
              placeholder="Название курса"
              required
              maxLength={160}
              name="title"
            />
            <button>Создать</button>
          </form>
        </section>
      )}
      {courses.length === 0 && <p>Доступных курсов пока нет.</p>}
      {courses.map((c) => {
        const done = c.lessons.filter((l) =>
          l.attempts.some((a) => a.passed),
        ).length;
        return (
          <section key={c.id} className="course-card">
            <small>PYTHON · {c.lessons.length} уроков</small>
            <h2>{c.title}</h2>
            {student ? (
              c.enrollments.length ? (
                <>
                  <p>
                    Пройдено {done} из {c.lessons.length}
                  </p>
                  <progress value={done} max={c.lessons.length || 1} />
                  <ol>
                    {c.lessons.map((l) => (
                      <li key={l.id}>
                        <Link href={"/learn/" + l.id}>{l.title}</Link>{" "}
                        <small>
                          {l.attempts.length
                            ? " · " +
                              Math.max(...l.attempts.map((a) => a.score)) +
                              "%"
                            : ""}
                        </small>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <form action={enroll.bind(null, c.id)}>
                  <button>Записаться</button>
                </form>
              )
            ) : (
              <>
                <p>
                  {c.published ? "Опубликован" : "Черновик"} · Записано
                  студентов: {c._count.enrollments}
                </p>
                <Link href={"/manage/" + c.id}>Материалы и журнал →</Link>
              </>
            )}
          </section>
        );
      })}
      {u.role === "ADMIN" && (
        <section>
          <h2>Пользователи ({users.length})</h2>
          {users.map((person) => (
            <div className="row" key={person.id}>
              <span>
                {person.name} · {person.email}
              </span>
              {person.id === u.id ? (
                <em>{roles[person.role]}</em>
              ) : (
                <form className="inline" action={setRole.bind(null, person.id)}>
                  <select
                    aria-label={"Роль " + person.name}
                    name="role"
                    defaultValue={person.role}
                  >
                    {Object.entries(roles).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <button>Сохранить</button>
                </form>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
