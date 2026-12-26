import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { APagarEPagos } from "../APagarEPagos";
import { Asaas } from "../Asaas";
import { Dividas } from "../Dividas";
import { MultasAConfirmar } from "../MultasAConfirmar";
import { Premios } from "../Premios";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarAPagar: jest.fn(),
  listarPagamentosFeitos: jest.fn(),
  resumirPagamentos: jest.fn(),
  marcarCampanhaPaga: jest.fn(),
  marcarPessoaPaga: jest.fn(),
  estornarPagamento: jest.fn(),
  listarPremiosPendentes: jest.fn(),
  liberarPremio: jest.fn(),
  lerDividaReal: jest.fn(),
  listarDividas: jest.fn(),
  quitarDivida: jest.fn(),
  listarPagamentosDeMulta: jest.fn(),
  confirmarPagamentoDeMulta: jest.fn(),
  lerConexaoAsaas: jest.fn(),
  lerRelatorioAsaas: jest.fn(),
  estornarAtendimento: jest.fn(),
  totaisAPagar: jest.fn(),
  totalDosPagamentos: jest.fn(),
  totalALiberar: jest.fn(),
  totalDasDividas: jest.fn(),
}));
const m = A as unknown as Record<string, jest.Mock>;

const premio = { campaign_id: "c1", campaign_name: "Indique", beneficiary_id: "p1", beneficiary_name: "Zé", amount: 10, credits: 1 };

beforeEach(() => {
  jest.clearAllMocks();
  m.listarAPagar.mockResolvedValue([premio, { ...premio, campaign_id: "c2" }]);
  m.listarPagamentosFeitos.mockResolvedValue([
    { id: "l1", professional_id: "p1", type: "PAYMENT", amount: 10, paid_at: "2026-11-05T10:00:00-03:00", reversed: false },
  ]);
  m.resumirPagamentos.mockResolvedValue([]);
  // Sem a rota dos totais, a tela soma como antes.
  m.totaisAPagar.mockResolvedValue(null);
  m.totalDosPagamentos.mockResolvedValue(null);
  m.totalALiberar.mockResolvedValue(null);
  m.totalDasDividas.mockResolvedValue(null);
  m.listarPremiosPendentes.mockResolvedValue([premio]);
  m.lerDividaReal.mockResolvedValue({ real: true });
  m.listarDividas.mockResolvedValue([{ professional_id: "p1", amount: 35.5, simulated: false }]);
  m.listarPagamentosDeMulta.mockResolvedValue([
    { id: "m1", amount: 5, status: "PENDING", client_id: "c1", client_name: "Ana", created_at: "2026-10-24T10:00:00-03:00", expires_at: "2026-10-25T10:00:00-03:00" },
  ]);
  m.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "SANDBOX", configured: true });
  m.lerRelatorioAsaas.mockResolvedValue({
    payments: [{ payment_id: "pay_1", attendance_id: "att-1", status: "RECEIVED", list_price: 30 }],
    totals: { client_paid: 30, asaas_fee_real: 1.99, professional_planned: 27, app_net: 1.01 },
  });
});

type Caso = { nome: string; Tela: () => React.JSX.Element; abrir: string[]; texto?: [string, string]; confirmar: string; rota: string; com: (string | number)[] };
const CASOS: Caso[] = [
  { nome: "A pagar, uma campanha", Tela: APagarEPagos, abrir: ["pagar-c1-p1"], confirmar: "confirmar-c1-p1", rota: "marcarCampanhaPaga", com: ["c1", "p1", "", 10] },
  { nome: "A pagar, tudo da pessoa", Tela: APagarEPagos, abrir: ["pagar-tudo-p1"], confirmar: "confirmar-p1", rota: "marcarPessoaPaga", com: ["p1", "", 20] },
  {
    nome: "Pagos, estornar",
    Tela: APagarEPagos,
    abrir: ["aba-pagos", "estornar-l1"],
    texto: ["motivo-l1", "Pix devolvido"],
    confirmar: "confirmar-estorno-l1",
    rota: "estornarPagamento",
    com: ["l1", "Pix devolvido"],
  },
  { nome: "Prêmios, liberar", Tela: Premios, abrir: ["liberar-c1-p1"], confirmar: "confirmar-liberar-c1-p1", rota: "liberarPremio", com: ["c1", "p1"] },
  { nome: "Dívidas, quitar", Tela: Dividas, abrir: ["quitar-p1"], confirmar: "confirmar-quitar-p1", rota: "quitarDivida", com: ["p1"] },
  { nome: "Multas, confirmar recebimento", Tela: MultasAConfirmar, abrir: ["receber-m1"], confirmar: "confirmar-m1", rota: "confirmarPagamentoDeMulta", com: ["m1"] },
  {
    nome: "Asaas, estornar",
    Tela: Asaas,
    abrir: ["estornar-pay_1", "motivo-pay_1-DISPUTED"],
    confirmar: "confirmar-estorno-pay_1",
    rota: "estornarAtendimento",
    com: ["att-1", "DISPUTED"],
  },
];

async function ateConfirmar({ Tela, abrir, texto, confirmar }: Caso) {
  render(<Tela />);
  for (const id of abrir) fireEvent.press(await screen.findByTestId(id));
  if (texto) fireEvent.changeText(screen.getByTestId(texto[0]), texto[1]);
  fireEvent.press(screen.getByTestId(confirmar));
}

describe("dinheiro: dois toques em Confirmar mandam um pedido só", () => {
  it.each(CASOS)("$nome", async (caso) => {
    m[caso.rota].mockReturnValue(new Promise(() => {}));
    await ateConfirmar(caso);
    fireEvent.press(screen.getByTestId(caso.confirmar));
    expect(m[caso.rota]).toHaveBeenCalledTimes(1);
    expect(m[caso.rota]).toHaveBeenCalledWith(...caso.com);
  });
});

// O servidor pode ter gravado e só a resposta se perdeu: a lista relida mostra o que valeu, sem convidar a pagar de novo.
describe("dinheiro: a resposta se perdeu", () => {
  it.each([
    { caso: CASOS[0], lista: "listarAPagar", vazio: "vazio-a-pagar" },
    { caso: CASOS[1], lista: "listarAPagar", vazio: "vazio-a-pagar" },
    { caso: CASOS[5], lista: "listarPagamentosDeMulta", vazio: "vazio" },
  ])("$caso.nome: avisa, relê a lista e não manda de novo", async ({ caso, lista, vazio }) => {
    m[caso.rota].mockImplementation(() => {
      m[lista].mockResolvedValue([]);
      return Promise.reject(new Error("Sem conexão"));
    });
    await ateConfirmar(caso);
    expect(await screen.findByTestId(vazio)).toBeTruthy();
    expect(screen.getByText("Sem conexão")).toBeTruthy();
    await waitFor(() => expect(m[lista]).toHaveBeenCalledTimes(2));
    expect(m[caso.rota]).toHaveBeenCalledTimes(1);
  });
});
