import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { AvisoDeTaxas } from "../../components/AvisoDeTaxas";
import { ApiError } from "../../lib/api";
import * as A from "../../lib/admin";
import * as R from "../../lib/recursos";
import { Recursos } from "../Recursos";

jest.mock("../../lib/recursos", () => ({
  ...jest.requireActual("../../lib/recursos"),
  listarRecursos: jest.fn(),
  salvarRecurso: jest.fn(),
  lerHistoricoDoRecurso: jest.fn(),
}));
jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerConexaoAsaas: jest.fn(),
}));
const m = R as jest.Mocked<typeof R>;
const m2 = A as jest.Mocked<typeof A>;

const split: R.Recurso = { key: "recurso_base", description: "Base", enabled: false, percent: 0, profiles: [], regions: [], accounts: [] };
const taxa: R.Recurso = {
  key: "recurso_que_depende",
  enabled: false,
  percent: 0,
  profiles: ["PROFESSIONAL"],
  regions: [],
  accounts: [],
  depends_on: "recurso_base",
  article_path: "recursos/que-depende",
  updated_at: "2026-11-06T15:00:00Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  m.listarRecursos.mockResolvedValue([split, taxa]);
  m.salvarRecurso.mockResolvedValue(taxa);
});

async function abrirRevisao() {
  render(<Recursos />);
  await screen.findByTestId("recurso-recurso_que_depende");
  fireEvent.press(screen.getByTestId("editar-recurso_que_depende"));
  fireEvent.press(screen.getByTestId("ligada-sim"));
  fireEvent.changeText(screen.getByTestId("motivo"), "piloto");
  fireEvent.press(screen.getByTestId("revisar"));
}

describe("Recursos", () => {
  it("separa por perfil; chave sem perfil aparece em todas as seções", async () => {
    render(<Recursos />);
    await screen.findByTestId("recurso-recurso_base");
    expect(screen.getByText("Depende de recurso_base")).toBeTruthy();
    expect(screen.getByText("Artigo: recursos/que-depende")).toBeTruthy();
    fireEvent.press(screen.getByTestId("perfil-CLIENT"));
    expect(screen.getByTestId("recurso-recurso_base")).toBeTruthy();
    expect(screen.queryByTestId("recurso-recurso_que_depende")).toBeNull();
    fireEvent.press(screen.getByTestId("perfil-PROFESSIONAL"));
    expect(screen.getByTestId("recurso-recurso_que_depende")).toBeTruthy();
  });

  it("sem chave no perfil, avisa", async () => {
    m.listarRecursos.mockResolvedValue([taxa]);
    render(<Recursos />);
    await screen.findByTestId("recurso-recurso_que_depende");
    fireEvent.press(screen.getByTestId("perfil-CLIENT"));
    expect(screen.getByTestId("vazio")).toBeTruthy();
  });

  it("ligar passa por revisão e segundo fator, com a regra inteira", async () => {
    await abrirRevisao();
    expect(screen.getByTestId("antes")).toHaveTextContent(/Desligada/);
    expect(screen.getByTestId("depois")).toHaveTextContent(/Ligada/);
    expect(m.salvarRecurso).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("confirmar"));
    expect(screen.getByText("Digite o código.")).toBeTruthy();
    expect(m.salvarRecurso).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("codigo"), "123456");
    fireEvent.press(screen.getByTestId("confirmar"));
    await screen.findByText("Chave recurso_que_depende salva.");
    expect(m.salvarRecurso).toHaveBeenCalledWith(
      "recurso_que_depende",
      { enabled: true, percent: 0, profiles: ["PROFESSIONAL"], regions: [], accounts: [] },
      "piloto",
      "123456",
    );
    expect(m.listarRecursos).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("codigo")).toBeNull();
  });

  it("avisa de chave sem público e de dependência desligada antes de confirmar", async () => {
    await abrirRevisao();
    expect(screen.getByText("Ligada com 0% e sem contas na lista: não vale para ninguém.")).toBeTruthy();
    expect(screen.getByText("recurso_base está desligada: esta chave não vale para ninguém até ela ligar.")).toBeTruthy();
  });

  it("monta perfis, regiões e contas no pedido", async () => {
    render(<Recursos />);
    await screen.findByTestId("recurso-recurso_base");
    fireEvent.press(screen.getByTestId("editar-recurso_base"));
    fireEvent.press(screen.getByTestId("ligada-sim"));
    fireEvent.changeText(screen.getByTestId("porcentagem"), "25");
    fireEvent.press(screen.getByTestId("perfis-CLIENT"));
    fireEvent.press(screen.getByTestId("perfis-ESTABLISHMENT"));
    fireEvent.press(screen.getByTestId("perfis-CLIENT"));
    fireEvent.changeText(screen.getByTestId("regioes"), "SP, Campinas");
    fireEvent.changeText(screen.getByTestId("contas"), "11111111-2222-3333-4444-555555555555");
    fireEvent.changeText(screen.getByTestId("motivo"), "piloto");
    fireEvent.press(screen.getByTestId("revisar"));
    fireEvent.changeText(screen.getByTestId("codigo"), "123456");
    fireEvent.press(screen.getByTestId("confirmar"));
    await waitFor(() =>
      expect(m.salvarRecurso).toHaveBeenCalledWith(
        "recurso_base",
        { enabled: true, percent: 25, profiles: ["ESTABLISHMENT"], regions: ["SP", "Campinas"], accounts: ["11111111-2222-3333-4444-555555555555"] },
        "piloto",
        "123456",
      ),
    );
  });

  it("não revisa sem motivo, com campo errado ou sem mudança", async () => {
    render(<Recursos />);
    await screen.findByTestId("recurso-recurso_base");
    fireEvent.press(screen.getByTestId("editar-recurso_base"));
    fireEvent.press(screen.getByTestId("revisar"));
    expect(screen.getByText("Diga o motivo da mudança.")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("motivo"), "x");
    fireEvent.changeText(screen.getByTestId("porcentagem"), "200");
    fireEvent.press(screen.getByTestId("revisar"));
    expect(screen.getByText("Use um número inteiro de 0 a 100.")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("porcentagem"), "0");
    fireEvent.press(screen.getByTestId("revisar"));
    expect(screen.getByText("Nada mudou nesta chave.")).toBeTruthy();
    expect(screen.queryByTestId("confirmar")).toBeNull();
    fireEvent.press(screen.getByTestId("cancelar"));
    expect(screen.queryByTestId("motivo")).toBeNull();
  });

  it("código errado fica na revisão e limpa o campo; sem Authenticator explica", async () => {
    m.salvarRecurso.mockRejectedValueOnce(new ApiError(401, "ADMIN_TOTP_INVALID", "x"));
    m.salvarRecurso.mockRejectedValueOnce(new ApiError(409, "ADMIN_TOTP_NOT_SET_UP", "x"));
    await abrirRevisao();
    fireEvent.changeText(screen.getByTestId("codigo"), "000000");
    fireEvent.press(screen.getByTestId("confirmar"));
    await screen.findByText("Código errado. Confira o aplicativo e tente de novo.");
    expect(screen.getByTestId("codigo").props.value).toBe("");
    fireEvent.changeText(screen.getByTestId("codigo"), "111111");
    fireEvent.press(screen.getByTestId("confirmar"));
    await screen.findByText("Cadastre o Authenticator antes de mudar uma chave.");
    fireEvent.press(screen.getByTestId("voltar"));
    expect(screen.getByTestId("motivo").props.value).toBe("piloto");
  });

  it("histórico mostra quem, quando, motivo e a regra antes e depois", async () => {
    m.lerHistoricoDoRecurso.mockResolvedValue([
      { changed_by: "abcdef12-0000", changed_at: "2026-11-06T15:00:00Z", reason: "piloto", second_factor: true, previous: split, current: { ...split, enabled: true } },
    ]);
    render(<Recursos />);
    await screen.findByTestId("recurso-recurso_base");
    fireEvent.press(screen.getByTestId("historico-recurso_base"));
    await screen.findByTestId("mudanca-2026-11-06T15:00:00Z");
    expect(m.lerHistoricoDoRecurso).toHaveBeenCalledWith("recurso_base");
    expect(screen.getByText(/#abcdef12 · com segundo fator/)).toBeTruthy();
    expect(screen.getByText("Motivo: piloto")).toBeTruthy();
    expect(screen.getByText(/Depois: Ligada/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("historico-recurso_base"));
    expect(screen.queryByText("Motivo: piloto")).toBeNull();
  });

  it("chave que nunca mudou diz isso", async () => {
    m.lerHistoricoDoRecurso.mockResolvedValue([]);
    render(<Recursos />);
    await screen.findByTestId("recurso-recurso_base");
    fireEvent.press(screen.getByTestId("historico-recurso_base"));
    await screen.findByTestId("sem-historico");
  });
});

describe("Aviso de taxas", () => {
  const texto = "Taxas não cobradas: o Asaas está desligado.";

  it("avisa com o Asaas desligado", async () => {
    m2.lerConexaoAsaas.mockResolvedValue({ connected: false, mode: "sandbox", configured: true });
    render(<AvisoDeTaxas />);
    await screen.findByText(texto);
  });

  it("não avisa com o Asaas ligado", async () => {
    m2.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "sandbox", configured: true });
    render(<AvisoDeTaxas />);
    await waitFor(() => expect(m2.lerConexaoAsaas).toHaveBeenCalled());
    expect(screen.queryByText(texto)).toBeNull();
  });

  it("convidado leva 403 e não vê aviso", async () => {
    m2.lerConexaoAsaas.mockRejectedValue(new ApiError(403, "ADMIN_PERMISSION_DENIED", "x"));
    render(<AvisoDeTaxas />);
    await waitFor(() => expect(m2.lerConexaoAsaas).toHaveBeenCalled());
    expect(screen.queryByText(texto)).toBeNull();
  });
});
