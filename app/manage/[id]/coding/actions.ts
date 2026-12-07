"use server";
import { manageCourse } from "../../../../lib/actions";
import { db } from "../../../../lib/db";
import { redirect } from "next/navigation";
export async function createCoding(id: number, f: FormData) {
  await manageCourse(id);
  const title = String(f.get("title") ?? "").trim(),
    theory = String(f.get("theory") ?? "").trim(),
    example = String(f.get("example") ?? "");
  const cases = [1, 2, 3].map((n) => ({
    input: String(f.get("input" + n) ?? ""),
    expected: String(f.get("output" + n) ?? ""),
  }));
  const url = "/manage/" + id + "/coding";
  if (
    !title ||
    title.length > 160 ||
    !theory ||
    theory.length > 10000 ||
    example.length > 8000 ||
    cases.some((c) => c.input.length > 4000 || c.expected.length > 4000)
  )
    redirect(url + "?error=1");
  await db.lesson.create({
    data: {
      courseId: id,
      title,
      theory,
      example,
      coding: { create: { cases } },
    },
  });
  redirect(url + "?saved=1");
}
