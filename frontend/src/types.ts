export type Status = "open" | "in_progress" | "resolved" | "closed";
export type Priority = "low" | "medium" | "high" | "urgent";
export type Role = "employee" | "support";
export type Category = "it" | "facilities" | "hr" | "finance" | "other";

export interface TicketSummary {
  id: number;
  title: string;
  category: Category;
  priority: Priority;
  status: Status;
  requester_name: string;
  created_at: string;
  updated_at: string;
}

export interface StatusChange {
  from_status: Status | null;
  to_status: Status;
  note: string | null;
  changed_at: string;
}

export interface TicketDetail extends TicketSummary {
  description: string;
  requester_email: string;
  history: StatusChange[];
  allowed_transitions: Status[];
}

export interface TicketPage {
  items: TicketSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface NewTicket {
  title: string;
  description: string;
  category: Category;
  priority: Priority;
}

export type SortKey = "newest" | "oldest" | "priority_desc" | "priority_asc";

export interface Filters {
  status: Status | "";
  category: Category | "";
  priority: Priority | "";
  q: string;
  sort: SortKey;
  page: number;
}
