import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "./db";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export async function viewer() {
  const raw = (await cookies()).get("codehub_session")?.value;
  const session =
    raw &&
    (await db.session.findUnique({
      where: { hash: digest(raw) },
      include: { user: true },
    }));
  if (!session || session.expiresAt <= new Date()) redirect("/login");
  return session.user;
}
export async function enter(userId: number) {
  const raw = randomBytes(32).toString("hex"),
    expires = new Date(Date.now() + 7 * 86400000);
  await db.session.create({
    data: { hash: digest(raw), userId, expiresAt: expires },
  });
  (await cookies()).set("codehub_session", raw, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE !== "false",
    expires,
    path: "/",
  });
  redirect("/");
}
export async function leave() {
  const jar = await cookies(),
    raw = jar.get("codehub_session")?.value;
  if (raw) await db.session.deleteMany({ where: { hash: digest(raw) } });
  jar.delete("codehub_session");
  redirect("/login");
}
