import type { TicketDetail, TicketSummary, User } from "../types";

export const makeSummary = (overrides: Partial<TicketSummary> = {}): TicketSummary => ({
  id: 1,
  title: "VPN cai a cada 10 minutos",
  category: "it",
  priority: "high",
  status: "open",
  requester_name: "Carla Mendes",
  created_at: "2026-12-10T12:00:00+00:00",
  updated_at: "2026-12-10T15:00:00+00:00",
  ...overrides,
});

export const makeDetail = (overrides: Partial<TicketDetail> = {}): TicketDetail => ({
  ...makeSummary(),
  description: "A conexão desconecta sozinha durante reuniões.",
  requester_email: "carla@empresa.com.br",
  history: [{ from_status: null, to_status: "open", note: null, changed_at: "2026-12-10T12:00:00+00:00" }],
  allowed_transitions: ["in_progress"],
  ...overrides,
});

export const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 1,
  name: "Carla Mendes",
  email: "carla@empresa.com.br",
  role: "employee",
  ...overrides,
});
