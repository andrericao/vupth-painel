import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import * as auth from "../../lib/auth";
import { guardarPermissoes, PERMISSAO_DO_DONO, salvarSessao } from "../../lib/session";
import { Configuracoes, erroDaDuracao } from "../Configuracoes";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerConexaoAsaas: jest.fn(),
  lerValorMinimo: jest.fn(),
}));
jest.mock("../../lib/auth", () => ({
  ...jest.requireActual("../../lib/auth"),
  lerSegundoFator: jest.fn(),
  lerDuracaoDaSessao: jest.fn(),
  mudarDuracaoDaSessao: jest.fn(),
}));

const a = auth as unknown as Record<string, jest.Mock>;
const m = A as unknown as Record<string, jest.Mock>;
const dado = { idle_minutes: 480, options: [60, 480, 1440, 10080, 43200], max_days: 30 };

function logado(permissoes: string[]) {
  salvarSessao({ accessToken: "P", refreshToken: "", nome: "Ana", email: "a@b.c" });
  guardarPermissoes(permissoes);
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  m.lerConexaoAsaas.mockResolvedValue({ connected: false, mode: "sandbox", configured: true });
  m.lerValorMinimo.mockResolvedValue({ min_price: 5 });
  a.lerSegundoFator.mockResolvedValue({ totp_enabled: true });
  a.lerDuracaoDaSessao.mockResolvedValue(dado);
});

describe("tempo de sessão (configuracoes-tempo-de-sessao, DEC-187)", () => {
  it("convidado não vê o cartão nem chama a rota do dono", async () => {
    logado(["FINANCE"]);
    render(<Configuracoes />);
    await screen.findByText("Ativa");
    expect(screen.queryByText("Tempo de sessão")).toBeNull();
    expect(a.lerDuracaoDaSessao).not.toHaveBeenCalled();
  });

  it("o dono vê a duração atual e as opções; Salvar só com outra escolha", async () => {
    logado(["FINANCE", PERMISSAO_DO_DONO]);
    render(<Configuracoes />);
    expect(await screen.findByTestId("duracao-480")).toBeTruthy();
    for (const r of ["1 hora", "24 horas", "7 dias", "30 dias"]) expect(screen.getByText(r)).toBeTruthy();
    expect(screen.getAllByText("8 horas")).toHaveLength(2);
    expect(screen.getByText(/O limite é de 30 dias/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("salvar-duracao"));
    expect(a.mudarDuracaoDaSessao).not.toHaveBeenCalled();
  });

  it("escolhe 30 dias, salva e avisa que vale na próxima entrada", async () => {
    logado([PERMISSAO_DO_DONO]);
    a.mudarDuracaoDaSessao.mockResolvedValue({ ...dado, idle_minutes: 43200 });
    a.lerDuracaoDaSessao.mockResolvedValueOnce(dado).mockResolvedValue({ ...dado, idle_minutes: 43200 });
    render(<Configuracoes />);
    fireEvent.press(await screen.findByTestId("duracao-43200"));
    fireEvent.press(screen.getByTestId("salvar-duracao"));
    expect(await screen.findByText("Salvo: 30 dias. Vale a partir da próxima entrada.")).toBeTruthy();
    expect(a.mudarDuracaoDaSessao).toHaveBeenCalledWith(43200);
  });

  it("erro ao salvar aparece no cartão", async () => {
    logado([PERMISSAO_DO_DONO]);
    a.mudarDuracaoDaSessao.mockRejectedValue(new ApiError(400, "ADMIN_SESSION_DURATION_INVALID", "x"));
    render(<Configuracoes />);
    fireEvent.press(await screen.findByTestId("duracao-60"));
    fireEvent.press(screen.getByTestId("salvar-duracao"));
    expect(await screen.findByText("Escolha uma das durações da lista.")).toBeTruthy();
  });

  it("mensagens de erro da duração", () => {
    expect(erroDaDuracao(new ApiError(403, "ADMIN_PERMISSION_DENIED", "x"))).toBe("Só o dono muda a duração da sessão.");
    expect(erroDaDuracao(new Error("caiu"))).toBe("caiu");
  });
});
