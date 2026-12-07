"use server";
import { manageCourse } from "../../../../lib/actions";
import { db } from "../../../../lib/db";
import { keys } from "../../../../lib/exam/rules";
import { readExam } from "../../../../lib/exam/import";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
const config = (f: FormData) => ({
  final: f.has("final"),
  rules: keys.filter((k) => f.has(k)),
});
export async function createExam(courseId: number, f: FormData) {
  await manageCourse(courseId);
  const url = "/manage/" + courseId + "/tests";
  const title = String(f.get("title") ?? "").trim();
  if (!title || title.length > 160)
    redirect(
      url + "?error=" + encodeURIComponent("Введите название до 160 символов."),
    );
  let questions;
  try {
    questions = await readExam(f.get("file") as File);
  } catch (e) {
    redirect(
      url +
        "?error=" +
        encodeURIComponent(e instanceof Error ? e.message : "Ошибка импорта."),
    );
  }
  await db.lesson.create({
    data: {
      courseId,
      title,
      theory: "Выберите один ответ на каждый вопрос.",
      example: "",
      questions: { create: questions },
      exam: { create: config(f) },
    },
  });
  revalidatePath("/manage/" + courseId);
  redirect(url + "?saved=1");
}
export async function updateExam(
  courseId: number,
  lessonId: number,
  f: FormData,
) {
  await manageCourse(courseId);
  await db.exam.update({
    where: { lessonId, lesson: { courseId } },
    data: config(f),
  });
  redirect("/manage/" + courseId + "/tests?saved=1");
}
