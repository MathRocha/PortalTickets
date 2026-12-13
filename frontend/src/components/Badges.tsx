import { PRIORITY_LABEL, PRIORITY_RANK, STATUS_LABEL } from "../labels";
import type { Priority, Status } from "../types";

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>;
}

/** Medidor de 4 segmentos + texto: legível de relance e sem depender só da cor. */
export function PriorityMeter({ priority }: { priority: Priority }) {
  const rank = PRIORITY_RANK[priority];
  return (
    <span className={`priority priority-${priority}`}>
      <span className="meter" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={n <= rank ? "on" : ""} />
        ))}
      </span>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}
