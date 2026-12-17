import { CATEGORY_LABEL, PRIORITY_LABEL, SORT_LABEL, STATUS_LABEL } from "./labels";
import type { Filters } from "./types";

// Valores aceitos, derivados das mesmas tabelas usadas pela interface.
const STATUSES = Object.keys(STATUS_LABEL) as Filters["status"][];
const CATEGORIES = Object.keys(CATEGORY_LABEL) as Filters["category"][];
const PRIORITIES = Object.keys(PRIORITY_LABEL) as Filters["priority"][];
const SORTS = Object.keys(SORT_LABEL) as Filters["sort"][];
const MAX_QUERY_LENGTH = 100; // mesmo limite da API

export const DEFAULT_FILTERS: Filters = {
  status: "",
  category: "",
  priority: "",
  q: "",
  sort: "newest",
  page: 1,
};

const pick = <T extends string>(value: string | null, allowed: readonly T[]): T | "" =>
  allowed.includes(value as T) ? (value as T) : "";

/**
 * Lê os filtros da query string. A URL é uma entrada editável por qualquer pessoa,
 * então todo valor inválido cai no padrão em vez de virar um erro 422 na API.
 */
export function parseFilters(search: string): Filters {
  const params = new URLSearchParams(search);
  const page = Number(params.get("page"));
  return {
    status: pick(params.get("status"), STATUSES),
    category: pick(params.get("category"), CATEGORIES),
    priority: pick(params.get("priority"), PRIORITIES),
    q: (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH),
    sort: pick(params.get("sort"), SORTS) || DEFAULT_FILTERS.sort,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** Só inclui o que difere do padrão, então a página inicial continua com URL limpa. */
export function filtersToSearch(filters: Filters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  const text = params.toString();
  return text ? `?${text}` : "";
}
