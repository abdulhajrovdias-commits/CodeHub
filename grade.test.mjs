import test from "node:test";
import assert from "node:assert/strict";
import { grade } from "../lib/grade.mjs";
import { verify, hashPassword } from "../lib/password.mjs";
const q = [
  { id: 1, prompt: "Вывод", expected: "Python" },
  { id: 2, prompt: "Сумма", expected: "4" },
];
test("Частичный результат сохраняет ответы; регистр значим", () => {
  const a = grade(q, (id) => (id === 1 ? "python" : "4"));
  assert.equal(a.score, 50);
  assert.equal(a.passed, false);
  assert.equal(a.answers[0].value, "python");
});
test("Все верные ответы завершают урок", () =>
  assert.equal(grade(q, (id) => (id === 1 ? " Python " : "4")).passed, true));
test("Пропущенный ответ недопустим", () =>
  assert.throws(() => grade(q, () => null)));
test("Хеш проверяется только с исходным паролем", async () => {
  const hash = await hashPassword("sample password");
  assert.ok(await verify("sample password", hash));
  assert.equal(await verify("sample Password", hash), false);
});
