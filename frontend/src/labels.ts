import type { Category, Priority, Role, SortKey, Status } from "./types";

// A ordem das chaves define a ordem exibida nos selects.
export const STATUS_LABEL: Record<Status, string> = {
  open: "Aberto",
  in_progress: "Em andamento",
  resolved: "Resolvido",
  closed: "Fechado",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
  urgent: "Urgente",
};

export const PRIORITY_RANK: Record<Priority, number> = { low: 1, medium: 2, high: 3, urgent: 4 };

export const CATEGORY_LABEL: Record<Category, string> = {
  it: "TI",
  facilities: "Instalações",
  hr: "RH",
  finance: "Financeiro",
  other: "Outros",
};

export const ROLE_LABEL: Record<Role, string> = {
  employee: "Funcionário",
  support: "Suporte",
};

export const SORT_LABEL: Record<SortKey, string> = {
  newest: "Mais recentes",
  oldest: "Mais antigos",
  priority_desc: "Maior prioridade",
  priority_asc: "Menor prioridade",
};

// Texto do botão, indexado pelo status de destino.
export const TRANSITION_ACTION: Record<Status, string> = {
  open: "Reabrir",
  in_progress: "Iniciar atendimento",
  resolved: "Marcar como resolvido",
  closed: "Fechar ticket",
};

export function entries<K extends string>(record: Record<K, string>): [K, string][] {
  return Object.entries(record) as [K, string][];
}
