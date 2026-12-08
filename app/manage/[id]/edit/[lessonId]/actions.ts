"use server";
import { db } from "../../../../../lib/db";
import { manageCourse } from "../../../../../lib/actions";
import { redirect, notFound } from "next/navigation";
export async function editLesson(
  courseId: number,
  lessonId: number,
  f: FormData,
) {
  await manageCourse(courseId);
  const url = "/manage/" + courseId + "/edit/" + lessonId;
  const title = String(f.get("title") ?? "").trim(),
    theory = String(f.get("theory") ?? ""),
    example = String(f.get("example") ?? "");
  if (
    !title ||
    title.length > 160 ||
    theory.length > 10000 ||
    example.length > 8000
  )
    redirect(url + "?error=1");
  const success = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Lesson" WHERE id=${lessonId} FOR UPDATE`;
    const lesson = await tx.lesson.findFirst({
      where: { id: lessonId, courseId },
      include: {
        questions: true,
        exam: { include: { _count: { select: { runs: true } } } },
        coding: true,
      },
    });
    if (!lesson) notFound();
    const updated = [];
    if (!lesson.exam?._count.runs) {
      for (const q of lesson.questions) {
        const prompt = String(f.get("prompt" + q.id) ?? "").trim(),
          expected = String(f.get("expected" + q.id) ?? "").trim();
        const options = q.options.length
          ? String(f.get("options" + q.id) ?? "")
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
        if (
          !prompt ||
          prompt.length > 500 ||
          !expected ||
          expected.length > 4000 ||
          (q.options.length &&
            (options.length < 2 ||
              options.length > 4 ||
              new Set(options).size !== options.length ||
              options.some((o) => o.length > 200) ||
              !options.includes(expected)))
        )
          return false;
        updated.push({ id: q.id, prompt, expected, options });
      }
    }
    if (lesson.coding) {
      const cases = [1, 2, 3].map((n) => ({
        input: String(f.get("input" + n) ?? ""),
        expected: String(f.get("output" + n) ?? ""),
      }));
      if (cases.some((c) => c.input.length > 4000 || c.expected.length > 4000))
        return false;
      await tx.codingTask.update({ where: { lessonId }, data: { cases } });
    }
    await tx.lesson.update({
      where: { id: lessonId },
      data: { title, theory, example },
    });
    for (const { id, ...data } of updated)
      await tx.question.update({ where: { id }, data });
    return true;
  });
  redirect(url + (success ? "?saved=1" : "?error=1"));
}
