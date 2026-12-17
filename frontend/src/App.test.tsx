import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { tokenStore } from "./api";
import { makeDetail, makeSummary, makeUser } from "./test/factories";
import type { User } from "./types";

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** API falsa: roteia por método + caminho, como o backend real faria. */
function mockApi(user: User, options: { ticketsStatus?: number; total?: number } = {}) {
  const page = { items: [makeSummary()], total: options.total ?? 1, page: 1, page_size: 15 };
  fetchMock.mockImplementation(async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://test");
    const method = init?.method ?? "GET";
    if (url.pathname === "/api/auth/login" && method === "POST") return json({ access_token: "tok" });
    if (url.pathname === "/api/auth/me") return json(user);
    if (url.pathname === "/api/tickets" && method === "GET")
      return options.ticketsStatus ? json({ detail: "Sessão inválida ou expirada. Entre novamente." }, options.ticketsStatus) : json(page);
    if (url.pathname === "/api/tickets/1") return json(makeDetail());
    return json({ detail: "não mockado" }, 404);
  });
}

const ticketsCalls = () =>
  fetchMock.mock.calls
    .map(([url]) => new URL(String(url), "http://test"))
    .filter((url) => url.pathname === "/api/tickets");

async function loginAs(user: User, options: { total?: number } = {}) {
  mockApi(user, options);
  const ui = userEvent.setup();
  render(<App />);
  await ui.type(screen.getByLabelText(/^e-mail/i), user.email);
  await ui.type(screen.getByLabelText(/^senha/i), "senha1234");
  await ui.click(screen.getByRole("button", { name: "Entrar" }));
  return ui;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("App", () => {
  it("sem sessão mostra a tela de login", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("funcionário: vê 'Meus tickets' e pode abrir ticket, mas não gerencia usuários", async () => {
    await loginAs(makeUser({ role: "employee", name: "Carla Mendes" }));

    expect(await screen.findByRole("heading", { name: "Meus tickets" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "VPN cai a cada 10 minutos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo ticket" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novo usuário de suporte" })).not.toBeInTheDocument();
    expect(screen.getByText("Funcionário")).toBeInTheDocument();
  });

  it("suporte: vê a fila, o solicitante e o botão de criar usuário de suporte, sem 'Novo ticket'", async () => {
    await loginAs(makeUser({ role: "support", name: "Equipe de Suporte", email: "suporte@empresa.com.br" }));

    expect(await screen.findByRole("heading", { name: "Fila de suporte" })).toBeInTheDocument();
    expect(await screen.findByText("Carla Mendes")).toBeInTheDocument(); // solicitante na lista
    expect(screen.getByRole("button", { name: "Novo usuário de suporte" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novo ticket" })).not.toBeInTheDocument();
  });

  it("restaura a sessão a partir do token salvo, sem pedir login", async () => {
    tokenStore.set("tok-salvo");
    mockApi(makeUser({ role: "employee" }));
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Meus tickets" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Entrar" })).not.toBeInTheDocument();
  });

  it("token salvo inválido leva ao login", async () => {
    tokenStore.set("token-velho");
    fetchMock.mockResolvedValue(json({ detail: "Sessão inválida ou expirada. Entre novamente." }, 401));
    render(<App />);

    expect(await screen.findByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  it("sessão que expira durante o uso devolve a pessoa ao login", async () => {
    tokenStore.set("tok");
    mockApi(makeUser(), { ticketsStatus: 401 });
    render(<App />);

    expect(await screen.findByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  it("filtrar por status refaz a consulta com o parâmetro e volta para a página 1", async () => {
    const ui = await loginAs(makeUser({ role: "support" }));
    await screen.findByRole("heading", { name: "Fila de suporte" });

    await ui.selectOptions(screen.getByLabelText("Status"), "in_progress");

    await waitFor(() => {
      const last = ticketsCalls().at(-1)!;
      expect(last.searchParams.get("status")).toBe("in_progress");
      expect(last.searchParams.get("page")).toBe("1");
    });
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeInTheDocument();
  });

  it("mudar um filtro estando na página 2 volta para a página 1", async () => {
    const ui = await loginAs(makeUser({ role: "support" }), { total: 40 }); // 40 tickets = 3 páginas
    await screen.findByRole("heading", { name: "Fila de suporte" });

    await ui.click(await screen.findByRole("button", { name: "Próxima" }));
    await waitFor(() => expect(ticketsCalls().at(-1)!.searchParams.get("page")).toBe("2"));

    await ui.selectOptions(screen.getByLabelText("Prioridade"), "urgent");
    await waitFor(() => {
      const last = ticketsCalls().at(-1)!;
      expect(last.searchParams.get("priority")).toBe("urgent");
      expect(last.searchParams.get("page")).toBe("1");
    });
  });

  describe("filtros na URL", () => {
    const setUrl = (search: string) => window.history.replaceState(null, "", `/${search}`);

    it("abre já filtrado quando a URL traz filtros, e os campos mostram esses valores", async () => {
      setUrl("?status=open&priority=urgent&sort=priority_desc");
      tokenStore.set("tok");
      mockApi(makeUser({ role: "support" }));
      render(<App />);

      await screen.findByRole("heading", { name: "Fila de suporte" });
      const first = ticketsCalls()[0].searchParams;
      expect(first.get("status")).toBe("open");
      expect(first.get("priority")).toBe("urgent");
      expect(first.get("sort_by")).toBe("priority");
      expect(screen.getByLabelText("Status")).toHaveValue("open");
      expect(screen.getByLabelText("Prioridade")).toHaveValue("urgent");
      expect(screen.getByLabelText("Ordenar por")).toHaveValue("priority_desc");
    });

    it("link compartilhado sobrevive ao login", async () => {
      setUrl("?category=hr");
      await loginAs(makeUser({ role: "employee" }));

      await screen.findByRole("heading", { name: "Meus tickets" });
      expect(ticketsCalls()[0].searchParams.get("category")).toBe("hr");
    });

    it("URL com valores inválidos é ignorada e normalizada, sem erro", async () => {
      setUrl("?status=banana&page=-3&sort=title");
      tokenStore.set("tok");
      mockApi(makeUser({ role: "support" }));
      render(<App />);

      await screen.findByRole("heading", { name: "Fila de suporte" });
      const first = ticketsCalls()[0].searchParams;
      expect(first.has("status")).toBe(false);
      expect(first.get("page")).toBe("1");
      expect(window.location.search).toBe("");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("mudar um filtro atualiza a URL com uma nova entrada de histórico", async () => {
      const pushState = vi.spyOn(window.history, "pushState");
      const ui = await loginAs(makeUser({ role: "support" }));
      await screen.findByRole("heading", { name: "Fila de suporte" });

      await ui.selectOptions(screen.getByLabelText("Status"), "resolved");

      await waitFor(() => expect(window.location.search).toBe("?status=resolved"));
      expect(pushState).toHaveBeenCalledTimes(1);
    });

    it("digitar na busca atualiza a URL sem criar entrada de histórico", async () => {
      const pushState = vi.spyOn(window.history, "pushState");
      const ui = await loginAs(makeUser({ role: "support" }));
      await screen.findByRole("heading", { name: "Fila de suporte" });

      await ui.type(screen.getByRole("searchbox", { name: "Buscar" }), "vpn");

      await waitFor(() => expect(window.location.search).toBe("?q=vpn"));
      expect(pushState).not.toHaveBeenCalled();
      expect(ticketsCalls().at(-1)!.searchParams.get("q")).toBe("vpn");
    });

    it("o botão Voltar do navegador restaura os filtros anteriores", async () => {
      const ui = await loginAs(makeUser({ role: "support" }));
      await screen.findByRole("heading", { name: "Fila de suporte" });

      await ui.selectOptions(screen.getByLabelText("Status"), "open");
      await ui.selectOptions(screen.getByLabelText("Prioridade"), "urgent");
      await waitFor(() => expect(window.location.search).toBe("?status=open&priority=urgent"));

      window.history.back();

      await waitFor(() => expect(screen.getByLabelText("Prioridade")).toHaveValue(""));
      expect(screen.getByLabelText("Status")).toHaveValue("open");
      await waitFor(() => {
        const last = ticketsCalls().at(-1)!.searchParams;
        expect(last.get("status")).toBe("open");
        expect(last.has("priority")).toBe(false);
      });
    });

    it("'Limpar filtros' deixa a URL limpa", async () => {
      setUrl("?status=open&q=vpn");
      tokenStore.set("tok");
      mockApi(makeUser({ role: "support" }));
      const ui = userEvent.setup();
      render(<App />);

      await ui.click(await screen.findByRole("button", { name: "Limpar filtros" }));

      await waitFor(() => expect(window.location.search).toBe(""));
      expect(screen.getByRole("searchbox", { name: "Buscar" })).toHaveValue("");
    });

    it("a página também fica na URL", async () => {
      const ui = await loginAs(makeUser({ role: "support" }), { total: 40 });
      await ui.click(await screen.findByRole("button", { name: "Próxima" }));
      await waitFor(() => expect(window.location.search).toBe("?page=2"));
    });
  });

  it("suporte abre o detalhe e vê os controles de status", async () => {
    const ui = await loginAs(makeUser({ role: "support" }));
    await ui.click(await screen.findByRole("button", { name: "VPN cai a cada 10 minutos" }));

    expect(await screen.findByRole("dialog", { name: "Ticket nº 1" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Iniciar atendimento" })).toBeInTheDocument();
  });

  it("sair volta para o login e apaga o token", async () => {
    const ui = await loginAs(makeUser({ role: "employee" }));
    await screen.findByRole("heading", { name: "Meus tickets" });

    await ui.click(screen.getByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });
});
