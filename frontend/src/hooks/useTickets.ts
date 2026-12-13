import { useCallback, useEffect, useState } from "react";
import { listTickets } from "../api";
import type { Filters, TicketPage } from "../types";

interface State {
  data: TicketPage | null;
  loading: boolean;
  error: string | null;
}

export function useTickets(filters: Filters) {
  const [state, setState] = useState<State>({ data: null, loading: true, error: null });
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(filters);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    listTickets(JSON.parse(key) as Filters, controller.signal)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return; // resposta obsoleta: ignora
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : "Erro ao carregar tickets.",
        }));
      });
    // Cancela a requisição anterior quando os filtros mudam rapidamente.
    return () => controller.abort();
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

export function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
