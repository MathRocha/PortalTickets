import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeSummary } from "../test/factories";
import { TicketTable } from "./TicketTable";

const tickets = [
  makeSummary({ id: 1, title: "VPN cai", priority: "urgent", status: "open", category: "it" }),
  makeSummary({ id: 2, title: "Ar-condicionado quebrado", priority: "low", status: "in_progress", category: "facilities", requester_name: "Rafael Souza" }),
];

function setup(props: Partial<React.ComponentProps<typeof TicketTable>> = {}) {
  const onOpen = vi.fn();
  render(<TicketTable tickets={tickets} selectedId={null} onOpen={onOpen} busy={false} showRequester {...props} />);
  return { onOpen, user: userEvent.setup() };
}

describe("TicketTable", () => {
  it("mostra título, categoria, prioridade e status de cada ticket com rótulos em português", () => {
    setup();
    const rows = screen.getAllByRole("row").slice(1); // sem o cabeçalho
    expect(rows).toHaveLength(2);

    const first = within(rows[0]);
    expect(first.getByText("VPN cai")).toBeInTheDocument();
    expect(first.getByText("TI")).toBeInTheDocument();
    expect(first.getByText("Urgente")).toBeInTheDocument();
    expect(first.getByText("Aberto")).toBeInTheDocument();

    const second = within(rows[1]);
    expect(second.getByText("Instalações")).toBeInTheDocument();
    expect(second.getByText("Baixa")).toBeInTheDocument();
    expect(second.getByText("Em andamento")).toBeInTheDocument();
  });

  it("clicar no título abre o ticket uma única vez", async () => {
    const { onOpen, user } = setup();
    await user.click(screen.getByRole("button", { name: "VPN cai" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it("clicar em qualquer parte da linha também abre", async () => {
    const { onOpen, user } = setup();
    await user.click(screen.getByText("Instalações"));
    expect(onOpen).toHaveBeenCalledWith(2);
  });

  it("o título é acessível por teclado", async () => {
    const { onOpen, user } = setup();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it("mostra o solicitante só quando showRequester é verdadeiro", () => {
    const { rerender } = render(
      <TicketTable tickets={tickets} selectedId={null} onOpen={() => {}} busy={false} showRequester />,
    );
    expect(screen.getAllByText("Carla Mendes").length).toBeGreaterThan(0);
    expect(screen.getByText("Rafael Souza")).toBeInTheDocument();

    rerender(<TicketTable tickets={tickets} selectedId={null} onOpen={() => {}} busy={false} showRequester={false} />);
    expect(screen.queryByText("Rafael Souza")).not.toBeInTheDocument();
  });

  it("destaca a linha selecionada", () => {
    setup({ selectedId: 2 });
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[1]).toHaveClass("is-selected");
    expect(rows[0]).not.toHaveClass("is-selected");
  });

  it("marca a tabela como ocupada durante o recarregamento", () => {
    const { container } = render(
      <TicketTable tickets={tickets} selectedId={null} onOpen={() => {}} busy showRequester />,
    );
    expect(container.querySelector(".table-wrap")).toHaveClass("is-busy");
  });
});
