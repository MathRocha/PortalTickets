import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "../auth/AuthContext";
import { AuthPage } from "./AuthPage";

vi.mock("../auth/AuthContext", () => ({ useAuth: vi.fn() }));

const login = vi.fn();
const register = vi.fn();

function setup() {
  vi.mocked(useAuth).mockReturnValue({ user: null, loading: false, login, register, logout: vi.fn() });
  render(<AuthPage />);
  return userEvent.setup();
}

beforeEach(() => vi.clearAllMocks());

describe("AuthPage — entrar", () => {
  it("valida o e-mail antes de chamar a API", async () => {
    const user = setup();
    await user.type(screen.getByLabelText(/^e-mail/i), "isso-nao-e-email");
    await user.type(screen.getByLabelText(/^senha/i), "qualquer123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Informe um e-mail válido.");
    expect(login).not.toHaveBeenCalled();
  });

  it("exige a senha", async () => {
    const user = setup();
    await user.type(screen.getByLabelText(/^e-mail/i), "ana@empresa.com.br");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Informe sua senha.");
    expect(login).not.toHaveBeenCalled();
  });

  it("chama login com as credenciais digitadas", async () => {
    login.mockResolvedValue(undefined);
    const user = setup();
    await user.type(screen.getByLabelText(/^e-mail/i), "ana@empresa.com.br");
    await user.type(screen.getByLabelText(/^senha/i), "senha1234");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(login).toHaveBeenCalledWith("ana@empresa.com.br", "senha1234");
  });

  it("mostra a mensagem da API quando as credenciais estão erradas", async () => {
    login.mockRejectedValue(new Error("E-mail ou senha incorretos."));
    const user = setup();
    await user.type(screen.getByLabelText(/^e-mail/i), "ana@empresa.com.br");
    await user.type(screen.getByLabelText(/^senha/i), "errada123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
  });
});

describe("AuthPage — criar conta", () => {
  async function openRegister() {
    const user = setup();
    await user.click(screen.getByRole("tab", { name: "Criar conta" }));
    return user;
  }

  it("mostra o campo de nome e explica que a conta é de funcionário", async () => {
    await openRegister();
    expect(screen.getByLabelText(/^nome/i)).toBeInTheDocument();
    expect(screen.getByText(/contas criadas aqui são de funcionário/i)).toBeInTheDocument();
  });

  it("exige senha com ao menos 8 caracteres", async () => {
    const user = await openRegister();
    await user.type(screen.getByLabelText(/^nome/i), "Ana Lima");
    await user.type(screen.getByLabelText(/^e-mail/i), "ana@empresa.com.br");
    await user.type(screen.getByLabelText(/^senha/i), "curta");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(screen.getByRole("alert")).toHaveTextContent("A senha precisa ter ao menos 8 caracteres.");
    expect(register).not.toHaveBeenCalled();
  });

  it("chama register com nome e e-mail sem espaços nas pontas", async () => {
    register.mockResolvedValue(undefined);
    const user = await openRegister();
    await user.type(screen.getByLabelText(/^nome/i), "  Ana Lima ");
    await user.type(screen.getByLabelText(/^e-mail/i), " ana@empresa.com.br ");
    await user.type(screen.getByLabelText(/^senha/i), "senha1234");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(register).toHaveBeenCalledWith("Ana Lima", "ana@empresa.com.br", "senha1234");
  });

  it("trocar de aba limpa o erro anterior", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Criar conta" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
