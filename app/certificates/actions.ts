"use server";
import { db } from "../../lib/db";
import { viewer } from "../../lib/session";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
export async function issueCertificate(courseId: number) {
  const user = await viewer();
  if (user.role !== "STUDENT") notFound();
  const existing = await db.certificate.findUnique({
    where: { userId_courseId: { userId: user.id, courseId } },
  });
  if (existing) redirect("/certificates/" + existing.id);
  const course = await db.course.findFirst({
    where: {
      id: courseId,
      published: true,
      enrollments: { some: { userId: user.id } },
    },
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
    },
  });
  if (
    !course ||
    !course.lessons.length ||
    course.lessons.some((l) => !l.attempts.length)
  )
    redirect("/certificates?error=progress");
  const certificate = await db.certificate.upsert({
    where: { userId_courseId: { userId: user.id, courseId } },
    create: {
      id: randomUUID(),
      userId: user.id,
      courseId,
      studentName: user.name,
      courseTitle: course.title,
    },
    update: {},
  });
  redirect("/certificates/" + certificate.id);
}
