import { CATEGORY_LABEL, PRIORITY_LABEL, SORT_LABEL, STATUS_LABEL, entries } from "../labels";
import type { Filters as FiltersState } from "../types";

interface Props {
  filters: FiltersState;
  search: string;
  onSearch: (value: string) => void;
  onChange: (patch: Partial<FiltersState>) => void;
  onClear: () => void;
  hasActive: boolean;
}

export function Filters({ filters, search, onSearch, onChange, onClear, hasActive }: Props) {
  return (
    <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
      <label className="field field-grow">
        <span>Buscar</span>
        <input
          type="search"
          value={search}
          placeholder="Título ou descrição"
          onChange={(e) => onSearch(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Status</span>
        <select value={filters.status} onChange={(e) => onChange({ status: e.target.value as FiltersState["status"] })}>
          <option value="">Todos</option>
          {entries(STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Categoria</span>
        <select value={filters.category} onChange={(e) => onChange({ category: e.target.value as FiltersState["category"] })}>
          <option value="">Todas</option>
          {entries(CATEGORY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Prioridade</span>
        <select value={filters.priority} onChange={(e) => onChange({ priority: e.target.value as FiltersState["priority"] })}>
          <option value="">Todas</option>
          {entries(PRIORITY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Ordenar por</span>
        <select value={filters.sort} onChange={(e) => onChange({ sort: e.target.value as FiltersState["sort"] })}>
          {entries(SORT_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      {hasActive && (
        <button type="button" className="btn btn-quiet" onClick={onClear}>
          Limpar filtros
        </button>
      )}
    </form>
  );
}
