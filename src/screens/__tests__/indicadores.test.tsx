import { fireEvent, render, screen, within } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { indicadores, type Retrato } from "../../lib/indicadores";
import { Indicadores } from "../Indicadores";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerOverviewDoPeriodo: jest.fn(),
  lerFinanceiro: jest.fn(),
  lerIndicadores: jest.fn(),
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
  m.lerIndicadores.mockResolvedValue({
    ...janela,
    finished: 8,
    client_return: [
      { weeks: 4, eligible: 10, returned: 4, percent: 40 },
      { weeks: 12, eligible: 0, returned: 0, percent: null },
    ],
    no_shows: 2,
    no_show_percent: 20,
    chair_occupancy_percent: 62.5,
    service_hours: 6,
    revenue: 300,
    revenue_per_service_hour: 50,
    wait_avg_minutes: 12.5,
    wait_median_minutes: null,
  });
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

  it("mostra retorno, faltas, ocupação e espera, com traço quando não há base", async () => {
    render(<Indicadores hoje="2026-12-07" />);
    expect(within(await screen.findByTestId("numero-Voltou em 4 semanas")).getByText("40,0%")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Voltou em 12 semanas")).getByText("—")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Ocupação da cadeira")).getByText("62,5%")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Espera média")).getByText("12,5 min")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Espera mediana")).getByText("—")).toBeTruthy();
  });

  it("sem a permissão de atendimento, os números de receita continuam e o aviso fica só no bloco dele", async () => {
    m.lerIndicadores.mockRejectedValue(new ApiError(403, "ADMIN_PERMISSION_DENIED", "x"));
    render(<Indicadores hoje="2026-12-07" />);
    expect(await screen.findByText("Esta conta não tem a permissão para ver esta tela.")).toBeTruthy();
    expect(screen.getByTestId("numero-Ticket médio")).toBeTruthy();
    expect(screen.queryByTestId("numero-Voltou em 4 semanas")).toBeNull();
  });

  it("apagar as datas volta aos últimos 30 dias, sem mandar período vazio", async () => {
    render(<Indicadores hoje="2026-12-07" />);
    await screen.findByTestId("numero-Take rate");
    const trintaDias = m.lerOverviewDoPeriodo.mock.lastCall;
    fireEvent.press(screen.getByText("7 dias"));
    await screen.findByTestId("numero-Take rate");
    fireEvent.changeText(screen.getByTestId("de"), "");
    fireEvent.changeText(screen.getByTestId("ate"), "");
    await screen.findByTestId("numero-Take rate");
    expect(trintaDias).toEqual(["2026-11-08T00:00:00-03:00", "2026-12-08T00:00:00-03:00"]);
    expect(m.lerOverviewDoPeriodo).toHaveBeenLastCalledWith(...trintaDias!);
    expect(m.lerIndicadores).toHaveBeenLastCalledWith(...trintaDias!);
  });

  it("só com a permissão Dinheiro (o Backend nega o overview e o atendimento), a receita aparece com a comparação", async () => {
    const negado = new ApiError(403, "ADMIN_PERMISSION_DENIED", "x");
    m.lerOverviewDoPeriodo.mockRejectedValue(negado);
    m.lerIndicadores.mockRejectedValue(negado);
    m.lerFinanceiro.mockImplementation((from) =>
      Promise.resolve(Date.parse(from!) === Date.parse(antes.from) ? financeiro(200, 8, 5) : financeiro(400, 20, 8)),
    );
    render(<Indicadores hoje="2026-12-07" />);
    const ticket = within(await screen.findByTestId("numero-Ticket médio"));
    expect(ticket.getByText("R$ 50,00")).toBeTruthy();
    expect(ticket.getByText("+10 vs. período anterior")).toBeTruthy();
    const [de, ate] = m.lerFinanceiro.mock.lastCall as [string, string];
    expect([Date.parse(de), Date.parse(ate)]).toEqual([Date.parse(antes.from), Date.parse(antes.to)]);
    expect(screen.getByTestId("numero-Atendimentos concluídos")).toBeTruthy();
    expect(screen.queryByTestId("numero-Taxa de conclusão")).toBeNull();
    expect(screen.queryByTestId("numero-Cadastros novos")).toBeNull();
    expect(screen.getAllByText("Esta conta não tem a permissão para ver esta tela.")).toHaveLength(1);
  });

  it("outra falha do overview continua aparecendo, sem receita pela metade", async () => {
    m.lerOverviewDoPeriodo.mockRejectedValue(new Error("Sem rede"));
    render(<Indicadores hoje="2026-12-07" />);
    expect(await screen.findByText("Sem rede")).toBeTruthy();
    expect(screen.queryByTestId("numero-Ticket médio")).toBeNull();
  });

  it("a falha da janela anterior derruba só a receita; tentar de novo busca outra vez", async () => {
    m.lerFinanceiro.mockImplementation((from) =>
      from === antes.from ? Promise.reject(new Error("Sem rede")) : Promise.resolve(financeiro(400, 20, 8)),
    );
    render(<Indicadores hoje="2026-12-07" />);
    expect(await screen.findByText("Sem rede")).toBeTruthy();
    expect(await screen.findByTestId("numero-Voltou em 4 semanas")).toBeTruthy();
    expect(screen.queryByTestId("numero-Ticket médio")).toBeNull();
    m.lerFinanceiro.mockImplementation((from) => Promise.resolve(from === antes.from ? financeiro(200, 8, 5) : financeiro(400, 20, 8)));
    fireEvent.press(screen.getByTestId("tentar"));
    expect(await screen.findByTestId("numero-Ticket médio")).toBeTruthy();
    expect(m.lerOverviewDoPeriodo).toHaveBeenCalledTimes(2);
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
