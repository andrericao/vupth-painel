import { fireEvent, render, screen, within } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { indicadores, type Retrato } from "../../lib/indicadores";
import { Indicadores } from "../Indicadores";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerOverviewDoPeriodo: jest.fn(),
  lerFinanceiro: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;

const funil = (criados: number, concluidos: number) => ({
  signups: 5,
  attendances_created: criados,
  finished: concluidos,
  cancelled: 1,
  removed: 0,
  late: 0,
});
const dinheiro = (bruto: number, app: number) => ({
  gross_revenue: bruto,
  professionals_net: 0,
  gateway_fee: 0,
  app_fee: app,
  pending_amount: 10,
  awaiting_amount: 0,
  paid_amount: 0,
  penalties_generated: 0,
  penalties_charged: 0,
});
const janela = { from: "2026-12-01T00:00:00-03:00", to: "2026-12-08T00:00:00-03:00" };
const antes = { from: "2026-11-24T00:00:00-03:00", to: "2026-12-01T00:00:00-03:00" };
const overview = {
  period: janela,
  compare_period: antes,
  health: { open_stores: 0, professionals_working: 0, active_attendances: 0 },
  funnel: funil(10, 8),
  funnel_compare: funil(10, 5),
  money: dinheiro(400, 20),
  money_compare: dinheiro(200, 8),
};
const financeiro = (bruto: number, app: number, n: number) => ({
  period: janela,
  money: dinheiro(bruto, app),
  by_payment_status: n ? [{ status: "PAID", count: n, amount: bruto }] : [],
  referral: { credits_total: 0, credits_paid: 0, credits_unpaid: 0 },
});

beforeEach(() => {
  jest.clearAllMocks();
  m.lerOverviewDoPeriodo.mockResolvedValue(overview);
  m.lerFinanceiro.mockImplementation((from) => Promise.resolve(from === antes.from ? financeiro(200, 8, 5) : financeiro(400, 20, 8)));
});

describe("Indicadores", () => {
  it("calcula ticket médio, take rate e conclusão contra o período anterior", async () => {
    render(<Indicadores hoje="2026-12-07" />);
    const ticket = within(await screen.findByTestId("numero-Ticket médio"));
    expect(ticket.getByText("R$ 50,00")).toBeTruthy();
    expect(ticket.getByText("+10 vs. período anterior")).toBeTruthy();
    const take = within(screen.getByTestId("numero-Take rate"));
    expect(take.getByText("5,0%")).toBeTruthy();
    expect(take.getByText("+1 p.p. vs. período anterior")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Taxa de conclusão")).getByText("80,0%")).toBeTruthy();
    expect(m.lerFinanceiro).toHaveBeenCalledWith(antes.from, antes.to);
  });

  it("o atalho de 7 dias busca de novo com as datas do período", async () => {
    render(<Indicadores hoje="2026-12-07" />);
    await screen.findByTestId("numero-Take rate");
    fireEvent.press(screen.getByText("7 dias"));
    await screen.findByTestId("numero-Take rate");
    expect(m.lerOverviewDoPeriodo).toHaveBeenLastCalledWith("2026-12-01T00:00:00-03:00", "2026-12-08T00:00:00-03:00");
  });

  it("sem movimento mostra traço, sem dividir por zero nem inventar diferença", () => {
    const vazio: Retrato = {
      overview: { ...overview, funnel: funil(0, 0), money: dinheiro(0, 0) },
      finance: financeiro(0, 0, 0),
    };
    const itens = indicadores(vazio, vazio).flatMap((g) => g.itens);
    expect(itens.find((i) => i.rotulo === "Ticket médio")).toMatchObject({ valor: "—", variacao: undefined });
    expect(itens.find((i) => i.rotulo === "Cadastros novos")).toMatchObject({ valor: "5", variacao: "igual" });
  });
});
