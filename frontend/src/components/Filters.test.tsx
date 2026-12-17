import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Filters as FiltersState } from "../types";
import { Filters } from "./Filters";

const DEFAULTS: FiltersState = { status: "", category: "", priority: "", q: "", sort: "newest", page: 1 };

function setup(overrides: Partial<React.ComponentProps<typeof Filters>> = {}) {
  const handlers = { onSearch: vi.fn(), onChange: vi.fn(), onClear: vi.fn() };
  render(<Filters filters={DEFAULTS} search="" hasActive={false} {...handlers} {...overrides} />);
  return { ...handlers, user: userEvent.setup() };
}

describe("Filters", () => {
  it.each([
    ["Status", "in_progress", { status: "in_progress" }],
    ["Categoria", "hr", { category: "hr" }],
    ["Prioridade", "urgent", { priority: "urgent" }],
    ["Ordenar por", "priority_desc", { sort: "priority_desc" }],
  ])("alterar %s informa o filtro escolhido", async (label, value, patch) => {
    const { onChange, user } = setup();
    await user.selectOptions(screen.getByLabelText(label), value);
    expect(onChange).toHaveBeenCalledWith(patch);
  });

  it("oferece as opções do fluxo de status em português", () => {
    setup();
    const options = Array.from(screen.getByLabelText("Status").querySelectorAll("option")).map((o) => o.textContent);
    expect(options).toEqual(["Todos", "Aberto", "Em andamento", "Resolvido", "Fechado"]);
  });

  it("digitar na busca chama onSearch", async () => {
    const { onSearch, user } = setup();
    await user.type(screen.getByRole("searchbox", { name: "Buscar" }), "v");
    expect(onSearch).toHaveBeenCalledWith("v");
  });

  it("só mostra 'Limpar filtros' quando há filtro ativo", async () => {
    const { rerender } = render(
      <Filters filters={DEFAULTS} search="" hasActive={false} onSearch={() => {}} onChange={() => {}} onClear={() => {}} />,
    );
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();

    const onClear = vi.fn();
    rerender(<Filters filters={DEFAULTS} search="" hasActive onSearch={() => {}} onChange={() => {}} onClear={onClear} />);
    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});
