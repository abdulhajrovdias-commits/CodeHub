export function grade(questions, submitted) {
  if (!questions.length) throw new Error("Нет заданий");
  const answers = questions.map((q) => {
    const value = submitted(q.id);
    if (typeof value !== "string" || !value.trim() || value.length > 4000)
      throw new Error("Заполните все ответы (до 4000 символов).");
    const normalize = (s) => s.trim().replaceAll("\r\n", "\n");
    return {
      question: q.prompt,
      value,
      correct: normalize(value) === normalize(q.expected),
    };
  });
  const count = answers.filter((a) => a.correct).length;
  return {
    answers,
    score: Math.round((count * 100) / answers.length),
    passed: count === answers.length,
  };
}
