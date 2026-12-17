import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTicket } from "../api";
import { makeDetail } from "../test/factories";
import { TicketForm } from "./TicketForm";

vi.mock("../api", () => ({ createTicket: vi.fn() }));

const onCreated = vi.fn();
const onCancel = vi.fn();

function setup() {
  render(<TicketForm onCreated={onCreated} onCancel={onCancel} />);
  return userEvent.setup();
}

beforeEach(() => vi.clearAllMocks());

describe("TicketForm", () => {
  it("começa com prioridade Média selecionada", () => {
    setup();
    expect(screen.getByRole("radio", { name: "Média" })).toBeChecked();
  });

  it("mostra erros em português, não chama a API e foca o primeiro campo inválido", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Enviar ticket" }));

    expect(screen.getByText("O título precisa ter ao menos 3 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("Descreva o problema com ao menos 10 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("Escolha uma categoria.")).toBeInTheDocument();
    expect(createTicket).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^título/i)).toHaveFocus();
    expect(screen.getByLabelText(/^título/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("limpa o erro de um campo assim que a pessoa volta a digitar nele", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Enviar ticket" }));
    await user.type(screen.getByLabelText(/^título/i), "VPN");
    expect(screen.queryByText("O título precisa ter ao menos 3 caracteres.")).not.toBeInTheDocument();
  });

  it("envia os dados corretos e avisa o componente pai", async () => {
    const created = makeDetail({ id: 42 });
    vi.mocked(createTicket).mockResolvedValue(created);
    const user = setup();

    await user.type(screen.getByLabelText(/^título/i), "  VPN fora do ar ");
    await user.type(screen.getByLabelText(/^descrição/i), "Não consigo conectar desde cedo.");
    await user.selectOptions(screen.getByLabelText(/^categoria/i), "it");
    await user.click(screen.getByRole("radio", { name: "Alta" }));
    await user.click(screen.getByRole("button", { name: "Enviar ticket" }));

    expect(createTicket).toHaveBeenCalledWith({
      title: "  VPN fora do ar ",
      description: "Não consigo conectar desde cedo.",
      category: "it",
      priority: "high",
    });
    expect(onCreated).toHaveBeenCalledWith(created);
  });

  it("não pede nome nem e-mail: o solicitante vem da sessão", () => {
    setup();
    expect(screen.queryByLabelText(/nome/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/e-mail/i)).not.toBeInTheDocument();
  });

  it("mostra o erro do servidor e permite tentar de novo", async () => {
    vi.mocked(createTicket).mockRejectedValue(new Error("Não foi possível conectar ao servidor."));
    const user = setup();

    await user.type(screen.getByLabelText(/^título/i), "VPN fora do ar");
    await user.type(screen.getByLabelText(/^descrição/i), "Não consigo conectar desde cedo.");
    await user.selectOptions(screen.getByLabelText(/^categoria/i), "it");
    await user.click(screen.getByRole("button", { name: "Enviar ticket" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar ao servidor.");
    expect(screen.getByRole("button", { name: "Enviar ticket" })).toBeEnabled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("cancelar chama onCancel", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
