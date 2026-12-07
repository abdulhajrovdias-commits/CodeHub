import { authenticate } from "../../lib/actions";
const errors: Record<string, string> = {
  limit: "Слишком много попыток. Попробуйте через 10 минут.",
  input: "Проверьте почту, имя и длину пароля.",
  used: "Этот адрес уже зарегистрирован.",
  login: "Проверьте почту и пароль.",
};
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <>
      <h1>Начните изучать Python</h1>
      {error && <p role="alert">{errors[error]}</p>}
      <div className="grid">
        {[false, true].map((reg) => (
          <section key={String(reg)}>
            <h2>{reg ? "Регистрация студента" : "Вход в кабинет"}</h2>
            <form action={authenticate}>
              <input
                type="hidden"
                name="mode"
                value={reg ? "register" : "login"}
              />
              {reg && (
                <label>
                  Имя
                  <input
                    name="name"
                    required
                    maxLength={100}
                    autoComplete="name"
                  />
                </label>
              )}
              <label>
                Электронная почта
                <input
                  type="email"
                  required
                  name="email"
                  maxLength={254}
                  autoComplete="email"
                />
              </label>
              <label>
                {reg ? "Пароль (от 10 символов)" : "Пароль"}
                <input
                  required
                  name="password"
                  type="password"
                  minLength={reg ? 10 : 1}
                  maxLength={256}
                  autoComplete={reg ? "new-password" : "current-password"}
                />
              </label>
              <button>{reg ? "Создать аккаунт" : "Войти"}</button>
            </form>
          </section>
        ))}
      </div>
    </>
  );
}
