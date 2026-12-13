import { useState, type FormEvent } from "react";
import { createSupportUser } from "../api";
import type { User } from "../types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  onCreated: (user: User) => void;
  onCancel: () => void;
}

export function SupportUserForm({ onCreated, onCancel }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) return setError("Informe o nome.");
    if (!EMAIL_RE.test(email.trim())) return setError("Informe um e-mail válido.");
    if (password.length < 8) return setError("A senha precisa ter ao menos 8 caracteres.");

    setSubmitting(true);
    setError(null);
    try {
      onCreated(await createSupportUser(name.trim(), email.trim(), password));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar o usuário.");
      setSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>Nome</span>
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>E-mail</span>
        <input type="email" value={email} autoComplete="off" onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>Senha inicial</span>
        <input type="password" value={password} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
        <span className="hint">Mínimo de 8 caracteres. Compartilhe com a pessoa por um canal seguro.</span>
      </label>
      {error && <p className="banner banner-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>Cancelar</button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Criando…" : "Criar usuário de suporte"}
        </button>
      </div>
    </form>
  );
}
