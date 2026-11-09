import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { api } from "../../lib/api";
import * as auth from "../../lib/auth";
import { Configuracoes } from "../Configuracoes";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerConexaoAsaas: jest.fn(),
  lerValorMinimo: jest.fn(),
}));
jest.mock("../../lib/api", () => ({ ...jest.requireActual("../../lib/api"), api: jest.fn() }));
jest.mock("../../lib/auth", () => ({
  ...jest.requireActual("../../lib/auth"),
  lerSegundoFator: jest.fn(),
  iniciarConfiguracao: jest.fn(),
  confirmarConfiguracao: jest.fn(),
  concluirEntrada: jest.fn(),
}));

const a = auth as unknown as Record<string, jest.Mock>;
const m = A as unknown as Record<string, jest.Mock>;

beforeEach(() => {
  jest.clearAllMocks();
  m.lerConexaoAsaas.mockResolvedValue({ connected: false, mode: "sandbox", configured: true });
  m.lerValorMinimo.mockResolvedValue({ min_price: 5 });
  a.iniciarConfiguracao.mockResolvedValue({ secret: "ABC", otpauth_uri: "otpauth://totp/VUPTH:a@b.c?secret=ABC" });
});

describe("ativar a verificação em duas etapas (DEC-177)", () => {
  it("com o fator ativo, mostra o estado e não oferece o cadastro", async () => {
    a.lerSegundoFator.mockResolvedValue({ totp_enabled: true });
    render(<Configuracoes />);
    expect(await screen.findByText("Ativa")).toBeTruthy();
    expect(screen.queryByTestId("ativar-fator")).toBeNull();
  });

  it("sem o fator, só gera o QR ao pedir; ativa, mostra os códigos e volta como Ativa", async () => {
    a.lerSegundoFator.mockResolvedValueOnce({ totp_enabled: false }).mockResolvedValue({ totp_enabled: true });
    a.confirmarConfiguracao.mockResolvedValue(["AAAAA-BBBBB"]);
    render(<Configuracoes />);
    fireEvent.press(await screen.findByTestId("ativar-fator"));
    expect(a.iniciarConfiguracao).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Primeiro acesso/)).toBeNull();
    expect(await screen.findByTestId("chave")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("codigo"), "123456");
    fireEvent.press(screen.getByTestId("confirmar"));
    expect(await screen.findByText("AAAAA-BBBBB")).toBeTruthy();
    expect(screen.queryByTestId("cancelar-fator")).toBeNull();
    fireEvent.press(screen.getByTestId("guardei"));
    expect(await screen.findByText("Ativa")).toBeTruthy();
    expect(a.confirmarConfiguracao).toHaveBeenCalledWith("123456");
  });

  it("cancelar antes de confirmar volta ao botão, sem ativar", async () => {
    a.lerSegundoFator.mockResolvedValue({ totp_enabled: false });
    render(<Configuracoes />);
    fireEvent.press(await screen.findByTestId("ativar-fator"));
    await screen.findByTestId("chave");
    fireEvent.press(screen.getByTestId("cancelar-fator"));
    expect(await screen.findByTestId("ativar-fator")).toBeTruthy();
    expect(screen.getByText("Desativada")).toBeTruthy();
    expect(a.confirmarConfiguracao).not.toHaveBeenCalled();
  });

  it("falha ao ler o estado aparece e não oferece o cadastro", async () => {
    a.lerSegundoFator.mockRejectedValue(new Error("Falhou"));
    render(<Configuracoes />);
    expect(await screen.findByText(/Falhou/)).toBeTruthy();
    expect(screen.queryByTestId("ativar-fator")).toBeNull();
  });
});

describe("lerSegundoFator", () => {
  it("lê o /admin/auth/status", async () => {
    (api as jest.Mock).mockResolvedValue({ totp_enabled: false });
    const { lerSegundoFator } = jest.requireActual<typeof auth>("../../lib/auth");
    await expect(lerSegundoFator()).resolves.toEqual({ totp_enabled: false });
    expect(api).toHaveBeenCalledWith("/admin/auth/status");
  });
});
