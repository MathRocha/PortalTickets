import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, filtersToSearch, parseFilters } from "./filtersUrl";
import type { Filters } from "./types";

describe("parseFilters", () => {
  it("URL vazia devolve os filtros padrão", () => {
    expect(parseFilters("")).toEqual(DEFAULT_FILTERS);
  });

  it("lê todos os parâmetros válidos", () => {
    expect(parseFilters("?status=open&category=hr&priority=urgent&q=vpn&sort=priority_desc&page=3")).toEqual({
      status: "open", category: "hr", priority: "urgent", q: "vpn", sort: "priority_desc", page: 3,
    });
  });

  it.each([
    ["status=banana", "status"],
    ["category=marketing", "category"],
    ["priority=critical", "priority"],
  ])("valor inválido (%s) vira o padrão em vez de quebrar", (query, field) => {
    expect(parseFilters(`?${query}`)[field as keyof Filters]).toBe("");
  });

  it("ordenação desconhecida volta para 'mais recentes'", () => {
    expect(parseFilters("?sort=title").sort).toBe("newest");
  });

  it.each(["0", "-3", "abc", "2.5", ""])("página inválida (%j) vira 1", (page) => {
    expect(parseFilters(`?page=${page}`).page).toBe(1);
  });

  it("apara espaços e limita a busca a 100 caracteres (limite da API)", () => {
    expect(parseFilters("?q=%20%20vpn%20").q).toBe("vpn");
    expect(parseFilters(`?q=${"a".repeat(500)}`).q).toHaveLength(100);
  });

  it("ignora parâmetros desconhecidos", () => {
    expect(parseFilters("?utm_source=email&status=closed")).toEqual({ ...DEFAULT_FILTERS, status: "closed" });
  });

  it("repetindo um parâmetro vale o primeiro", () => {
    expect(parseFilters("?status=open&status=closed").status).toBe("open");
  });
});

describe("filtersToSearch", () => {
  it("filtros padrão geram URL limpa", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
  });

  it("só inclui o que difere do padrão", () => {
    expect(filtersToSearch({ ...DEFAULT_FILTERS, status: "open" })).toBe("?status=open");
    expect(filtersToSearch({ ...DEFAULT_FILTERS, page: 1, sort: "newest" })).toBe("");
    expect(filtersToSearch({ ...DEFAULT_FILTERS, page: 2 })).toBe("?page=2");
  });

  it("codifica caracteres especiais da busca", () => {
    const search = filtersToSearch({ ...DEFAULT_FILTERS, q: "impressora & scanner" });
    expect(new URLSearchParams(search).get("q")).toBe("impressora & scanner");
  });

  it("não inclui busca composta só por espaços", () => {
    expect(filtersToSearch({ ...DEFAULT_FILTERS, q: "   " })).toBe("");
  });

  it("ida e volta preserva todos os filtros", () => {
    const filters: Filters = {
      status: "in_progress", category: "facilities", priority: "high", q: "ar condicionado", sort: "oldest", page: 4,
    };
    expect(parseFilters(filtersToSearch(filters))).toEqual(filters);
  });
});
