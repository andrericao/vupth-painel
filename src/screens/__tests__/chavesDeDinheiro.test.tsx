import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { guardarPermissoes, PERMISSAO_DO_DONO, salvarSessao } from "../../lib/session";
import { Configuracoes } from "../Configuracoes";
import { Dividas } from "../Dividas";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerConexaoAsaas: jest.fn(),
  ligarAsaas: jest.fn(),
  lerValorMinimo: jest.fn(),
  lerDividaReal: jest.fn(),
  mudarDividaReal: jest.fn(),
  listarDividas: jest.fn(),
}));
jest.mock("../../lib/auth", () => ({
  ...jest.requireActual("../../lib/auth"),
  lerSegundoFator: jest.fn(() => Promise.resolve({ totp_enabled: true })),
  lerDuracaoDaSessao: jest.fn(() => Promise.resolve({ idle_minutes: 60, options: [60], max_days: 30 })),
}));
const m = A as unknown as Record<string, jest.Mock>;

const CHAVES = [
  { nome: "Asaas", id: "asaas", mudar: "ligarAsaas", Tela: Configuracoes },
  { nome: "dívida real", id: "flag", mudar: "mudarDividaReal", Tela: Dividas },
];

beforeEach(() => {
  jest.clearAllMocks();
  m.ligarAsaas.mockReset();
  m.mudarDividaReal.mockReset();
  sessionStorage.clear();
  salvarSessao({ accessToken: "P", refreshToken: "", nome: "Ana", email: "a@b.c" });
  guardarPermissoes(["FINANCE", PERMISSAO_DO_DONO]);
  m.lerConexaoAsaas.mockResolvedValue({ connected: false, mode: "SANDBOX", configured: true });
  m.lerValorMinimo.mockResolvedValue({ min_price: 5 });
  m.lerDividaReal.mockResolvedValue({ real: false });
  m.listarDividas.mockResolvedValue([]);
});
afterEach(() => sessionStorage.clear());

// DEC-187 e DEC-345: chave que envolve dinheiro é só do dono e pede o código a cada mudança.
describe.each(CHAVES)("chave de dinheiro: $nome", ({ id, mudar, Tela }) => {
  it("sem o código não envia; código errado fica na tela, limpa o campo e deixa tentar de novo", async () => {
    m[mudar].mockRejectedValueOnce(new ApiError(401, "ADMIN_TOTP_INVALID", "x")).mockResolvedValueOnce({});
    render(<Tela />);
    fireEvent.press(await screen.findByTestId(`mudar-${id}`));
    fireEvent.press(screen.getByTestId(`confirmar-${id}`));
    expect(screen.getByText("Digite o código.")).toBeTruthy();
    expect(m[mudar]).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId(`codigo-${id}`), "000000");
    fireEvent.press(screen.getByTestId(`confirmar-${id}`));
    expect(await screen.findByText(/Código errado/)).toBeTruthy();
    expect(screen.getByTestId(`codigo-${id}`).props.value).toBe("");
    fireEvent.changeText(screen.getByTestId(`codigo-${id}`), "123456");
    fireEvent.press(screen.getByTestId(`confirmar-${id}`));
    await waitFor(() => expect(m[mudar]).toHaveBeenLastCalledWith(true, "123456"));
    expect(await screen.findByTestId(`mudar-${id}`)).toBeTruthy();
  });

  it.each([
    ["ADMIN_TOTP_NOT_SET_UP", 409, /Cadastre o Authenticator/],
    ["ADMIN_TOTP_LOCKED", 429, /Espere 15 minutos/],
    ["ADMIN_PERMISSION_DENIED", 403, /não tem a permissão/],
  ])("explica o erro %s", async (code, status, texto) => {
    m[mudar].mockRejectedValue(new ApiError(status, code, "x"));
    render(<Tela />);
    fireEvent.press(await screen.findByTestId(`mudar-${id}`));
    fireEvent.changeText(screen.getByTestId(`codigo-${id}`), "123456");
    fireEvent.press(screen.getByTestId(`confirmar-${id}`));
    expect(await screen.findByText(texto)).toBeTruthy();
  });

  it("o convidado com FINANCE vê o estado, sem o botão", async () => {
    guardarPermissoes(["FINANCE"]);
    render(<Tela />);
    expect(await screen.findByTestId(`so-o-dono-${id}`)).toBeTruthy();
    expect(screen.queryByTestId(`mudar-${id}`)).toBeNull();
  });
});
