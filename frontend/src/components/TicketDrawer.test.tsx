import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTicket, updateStatus } from "../api";
import { useAuth } from "../auth/AuthContext";
import { makeDetail, makeUser } from "../test/factories";
import type { Role } from "../types";
import { TicketDrawer } from "./TicketDrawer";

vi.mock("../api", () => ({ getTicket: vi.fn(), updateStatus: vi.fn() }));
vi.mock("../auth/AuthContext", () => ({ useAuth: vi.fn() }));

const onClose = vi.fn();
const onChanged = vi.fn();

function setup(role: Role = "support") {
  vi.mocked(useAuth).mockReturnValue({
    user: makeUser({ role }), loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn(),
  });
  render(<TicketDrawer ticketId={1} onClose={onClose} onChanged={onChanged} />);
  return userEvent.setup();
}

beforeEach(() => vi.clearAllMocks());

describe("TicketDrawer", () => {
  it("mostra detalhes completos do ticket", async () => {
    vi.mocked(getTicket).mockResolvedValue(makeDetail());
    setup();

    expect(await screen.findByRole("heading", { name: "VPN cai a cada 10 minutos" })).toBeInTheDocument();
    expect(screen.getByText("A conexão desconecta sozinha durante reuniões.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "carla@empresa.com.br" })).toHaveAttribute("href", "mailto:carla@empresa.com.br");
    expect(screen.getByRole("dialog", { name: "Ticket nº 1" })).toBeInTheDocument();
  });

  it("lista o histórico com o evento mais recente primeiro", async () => {
    vi.mocked(getTicket).mockResolvedValue(
      makeDetail({
        status: "in_progress",
        allowed_transitions: ["resolved"],
        history: [
          { from_status: null, to_status: "open", note: null, changed_at: "2026-12-10T12:00:00+00:00" },
          { from_status: "open", to_status: "in_progress", note: "Peguei para mim.", changed_at: "2026-12-10T13:00:00+00:00" },
        ],
      }),
    );
    setup();

    await screen.findByRole("heading", { name: "Histórico de status" });
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Aberto → Em andamento");
    expect(items[0]).toHaveTextContent("Peguei para mim.");
    expect(items[1]).toHaveTextContent("Ticket aberto");
  });

  describe("como suporte", () => {
    it("avança o status com a observação digitada e atualiza a tela e a lista", async () => {
      vi.mocked(getTicket).mockResolvedValue(makeDetail());
      vi.mocked(updateStatus).mockResolvedValue(
        makeDetail({ status: "in_progress", allowed_transitions: ["resolved"] }),
      );
      const user = setup();

      await user.type(await screen.findByLabelText(/observação/i), "Reiniciei o serviço");
      await user.click(screen.getByRole("button", { name: "Iniciar atendimento" }));

      expect(updateStatus).toHaveBeenCalledWith(1, "in_progress", "Reiniciei o serviço");
      expect(await screen.findByRole("button", { name: "Marcar como resolvido" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Iniciar atendimento" })).not.toBeInTheDocument();
      expect(screen.getByLabelText(/observação/i)).toHaveValue("");
      expect(onChanged).toHaveBeenCalledOnce();
    });

    it("em ticket fechado não oferece ações", async () => {
      vi.mocked(getTicket).mockResolvedValue(makeDetail({ status: "closed", allowed_transitions: [] }));
      setup();

      expect(await screen.findByText(/fechado e não aceita novas mudanças/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /iniciar|resolvido|fechar ticket/i })).not.toBeInTheDocument();
    });

    it("mostra o erro da API quando a atualização falha", async () => {
      vi.mocked(getTicket).mockResolvedValue(makeDetail());
      vi.mocked(updateStatus).mockRejectedValue(new Error("Transição inválida: 'open' → 'resolved'."));
      const user = setup();

      await user.click(await screen.findByRole("button", { name: "Iniciar atendimento" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Transição inválida");
      expect(onChanged).not.toHaveBeenCalled();
    });
  });

  describe("como funcionário", () => {
    it("vê o histórico mas não tem controles de status", async () => {
      vi.mocked(getTicket).mockResolvedValue(makeDetail());
      setup("employee");

      await screen.findByRole("heading", { name: "Histórico de status" });
      expect(screen.queryByRole("heading", { name: "Atualizar status" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Iniciar atendimento" })).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/observação/i)).not.toBeInTheDocument();
    });
  });

  it("mostra erro quando o ticket não carrega", async () => {
    vi.mocked(getTicket).mockRejectedValue(new Error("Ticket não encontrado."));
    setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("Ticket não encontrado.");
  });

  it("Esc e o botão Fechar chamam onClose", async () => {
    vi.mocked(getTicket).mockResolvedValue(makeDetail());
    const user = setup();
    await screen.findByRole("heading", { name: "Histórico de status" });

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
