import Link from "next/link";
import { db } from "../../../lib/db";
import { viewer } from "../../../lib/session";
import { notFound } from "next/navigation";
import Print from "./Print";
export default async function Certificate({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await viewer(),
    { id } = await params;
  const c = await db.certificate.findUnique({
    where: { id },
    include: { course: { select: { ownerId: true } } },
  });
  if (
    !c ||
    !(
      c.userId === user.id ||
      user.role === "ADMIN" ||
      (user.role === "TEACHER" && c.course.ownerId === user.id)
    )
  )
    notFound();
  return (
    <>
      <div className="no-print">
        <Link href="/">← Кабинет</Link>
      </div>
      <section className="certificate">
        <span className="cert-brand">CODEHUB · PYTHON</span>
        <h1>Сертификат</h1>
        <p>об окончании учебного курса</p>
        <h2>{c.studentName}</h2>
        <p>успешно завершил(а) курс</p>
        <h3>{c.courseTitle}</h3>
        <p>
          Дата выдачи:{" "}
          {c.issuedAt.toLocaleDateString("ru-RU", {
            timeZone: "Asia/Qyzylorda",
          })}
        </p>
        <small>Номер сертификата: {c.id}</small>
      </section>
      <Print />
    </>
  );
}
