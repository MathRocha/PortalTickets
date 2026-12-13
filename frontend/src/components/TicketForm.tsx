import { useState, type FormEvent } from "react";
import { createTicket } from "../api";
import { CATEGORY_LABEL, PRIORITY_LABEL, entries } from "../labels";
import type { Category, NewTicket, Priority, TicketDetail } from "../types";

interface Props {
  onCreated: (ticket: TicketDetail) => void;
  onCancel: () => void;
}

type Errors = Partial<Record<keyof NewTicket, string>>;

const DESCRIPTION_MAX = 5000;

// Mesmas regras do backend (a API continua sendo a fonte da verdade).
function validate(v: Omit<NewTicket, "category"> & { category: Category | "" }): Errors {
  const errors: Errors = {};
  if (v.title.trim().length < 3) errors.title = "O título precisa ter ao menos 3 caracteres.";
  if (v.description.trim().length < 10) errors.description = "Descreva o problema com ao menos 10 caracteres.";
  if (!v.category) errors.category = "Escolha uma categoria.";
  return errors;
}

export function TicketForm({ onCreated, onCancel }: Props) {
  const [values, setValues] = useState({
    title: "",
    description: "",
    category: "" as Category | "",
    priority: "medium" as Priority,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Leva o foco ao primeiro campo com erro.
      const first = Object.keys(found)[0];
      document.getElementById(`field-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const ticket = await createTicket({ ...values, category: values.category as Category });
      onCreated(ticket);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Não foi possível enviar o ticket.");
      setSubmitting(false);
    }
  }

  const err = (key: keyof NewTicket) =>
    errors[key] ? (
      <span className="error" id={`error-${key}`}>{errors[key]}</span>
    ) : null;
  const a11y = (key: keyof NewTicket) => ({
    id: `field-${key}`,
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `error-${key}` : undefined,
  });

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>Título</span>
        <input {...a11y("title")} value={values.title} maxLength={120} placeholder="Resuma o problema em uma frase"
          onChange={(e) => set("title", e.target.value)} />
        {err("title")}
      </label>

      <label className="field">
        <span>Descrição</span>
        <textarea {...a11y("description")} rows={5} value={values.description} maxLength={DESCRIPTION_MAX}
          placeholder="O que aconteceu, desde quando e o que você já tentou?"
          onChange={(e) => set("description", e.target.value)} />
        {err("description")}
      </label>

      <div className="form-row">
        <label className="field">
          <span>Categoria</span>
          <select {...a11y("category")} value={values.category}
            onChange={(e) => set("category", e.target.value as Category | "")}>
            <option value="">Selecione…</option>
            {entries(CATEGORY_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {err("category")}
        </label>

        <fieldset className="field segmented">
          <legend>Prioridade</legend>
          <div>
            {entries(PRIORITY_LABEL).map(([value, label]) => (
              <label key={value} className={`seg seg-${value}`}>
                <input type="radio" name="priority" value={value} checked={values.priority === value}
                  onChange={() => set("priority", value)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {submitError && <p className="banner banner-error" role="alert">{submitError}</p>}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>Cancelar</button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Enviando…" : "Enviar ticket"}
        </button>
      </div>
    </form>
  );
}
