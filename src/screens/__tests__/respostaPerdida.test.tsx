import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { APagarEPagos } from "../APagarEPagos";
import { Asaas } from "../Asaas";
import { Dividas } from "../Dividas";
import { Premios } from "../Premios";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarAPagar: jest.fn(),
  listarPagamentosFeitos: jest.fn(),
  resumirPagamentos: jest.fn(),
  estornarPagamento: jest.fn(),
  listarPremiosPendentes: jest.fn(),
  liberarPremio: jest.fn(),
  lerDividaReal: jest.fn(),
  listarDividas: jest.fn(),
  quitarDivida: jest.fn(),
  lerConexaoAsaas: jest.fn(),
  lerRelatorioAsaas: jest.fn(),
  estornarAtendimento: jest.fn(),
  totalALiberar: () => Promise.resolve(null),
  totalDasDividas: () => Promise.resolve(null),
  totalDosPagamentos: () => Promise.resolve(null),
}));
const m = A as unknown as Record<string, jest.Mock>;

const pago = { id: "l1", professional_id: "p1", type: "PAYMENT", amount: 10, paid_at: "2026-11-05T10:00:00-03:00", reversed: false };
const cobranca = { payment_id: "pay_1", attendance_id: "att-1", status: "RECEIVED", list_price: 30 };
const totals = { client_paid: 30, asaas_fee_real: 1.99, professional_planned: 27, app_net: 1.01 };

beforeEach(() => {
  jest.clearAllMocks();
  m.listarAPagar.mockResolvedValue([]);
  m.resumirPagamentos.mockResolvedValue([]);
  m.listarPagamentosFeitos.mockResolvedValue([pago]);
  m.listarPremiosPendentes.mockResolvedValue([{ campaign_id: "c1", campaign_name: "Indique", beneficiary_id: "p1", amount: 10, credits: 1 }]);
  m.lerDividaReal.mockResolvedValue({ real: true });
  m.listarDividas.mockResolvedValue([{ professional_id: "p1", amount: 35.5, simulated: false }]);
  m.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "SANDBOX", configured: true });
  m.lerRelatorioAsaas.mockResolvedValue({ payments: [cobranca], totals });
});

// ADM-8: o servidor gravou e a resposta se perdeu. A lista relida mostra o que valeu, sem convidar a repetir o movimento.
describe("resposta perdida: avisa, relê a lista e tira o botão do que já foi feito", () => {
  it.each([
    {
      nome: "Pagos, estornar",
      Tela: APagarEPagos,
      abrir: ["aba-pagos", "estornar-l1"],
      motivo: "motivo-l1",
      confirmar: "confirmar-estorno-l1",
      rota: "estornarPagamento",
      lista: "listarPagamentosFeitos",
      depois: [{ ...pago, reversed: true }],
      some: "estornar-l1",
    },
    {
      nome: "Prêmios, liberar",
      Tela: Premios,
      abrir: ["liberar-c1-p1"],
      confirmar: "confirmar-liberar-c1-p1",
      rota: "liberarPremio",
      lista: "listarPremiosPendentes",
      depois: [],
      some: "liberar-c1-p1",
    },
    {
      nome: "Dívidas, quitar",
      Tela: Dividas,
      abrir: ["quitar-p1"],
      confirmar: "confirmar-quitar-p1",
      rota: "quitarDivida",
      lista: "listarDividas",
      depois: [],
      some: "quitar-p1",
    },
    {
      nome: "Asaas, estornar",
      Tela: Asaas,
      abrir: ["estornar-pay_1", "motivo-pay_1-DISPUTED"],
      confirmar: "confirmar-estorno-pay_1",
      rota: "estornarAtendimento",
      lista: "lerRelatorioAsaas",
      depois: { payments: [{ ...cobranca, status: "REFUNDED" }], totals },
      some: "estornar-pay_1",
    },
  ])("$nome", async ({ Tela, abrir, motivo, confirmar, rota, lista, depois, some }) => {
    m[rota].mockImplementation(() => {
      m[lista].mockResolvedValue(depois);
      return Promise.reject(new Error("Sem conexão"));
    });
    render(<Tela />);
    for (const id of abrir) fireEvent.press(await screen.findByTestId(id));
    if (motivo) fireEvent.changeText(screen.getByTestId(motivo), "Pix devolvido");
    fireEvent.press(screen.getByTestId(confirmar));
    await waitFor(() => expect(m[lista]).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId("carregando")).toBeNull());
    expect(screen.getByText("Sem conexão")).toBeTruthy();
    expect(screen.queryByTestId(some)).toBeNull();
    expect(screen.queryByTestId(confirmar)).toBeNull();
    expect(m[rota]).toHaveBeenCalledTimes(1);
  });
});

// Repetir o que já valeu não é erro: o Backend recusa o segundo e a tela diz que já foi feito.
describe("operação que já tinha sido feita aparece como aviso, não como erro", () => {
  it.each([
    {
      nome: "Pagos, estornar",
      Tela: APagarEPagos,
      abrir: ["aba-pagos", "estornar-l1"],
      motivo: "motivo-l1",
      confirmar: "confirmar-estorno-l1",
      rota: "estornarPagamento",
      erro: new ApiError(409, "PAYMENT_ALREADY_REVERSED", "x"),
      texto: "Este pagamento já foi estornado.",
    },
    {
      nome: "Prêmios, liberar",
      Tela: Premios,
      abrir: ["liberar-c1-p1"],
      confirmar: "confirmar-liberar-c1-p1",
      rota: "liberarPremio",
      erro: new ApiError(404, "REFERRAL_NOTHING_TO_RELEASE", "x"),
      texto: "Este prêmio já foi liberado.",
    },
    {
      nome: "Asaas, estornar",
      Tela: Asaas,
      abrir: ["estornar-pay_1", "motivo-pay_1-DISPUTED"],
      confirmar: "confirmar-estorno-pay_1",
      rota: "estornarAtendimento",
      erro: new ApiError(409, "ALREADY_REFUNDED", "x"),
      texto: "Este atendimento já foi estornado.",
    },
  ])("$nome", async ({ Tela, abrir, motivo, confirmar, rota, erro, texto }) => {
    m[rota].mockRejectedValue(erro);
    render(<Tela />);
    for (const id of abrir) fireEvent.press(await screen.findByTestId(id));
    if (motivo) fireEvent.changeText(screen.getByTestId(motivo), "Pix devolvido");
    fireEvent.press(screen.getByTestId(confirmar));
    expect(await screen.findByTestId("mensagem-atencao")).toHaveTextContent(texto);
    expect(screen.queryByTestId("mensagem-erro")).toBeNull();
  });
});
