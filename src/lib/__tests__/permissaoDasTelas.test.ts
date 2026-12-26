import { readdirSync } from "node:fs";
import { join } from "node:path";

import * as acessos from "../acessos";
import * as admin from "../admin";
import { api } from "../api";
import * as campanhas from "../campaigns";
import * as contas from "../contas";
import { buscarLucro } from "../lucro";
import { listarRecursos } from "../recursos";
import { PERMISSAO_DO_DONO } from "../session";

jest.mock("../api", () => ({ ...jest.requireActual("../api"), api: jest.fn(() => Promise.resolve([])) }));
const pedidos = api as jest.Mock;

/** A regra do Backend (AdminPermission.forPath), na mesma ordem. Rota fora da lista é só do dono. */
const REGRA_DO_BACKEND: [string, string[]][] = [
  ["OVERVIEW", ["/admin/overview", "/admin/series", "/admin/indicators"]],
  ["ADMIN_USERS", ["/admin/users-admin", "/admin/invitations"]],
  ["USERS", ["/admin/users"]],
  ["ESTABLISHMENTS", ["/admin/establishments", "/admin/test-runs", "/admin/price-policy"]],
  [
    "FINANCE",
    [
      "/admin/finance",
      "/admin/referrals",
      "/admin/penalty-payments",
      "/admin/multas",
      "/admin/pagamentos-contestados",
      "/admin/debts",
      "/admin/settings",
      "/admin/test-accounts",
      "/admin/investigate",
    ],
  ],
  ["CAMPAIGNS", ["/admin/campaigns", "/admin/exemptions"]],
  ["SUPPORT", ["/admin/support"]],
  ["ALERTS", ["/admin/alerts"]],
  ["AUDIT", ["/admin/audit"]],
];
const permissaoDe = (caminho: string) =>
  REGRA_DO_BACKEND.find(([, inicios]) => inicios.some((i) => caminho.startsWith(i)))?.[0] ?? PERMISSAO_DO_DONO;

/** O que cada tela lê ao abrir. */
const LEITURAS: Record<string, (() => unknown)[]> = {
  "/": [admin.lerOverview, () => admin.lerSerie("cuts", "hour")],
  // O overview e o atendimento pedem OVERVIEW, à parte; o que a tela promete a quem entra é a receita.
  "/indicadores": [() => admin.lerFinanceiro()],
  "/usuarios": [() => admin.listarUsuarios("", 0)],
  "/estabelecimentos": [() => admin.listarLojas("", 0)],
  "/campanhas": [campanhas.listarCampanhas, () => campanhas.lerFunil("c1")],
  "/testes": [() => admin.listarTestes("", 0)],
  "/investigar": [() => admin.listarInvestigar({ page: 0 })],
  "/dinheiro": [() => buscarLucro("day", "mes", "2026-12-07"), () => admin.lerFinanceiro()],
  "/dividas": [admin.lerDividaReal, admin.listarDividas, () => admin.lerDetalheDaDivida("p1")],
  "/premios": [admin.listarPremiosPendentes],
  "/a-pagar": [admin.listarAPagar, () => admin.listarPagamentosFeitos({}), () => admin.resumirPagamentos({})],
  "/contas": [contas.listarContas],
  "/saldo": [admin.lerSaldoDoApp],
  "/asaas": [admin.lerConexaoAsaas, () => admin.lerRelatorioAsaas()],
  "/configuracoes": [admin.lerConexaoAsaas, admin.lerValorMinimo],
  "/multas": [() => admin.listarMultas("", "", "", 0)],
  "/multas-a-confirmar": [admin.listarPagamentosDeMulta],
  "/multas-contestadas": [() => admin.listarMultasContestadas(0)],
  "/pagamentos-contestados": [() => admin.listarPagamentosContestados(0)],
  "/suporte": [() => admin.listarSuporte(0)],
  "/alertas": [() => admin.lerAlertas(24)],
  "/auditoria": [() => admin.listarAuditoria(0)],
  "/acessos": [acessos.listarUsuariosDoPainel, acessos.listarConvites],
  "/recursos": [listarRecursos],
  "/inicios-sem-codigo": [() => admin.listarIniciosSemCodigo({})],
};
/** Só conta no navegador (Calculadora) ou só envia (Conta de teste): não leem nada ao abrir. */
const SEM_LEITURA = ["/calculadora", "/conta-de-teste"];

beforeEach(() => pedidos.mockClear());

describe("a permissão de cada tela é a que o Backend pede para o que ela lê", () => {
  it.each(Object.entries(LEITURAS))("%s", (rota, leituras) => {
    leituras.forEach((ler) => void ler());
    expect(pedidos).toHaveBeenCalledTimes(leituras.length);
    const pedidas = pedidos.mock.calls.map(([caminho]) => [caminho, permissaoDe(caminho as string)]);
    expect(pedidas).toEqual(pedidas.map(([caminho]) => [caminho, admin.PERMISSAO_DA_ROTA[rota]]));
  });

  it("toda tela da pasta está nesta conferência e tem permissão declarada", () => {
    const telas = readdirSync(join(__dirname, "../../../app/(painel)"))
      .filter((f) => !f.startsWith("_"))
      .map((f) => (f === "index.tsx" ? "/" : `/${f.replace(".tsx", "")}`));
    expect(telas.sort()).toEqual([...Object.keys(LEITURAS), ...SEM_LEITURA].sort());
    expect(telas.sort()).toEqual(Object.keys(admin.PERMISSAO_DA_ROTA).sort());
  });
});
