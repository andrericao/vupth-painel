/**
 * Casos de teste por recurso (DEC-446): cada chamada do Painel ao Backend, recurso a recurso,
 * com a rota, o método e o corpo do contrato, e os casos de borda (filtro vazio, texto com espaço, id com barra).
 */
import * as api from "../api";
import * as admin from "../admin";
import { ABA_TOTAIS, lerTotais, listarContas, mudarTarifaDePix } from "../contas";

jest.mock("../api");
const chamar = api.api as jest.Mock;
const ultima = () => chamar.mock.calls[chamar.mock.calls.length - 1];

beforeEach(() => {
  chamar.mockReset();
  chamar.mockResolvedValue({});
});

describe("Visão geral e indicadores", () => {
  it("overview do período pede a comparação com o período anterior", async () => {
    await admin.lerOverviewDoPeriodo("2026-12-01", "2026-12-08");
    expect(ultima()).toEqual(["/admin/overview?from=2026-12-01&to=2026-12-08&compare=previous_period"]);
  });
  it("overview sem período manda só a comparação", async () => {
    await admin.lerOverviewDoPeriodo();
    expect(ultima()).toEqual(["/admin/overview?compare=previous_period"]);
  });
  it("indicadores com e sem período", async () => {
    await admin.lerIndicadores("a", "b");
    expect(ultima()).toEqual(["/admin/indicators?from=a&to=b"]);
    await admin.lerIndicadores();
    expect(ultima()).toEqual(["/admin/indicators"]);
  });
});

describe("Testes (lojas em teste)", () => {
  it("lista com a busca sem espaços e a página de 25", async () => {
    await admin.listarTestes("  corte ", 2);
    expect(ultima()).toEqual([`/admin/test-runs?q=corte&page=2&size=${admin.TAMANHO_PAGINA}`]);
  });
  it("busca só de espaços não vai na consulta", async () => {
    await admin.listarTestes("   ", 0);
    expect(ultima()).toEqual(["/admin/test-runs?page=0&size=25"]);
  });
  it("inicia com o nome limpo e as lojas", async () => {
    await admin.iniciarTeste(" Teste 1 ", ["l1", "l2"]);
    expect(ultima()).toEqual(["/admin/test-runs", { method: "POST", body: { name: "Teste 1", establishment_ids: ["l1", "l2"] } }]);
  });
  it("tira uma loja e finaliza", async () => {
    await admin.tirarDoTeste("t1", "l1");
    expect(ultima()).toEqual(["/admin/test-runs/t1/establishments/l1", { method: "DELETE" }]);
    await admin.finalizarTeste("t1");
    expect(ultima()).toEqual(["/admin/test-runs/t1/end", { method: "POST" }]);
  });
});

describe("Conta de teste", () => {
  it("manda só a senha digitada", async () => {
    await admin.criarContaDeTeste("segredo1");
    expect(ultima()).toEqual(["/admin/test-accounts", { method: "POST", body: { password: "segredo1" } }]);
  });
});

describe("Dívidas", () => {
  it("lista, detalha e quita por profissional", async () => {
    await admin.listarDividas();
    expect(ultima()).toEqual(["/admin/debts"]);
    await admin.lerDetalheDaDivida("p1");
    expect(ultima()).toEqual(["/admin/debts/p1"]);
    await admin.quitarDivida("p1");
    expect(ultima()).toEqual(["/admin/debts/p1/settle", { method: "POST" }]);
  });
  it("lê e muda a chave da dívida real, ligando e desligando", async () => {
    await admin.lerDividaReal();
    expect(ultima()).toEqual(["/admin/settings/debt"]);
    await admin.mudarDividaReal(true, "123456");
    expect(ultima()).toEqual(["/admin/settings/debt", { method: "PUT", body: { real: true, totp: "123456" } }]);
    await admin.mudarDividaReal(false, "123456");
    expect(ultima()).toEqual(["/admin/settings/debt", { method: "PUT", body: { real: false, totp: "123456" } }]);
  });
});

describe("Prêmios", () => {
  it("lista os pendentes de liberação", async () => {
    await admin.listarPremiosPendentes();
    expect(ultima()).toEqual(["/admin/referrals/pending-release"]);
  });
  it("libera a campanha toda ou só uma pessoa", async () => {
    await admin.liberarPremio("c1");
    expect(ultima()).toEqual(["/admin/referrals/release", { method: "POST", body: { campaign_id: "c1", beneficiary_id: undefined } }]);
    await admin.liberarPremio("c1", "b1");
    expect(ultima()).toEqual(["/admin/referrals/release", { method: "POST", body: { campaign_id: "c1", beneficiary_id: "b1" } }]);
  });
});

describe("Multas", () => {
  it("pagamentos de multa: lista e confirma", async () => {
    await admin.listarPagamentosDeMulta();
    expect(ultima()).toEqual(["/admin/penalty-payments"]);
    await admin.confirmarPagamentoDeMulta("m1");
    expect(ultima()).toEqual(["/admin/penalty-payments/m1/paid", { method: "POST" }]);
  });
  it("lista com todos os filtros", async () => {
    await admin.listarMultas("NO_SHOW", "true", " ana ", 1);
    expect(ultima()).toEqual(["/admin/multas?type=NO_SHOW&test=true&q=ana&page=1&size=25"]);
  });
  it("lista sem filtro manda só a página", async () => {
    await admin.listarMultas("", "", "", 0);
    expect(ultima()).toEqual(["/admin/multas?page=0&size=25"]);
  });
  it("contestadas: lista e decide manter ou anular", async () => {
    await admin.listarMultasContestadas(3);
    expect(ultima()).toEqual(["/admin/multas-contestadas?page=3&size=25"]);
    await admin.resolverMultaContestada("m1", "UPHOLD");
    expect(ultima()).toEqual(["/admin/multas-contestadas/m1/resolve", { method: "POST", body: { decision: "UPHOLD" } }]);
    await admin.resolverMultaContestada("m1", "VOID");
    expect(ultima()[1].body).toEqual({ decision: "VOID" });
  });
  it("pagamentos contestados paginados", async () => {
    await admin.listarPagamentosContestados(0);
    expect(ultima()).toEqual(["/admin/pagamentos-contestados?page=0&size=25"]);
  });
});

describe("Dinheiro, Saldo e Asaas", () => {
  it("saldo do app", async () => {
    await admin.lerSaldoDoApp();
    expect(ultima()).toEqual(["/admin/finance/app-balance"]);
  });
  it("conexão do Asaas: lê, liga e desliga", async () => {
    await admin.lerConexaoAsaas();
    expect(ultima()).toEqual(["/admin/settings/asaas-connection"]);
    await admin.ligarAsaas(true, "123456");
    expect(ultima()).toEqual(["/admin/settings/asaas-connection", { method: "PUT", body: { connected: true, totp: "123456" } }]);
    await admin.ligarAsaas(false, "123456");
    expect(ultima()[1].body).toEqual({ connected: false, totp: "123456" });
  });
  it("relatório do sandbox do Asaas", async () => {
    await admin.lerRelatorioAsaas();
    expect(ultima()).toEqual(["/admin/finance/asaas/sandbox/report"]);
    await admin.lerRelatorioAsaas("2026-12-01T00:00:00-03:00", "2026-12-08T00:00:00-03:00");
    const [url] = ultima() as [string];
    expect(Object.fromEntries(new URLSearchParams(url.split("?")[1]))).toEqual({
      from: "2026-12-01T00:00:00-03:00",
      to: "2026-12-08T00:00:00-03:00",
    });
  });
  it("estorno de atendimento aceita cada motivo do contrato", async () => {
    for (const reason of admin.MOTIVOS_ESTORNO) {
      await admin.estornarAtendimento("a1", reason);
      expect(ultima()).toEqual(["/admin/attendances/a1/refund", { method: "POST", body: { reason } }]);
    }
    expect(admin.MOTIVOS_ESTORNO).toHaveLength(5);
  });
});

describe("Configurações", () => {
  it("valor mínimo do serviço: lê e muda", async () => {
    await admin.lerValorMinimo();
    expect(ultima()).toEqual(["/admin/settings/service-min-price"]);
    await admin.mudarValorMinimo(15);
    expect(ultima()).toEqual(["/admin/settings/service-min-price", { method: "PUT", body: { min_price: 15 } }]);
  });
});

describe("Pagamentos feitos (A pagar e Pagos)", () => {
  it("lista e resume pelo período; sem período, sem consulta", async () => {
    await admin.listarPagamentosFeitos({ from: "a", to: "b" });
    expect(ultima()).toEqual(["/admin/referrals/payments?from=a&to=b"]);
    await admin.resumirPagamentos({});
    expect(ultima()).toEqual(["/admin/referrals/payments/summary"]);
  });
  it("estorna com o motivo limpo", async () => {
    await admin.estornarPagamento("p1", "  pago errado ");
    expect(ultima()).toEqual(["/admin/referrals/payments/p1/reverse", { method: "POST", body: { reason: "pago errado" } }]);
  });
});

describe("Inícios sem código", () => {
  it("pede o período", async () => {
    await admin.listarIniciosSemCodigo({ from: "a", to: "b" });
    expect(ultima()).toEqual(["/admin/start-without-code?from=a&to=b"]);
  });
});

describe("Investigar", () => {
  it("lista com tipo, estado e página", async () => {
    await admin.listarInvestigar({ from: "a", to: "b", type: "PAID_TWICE", status: "OPEN", page: 0 });
    expect(ultima()).toEqual(["/admin/investigate?from=a&to=b&type=PAID_TWICE&status=OPEN&page=0&size=25"]);
  });
  it("sem tipo nem estado, só a página (todas)", async () => {
    await admin.listarInvestigar({ page: 1 });
    expect(ultima()).toEqual(["/admin/investigate?page=1&size=25"]);
  });
  it("resolve com a nota limpa; nota vazia ou só espaço não vai", async () => {
    await admin.resolverInvestigar("CHARGEBACK", "pay1", "  conferido ");
    expect(ultima()).toEqual(["/admin/investigate/resolve", { method: "POST", body: { type: "CHARGEBACK", payment_id: "pay1", note: "conferido" } }]);
    await admin.resolverInvestigar("CHARGEBACK", "pay1", "   ");
    expect(ultima()[1].body.note).toBeUndefined();
    await admin.resolverInvestigar("CHARGEBACK", "pay1");
    expect(ultima()[1].body.note).toBeUndefined();
  });
});

describe("Contas (ledger por conta)", () => {
  it("lista as contas", async () => {
    await listarContas();
    expect(ultima()).toEqual(["/admin/finance/accounts"]);
  });
  it("muda a tarifa do Pix com a chave escapada", async () => {
    await mudarTarifaDePix("conta/1", 1.99);
    expect(ultima()).toEqual(["/admin/finance/accounts/conta%2F1", { method: "PUT", body: { pix_fee: 1.99 } }]);
  });
  it("totais de hoje não mandam período", async () => {
    await lerTotais(ABA_TOTAIS, "hoje", "2026-12-22");
    expect(ultima()).toEqual(["/admin/finance/totals?account=all"]);
  });
  it("totais de 7 dias e do mês mandam de e até", async () => {
    await lerTotais("asaas", "7dias", "2026-12-22");
    const url7 = new URL(ultima()[0], "http://x");
    expect(url7.pathname).toBe("/admin/finance/totals");
    expect(url7.searchParams.get("account")).toBe("asaas");
    expect(url7.searchParams.get("from")).toMatch(/^2026-12-16T00:00:00/);
    expect(url7.searchParams.get("to")).toMatch(/^2026-12-23T00:00:00/);
    await lerTotais("asaas", "mes", "2026-12-22");
    const urlMes = new URL(ultima()[0], "http://x");
    expect(urlMes.searchParams.get("from")).toMatch(/^2026-12-01T00:00:00/);
  });
});
