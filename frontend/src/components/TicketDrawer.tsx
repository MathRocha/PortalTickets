import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { getTicket, updateStatus } from "../api";
import { formatLong } from "../format";
import { CATEGORY_LABEL, STATUS_LABEL, TRANSITION_ACTION } from "../labels";
import type { Status, TicketDetail } from "../types";
import { PriorityMeter, StatusBadge } from "./Badges";
import { Dialog } from "./Dialog";

interface Props {
  ticketId: number;
  initial?: TicketDetail | null;
  onClose: () => void;
  /** Avisa a lista para recarregar depois de uma mudança de status. */
  onChanged: () => void;
}

export function TicketDrawer({ ticketId, initial, onClose, onChanged }: Props) {
  const { user } = useAuth();
  const canManage = user?.role === "support";
  const [ticket, setTicket] = useState<TicketDetail | null>(initial ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    getTicket(ticketId, controller.signal)
      .then(setTicket)
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setLoadError(err instanceof Error ? err.message : "Erro ao carregar.");
      });
    return () => controller.abort();
  }, [ticketId]);

  async function advance(target: Status) {
    setSaving(true);
    setActionError(null);
    try {
      setTicket(await updateStatus(ticketId, target, note));
      setNote("");
      onChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Não foi possível atualizar o status.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog variant="drawer" title={`Ticket nº ${ticketId}`} onClose={onClose}>
      {loadError && <p className="banner banner-error" role="alert">{loadError}</p>}
      {!ticket && !loadError && <p className="muted">Carregando…</p>}
      {ticket && (
        <>
          <h3 className="ticket-title">{ticket.title}</h3>
          <div className="chips">
            <StatusBadge status={ticket.status} />
            <PriorityMeter priority={ticket.priority} />
          </div>

          <dl className="facts">
            <div><dt>Categoria</dt><dd>{CATEGORY_LABEL[ticket.category]}</dd></div>
            <div><dt>Solicitante</dt><dd>{ticket.requester_name}</dd></div>
            <div><dt>E-mail</dt><dd><a href={`mailto:${ticket.requester_email}`}>{ticket.requester_email}</a></dd></div>
            <div><dt>Aberto em</dt><dd>{formatLong(ticket.created_at)}</dd></div>
            <div><dt>Última atualização</dt><dd>{formatLong(ticket.updated_at)}</dd></div>
          </dl>

          <section aria-labelledby="desc-h">
            <h4 id="desc-h">Descrição</h4>
            <p className="description">{ticket.description}</p>
          </section>

          {canManage && (
          <section aria-labelledby="action-h" className="actions">
            <h4 id="action-h">Atualizar status</h4>
            {ticket.allowed_transitions.length === 0 ? (
              <p className="muted">Este ticket está fechado e não aceita novas mudanças.</p>
            ) : (
              <>
                <label className="field">
                  <span>Observação (opcional)</span>
                  <textarea rows={2} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)}
                    placeholder="Ex.: reiniciei o serviço de VPN e testei com o usuário." />
                </label>
                <div className="action-row">
                  {ticket.allowed_transitions.map((target) => (
                    <button key={target} type="button" className="btn btn-primary" disabled={saving}
                      onClick={() => advance(target)}>
                      {saving ? "Salvando…" : TRANSITION_ACTION[target]}
                    </button>
                  ))}
                </div>
              </>
            )}
            {actionError && <p className="banner banner-error" role="alert">{actionError}</p>}
          </section>
          )}

          <section aria-labelledby="history-h">
            <h4 id="history-h">Histórico de status</h4>
            <ol className="timeline">
              {[...ticket.history].reverse().map((h, i) => (
                <li key={`${h.changed_at}-${i}`}>
                  <div className="timeline-title">
                    {h.from_status === null
                      ? "Ticket aberto"
                      : <>{STATUS_LABEL[h.from_status]} → <strong>{STATUS_LABEL[h.to_status]}</strong></>}
                  </div>
                  <time dateTime={h.changed_at}>{formatLong(h.changed_at)}</time>
                  {h.note && <p className="timeline-note">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </Dialog>
  );
}
