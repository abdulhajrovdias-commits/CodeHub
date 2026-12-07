"use server";
import { db } from "./db";
import { enter, leave, viewer } from "./session";
import { hashPassword, verify } from "./password.mjs";
import { grade } from "./grade.mjs";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function requireText(f: FormData, k: string, max: number) {
  const s = field(f, k);
  if (!s || s.length > max) throw Error("Проверьте заполненные поля.");
  return s;
}
export async function authenticate(f: FormData) {
  const email = field(f, "email").toLowerCase(),
    password = String(f.get("password") ?? "");
  const register = field(f, "mode") === "register";
  if (
    !/^\S+@\S+\.\S+$/.test(email) ||
    email.length > 254 ||
    !password ||
    password.length > 256
  )
    redirect("/login?error=input");
  const key = email;
  const [limit] = await db.$queryRaw<
    { count: number }[]
  >`INSERT INTO "LoginLimit" (key,count,started) VALUES (${key},1,NOW()) ON CONFLICT (key) DO UPDATE SET count=CASE WHEN "LoginLimit".started<NOW()-INTERVAL '10 minutes' THEN 1 ELSE "LoginLimit".count+1 END, started=CASE WHEN "LoginLimit".started<NOW()-INTERVAL '10 minutes' THEN NOW() ELSE "LoginLimit".started END RETURNING count`;
  if (limit.count > 20) redirect("/login?error=limit");
  if (register) {
    const name = field(f, "name");
    if (!name || name.length > 100 || password.length < 10)
      redirect("/login?error=input");
    const result = await db.user.createMany({
      data: [{ name, email, passwordHash: await hashPassword(password) }],
      skipDuplicates: true,
    });
    if (!result.count) redirect("/login?error=used");
  } else {
    const user = await db.user.findUnique({ where: { email } });
    if (!user || !(await verify(password, user.passwordHash)))
      redirect("/login?error=login");
  }
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  await enter(user.id);
}
export async function logout() {
  await leave();
}
export async function manageCourse(id: number) {
  const u = await viewer();
  const course = await db.course.findUnique({ where: { id } });
  if (
    !course ||
    !(u.role === "ADMIN" || (u.role === "TEACHER" && course.ownerId === u.id))
  )
    notFound();
  return course;
}
export async function createCourse(f: FormData) {
  const u = await viewer();
  if (u.role === "STUDENT") notFound();
  const c = await db.course.create({
    data: { title: requireText(f, "title", 160), ownerId: u.id },
  });
  redirect("/manage/" + c.id);
}
export async function publish(id: number, f: FormData) {
  await manageCourse(id);
  if (!(await db.lesson.count({ where: { courseId: id } })))
    throw Error("Добавьте урок.");
  await db.course.update({
    where: { id },
    data: { published: field(f, "state") === "on" },
  });
  revalidatePath("/");
  revalidatePath("/manage/" + id);
}
export async function addLesson(id: number, f: FormData) {
  await manageCourse(id);
  const choices = [1, 2, 3].map((i) => requireText(f, "choice" + i, 200));
  if (new Set(choices).size !== 3) redirect("/manage/" + id + "?error=choices");
  const correct = Number(field(f, "correct")) - 1;
  if (!Number.isInteger(correct) || correct < 0 || correct > 2) notFound();
  await db.lesson.create({
    data: {
      courseId: id,
      title: requireText(f, "title", 160),
      theory: requireText(f, "theory", 10000),
      example: requireText(f, "example", 4000),
      questions: {
        create: [
          {
            prompt: requireText(f, "task", 500),
            expected: requireText(f, "expected", 4000),
            options: [],
          },
          {
            prompt: requireText(f, "quiz", 500),
            expected: choices[correct],
            options: choices,
          },
        ],
      },
    },
  });
  revalidatePath("/manage/" + id);
}
export async function enroll(id: number) {
  const u = await viewer();
  if (
    u.role !== "STUDENT" ||
    !(await db.course.findFirst({ where: { id, published: true } }))
  )
    notFound();
  await db.enrollment.upsert({
    where: { courseId_userId: { courseId: id, userId: u.id } },
    create: { courseId: id, userId: u.id },
    update: {},
  });
  revalidatePath("/");
}
export async function submit(id: number, f: FormData) {
  const u = await viewer();
  const l = await db.lesson.findFirst({
    where: {
      id,
      exam: null,
      coding: null,
      course: { published: true, enrollments: { some: { userId: u.id } } },
    },
    include: { questions: { orderBy: { id: "asc" } } },
  });
  if (!l || u.role !== "STUDENT") notFound();
  const result = grade(l.questions, (qid: number) => f.get("q" + qid));
  await db.attempt.create({
    data: { studentId: u.id, lessonId: id, ...result },
  });
  redirect("/learn/" + id + "#results");
}
export async function comment(id: number, f: FormData) {
  const a = await db.attempt.findUniqueOrThrow({
    where: { id },
    include: { lesson: true },
  });
  await manageCourse(a.lesson.courseId);
  await db.attempt.update({
    where: { id },
    data: { feedback: field(f, "feedback").slice(0, 2000) },
  });
  revalidatePath("/manage/" + a.lesson.courseId);
}
export async function setRole(id: number, f: FormData) {
  const u = await viewer(),
    role = field(f, "role") as Role;
  if (u.role !== "ADMIN" || id === u.id || !Object.values(Role).includes(role))
    notFound();
  await db.$transaction([
    db.user.update({ where: { id }, data: { role } }),
    db.session.deleteMany({ where: { userId: id } }),
  ]);
  revalidatePath("/");
}
