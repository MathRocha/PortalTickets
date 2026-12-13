import type { Filters, NewTicket, Status, TicketDetail, TicketPage, User } from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "";
const PAGE_SIZE = 15;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// O token fica no localStorage por simplicidade (trade-off documentado no README:
// em produção, preferir cookie HttpOnly).
const TOKEN_KEY = "ticket-portal.token";
export const tokenStore = {
  get(): string | null {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set(token: string) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* storage indisponível */ }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage indisponível */ }
  },
};

// Chamado quando a API responde 401 com um token enviado (sessão expirada/inválida).
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (handler: () => void) => { onUnauthorized = handler; };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const token = tokenStore.get();
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError("Não foi possível conectar ao servidor. Verifique se a API está no ar.", 0);
  }
  if (!response.ok) {
    // 401 de login (senha errada) não passa por aqui com token; só sessão inválida desloga.
    if (response.status === 401 && token) onUnauthorized();
    let message = `Erro inesperado (${response.status}).`;
    try {
      const body = await response.json();
      // 404/409 trazem `detail` como texto; 422 traz uma lista de campos inválidos.
      if (typeof body.detail === "string") message = body.detail;
      else if (response.status === 422) message = "Alguns campos são inválidos. Revise e tente novamente.";
    } catch {
      /* corpo não era JSON: mantém a mensagem genérica */
    }
    throw new ApiError(message, response.status);
  }
  return response.json() as Promise<T>;
}

export function listTickets(filters: Filters, signal?: AbortSignal): Promise<TicketPage> {
  const params = new URLSearchParams({ page: String(filters.page), page_size: String(PAGE_SIZE) });
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.q.trim()) params.set("q", filters.q.trim());

  const byPriority = filters.sort.startsWith("priority");
  params.set("sort_by", byPriority ? "priority" : "created_at");
  params.set("order", filters.sort === "oldest" || filters.sort === "priority_asc" ? "asc" : "desc");

  return request(`/api/tickets?${params}`, { signal });
}

export const getTicket = (id: number, signal?: AbortSignal) =>
  request<TicketDetail>(`/api/tickets/${id}`, { signal });

export const createTicket = (data: NewTicket) =>
  request<TicketDetail>("/api/tickets", { method: "POST", body: JSON.stringify(data) });

export const updateStatus = (id: number, status: Status, note: string) =>
  request<TicketDetail>(`/api/tickets/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, note: note.trim() || null }),
  });

export async function login(email: string, password: string): Promise<void> {
  // O endpoint de login segue o padrão OAuth2: formulário com `username` e `password`.
  const body = new URLSearchParams({ username: email.trim(), password });
  const { access_token } = await request<{ access_token: string }>("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  tokenStore.set(access_token);
}

export const register = (name: string, email: string, password: string) =>
  request<User>("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });

export const fetchMe = () => request<User>("/api/auth/me");

export const createSupportUser = (name: string, email: string, password: string) =>
  request<User>("/api/users", { method: "POST", body: JSON.stringify({ name, email, password }) });

export { PAGE_SIZE };
