import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as api from "../api";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  /** true enquanto verificamos se o token salvo ainda é válido. */
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => api.tokenStore.get() !== null);

  const logout = useCallback(() => {
    api.tokenStore.clear();
    setUser(null);
  }, []);

  // Sessão expirada em qualquer chamada: volta para a tela de login.
  useEffect(() => {
    api.setUnauthorizedHandler(logout);
  }, [logout]);

  // Restaura a sessão a partir do token salvo.
  useEffect(() => {
    if (!api.tokenStore.get()) return;
    api
      .fetchMe()
      .then(setUser)
      .catch(() => api.tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await api.login(email, password);
    setUser(await api.fetchMe());
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await api.register(name, email, password);
      await login(email, password);
    },
    [login],
  );

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
}
