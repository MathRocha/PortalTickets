import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// Cada teste começa numa URL limpa (os filtros agora vivem na query string).
afterEach(() => window.history.replaceState(null, "", "/"));
