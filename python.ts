import type { NextApiRequest, NextApiResponse } from "next";
import { createHash } from "node:crypto";
import { db } from "../../lib/db";
type Result = { status: string; stdout: string; stderr: string };
async function run(code: string, stdin: string): Promise<Result> {
  const endpoint = process.env.PYTHON_RUNNER_URL;
  if (!endpoint) throw Error("Runner unavailable");
  const response = await fetch(endpoint + "/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, stdin }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Error("Runner unavailable");
  return response.json();
}
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  try {
    if (
      !req.headers.origin ||
      new URL(req.headers.origin).host !== req.headers.host ||
      !req.headers["content-type"]?.startsWith("application/json")
    )
      return res.status(403).end();
    const token = req.cookies.codehub_session;
    const session =
      token &&
      (await db.session.findUnique({
        where: { hash: createHash("sha256").update(token).digest("hex") },
        include: { user: true },
      }));
    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.user.role !== "STUDENT"
    )
      return res.status(403).json({ error: "Войдите как студент." });
    const { lessonId, code, stdin = "", mode } = req.body ?? {};
    if (
      !Number.isSafeInteger(lessonId) ||
      lessonId < 1 ||
      lessonId > 2147483647 ||
      typeof code !== "string" ||
      code.length > 8000 ||
      !code.trim() ||
      typeof stdin !== "string" ||
      stdin.length > 4000 ||
      !["run", "grade"].includes(mode)
    )
      return res.status(400).json({ error: "Проверьте код и входные данные." });
    const lesson = await db.lesson.findFirst({
      where: {
        id: lessonId,
        exam: null,
        course: {
          published: true,
          enrollments: { some: { userId: session.userId } },
        },
      },
      include: { coding: true },
    });
    if (!lesson || (mode === "grade" && !lesson.coding))
      return res.status(404).json({ error: "Задание недоступно." });
    const key = "python:" + session.userId;
    const [limit] = await db.$queryRaw<
      { count: number }[]
    >`INSERT INTO "LoginLimit" (key,count,started) VALUES (${key},1,NOW()) ON CONFLICT (key) DO UPDATE SET count=CASE WHEN "LoginLimit".started<NOW()-INTERVAL '1 minute' THEN 1 ELSE "LoginLimit".count+1 END, started=CASE WHEN "LoginLimit".started<NOW()-INTERVAL '1 minute' THEN NOW() ELSE "LoginLimit".started END RETURNING count`;
    if (limit.count > 12)
      return res
        .status(429)
        .json({ error: "Подождите минуту перед новым запуском." });
    if (mode === "run") return res.json(await run(code, stdin));
    const cases = lesson.coding!.cases as { input: string; expected: string }[];
    const answers = [];
    for (const [i, c] of cases.entries()) {
      const result = await run(code, c.input);
      answers.push({
        question: "Скрытый тест " + (i + 1),
        value:
          result.status === "ok"
            ? "Программа выполнена"
            : "Ошибка или ограничение ресурсов",
        correct:
          result.status === "ok" &&
          result.stdout.replaceAll("\r\n", "\n").trim() ===
            c.expected.replaceAll("\r\n", "\n").trim(),
      });
    }
    const score = Math.round(
      (100 * answers.filter((a) => a.correct).length) / answers.length,
    );
    await db.attempt.create({
      data: {
        studentId: session.userId,
        lessonId,
        score,
        passed: answers.every((a) => a.correct),
        answers: [
          ...answers,
          { question: "Код решения", value: code, correct: score === 100 },
        ],
      },
    });
    return res.json({ score, answers });
  } catch {
    return res
      .status(503)
      .json({ error: "Исполнитель занят или недоступен. Попробуйте ещё раз." });
  }
}
export const config = { api: { bodyParser: { sizeLimit: "64kb" } } };
