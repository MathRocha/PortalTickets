import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, listTickets, login, setUnauthorizedHandler, tokenStore, updateStatus } from "./api";
import type { Filters } from "./types";

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const BASE_FILTERS: Filters = { status: "", category: "", priority: "", q: "", sort: "newest", page: 1 };

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url: new URL(String(url), "http://test"), init: init as RequestInit };
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  setUnauthorizedHandler(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("listTickets", () => {
  beforeEach(() => fetchMock.mockResolvedValue(json({ items: [], total: 0, page: 1, page_size: 15 })));

  it("usa data decrescente e não envia filtros vazios por padrão", async () => {
    await listTickets(BASE_FILTERS);
    const { url } = lastCall();
    expect(url.pathname).toBe("/api/tickets");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "1",
      page_size: "15",
      sort_by: "created_at",
      order: "desc",
    });
  });

  it("traduz filtros, busca e ordenação para os parâmetros da API", async () => {
    await listTickets({
      ...BASE_FILTERS, status: "open", category: "it", priority: "urgent", q: "  vpn  ", sort: "priority_desc", page: 3,
    });
    expect(Object.fromEntries(lastCall().url.searchParams)).toMatchObject({
      status: "open", category: "it", priority: "urgent", q: "vpn", sort_by: "priority", order: "desc", page: "3",
    });
  });

  it.each([
    ["newest", "created_at", "desc"],
    ["oldest", "created_at", "asc"],
    ["priority_desc", "priority", "desc"],
    ["priority_asc", "priority", "asc"],
  ] as const)("ordenação %s → %s/%s", async (sort, sortBy, order) => {
    await listTickets({ ...BASE_FILTERS, sort });
    const params = lastCall().url.searchParams;
    expect([params.get("sort_by"), params.get("order")]).toEqual([sortBy, order]);
  });
});

describe("autenticação nas requisições", () => {
  beforeEach(() => fetchMock.mockResolvedValue(json({ items: [], total: 0, page: 1, page_size: 15 })));

  it("envia o token como Bearer quando existe", async () => {
    tokenStore.set("abc123");
    await listTickets(BASE_FILTERS);
    expect(lastCall().init.headers).toMatchObject({ Authorization: "Bearer abc123" });
  });

  it("não envia Authorization sem token", async () => {
    await listTickets(BASE_FILTERS);
    expect(lastCall().init.headers).not.toHaveProperty("Authorization");
  });

  it("401 com token dispara o handler de sessão expirada", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    tokenStore.set("expirado");
    fetchMock.mockResolvedValue(json({ detail: "Sessão inválida ou expirada. Entre novamente." }, 401));

    await expect(listTickets(BASE_FILTERS)).rejects.toThrow("Sessão inválida ou expirada. Entre novamente.");
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});

describe("login", () => {
  it("envia formulário OAuth2 com e-mail sem espaços e guarda o token", async () => {
    fetchMock.mockResolvedValue(json({ access_token: "tok", token_type: "bearer" }));
    await login("  ana@empresa.com.br ", "segredo123");

    const { url, init } = lastCall();
    expect(url.pathname).toBe("/api/auth/login");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ "Content-Type": "application/x-www-form-urlencoded" });
    expect((init.body as URLSearchParams).toString()).toBe("username=ana%40empresa.com.br&password=segredo123");
    expect(tokenStore.get()).toBe("tok");
  });

  it("senha errada mostra a mensagem da API e não desloga ninguém", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(json({ detail: "E-mail ou senha incorretos." }, 401));

    await expect(login("ana@empresa.com.br", "errada")).rejects.toThrow("E-mail ou senha incorretos.");
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(tokenStore.get()).toBeNull();
  });
});

describe("erros", () => {
  it("falha de rede vira ApiError com status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const error = await listTickets(BASE_FILTERS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
    expect((error as ApiError).message).toMatch(/conectar ao servidor/i);
  });

  it("422 usa uma mensagem genérica em português", async () => {
    fetchMock.mockResolvedValue(json({ detail: [{ loc: ["body", "title"], msg: "String should have..." }] }, 422));
    await expect(updateStatus(1, "in_progress", "")).rejects.toThrow(/campos são inválidos/i);
  });

  it("409 repassa a mensagem de transição inválida", async () => {
    fetchMock.mockResolvedValue(json({ detail: "Transição inválida: 'open' → 'closed'." }, 409));
    await expect(updateStatus(1, "closed", "")).rejects.toThrow("Transição inválida");
  });
});

describe("updateStatus", () => {
  it("envia note nula quando a observação está em branco", async () => {
    fetchMock.mockResolvedValue(json({}));
    await updateStatus(7, "in_progress", "   ");
    const { url, init } = lastCall();
    expect(url.pathname).toBe("/api/tickets/7/status");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ status: "in_progress", note: null });
  });

  it("apara a observação", async () => {
    fetchMock.mockResolvedValue(json({}));
    await updateStatus(7, "resolved", "  reiniciei o serviço ");
    expect(JSON.parse(lastCall().init.body as string).note).toBe("reiniciei o serviço");
  });
});
