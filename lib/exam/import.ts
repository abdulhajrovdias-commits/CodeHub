import { Workbook } from "exceljs";
import { fromBuffer } from "yauzl";
import { headers } from "./rules";

async function checkArchive(bytes: Buffer) {
  await new Promise<void>((resolve, reject) => {
    fromBuffer(bytes, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return reject(Error("Файл должен быть книгой XLSX."));
      let expanded = 0,
        files = 0;
      zip.on("error", () => reject(Error("Повреждённый архив XLSX.")));
      zip.on("end", resolve);
      zip.on("entry", (entry) => {
        expanded += entry.uncompressedSize;
        if (++files > 150 || expanded > 4 * 1024 * 1024) {
          zip.close();
          reject(
            Error("Книга слишком большая. Скопируйте вопросы в чистый шаблон."),
          );
          return;
        }
        zip.readEntry();
      });
      zip.readEntry();
    });
  });
}
export async function readExam(file: File) {
  if (
    !file ||
    typeof file.arrayBuffer !== "function" ||
    !file.name.toLowerCase().endsWith(".xlsx") ||
    file.size > 512 * 1024
  )
    throw Error("Выберите файл .xlsx размером до 512 КБ.");
  const bytes = Buffer.from(await file.arrayBuffer());
  await checkArchive(bytes);
  const book = new Workbook();
  try {
    await book.xlsx.load(
      bytes as unknown as Parameters<typeof book.xlsx.load>[0],
    );
  } catch {
    throw Error("Не удалось открыть книгу Excel.");
  }
  const sheet = book.worksheets[0];
  if (
    !sheet ||
    sheet.columnCount > 6 ||
    sheet.rowCount > 101 ||
    headers.some((s, i) => sheet.getCell(1, i + 1).text.trim() !== s)
  )
    throw Error(
      "Используйте заголовки шаблона и до 100 вопросов на первом листе.",
    );
  const questions = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const cells = headers.map((_, i) => sheet.getCell(r, i + 1).value);
    if (cells.every((v) => v == null || v === "")) continue;
    if (
      cells.some(
        (v) => v != null && typeof v !== "string" && typeof v !== "number",
      )
    )
      throw Error("Строка " + r + ": используйте текст или числа без формул.");
    const [prompt, ...rest] = cells.map((v) => String(v ?? "").trim());
    const answer = rest.pop()!;
    const options = rest.filter(Boolean);
    if (
      !prompt ||
      prompt.length > 500 ||
      options.length < 2 ||
      options.some((o, i) => o !== rest[i] || o.length > 200) ||
      new Set(options).size !== options.length ||
      !/^[1-4]$/.test(answer) ||
      +answer > options.length
    )
      throw Error(
        "Строка " +
          r +
          ": нужны вопрос, 2–4 разных варианта подряд и номер верного варианта.",
      );
    questions.push({ prompt, options, expected: options[+answer - 1] });
  }
  if (!questions.length) throw Error("Добавьте хотя бы один вопрос.");
  return questions;
}
