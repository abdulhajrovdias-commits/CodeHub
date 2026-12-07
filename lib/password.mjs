import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const digest = await derive(password, salt, 64);
  return salt + "." + digest.toString("hex");
}
export async function verify(password, hash) {
  const [salt, hex] = hash.split(".");
  return timingSafeEqual(
    await derive(password, salt, 64),
    Buffer.from(hex, "hex"),
  );
}
