import Link from "next/link";
import { manageCourse } from "../../../../lib/actions";
import { db } from "../../../../lib/db";
import { createCoding } from "./actions";
export default async function Coding({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const id = Number((await params).id),
    course = await manageCourse(id),
    q = await searchParams;
  const tasks = await db.lesson.findMany({
    where: { courseId: id, coding: { isNot: null } },
    select: { id: true, title: true },
  });
  return (
    <>
      <Link href={"/manage/" + id}>← {course.title}</Link>
      <h1>Задания по программированию</h1>
      {q.saved && <p>Задание добавлено.</p>}
      {q.error && <p role="alert">Проверьте заполненные поля.</p>}
      <section>
        <h2>Новое задание</h2>
        <form action={createCoding.bind(null, id)}>
          <label>
            Название
            <input required name="title" maxLength={160} />
          </label>
          <label>
            Условие и формат ввода/вывода
            <textarea required name="theory" maxLength={10000} />
          </label>
          <label>
            Начальный код
            <textarea className="code" name="example" maxLength={8000} />
          </label>
          <p>
            Три скрытых теста. Вывод сравнивается с эталоном после удаления
            внешних пробелов. Пустой ввод или вывод допустим.
          </p>
          {[1, 2, 3].map((n) => (
            <fieldset key={n}>
              <legend>Тест {n}</legend>
              <label>
                Ввод
                <textarea name={"input" + n} maxLength={4000} />
              </label>
              <label>
                Ожидаемый вывод
                <textarea name={"output" + n} maxLength={4000} />
              </label>
            </fieldset>
          ))}
          <button>Создать задание</button>
        </form>
      </section>
      <section>
        <h2>Задания курса</h2>
        {tasks.map((t) => (
          <p key={t.id}>{t.title}</p>
        ))}
      </section>
    </>
  );
}
