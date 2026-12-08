import Link from "next/link";
import { db } from "../../lib/db";
import { viewer } from "../../lib/session";
import { notFound } from "next/navigation";
import { issueCertificate } from "./actions";
export default async function Certificates({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await viewer();
  if (user.role !== "STUDENT") notFound();
  const q = await searchParams;
  const courses = await db.course.findMany({
    where: { published: true, enrollments: { some: { userId: user.id } } },
    include: {
      lessons: {
        select: {
          id: true,
          attempts: {
            where: { studentId: user.id, passed: true },
            take: 1,
            select: { id: true },
          },
        },
      },
      certificates: { where: { userId: user.id } },
    },
  });
  const certificates = await db.certificate.findMany({
    where: { userId: user.id },
    orderBy: { issuedAt: "desc" },
  });
  return (
    <>
      <Link href="/">← Кабинет</Link>
      <h1>Мои сертификаты</h1>
      <p>
        Сертификат платформы выдаётся после успешного завершения всех уроков
        курса.
      </p>
      {q.error && <p role="alert">Сначала завершите курс.</p>}
      {certificates.map((c) => (
        <section key={c.id}>
          <h2>{c.courseTitle}</h2>
          <Link href={"/certificates/" + c.id}>Открыть сертификат →</Link>
        </section>
      ))}
      {courses
        .filter((c) => !c.certificates.length)
        .map((c) => {
          const done = c.lessons.filter((l) => l.attempts.length).length;
          return (
            <section key={c.id}>
              <h2>{c.title}</h2>
              <p>
                Пройдено {done} из {c.lessons.length}
              </p>
              <progress value={done} max={c.lessons.length || 1} />
              <form action={issueCertificate.bind(null, c.id)}>
                <button
                  disabled={!c.lessons.length || done !== c.lessons.length}
                >
                  Получить сертификат
                </button>
              </form>
            </section>
          );
        })}
      {!courses.length && !certificates.length && (
        <p>Запишитесь на курс в кабинете.</p>
      )}
    </>
  );
}
