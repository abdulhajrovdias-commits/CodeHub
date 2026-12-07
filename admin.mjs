import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../lib/password.mjs";
const db = new PrismaClient();
try {
  const email = (process.argv[2] ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email))
    throw Error("Укажите почту: npm run admin -- admin@example.org");
  const password = randomBytes(18).toString("base64url");
  // Bootstrap only while the database has no administrator.
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.user.count({ where: { role: "ADMIN" } }))
      throw Error("Администратор уже существует.");
    await tx.user.create({
      data: {
        email,
        name: "Администратор",
        role: "ADMIN",
        passwordHash: await hashPassword(password),
      },
    });
  });
  console.log(
    "Администратор:",
    email,
    "\nПароль (сохраните сейчас):",
    password,
  );
} finally {
  await db.$disconnect();
}
