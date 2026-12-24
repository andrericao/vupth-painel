import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import * as C from "../../lib/campaigns";
import { APagarEPagos } from "../APagarEPagos";
import { BalancoDeCampanhas } from "../BalancoDeCampanhas";
import { Dividas } from "../Dividas";
import { Premios } from "../Premios";
import { QuemCortou } from "../QuemCortou";

// DEC-479: o valor na tela é o que o servidor mandou, só formatado; o total somado aqui bate com as linhas, ao centavo.
jest.mock("../../lib/recursos", () => ({
  ...jest.requireActual("../../lib/recursos"),
  listarRecursos: () => Promise.resolve([]),
}));
jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarAPagar: jest.fn(),
  totaisAPagar: jest.fn(),
  listarPagamentosFeitos: jest.fn(),
  resumirPagamentos: jest.fn(),
  marcarCampanhaPaga: jest.fn(),
  marcarPessoaPaga: jest.fn(),
  listarDividas: jest.fn(),
  lerDividaReal: jest.fn(),
  lerConexaoAsaas: jest.fn(),
  listarPremios: jest.fn(),
  listarPremiosPendentes: jest.fn(),
  totalALiberar: () => Promise.resolve(null),
  totalDasDividas: () => Promise.resolve(null),
  totalDosPagamentos: () => Promise.resolve(null),
  totalDosPremios: () => Promise.resolve(null),
}));
jest.mock("../../lib/campaigns", () => ({ ...jest.requireActual("../../lib/campaigns"), lerBalanco: jest.fn(), totaisDoBalanco: () => Promise.resolve(null) }));
const m = A as jest.Mocked<typeof A>;
const c = C as jest.Mocked<typeof C>;

const VALORES: [number, string][] = [
  [0, "R$ 0,00"],
  [0.01, "R$ 0,01"],
  [7.1, "R$ 7,10"],
  [23.9, "R$ 23,90"],
  [1280, "R$ 1.280,00"],
];
const TOTAL = "R$ 1.311,01";

const aberto = (campanha: string, amount: number, pessoa = "p1"): A.APagar => ({
  campaign_id: campanha,
  campaign_name: `Campanha ${campanha}`,
  beneficiary_id: pessoa,
  beneficiary_name: pessoa,
  amount,
  credits: 1,
});
const numero = (rotulo: string) => within(screen.getByTestId(`numero-${rotulo}`));

beforeEach(() => {
  jest.clearAllMocks();
  m.totaisAPagar.mockRejectedValue(new ApiError(404, null, "Não encontrado."));
  m.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "sandbox", configured: true });
  m.lerDividaReal.mockResolvedValue({ real: true });
  m.listarPagamentosFeitos.mockResolvedValue([]);
  m.resumirPagamentos.mockResolvedValue([]);
});

describe("A pagar: a lista, a confirmação e o registro mostram o mesmo valor", () => {
  it.each(VALORES)("campanha de %p", async (valor, texto) => {
    m.listarAPagar.mockResolvedValue([aberto("c1", valor)]);
    m.marcarCampanhaPaga.mockResolvedValue({ paid_credits: 1, paid_at: "x" });
    m.listarPagamentosFeitos.mockResolvedValue([
      { id: "l1", professional_id: "p1", type: "PAYMENT", amount: valor, paid_at: "2026-12-23T10:00:00-03:00", reversed: false },
    ]);
    render(<APagarEPagos />);
    expect(await screen.findByText(`Campanha c1 · ${texto}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("pagar-c1-p1"));
    expect(within(screen.getByTestId("confirmar-c1-p1")).getByText(`Confirmar: paguei ${texto}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("confirmar-c1-p1"));
    expect(await screen.findByText(`Marcado como pago: ${texto}.`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("aba-pagos"));
    expect(within(await screen.findByTestId("pago-l1")).getByText(texto)).toBeTruthy();
  });

  it("várias campanhas da mesma pessoa: a soma das linhas é o total dela, o geral e o de Marcar tudo", async () => {
    m.listarAPagar.mockResolvedValue(VALORES.map(([v], i) => aberto(`c${i}`, v)));
    render(<APagarEPagos />);
    const pessoa = within(await screen.findByTestId("pessoa-p1"));
    VALORES.forEach(([, texto], i) => expect(pessoa.getByText(`Campanha c${i} · ${texto}`)).toBeTruthy());
    expect(pessoa.getByText(TOTAL)).toBeTruthy();
    expect(numero("Total a pagar").getByText(TOTAL)).toBeTruthy();
    fireEvent.press(screen.getByTestId("pagar-tudo-p1"));
    expect(screen.getByText(`Confirmar: paguei ${TOTAL}`)).toBeTruthy();
  });

  it("duas pessoas: cada uma com o seu total, sem misturar", async () => {
    m.listarAPagar.mockResolvedValue([aberto("c1", 7.1, "p1"), aberto("c1", 23.9, "p2"), aberto("c2", 0.01, "p2")]);
    render(<APagarEPagos />);
    expect(within(await screen.findByTestId("pessoa-p2")).getByText("R$ 23,91")).toBeTruthy();
    expect(within(screen.getByTestId("pessoa-p1")).getByText("R$ 7,10")).toBeTruthy();
    expect(numero("Total a pagar").getByText("R$ 31,01")).toBeTruthy();
  });

  it("Pagos: o total do período é a soma por profissional", async () => {
    m.listarAPagar.mockResolvedValue([]);
    m.resumirPagamentos.mockResolvedValue(VALORES.map(([paid], i) => ({ professional_id: `p${i}`, professional_name: `P${i}`, to_pay: 0, paid })));
    render(<APagarEPagos />);
    fireEvent.press(screen.getByTestId("aba-pagos"));
    await waitFor(() => expect(numero("Pago no período").getByText(TOTAL)).toBeTruthy());
    expect(within(screen.getByTestId("resumo-p2")).getByText("R$ 7,10")).toBeTruthy();
  });
});

describe("Demais totais: a soma das linhas é o total, ao centavo", () => {
  it("Prêmios a liberar", async () => {
    m.listarPremiosPendentes.mockResolvedValue(VALORES.map(([amount], i) => ({ ...aberto(`c${i}`, amount) })));
    render(<Premios />);
    expect(within(await screen.findByTestId("premio-c3-p1")).getByText("R$ 23,90")).toBeTruthy();
    expect(numero("A liberar").getByText(TOTAL)).toBeTruthy();
  });

  it("Quem cortou, com o de teste fora da soma", async () => {
    const premio = (i: number, amount: number, test = false): A.PremioLinha => ({
      credit_id: `k${i}`,
      campaign_id: "c1",
      beneficiary_id: "b1",
      attendance_id: "a1",
      share: "REFERRER",
      amount,
      status: "TO_PAY",
      created_at: "2026-12-05T15:00:00Z",
      test,
    });
    m.listarPremios.mockResolvedValue([...VALORES.map(([v], i) => premio(i, v)), premio(9, 100, true)]);
    render(<QuemCortou />);
    await screen.findByTestId("corte-k0");
    expect(numero("Valor real").getByText(TOTAL)).toBeTruthy();
  });

  it("Dívidas, com o real e o simulado separados", async () => {
    m.listarDividas.mockResolvedValue([
      ...VALORES.map(([amount], i) => ({ professional_id: `p${i}`, amount, simulated: false })),
      { professional_id: "p0", amount: 7.1, simulated: true },
      { professional_id: "p1", amount: 0.2, simulated: true },
    ]);
    render(<Dividas />);
    await screen.findByTestId("divida-p3-real");
    expect(screen.getByText(TOTAL)).toBeTruthy();
    expect(screen.getByText("R$ 7,30")).toBeTruthy();
  });

  it("Balanço de campanhas, nas quatro colunas", async () => {
    c.lerBalanco.mockResolvedValue(
      VALORES.map(([v], i) => ({ campaign_id: `c${i}`, name: `C${i}`, type: "REFERRAL_BONUS", credits: 1, generated: v, locked: v, to_pay: v, paid: v })),
    );
    render(<BalancoDeCampanhas campanhas={[]} />);
    await screen.findByTestId("balanco-c0");
    for (const rotulo of ["Gerado", "Travado", "A pagar", "Pago"]) expect(numero(rotulo).getByText(TOTAL)).toBeTruthy();
  });
});
