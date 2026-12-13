import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";

type Mode = "login" | "register";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (mode === "register" && name.trim().length < 2) return setError("Informe seu nome.");
    if (!EMAIL_RE.test(email.trim())) return setError("Informe um e-mail válido.");
    if (mode === "register" && password.length < 8) return setError("A senha precisa ter ao menos 8 caracteres.");
    if (!password) return setError("Informe sua senha.");

    setSubmitting(true);
    setError(null);
    try {
      if (mode === "login") await login(email, password);
      else await register(name.trim(), email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível continuar.");
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <h1>Tickets de suporte</h1>
        <p className="muted">Entre para abrir ou acompanhar solicitações.</p>

        <div className="tabs" role="tablist" aria-label="Acesso">
          <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => switchMode("login")}>
            Entrar
          </button>
          <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => switchMode("register")}>
            Criar conta
          </button>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          {mode === "register" && (
            <label className="field">
              <span>Nome</span>
              <input value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
            </label>
          )}
          <label className="field">
            <span>E-mail</span>
            <input type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span>Senha</span>
            <input
              type="password"
              value={password}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === "register" && <span className="hint">Mínimo de 8 caracteres.</span>}
          </label>

          {error && <p className="banner banner-error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
          {mode === "register" && (
            <p className="hint">
              Contas criadas aqui são de funcionário. Contas de suporte são criadas pela equipe de suporte.
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
