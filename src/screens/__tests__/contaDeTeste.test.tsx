import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { ContaDeTeste, erroDaContaDeTeste } from "../ContaDeTeste";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  criarContaDeTeste: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;

beforeEach(() => jest.clearAllMocks());

describe("Conta de teste", () => {
  it("só habilita com 6 caracteres, cria e mostra e-mail e valores esperados", async () => {
    m.criarContaDeTeste.mockResolvedValue({
      email: "conta-teste-saldo@example.com",
      professional_id: "p",
      establishment_id: "e",
      expected: { month_balance: 113.81 },
      price_changes: [{ service: "Corte antigo" }],
    });
    render(<ContaDeTeste />);
    fireEvent.changeText(screen.getByTestId("senha"), "12345");
    expect(screen.getByTestId("criar").props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(screen.getByTestId("senha"), "123456");
    fireEvent.press(screen.getByTestId("criar"));
    expect(await screen.findByTestId("resultado")).toBeTruthy();
    expect(m.criarContaDeTeste).toHaveBeenCalledWith("123456");
    expect(screen.getByTestId("email").props.children).toBe("conta-teste-saldo@example.com");
    expect(screen.getByTestId("esperado").props.children).toContain("113.81");
    expect(screen.getByTestId("senha").props.value).toBe("");
  });

  it("avisa quando o Asaas está ligado", async () => {
    m.criarContaDeTeste.mockRejectedValue(new ApiError(409, "TEST_ACCOUNT_ASAAS_CONNECTED", "x"));
    render(<ContaDeTeste />);
    fireEvent.changeText(screen.getByTestId("senha"), "123456");
    fireEvent.press(screen.getByTestId("criar"));
    expect(await screen.findByText(/Desligue a conexão/)).toBeTruthy();
    expect(screen.queryByTestId("resultado")).toBeNull();
  });

  it("traduz os erros", () => {
    expect(erroDaContaDeTeste(new ApiError(422, null, "x"))).toMatch(/6 a 64/);
    expect(erroDaContaDeTeste(new ApiError(403, "ADMIN_PERMISSION_DENIED", "x"))).toMatch(/permissão/);
    expect(erroDaContaDeTeste(new ApiError(500, null, "falhou"))).toBe("falhou");
    expect(erroDaContaDeTeste(new Error("e"))).toBe("e");
    expect(erroDaContaDeTeste("x")).toMatch(/Não deu/);
  });

  it("na produção não mostra o botão", () => {
    const antes = process.env.EXPO_PUBLIC_API_ENV;
    process.env.EXPO_PUBLIC_API_ENV = "prod";
    render(<ContaDeTeste />);
    expect(screen.queryByTestId("criar")).toBeNull();
    process.env.EXPO_PUBLIC_API_ENV = antes;
  });

  it("falhar depois de criar tira a conta velha da tela e guarda a senha digitada", async () => {
    m.criarContaDeTeste
      .mockResolvedValueOnce({ email: "a@example.com", professional_id: "p", establishment_id: "e", expected: {}, price_changes: [] })
      .mockRejectedValueOnce(new ApiError(500, null, "falhou"));
    render(<ContaDeTeste />);
    fireEvent.changeText(screen.getByTestId("senha"), "123456");
    fireEvent.press(screen.getByTestId("criar"));
    expect(await screen.findByTestId("resultado")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("senha"), "abcdef");
    fireEvent.press(screen.getByTestId("criar"));
    expect(await screen.findByText("falhou")).toBeTruthy();
    expect(screen.queryByTestId("resultado")).toBeNull();
    expect(screen.getByTestId("senha").props.value).toBe("abcdef");
  });

  it("criar com sucesso depois de um erro apaga o aviso", async () => {
    m.criarContaDeTeste
      .mockRejectedValueOnce(new ApiError(500, null, "falhou"))
      .mockResolvedValueOnce({ email: "a@example.com", professional_id: "p", establishment_id: "e", expected: {}, price_changes: [] });
    render(<ContaDeTeste />);
    fireEvent.changeText(screen.getByTestId("senha"), "123456");
    fireEvent.press(screen.getByTestId("criar"));
    expect(await screen.findByText("falhou")).toBeTruthy();
    fireEvent.press(screen.getByTestId("criar"));
    expect(await screen.findByTestId("resultado")).toBeTruthy();
    expect(screen.queryByText("falhou")).toBeNull();
  });
});
