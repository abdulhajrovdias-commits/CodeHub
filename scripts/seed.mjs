import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const units = [
  [
    "Первый вывод",
    "print выводит значение на экран. Кавычки ограничивают строку и сами в вывод не попадают.",
    'print("Привет")',
    'Что напечатает print("Python")?',
    "Python",
    "Какая функция выводит текст?",
    ["print", "input", "len"],
  ],
  [
    "Переменные",
    "Присваивание связывает имя со значением. Следующая строка может использовать это имя.",
    "points = 8\npoints = points + 2\nprint(points)",
    "Если x = 7, что напечатает print(x + 4)?",
    "11",
    "Как присвоить переменной n число 3?",
    ["n = 3", "n == 3", "3 = n"],
  ],
  [
    "Ввод и типы",
    "input возвращает строку. Для целочисленной арифметики преобразуйте её с помощью int.",
    "age = int(input())\nprint(age + 1)",
    "Для примера выше введено 19. Что появится на экране?",
    "20",
    "Какой тип у результата input()?",
    ["str", "int", "float"],
  ],
  [
    "Арифметика",
    "Операция // возвращает результат деления с округлением вниз. Операция % вычисляет остаток.",
    "print(17 // 5)\nprint(17 % 5)",
    "Чему равно 23 % 7?",
    "2",
    "Чему равно 9 // 2?",
    ["4", "4.5", "5"],
  ],
  [
    "Условия",
    "Блок if выполняется при истинном условии. Блок else охватывает остальные случаи. Отступ определяет принадлежность к блоку.",
    'n = 4\nif n > 4:\n    print("A")\nelse:\n    print("B")',
    "Какую букву выведет пример?",
    "B",
    "Какой оператор проверяет равенство?",
    ["==", "=", "!="],
  ],
  [
    "Циклы",
    "Цикл for перебирает элементы. У range правая граница исключается.",
    "total = 0\nfor n in range(1, 4):\n    total += n\nprint(total)",
    "Какое число выведет пример?",
    "6",
    "Сколько значений выдаёт range(5)?",
    ["5", "4", "6"],
  ],
  [
    "Коллекции",
    "Список хранит элементы по порядку. Нумерация начинается с нуля. Словарь связывает ключ со значением.",
    'items = ["код", "тест"]\nprint(items[1])',
    "Что выведет пример?",
    "тест",
    "Какая запись создаёт словарь?",
    ['{"балл": 5}', "[5]", "(5,)"],
  ],
  [
    "Функции",
    "Параметр получает значение при вызове. return передаёт результат обратно в вызывающий код.",
    "def double(x):\n    return x * 2\n\nprint(double(6))",
    "Чему равен double(9) для этой функции?",
    "18",
    "Как вернуть значение из функции?",
    ["return", "print", "break"],
  ],
  [
    "Строки",
    "Срез s[a:b] берёт символы от позиции a до позиции b исключительно.",
    's = "Python"\nprint(s[1:4])',
    "Какую строку напечатает пример?",
    "yth",
    "Как вычислить длину строки s?",
    ["len(s)", "s.size()", "count(s)"],
  ],
  [
    "Объекты и классы",
    "Класс описывает поведение объектов. В методе self указывает на текущий экземпляр.",
    "class Counter:\n    def __init__(self):\n        self.value = 1\n\nc = Counter()\nprint(c.value)",
    "Какое число напечатает программа?",
    "1",
    "Какой метод задаёт начальные атрибуты экземпляра?",
    ["__init__", "__len__", "__str__"],
  ],
  [
    "Итоговый тест",
    "Примените сразу три навыка: чтение списка, проверку условия и накопление результата.",
    "def total_even(nums):\n    total = 0\n    for n in nums:\n        if n % 2 == 0:\n            total += n\n    return total",
    "Какое значение вернёт total_even([1, 2, 4, 7])?",
    "6",
    "Что вернёт total_even([])?",
    ["0", "None", "Ошибка"],
  ],
];
try {
  const owner = await db.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { id: "asc" },
  });
  if (!owner) throw Error("Сначала создайте администратора.");
  const key = "python-basics-v1";
  if (!(await db.course.findUnique({ where: { seedKey: key } }))) {
    await db.$transaction(async (tx) => {
      const c = await tx.course.create({
        data: {
          title: "Основы Python",
          ownerId: owner.id,
          published: true,
          seedKey: key,
        },
      });
      for (const [
        i,
        [title, theory, example, task, answer, quiz, choices],
      ] of units.entries()) {
        const rotation = (i + 1) % choices.length;
        await tx.lesson.create({
          data: {
            courseId: c.id,
            title,
            theory,
            example,
            questions: {
              create: [
                { prompt: task, expected: answer, options: [] },
                {
                  prompt: quiz,
                  expected: choices[0],
                  options: [
                    ...choices.slice(rotation),
                    ...choices.slice(0, rotation),
                  ],
                },
              ],
            },
          },
        });
      }
    });
  }
  console.log("Курс «Основы Python» готов.");
} finally {
  await db.$disconnect();
}
