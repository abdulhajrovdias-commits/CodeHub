import { authenticate } from "../../lib/actions";
import { language } from "../../lib/language";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const { t } = await language();
  return (
    <>
      <div className="login-hero">
        <div>
          <small>CODEHUB / PYTHON</small>
          <h1>
            {t.headline}
            <br />
            {t.subheading}
          </h1>
          <p>{t.intro}</p>
          <div className="hero-features">
            <span>{t.learn}</span>
            <span>{t.practice}</span>
            <span>{t.grade}</span>
          </div>
        </div>
        <div className="terminal-preview">
          <div className="terminal-top">
            <i />
            <i />
            <i />
            <span>main.py</span>
          </div>
          <pre>
            <span>def</span> greet(name):
            <br /> return f"Привет, {"{name}"}!"
            <br />
            <br />
            print(greet("Python"))
          </pre>
          <div className="terminal-output">
            › Привет, Python!
            <br />
            <small>{t.done}</small>
          </div>
        </div>
      </div>
      {error && <p role="alert">{t.errors[error as keyof typeof t.errors]}</p>}
      <div className="grid">
        {[false, true].map((reg) => (
          <section key={String(reg)}>
            <h2>{reg ? t.register : t.login}</h2>
            <form action={authenticate}>
              <input
                type="hidden"
                name="mode"
                value={reg ? "register" : "login"}
              />
              {reg && (
                <label>
                  {t.name}
                  <input
                    name="name"
                    required
                    maxLength={100}
                    autoComplete="name"
                  />
                </label>
              )}
              <label>
                {t.email}
                <input
                  type="email"
                  required
                  name="email"
                  maxLength={254}
                  autoComplete="email"
                />
              </label>
              <label>
                {reg ? t.newPassword : t.password}
                <input
                  required
                  name="password"
                  type="password"
                  minLength={reg ? 10 : 1}
                  maxLength={256}
                  autoComplete={reg ? "new-password" : "current-password"}
                />
              </label>
              <button>{reg ? t.signUp : t.signIn}</button>
            </form>
          </section>
        ))}
      </div>
    </>
  );
}
