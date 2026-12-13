import { CATEGORY_LABEL } from "../labels";
import { formatLong, formatShort } from "../format";
import type { TicketSummary } from "../types";
import { PriorityMeter, StatusBadge } from "./Badges";

interface Props {
  tickets: TicketSummary[];
  selectedId: number | null;
  onOpen: (id: number) => void;
  busy: boolean;
  showRequester: boolean;
}

export function TicketTable({ tickets, selectedId, onOpen, busy, showRequester }: Props) {
  return (
    <div className={`table-wrap${busy ? " is-busy" : ""}`}>
      <table className="tickets">
        <caption className="sr-only">Lista de tickets de suporte</caption>
        <thead>
          <tr>
            <th scope="col">Nº</th>
            <th scope="col">Ticket</th>
            <th scope="col">Categoria</th>
            <th scope="col">Prioridade</th>
            <th scope="col">Status</th>
            <th scope="col">Aberto em</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr
              key={t.id}
              className={t.id === selectedId ? "is-selected" : undefined}
              onClick={() => onOpen(t.id)}
            >
              <td className="num">{t.id}</td>
              <td>
                {/* O botão garante acesso por teclado; o clique na linha é só conveniência para mouse. */}
                <button type="button" className="link-button" onClick={(e) => { e.stopPropagation(); onOpen(t.id); }}>
                  {t.title}
                </button>
                {showRequester && <div className="sub">{t.requester_name}</div>}
              </td>
              <td>{CATEGORY_LABEL[t.category]}</td>
              <td><PriorityMeter priority={t.priority} /></td>
              <td><StatusBadge status={t.status} /></td>
              <td>
                <time dateTime={t.created_at} title={formatLong(t.created_at)}>
                  {formatShort(t.created_at)}
                </time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
