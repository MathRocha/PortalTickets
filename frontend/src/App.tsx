import { useCallback, useEffect, useRef, useState } from "react";
import { PAGE_SIZE } from "./api";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { AuthPage } from "./components/AuthPage";
import { SupportUserForm } from "./components/SupportUserForm";
import { ROLE_LABEL } from "./labels";
import { Dialog } from "./components/Dialog";
import { Filters } from "./components/Filters";
import { TicketDrawer } from "./components/TicketDrawer";
import { TicketForm } from "./components/TicketForm";
import { TicketTable } from "./components/TicketTable";
import { DEFAULT_FILTERS, filtersToSearch, parseFilters } from "./filtersUrl";
import { useDebounced, useTickets } from "./hooks/useTickets";
import type { Filters as FiltersState, TicketDetail, User } from "./types";

function Portal({ user }: { user: User }) {
  const { logout } = useAuth();
  const isSupport = user.role === "support";
  const [supportFormOpen, setSupportFormOpen] = useState(false);
  // Os filtros nascem da URL, então links compartilhados e o botão Voltar funcionam.
  const [filters, setFilters] = useState<FiltersState>(() => parseFilters(window.location.search));
  const [search, setSearch] = useState(filters.q); // texto digitado; filters.q é o valor já aplicado
  const debouncedSearch = useDebounced(search, 300);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [justCreated, setJustCreated] = useState<TicketDetail | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const { data, loading, error, reload } = useTickets(filters);

  // Aplica a busca digitada só depois da pausa, voltando para a primeira página.
  useEffect(() => {
    setFilters((f) => (f.q === debouncedSearch ? f : { ...f, q: debouncedSearch, page: 1 }));
  }, [debouncedSearch]);

  // Filtros → URL. Mudar a busca (que acontece a cada pausa na digitação) só substitui
  // a entrada atual; as demais mudanças criam uma entrada nova para o Voltar funcionar.
  const firstSync = useRef(true);
  useEffect(() => {
    const isFirst = firstSync.current;
    firstSync.current = false;
    const next = filtersToSearch(filters);
    const current = window.location.search;
    const currentFilters = parseFilters(current);
    const url = (search: string) => `${window.location.pathname}${search}${window.location.hash}`;

    if (filtersToSearch(currentFilters) === next) {
      // Já equivalente (ex.: veio de Voltar/Avançar). Só normaliza URL com lixo na primeira carga.
      if (isFirst && current !== next) window.history.replaceState(null, "", url(next));
      return;
    }
    const onlySearchChanged =
      filtersToSearch({ ...currentFilters, q: filters.q, page: filters.page }) === next;
    const write = isFirst || onlySearchChanged ? "replaceState" : "pushState";
    window.history[write](null, "", url(next));
  }, [filters]);

  // Voltar/Avançar do navegador: a tela acompanha a URL.
  useEffect(() => {
    const onPopState = () => {
      const fromUrl = parseFilters(window.location.search);
      setFilters(fromUrl);
      setSearch(fromUrl.q);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const hasActive = Boolean(filters.status || filters.category || filters.priority || search);

  // Qualquer mudança de filtro volta para a primeira página.
  const patchFilters = useCallback(
    (patch: Partial<FiltersState>) => setFilters((f) => ({ ...f, page: 1, ...patch })),
    [],
  );

  const clearFilters = () => {
    setSearch("");
    setFilters((f) => ({ ...DEFAULT_FILTERS, sort: f.sort }));
  };

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  function handleCreated(ticket: TicketDetail) {
    setFormOpen(false);
    setJustCreated(ticket);
    setSelectedId(ticket.id);
    setToast(`Ticket nº ${ticket.id} enviado.`);
    // Mostra o novo ticket no topo da lista.
    setSearch("");
    setFilters({ ...DEFAULT_FILTERS });
    reload();
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <h1>Tickets de suporte</h1>
          <div className="topbar-actions">
            <span className="whoami">
              {user.name} <span className="role">{ROLE_LABEL[user.role]}</span>
            </span>
            {isSupport ? (
              <button type="button" className="btn btn-on-dark" onClick={() => setSupportFormOpen(true)}>
                Novo usuário de suporte
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
                Novo ticket
              </button>
            )}
            <button type="button" className="btn btn-on-dark" onClick={logout}>Sair</button>
          </div>
        </div>
      </header>

      <main className="page">
        <h2 className="page-title">{isSupport ? "Fila de suporte" : "Meus tickets"}</h2>
        <Filters
          filters={filters}
          search={search}
          onSearch={setSearch}
          onChange={patchFilters}
          onClear={clearFilters}
          hasActive={hasActive}
        />

        <p className="count" aria-live="polite">
          {data ? `${data.total} ${data.total === 1 ? "ticket" : "tickets"}` : "\u00a0"}
          {loading && data ? " · atualizando…" : ""}
        </p>

        {error && (
          <div className="banner banner-error" role="alert">
            {error}{" "}
            <button type="button" className="btn btn-quiet" onClick={reload}>Tentar de novo</button>
          </div>
        )}

        {!data && loading && <p className="muted">Carregando tickets…</p>}

        {data && data.items.length > 0 && (
          <>
            <TicketTable
              tickets={data.items}
              selectedId={selectedId}
              onOpen={(id) => { setJustCreated(null); setSelectedId(id); }}
              busy={loading}
              showRequester={isSupport}
            />
            <nav className="pager" aria-label="Paginação">
              <button type="button" className="btn" disabled={filters.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>Anterior</button>
              <span>Página {data.page} de {totalPages}</span>
              <button type="button" className="btn" disabled={filters.page >= totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Próxima</button>
            </nav>
          </>
        )}

        {data && data.items.length === 0 && !error && (
          <div className="empty">
            {hasActive ? (
              <>
                <p>Nenhum ticket corresponde a esses filtros.</p>
                <button type="button" className="btn" onClick={clearFilters}>Limpar filtros</button>
              </>
            ) : isSupport ? (
              <p>Nenhum ticket na fila por enquanto.</p>
            ) : (
              <>
                <p>Você ainda não abriu nenhum ticket.</p>
                <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>Novo ticket</button>
              </>
            )}
          </div>
        )}
      </main>

      {formOpen && (
        <Dialog variant="modal" title="Novo ticket" onClose={() => setFormOpen(false)}>
          <TicketForm onCreated={handleCreated} onCancel={() => setFormOpen(false)} />
        </Dialog>
      )}

      {supportFormOpen && (
        <Dialog variant="modal" title="Novo usuário de suporte" onClose={() => setSupportFormOpen(false)}>
          <SupportUserForm
            onCancel={() => setSupportFormOpen(false)}
            onCreated={(created) => {
              setSupportFormOpen(false);
              setToast(`Usuário de suporte criado: ${created.email}`);
            }}
          />
        </Dialog>
      )}

      {selectedId !== null && (
        <TicketDrawer
          key={selectedId}
          ticketId={selectedId}
          initial={justCreated?.id === selectedId ? justCreated : null}
          onClose={() => { setSelectedId(null); setJustCreated(null); }}
          onChanged={reload}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function Gate() {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted" style={{ padding: 24 }}>Carregando…</p>;
  return user ? <Portal key={user.id} user={user} /> : <AuthPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
