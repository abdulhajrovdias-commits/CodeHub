import Link from "next/link";
import { notFound } from "next/navigation";
import { manageCourse } from "../../../../../lib/actions";
import { db } from "../../../../../lib/db";
import { editLesson } from "./actions";
export default async function Edit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; lessonId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const p = await params,
    id = Number(p.id),
    lessonId = Number(p.lessonId);
  await manageCourse(id);
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, courseId: id },
    include: {
      questions: { orderBy: { id: "asc" } },
      exam: { include: { _count: { select: { runs: true } } } },
      coding: true,
    },
  });
  if (!lesson) notFound();
  const q = await searchParams,
    locked = Boolean(lesson.exam?._count.runs);
  const cases = lesson.coding?.cases as
    | { input: string; expected: string }[]
    | undefined;
  return (
    <>
      <Link href={"/manage/" + id}>← Материалы курса</Link>
      <h1>Редактировать урок</h1>
      {q.saved && <p role="status">Изменения сохранены.</p>}
      {q.error && <p role="alert">Проверьте поля и варианты ответа.</p>}
      <section>
        <form action={editLesson.bind(null, id, lessonId)}>
          <label>
            Название
            <input
              name="title"
              defaultValue={lesson.title}
              required
              maxLength={160}
            />
          </label>
          <label>
            Теория или условие
            <textarea
              name="theory"
              defaultValue={lesson.theory}
              maxLength={10000}
              rows={5}
            />
          </label>
          <label>
            Пример Python
            <textarea
              name="example"
              className="code"
              defaultValue={lesson.example}
              maxLength={8000}
              rows={5}
            />
          </label>
          {locked ? (
            <p>
              Тест уже использовался. Вопросы сохранены для корректности прежних
              попыток. Новую редакцию вопросов можно импортировать как новый
              тест.
            </p>
          ) : (
            lesson.questions.map((q, i) => (
              <fieldset key={q.id}>
                <legend>Вопрос {i + 1}</legend>
                <label>
                  Формулировка
                  <textarea
                    name={"prompt" + q.id}
                    defaultValue={q.prompt}
                    required
                    maxLength={500}
                  />
                </label>
                {q.options.length > 0 && (
                  <label>
                    Варианты (каждый с новой строки)
                    <textarea
                      name={"options" + q.id}
                      defaultValue={q.options.join("\n")}
                      required
                      rows={4}
                    />
                  </label>
                )}
                <label>
                  Правильный ответ
                  <textarea
                    name={"expected" + q.id}
                    defaultValue={q.expected}
                    required
                    maxLength={4000}
                  />
                </label>
              </fieldset>
            ))
          )}
          {cases?.map((c, i) => (
            <fieldset key={i}>
              <legend>Скрытый тест {i + 1}</legend>
              <label>
                Ввод
                <textarea
                  name={"input" + (i + 1)}
                  defaultValue={c.input}
                  maxLength={4000}
                />
              </label>
              <label>
                Ожидаемый вывод
                <textarea
                  name={"output" + (i + 1)}
                  defaultValue={c.expected}
                  maxLength={4000}
                />
              </label>
            </fieldset>
          ))}
          <button>Сохранить изменения</button>
        </form>
      </section>
    </>
  );
}
