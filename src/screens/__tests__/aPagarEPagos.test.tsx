import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { periodoSP } from "../../lib/format";
import { APagarEPagos } from "../APagarEPagos";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarAPagar: jest.fn(),
  totaisAPagar: jest.fn(),
  listarPagamentosFeitos: jest.fn(),
  resumirPagamentos: jest.fn(),
  marcarCampanhaPaga: jest.fn(),
  marcarPessoaPaga: jest.fn(),
  estornarPagamento: jest.fn(),
  totalDosPagamentos: () => Promise.resolve(null),
}));
jest.mock("../../lib/format", () => ({ ...jest.requireActual("../../lib/format"), hojeSP: () => "2026-11-13" }));
const m = A as jest.Mocked<typeof A>;

const aberto = (campanha: string, amount: number, extra: Partial<A.APagar> = {}): A.APagar => ({
  campaign_id: campanha,
  campaign_name: `Campanha ${campanha}`,
  beneficiary_id: "p1",
  beneficiary_name: "Zé",
  pix_key_type: "EMAIL",
  pix_key: "ze@x.com",
  amount,
  credits: 1,
  ...extra,
});
const linha = (id: string, extra: Partial<A.PagamentoFeito> = {}): A.PagamentoFeito => ({
  id,
  professional_id: "p1",
  professional_name: "Zé",
  campaign_name: "Campanha c1",
  type: "PAYMENT",
  amount: 10,
  paid_at: "2026-11-05T10:00:00-03:00",
  reversed: false,
  ...extra,
});
const pago = { paid_credits: 1, paid_at: "x" };

beforeEach(() => {
  jest.clearAllMocks();
  m.totaisAPagar.mockRejectedValue(new ApiError(404, null, "Não encontrado."));
  m.listarAPagar.mockResolvedValue([aberto("c1", 10), aberto("c2", 5)]);
  m.listarPagamentosFeitos.mockResolvedValue([linha("l1"), linha("l2", { reversed: true }), linha("l3", { type: "REVERSAL", reversal_of: "l2" })]);
  m.resumirPagamentos.mockResolvedValue([
    { professional_id: "p1", professional_name: "Zé", to_pay: 15, paid: 10 },
    { professional_id: "p2", professional_name: "Ana", to_pay: 3, paid: 0 },
  ]);
});

describe("periodoSP", () => {
  it("o fim vira o começo do dia seguinte, porque o to não é incluso", () => {
    expect(periodoSP("2026-11-01", "2026-11-30")).toEqual({ from: "2026-11-01T00:00:00-03:00", to: "2026-12-01T00:00:00-03:00" });
    expect(periodoSP(null, null)).toEqual({ from: undefined, to: undefined });
  });
});

describe("aba A pagar", () => {
  it("paga uma campanha só depois de confirmar, com a nota", async () => {
    m.marcarCampanhaPaga.mockResolvedValue(pago);
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("pessoa-p1")).toBeTruthy());
    expect(screen.getByTestId("pix-p1")).toBeTruthy();
    fireEvent.press(screen.getByTestId("pagar-c1-p1"));
    expect(m.marcarCampanhaPaga).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("nota-c1-p1"), "E123");
    fireEvent.press(screen.getByTestId("confirmar-c1-p1"));
    await waitFor(() => expect(m.marcarCampanhaPaga).toHaveBeenCalledWith("c1", "p1", "E123", 10));
    await waitFor(() => expect(m.listarAPagar).toHaveBeenCalledTimes(2));
  });

  it("paga tudo da pessoa pelo total", async () => {
    m.marcarPessoaPaga.mockResolvedValue(pago);
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("pagar-tudo-p1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("pagar-tudo-p1"));
    fireEvent.press(screen.getByTestId("confirmar-p1"));
    await waitFor(() => expect(m.marcarPessoaPaga).toHaveBeenCalledWith("p1", "", 15));
    expect(m.marcarCampanhaPaga).not.toHaveBeenCalled();
  });

  it("uma campanha só não oferece pagar tudo, e cancelar volta ao botão", async () => {
    m.listarAPagar.mockResolvedValue([aberto("c1", 10, { pix_key: undefined, beneficiary_name: undefined })]);
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("pagar-c1-p1")).toBeTruthy());
    expect(screen.queryByTestId("pagar-tudo-p1")).toBeNull();
    expect(screen.getByText("Sem chave Pix")).toBeTruthy();
    fireEvent.press(screen.getByTestId("pagar-c1-p1"));
    fireEvent.press(screen.getByTestId("cancelar-c1-p1"));
    expect(screen.getByTestId("pagar-c1-p1")).toBeTruthy();
  });

  it("nada em aberto explica em português", async () => {
    m.marcarPessoaPaga.mockRejectedValue(new ApiError(404, "REFERRAL_NOTHING_TO_PAY", "x"));
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("pagar-tudo-p1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("pagar-tudo-p1"));
    fireEvent.press(screen.getByTestId("confirmar-p1"));
    await waitFor(() => expect(screen.getByText("Não há mais nada em aberto para esta pessoa.")).toBeTruthy());
  });

  it.each([
    ["uma campanha", "pagar-c1-p1", "confirmar-c1-p1", "marcarCampanhaPaga"],
    ["tudo da pessoa", "pagar-tudo-p1", "confirmar-p1", "marcarPessoaPaga"],
  ] as const)("o Asaas não confirmou o repasse (%s): manda conferir antes de pagar de novo e relê a lista", async (_, abrir, confirmar, rota) => {
    m[rota].mockImplementation(() => {
      m.listarAPagar.mockResolvedValue([]);
      return Promise.reject(new ApiError(502, "PAYOUT_UNCONFIRMED", "x"));
    });
    render(<APagarEPagos />);
    fireEvent.press(await screen.findByTestId(abrir));
    fireEvent.press(screen.getByTestId(confirmar));
    expect(await screen.findByTestId("vazio-a-pagar")).toBeTruthy();
    expect(screen.getByText("O Asaas não confirmou. Confira no Asaas pelo código do pagamento antes de pagar de novo.")).toBeTruthy();
    expect(screen.queryByText(/Marcado como pago/)).toBeNull();
    expect(m[rota]).toHaveBeenCalledTimes(1);
  });

  it("sem nada a pagar mostra o vazio", async () => {
    m.listarAPagar.mockResolvedValue([]);
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("vazio-a-pagar")).toBeTruthy());
  });
});

describe("totais do Backend (DEC-479)", () => {
  const totais = (total: number) => ({ total, beneficiaries: [{ beneficiary_id: "p1", total }] });

  it("mostra o total pronto, manda o valor mostrado e anuncia o registrado", async () => {
    m.totaisAPagar.mockResolvedValue(totais(15.01));
    m.marcarPessoaPaga.mockResolvedValue({ ...pago, amount: 15.01 });
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("pagar-tudo-p1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("pagar-tudo-p1"));
    fireEvent.press(screen.getByTestId("confirmar-p1"));
    await waitFor(() => expect(m.marcarPessoaPaga).toHaveBeenCalledWith("p1", "", 15.01));
    await waitFor(() => expect(screen.getByText(/Marcado como pago: .*15,01/)).toBeTruthy());
  });

  it("valor que mudou: mostra a mensagem do Backend, não marca e relê", async () => {
    m.totaisAPagar.mockResolvedValue(totais(15));
    m.marcarPessoaPaga.mockRejectedValue(new ApiError(409, "PAYOUT_AMOUNT_CHANGED", "O valor mudou."));
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByTestId("pagar-tudo-p1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("pagar-tudo-p1"));
    fireEvent.press(screen.getByTestId("confirmar-p1"));
    await waitFor(() => expect(screen.getByText("O valor mudou.")).toBeTruthy());
    await waitFor(() => expect(m.totaisAPagar).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Marcado como pago:/)).toBeNull();
  });

  it("outra falha dos totais aparece como erro, sem somar na tela", async () => {
    m.totaisAPagar.mockRejectedValue(new ApiError(500, null, "Falhou."));
    render(<APagarEPagos />);
    await waitFor(() => expect(screen.getByText("Falhou.")).toBeTruthy());
    expect(screen.queryByTestId("pessoa-p1")).toBeNull();
  });
});

describe("aba Pagos", () => {
  async function abrir() {
    render(<APagarEPagos />);
    fireEvent.press(screen.getByTestId("aba-pagos"));
    await waitFor(() => expect(screen.getByTestId("pago-l1")).toBeTruthy());
  }

  it("só o pagamento ainda não estornado pode ser estornado, e quem não recebeu fica fora do resumo", async () => {
    await abrir();
    expect(screen.getByTestId("estornar-l1")).toBeTruthy();
    expect(screen.queryByTestId("estornar-l2")).toBeNull();
    expect(screen.queryByTestId("estornar-l3")).toBeNull();
    expect(screen.getByTestId("resumo-p1")).toBeTruthy();
    expect(screen.queryByTestId("resumo-p2")).toBeNull();
  });

  it("estorno exige motivo", async () => {
    m.estornarPagamento.mockResolvedValue(linha("l9", { type: "REVERSAL" }));
    await abrir();
    fireEvent.press(screen.getByTestId("estornar-l1"));
    fireEvent.press(screen.getByTestId("confirmar-estorno-l1"));
    expect(m.estornarPagamento).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("motivo-l1"), "Pix devolvido");
    fireEvent.press(screen.getByTestId("confirmar-estorno-l1"));
    await waitFor(() => expect(m.estornarPagamento).toHaveBeenCalledWith("l1", "Pix devolvido"));
    await waitFor(() => expect(m.listarPagamentosFeitos).toHaveBeenCalledTimes(2));
  });

  it("estorno repetido explica em português", async () => {
    m.estornarPagamento.mockRejectedValue(new ApiError(409, "PAYMENT_ALREADY_REVERSED", "x"));
    await abrir();
    fireEvent.press(screen.getByTestId("estornar-l1"));
    fireEvent.changeText(screen.getByTestId("motivo-l1"), "x");
    fireEvent.press(screen.getByTestId("confirmar-estorno-l1"));
    await waitFor(() => expect(screen.getByText("Este pagamento já foi estornado.")).toBeTruthy());
  });

  it.each([
    ["que não existe mais", new ApiError(404, "PAYMENT_NOT_FOUND", "x"), "Este pagamento não existe mais."],
    ["sem conexão", new Error("Sem conexão"), "Sem conexão"],
  ])("estorno %s mostra o erro", async (_, erro, texto) => {
    m.estornarPagamento.mockRejectedValue(erro);
    await abrir();
    fireEvent.press(screen.getByTestId("estornar-l1"));
    fireEvent.changeText(screen.getByTestId("motivo-l1"), "Pix devolvido");
    fireEvent.press(screen.getByTestId("confirmar-estorno-l1"));
    expect(await screen.findByText(texto)).toBeTruthy();
    expect(m.estornarPagamento).toHaveBeenCalledWith("l1", "Pix devolvido");
  });

  it("cancelar o estorno volta ao botão sem chamar o servidor", async () => {
    await abrir();
    fireEvent.press(screen.getByTestId("estornar-l1"));
    fireEvent.changeText(screen.getByTestId("motivo-l1"), "Pix devolvido");
    fireEvent.press(screen.getByTestId("cancelar-estorno-l1"));
    expect(screen.getByTestId("estornar-l1")).toBeTruthy();
    expect(m.estornarPagamento).not.toHaveBeenCalled();
  });

  it("o período filtra as duas consultas e data errada avisa sem filtrar", async () => {
    await abrir();
    fireEvent.changeText(screen.getByTestId("de"), "01112026");
    await waitFor(() => expect(m.listarPagamentosFeitos).toHaveBeenLastCalledWith({ from: "2026-11-01T00:00:00-03:00", to: "2026-11-14T00:00:00-03:00" }));
    expect(m.resumirPagamentos).toHaveBeenLastCalledWith({ from: "2026-11-01T00:00:00-03:00", to: "2026-11-14T00:00:00-03:00" });
    fireEvent.changeText(screen.getByTestId("ate"), "01102026");
    await waitFor(() => expect(screen.getByText("A data final vem antes da inicial.")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("ate"), "31022026");
    await waitFor(() => expect(screen.getByText("Data inválida.")).toBeTruthy());
  });

  it("sem pagamentos mostra o vazio", async () => {
    m.listarPagamentosFeitos.mockResolvedValue([]);
    m.resumirPagamentos.mockResolvedValue([]);
    render(<APagarEPagos />);
    fireEvent.press(screen.getByTestId("aba-pagos"));
    await waitFor(() => expect(screen.getByTestId("vazio-pagos")).toBeTruthy());
  });
});
