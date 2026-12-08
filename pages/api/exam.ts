import type { NextApiRequest, NextApiResponse } from "next";
import { createHash } from "node:crypto";
import { db } from "../../lib/db";
import { grade } from "../../lib/grade.mjs";

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const clientKinds = new Set([
  "clipboard",
  "tabs",
  "devtools",
  "context",
  "fullscreen",
]);
class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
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
      throw new RequestError(403, "Запрос отклонён.");
    const sid = req.cookies.codehub_session;
    const session =
      sid &&
      (await db.session.findUnique({
        where: { hash: hash(sid) },
        include: { user: { select: { role: true } } },
      }));
    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.user.role !== "STUDENT"
    )
      throw new RequestError(403, "Войдите как студент.");
    const {
      lessonId,
      runId,
      op,
      tab,
      profile,
      kind,
      answers,
      questionId,
      value,
    } = req.body ?? {};
    if (
      !Number.isSafeInteger(lessonId) ||
      lessonId <= 0 ||
      lessonId > 2147483647 ||
      !["start", "tick", "event", "finish", "save"].includes(op) ||
      ![tab, profile].every(
        (k) => typeof k === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(k),
      )
    )
      throw new RequestError(400, "Некорректный запрос.");
    const userId = session.userId;
    const ip = hash(req.socket.remoteAddress ?? "unknown");
    const browser = hash(profile + "|" + (req.headers["user-agent"] ?? ""));
    const actor = hash(session.hash + "|" + tab);
    const payload = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${userId}::integer, ${lessonId}::integer)`;
      await tx.$queryRaw`SELECT id FROM "Lesson" WHERE id=${lessonId} FOR UPDATE`;
      const exam = await tx.exam.findFirst({
        where: {
          lessonId,
          lesson: {
            course: { published: true, enrollments: { some: { userId } } },
          },
        },
      });
      if (!exam) throw new RequestError(404, "Тест недоступен.");
      let run = await tx.examRun.findFirst({
        where: { lessonId, userId, attemptId: null },
      });
      if (op !== "start" && (!run || run.id !== runId))
        throw new RequestError(
          409,
          "Попытка завершена или недоступна. Обновите страницу.",
        );
      if (!run) {
        if (
          exam.final &&
          (await tx.examRun.findFirst({
            where: { lessonId, userId, attemptId: { not: null } },
          }))
        )
          throw new RequestError(409, "Итоговый тест уже сдан.");
        run = await tx.examRun.create({
          data: {
            lessonId,
            userId,
            final: exam.final,
            deadline: exam.durationMinutes
              ? new Date(Date.now() + exam.durationMinutes * 60000)
              : null,
            draft: {},
            rules: exam.rules,
            ip: exam.rules.includes("ip") ? ip : "",
            browser: exam.rules.includes("browser") ? browser : "",
            actor: exam.rules.includes("parallel") ? actor : "",
          },
        });
      }
      const now = new Date();
      const expired = Boolean(run.deadline && run.deadline <= now);
      const draft = (run.draft ?? {}) as Record<string, string>;
      if (expired) {
        const questions = await tx.question.findMany({
          where: { lessonId },
          orderBy: { id: "asc" },
        });
        const graded = questions.map((q) => ({
          question: q.prompt,
          value: draft[q.id] ?? "Без ответа",
          correct: draft[q.id] === q.expected,
        }));
        const score = Math.round(
          (100 * graded.filter((a) => a.correct).length) / graded.length,
        );
        const attempt = await tx.attempt.create({
          data: {
            studentId: userId,
            lessonId,
            answers: graded,
            score,
            passed: graded.every((a) => a.correct),
          },
        });
        await tx.examRun.update({
          where: { id: run.id },
          data: { attemptId: attempt.id },
        });
        return { expired: true, score };
      }
      if (op === "save") {
        if (!Number.isSafeInteger(questionId) || typeof value !== "string")
          throw new RequestError(400, "Некорректный ответ.");
        const q = await tx.question.findFirst({
          where: { id: questionId, lessonId },
          select: { options: true },
        });
        if (!q || !q.options.includes(value))
          throw new RequestError(400, "Некорректный ответ.");
        draft[questionId] = value;
        await tx.examRun.update({ where: { id: run.id }, data: { draft } });
      }
      const events = new Set<string>();
      if (run.rules.includes("ip") && run.ip !== ip) events.add("ip");
      if (run.rules.includes("browser") && run.browser !== browser)
        events.add("browser");
      if (
        run.rules.includes("parallel") &&
        run.actor !== actor &&
        now.getTime() - run.lastSeen.getTime() < 45000
      )
        events.add("parallel");
      if (op === "event" && clientKinds.has(kind) && run.rules.includes(kind))
        events.add(kind);
      for (const k of events) {
        const recent = await tx.examEvent.findFirst({
          where: {
            runId: run.id,
            kind: k,
            createdAt: { gt: new Date(now.getTime() - 5000) },
          },
        });
        if (!recent)
          await tx.examEvent.create({ data: { runId: run.id, kind: k } });
      }
      await tx.examRun.update({
        where: { id: run.id },
        data: {
          lastSeen: now,
          ip: run.rules.includes("ip") ? ip : "",
          browser: run.rules.includes("browser") ? browser : "",
          actor: run.rules.includes("parallel") ? actor : "",
        },
      });
      if (op === "start") {
        const questions = await tx.question.findMany({
          where: { lessonId },
          select: { id: true, prompt: true, options: true },
          orderBy: { id: "asc" },
        });
        return {
          runId: run.id,
          rules: run.rules,
          questions,
          deadline: run.deadline?.toISOString() ?? null,
          serverTime: now.toISOString(),
          draft,
        };
      }
      if (op === "finish") {
        const questions = await tx.question.findMany({
          where: { lessonId },
          orderBy: { id: "asc" },
        });
        let result;
        try {
          result = grade(questions, (id: number) => {
            const q = questions.find((q) => q.id === id)!;
            const answer = answers?.[String(id)];
            return q.options.includes(answer) ? answer : undefined;
          });
        } catch {
          throw new RequestError(400, "Ответьте на все вопросы.");
        }
        const attempt = await tx.attempt.create({
          data: { studentId: userId, lessonId, ...result },
        });
        await tx.examRun.update({
          where: { id: run.id },
          data: { attemptId: attempt.id },
        });
        return { score: attempt.score };
      }
      return { ok: true };
    });
    return res.json(payload);
  } catch (e) {
    if (e instanceof RequestError)
      return res.status(e.status).json({ error: e.message });
    console.error(
      "exam request failed",
      e instanceof Error ? e.name : "unknown",
    );
    return res
      .status(500)
      .json({ error: "Не удалось сохранить запрос. Попробуйте ещё раз." });
  }
}
export const config = { api: { bodyParser: { sizeLimit: "64kb" } } };
