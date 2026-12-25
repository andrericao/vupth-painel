import { api } from "./api";
import { PERMISSAO_DO_DONO } from "./session";
import { totalPronto } from "./totais";

// Contrato do Backend: leituras do painel (ab87121, 208d75f, 32ac726). Cada rota exige a sua permissão (403 ADMIN_PERMISSION_DENIED).
export type Janela = { from: string; to: string };
export type Funil = {
  signups: number;
  attendances_created: number;
  finished: number;
  cancelled: number;
  removed: number;
  late: number;
};
export type Dinheiro = {
  gross_revenue: number;
  professionals_net: number;
  gateway_fee: number;
  app_fee: number;
  pending_amount: number;
  awaiting_amount: number;
  paid_amount: number;
  penalties_generated: number;
  penalties_charged: number;
};
export type Overview = {
  period: Janela;
  compare_period: Janela;
  health: { open_stores: number; professionals_working: number; active_attendances: number };
  funnel: Funil;
  funnel_compare: Funil;
  money: Dinheiro;
  money_compare: Dinheiro;
};
export type Serie = { metric: string; granularity: string; points: { at: string; value: number }[] };
export type Financeiro = {
  period: Janela;
  money: Dinheiro;
  by_payment_status: { status: string; count: number; amount: number }[];
  referral: { credits_total: number; credits_paid: number; credits_unpaid: number };
  pilot?: { attendances: number; amount: number };
};
export type SerieHoraria = { last_hour: number; last_24h: number; by_hour: { hour: string; count: number }[] };
export type Alertas = {
  payments_stuck_hours: number;
  payments_stuck_count: number;
  payments_stuck_amount: number;
  payments_stuck: { attendance_id: string; amount: number; finished_at: string }[];
  referral_unpaid_count: number;
  referral_unpaid_amount: number;
  push_refused?: SerieHoraria;
  http_5xx?: SerieHoraria;
  not_measured: string[];
};
export type Pagina<T> = { items: T[]; page: number; size: number; total: number };
export type UsuarioLinha = {
  id: string;
  name: string;
  email: string;
  roles: string[];
  active: boolean;
  deleted: boolean;
  created_at: string;
};
export type LojaLinha = {
  id: string;
  name: string;
  status: string;
  open_status: string;
  owner_id: string;
  owner_name: string;
  professionals: number;
  active_test_id?: string | null;
  active_test_name?: string | null;
  created_at: string;
};

export type LojaDoTeste = { establishment_id: string; establishment_name: string; joined_at: string; left_at?: string | null };
export type Teste = {
  id: string;
  name: string;
  started_at: string;
  ended_at?: string | null;
  active: boolean;
  attendances: number;
  symbolic_amount: number;
  establishments: LojaDoTeste[];
};
export type AuditoriaLinha = {
  id: string;
  admin_id: string;
  admin_email: string;
  method: string;
  path: string;
  query?: string;
  body?: string;
  status: number;
  created_at: string;
};

export type MensagemSuporte = {
  id: string;
  name: string;
  email: string;
  profile?: string;
  category?: string;
  subject?: string;
  message: string;
  created_at: string;
};

export type TipoMulta = "LATE_ARRIVAL" | "NO_SHOW" | "LATE_CANCEL" | "PAYMENT_PENDING";
export type MultaLinha = {
  id: string;
  type: TipoMulta;
  client_id: string;
  client_name: string;
  establishment_id: string;
  establishment_name: string;
  amount: number;
  state: "GENERATED" | "CHARGED";
  attendance_id?: string;
  test: boolean;
  created_at: string;
};

export type DividaLinha = { professional_id: string; amount: number; simulated: boolean };

/** Prêmio do compartilhe e ganhe que espera a liberação do André (GET /admin/referrals/pending-release). */
export type PremioPendente = {
  campaign_id: string;
  campaign_name: string;
  beneficiary_id: string;
  beneficiary_name?: string;
  amount: number;
  credits: number;
};

/** GET /admin/finance/app-balance (FINANCE): o que o app deve, quem recebe e o que depositar no Asaas. */
export type SaldoDoApp = {
  owed_total: number;
  pending_release_total: number;
  beneficiaries: { beneficiary_id: string; beneficiary_name?: string; amount: number; credits: number }[];
  asaas_connected: boolean;
  app_balance?: number;
  deposit_needed?: number;
  asaas_error?: string;
};

/** Uma cobrança do relatório do sandbox: para onde vai cada centavo (GET /admin/finance/asaas/sandbox/report). */
export type CobrancaAsaas = {
  payment_id: string;
  attendance_id?: string;
  billing_type?: string;
  status?: string;
  /** O que o cliente pagou (lista − cupom + multa): é o que o estorno devolve. */
  client_paid?: number;
  list_price?: number;
  coupon_discount?: number;
  bonus?: number;
  professional_planned?: number;
  asaas_fee_real?: number;
  fee_charged_in_price?: number;
  fee_leftover?: number;
  app_net?: number;
  difference_cents?: number;
  note?: string;
};

export type RelatorioAsaas = {
  payments: CobrancaAsaas[];
  totals: { client_paid: number; asaas_fee_real: number; professional_planned: number; app_net: number };
};

/** `connected` é o efetivo; `changes_at` (quando o Backend devolver) é o dia em que a cobrança do app passa a valer. */
export type ConexaoAsaas = { connected: boolean; mode: string; configured: boolean; changes_at?: string };

export const TAMANHO_PAGINA = 25; // página do histórico e das listas (ADM-3, Backend 39461dc)

function consulta(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const lerOverview = () => api<Overview>("/admin/overview");
/** O overview de um período, comparado com o período anterior do mesmo tamanho. */
export const lerOverviewDoPeriodo = (from?: string, to?: string) =>
  api<Overview>(`/admin/overview${consulta({ from, to, compare: "previous_period" })}`);
export const lerSerie = (metric: "cuts" | "signups" | "revenue", granularity: "hour" | "day") =>
  api<Serie>(`/admin/series${consulta({ metric, granularity })}`);
export const lerFinanceiro = (from?: string, to?: string) =>
  api<Financeiro>(`/admin/finance${consulta({ from, to })}`);
export const lerAlertas = (hours: number) => api<Alertas>(`/admin/alerts${consulta({ hours })}`);
export const listarUsuarios = (q: string, page: number) =>
  api<Pagina<UsuarioLinha>>(`/admin/users${consulta({ q: q.trim(), page, size: TAMANHO_PAGINA })}`);
export const listarLojas = (q: string, page: number) =>
  api<Pagina<LojaLinha>>(`/admin/establishments${consulta({ q: q.trim(), page, size: TAMANHO_PAGINA })}`);
export const listarTestes = (q: string, page: number) =>
  api<Pagina<Teste>>(`/admin/test-runs${consulta({ q: q.trim(), page, size: TAMANHO_PAGINA })}`);
export const iniciarTeste = (name: string, establishment_ids: string[]) =>
  api<Teste>("/admin/test-runs", { method: "POST", body: { name: name.trim(), establishment_ids } });
export const tirarDoTeste = (testeId: string, lojaId: string) =>
  api<Teste>(`/admin/test-runs/${testeId}/establishments/${lojaId}`, { method: "DELETE" });
export const finalizarTeste = (testeId: string) => api<Teste>(`/admin/test-runs/${testeId}/end`, { method: "POST" });
/** POST /admin/test-accounts (FINANCE, só fora da produção): cria a conta de profissional de teste do Saldo; apertar de novo apaga a anterior. */
export type ContaDeTeste = {
  email: string;
  professional_id: string;
  establishment_id: string;
  expected: Record<string, unknown>;
  price_changes: unknown[];
};
export const criarContaDeTeste = (password: string) =>
  api<ContaDeTeste>("/admin/test-accounts", { method: "POST", body: { password } });
/** GET /admin/debts/{professionalId} (FINANCE, DEC-420 e 427): total e detalhe, real e simulado separados, sem nome de cliente. Valores positivos. */
export type ItemDaDivida = {
  appointment_id: string;
  attendance_at: string | null;
  service_names: string[];
  paid_amount: number;
  payment_method: string | null;
  penalty_amount: number;
  app_amount: number;
  abated_amount: number;
  created_at: string;
};
export type ParteDaDivida = { total: number; penalty_amount: number; app_amount: number; abated_amount: number; items: ItemDaDivida[] };
export type DetalheDaDivida = { professional_id: string; real: ParteDaDivida; simulated: ParteDaDivida };
export const lerDetalheDaDivida = (professionalId: string) => api<DetalheDaDivida>(`/admin/debts/${professionalId}`);
export const lerDividaReal = () => api<{ real: boolean }>("/admin/settings/debt");
/** As duas chaves de dinheiro são só do dono e levam o código do segundo fator (DEC-187, DEC-345). */
export const mudarDividaReal = (real: boolean, totp: string) => api<{ real: boolean }>("/admin/settings/debt", { method: "PUT", body: { real, totp } });
export const listarDividas = () => api<DividaLinha[]>("/admin/debts");
export const quitarDivida = (professionalId: string) =>
  api<{ settled_amount: number }>(`/admin/debts/${professionalId}/settle`, { method: "POST" });
export const listarPremiosPendentes = () => api<PremioPendente[]>("/admin/referrals/pending-release");
export type TotalDePremios = { total: number; credits: number };
export const totalALiberar = () => totalPronto<TotalDePremios>("/admin/referrals/pending-release/totals");
export const totalDasDividas = () => totalPronto<{ real: number; simulated: number }>("/admin/debts/totals");
export const liberarPremio = (campaign_id: string, beneficiary_id?: string) =>
  api<{ released_credits: number; released_at: string }>("/admin/referrals/release", { method: "POST", body: { campaign_id, beneficiary_id } });
/** GET /admin/penalty-payments (FINANCE): multas pagas avulso por Pix do app, aguardando a confirmação. */
export type PagamentoDeMulta = {
  id: string;
  amount: number;
  status: "PENDING" | "PAID" | "EXPIRED";
  client_id: string;
  client_name?: string;
  created_at: string;
  expires_at: string;
};
export const listarPagamentosDeMulta = () => api<PagamentoDeMulta[]>("/admin/penalty-payments");
export const confirmarPagamentoDeMulta = (id: string) =>
  api<PagamentoDeMulta>(`/admin/penalty-payments/${id}/paid`, { method: "POST" });
export const lerSaldoDoApp = () => api<SaldoDoApp>("/admin/finance/app-balance");
export const lerConexaoAsaas = () => api<ConexaoAsaas>("/admin/settings/asaas-connection");
export const ligarAsaas = (connected: boolean, totp: string) =>
  api<ConexaoAsaas>("/admin/settings/asaas-connection", { method: "PUT", body: { connected, totp } });
export const lerValorMinimo = () => api<{ min_price: number }>("/admin/settings/service-min-price");
export const mudarValorMinimo = (min_price: number) =>
  api<{ min_price: number }>("/admin/settings/service-min-price", { method: "PUT", body: { min_price } });
export const MOTIVOS_ESTORNO = ["CLIENT_CANCELLED", "PROFESSIONAL_NO_SHOW", "NOT_FINISHED", "DOUBLE_PAYMENT", "DISPUTED"] as const;
export type MotivoEstorno = (typeof MOTIVOS_ESTORNO)[number];
export type Estorno = { attendance_id: string; refunded_at: string; reason: MotivoEstorno; asaas_status?: string; penalties_released: number };
/** Estorno total da cobrança paga de um atendimento (ADMIN com 2º fator). */
export const estornarAtendimento = (id: string, reason: MotivoEstorno) =>
  api<Estorno>(`/admin/attendances/${id}/refund`, { method: "POST", body: { reason } });
/** Sem período o Backend devolve só o dia de hoje; a tela sempre manda as datas. */
export const lerRelatorioAsaas = (from?: string, to?: string) =>
  api<RelatorioAsaas>(`/admin/finance/asaas/sandbox/report${consulta({ from, to })}`);
export const listarSuporte = (page: number) =>
  api<Pagina<MensagemSuporte>>(`/admin/support/messages${consulta({ page, size: TAMANHO_PAGINA })}`);
export const listarMultas = (type: TipoMulta | "", test: "" | "false" | "true", q: string, page: number) =>
  api<Pagina<MultaLinha>>(`/admin/multas${consulta({ type, test, q: q.trim(), page, size: TAMANHO_PAGINA })}`);
/** GET /admin/pagamentos-contestados (FINANCE): pagamento declarado pelo profissional que o cliente contestou e ninguém confirmou (F4). */
export type PagamentoContestado = {
  attendance_id: string;
  client_name: string;
  establishment_name: string;
  amount: number;
  marked_by: string;
  client_id?: string;
  establishment_id?: string;
  marked_device?: string;
  contested_at?: string;
  marked_at: string;
  reason?: string;
  test: boolean;
};
export const listarPagamentosContestados = (page: number) =>
  api<Pagina<PagamentoContestado>>(`/admin/pagamentos-contestados${consulta({ page, size: TAMANHO_PAGINA })}`);
/** GET /admin/multas-contestadas (FINANCE): multa que o cliente contestou e ainda espera decisão (F5). */
export type MultaContestada = {
  id: string;
  type: TipoMulta;
  client_id: string;
  client_name: string;
  establishment_id?: string;
  establishment_name?: string;
  accused_by: string;
  amount: number;
  created_at: string;
  contested_at: string;
  contest_reason: string;
  test: boolean;
};
export type DecisaoDeMulta = "UPHOLD" | "VOID";
export const listarMultasContestadas = (page: number) =>
  api<Pagina<MultaContestada>>(`/admin/multas-contestadas${consulta({ page, size: TAMANHO_PAGINA })}`);
/** UPHOLD mantém a multa; VOID anula. 409 PENALTY_ALREADY_RESOLVED / PENALTY_NOT_CONTESTED. */
export const resolverMultaContestada = (id: string, decision: DecisaoDeMulta) =>
  api<{ id: string; resolution: string; resolved_at: string }>(`/admin/multas-contestadas/${id}/resolve`, {
    method: "POST",
    body: { decision },
  });
/** GET /admin/referrals/payouts (FINANCE): o que está aberto da semana fechada, por campanha e pessoa, com a chave Pix para pagar. */
export type APagar = {
  campaign_id: string;
  campaign_name: string;
  beneficiary_id: string;
  beneficiary_name?: string;
  pix_key_type?: string;
  pix_key?: string;
  pix_holder_name?: string;
  amount: number;
  credits: number;
};
/** Linha imutável do histórico: PAYMENT é o pagamento, REVERSAL o estorno dele; amount é sempre positivo. */
export type PagamentoFeito = {
  id: string;
  professional_id: string;
  professional_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  type: "PAYMENT" | "REVERSAL";
  amount: number;
  paid_at: string;
  note?: string;
  reversal_of?: string;
  reversed: boolean;
};
/** to_pay é o aberto agora, sem período; paid é pagamentos menos estornos do período. */
export type ResumoDePagamento = { professional_id: string; professional_name?: string; to_pay: number; paid: number; last_paid_at?: string };
export type Periodo = { from?: string; to?: string };
/** DEC-404: só o ganho até domingo 23:59 (Brasília). A lista e os dois "pago" levam o mesmo corte, para marcar o valor mostrado. */
const SEMANA_FECHADA = "?closed_week=true";
export const listarAPagar = () => api<APagar[]>(`/admin/referrals/payouts${SEMANA_FECHADA}`);
/** Os totais prontos do Backend (DEC-479): a tela mostra o mesmo valor que manda no expected_amount. */
export type TotaisAPagar = { total: number; beneficiaries: { beneficiary_id: string; total: number }[] };
export const totaisAPagar = () => api<TotaisAPagar>(`/admin/referrals/payouts/totals${SEMANA_FECHADA}`);
export const listarPagamentosFeitos = (p: Periodo) => api<PagamentoFeito[]>(`/admin/referrals/payments${consulta(p)}`);
export const resumirPagamentos = (p: Periodo) => api<ResumoDePagamento[]>(`/admin/referrals/payments/summary${consulta(p)}`);
/** GET /admin/referrals/credits (FINANCE): prêmio a prêmio, do mais novo ao mais antigo, até LIMITE_DE_PREMIOS linhas, sem paginação. */
export type EstadoDoPremio = "LOCKED" | "TO_PAY" | "PAID";
export type PremioLinha = {
  credit_id: string;
  campaign_id: string;
  campaign_name?: string;
  professional_id?: string;
  professional_name?: string;
  beneficiary_id: string;
  beneficiary_name?: string;
  client_name?: string;
  attendance_id: string;
  share: string;
  amount: number;
  status: EstadoDoPremio;
  created_at: string;
  released_at?: string;
  paid_at?: string;
  test: boolean;
};
export const LIMITE_DE_PREMIOS = 500;
export type FiltroDePremios = Periodo & { status?: EstadoDoPremio; include_test?: boolean };
/** Conta o filtro inteiro, além das linhas mostradas; prêmio de teste nunca entra. */
export const totalDosPremios = (f: Omit<FiltroDePremios, "include_test">) =>
  totalPronto<TotalDePremios>(`/admin/referrals/credits/totals${consulta(f)}`);
export const totalDosPagamentos = (p: Periodo) => totalPronto<{ to_pay: number; paid: number }>(`/admin/referrals/payments/totals${consulta(p)}`);
/** include_test só vai quando ligado: sem ele, o Backend deixa o prêmio de teste de fora. */
export const listarPremios = ({ include_test, ...f }: FiltroDePremios) =>
  api<PremioLinha[]>(`/admin/referrals/credits${consulta({ ...f, include_test: include_test ? "true" : undefined })}`);
type Pago = { paid_credits: number; paid_at: string; amount?: number };
const corpoDoPago = (note: string, mostrado: number) => ({ ...(note.trim() ? { note: note.trim() } : {}), expected_amount: mostrado });
/** Paga tudo de uma campanha da pessoa, pelo valor mostrado (409 PAYOUT_AMOUNT_CHANGED se o aberto mudou); a data é a do momento em que marca. */
export const marcarCampanhaPaga = (campanha: string, pessoa: string, note: string, mostrado: number) =>
  api<Pago>(`/admin/referrals/payouts/${campanha}/${pessoa}/paid${SEMANA_FECHADA}`, { method: "POST", body: corpoDoPago(note, mostrado) });
/** Paga tudo da pessoa: o Backend grava uma linha por campanha, com a mesma nota. */
export const marcarPessoaPaga = (pessoa: string, note: string, mostrado: number) =>
  api<Pago>(`/admin/referrals/payouts/${pessoa}/paid${SEMANA_FECHADA}`, { method: "POST", body: corpoDoPago(note, mostrado) });
/** Estorno de uma linha: os prêmios voltam ao a pagar. 409 PAYMENT_ALREADY_REVERSED, 404 PAYMENT_NOT_FOUND. */
export const estornarPagamento = (id: string, reason: string) =>
  api<PagamentoFeito>(`/admin/referrals/payments/${id}/reverse`, { method: "POST", body: { reason: reason.trim() } });
export const listarAuditoria = (page: number) =>
  api<Pagina<AuditoriaLinha>>(`/admin/audit${consulta({ page, size: TAMANHO_PAGINA })}`);

/** GET /admin/start-without-code (DEC-303): quem inicia atendimento sem o código do cliente, do maior para o menor. */
export type InicioSemCodigo = {
  professional_id: string;
  professional_name: string;
  establishment_name: string;
  started: number;
  without_code: number;
  contested: number;
  without_code_percent: number;
};
export const listarIniciosSemCodigo = (p: Periodo) =>
  api<{ from: string; to: string; items: InicioSemCodigo[] }>(`/admin/start-without-code${consulta(p)}`);

/** GET /admin/investigate (DEC-416): ocorrências estranhas de pagamento, só leitura; POST /resolve marca como resolvida (não reabre). */
export type TipoInvestigar = "SPLIT_CANCELED" | "SPLIT_BLOCKED" | "CHARGE_WITHOUT_SPLIT" | "PAID_TWICE" | "CHARGEBACK";
export type StatusInvestigar = "OPEN" | "RESOLVED";
export type OcorrenciaInvestigar = {
  type: TipoInvestigar;
  date: string;
  reason: string;
  amount: number;
  professional_amount: number | null;
  professional_id: string | null;
  professional_name: string | null;
  attendance_id: string | null;
  payment_id: string;
  status: StatusInvestigar;
  resolved_at: string | null;
  resolved_by: string | null;
  note: string | null;
};
export const listarInvestigar = (p: Periodo & { type?: TipoInvestigar; status?: StatusInvestigar; page: number }) =>
  api<Pagina<OcorrenciaInvestigar> & { from: string; to: string }>(
    `/admin/investigate${consulta({ ...p, size: TAMANHO_PAGINA })}`,
  );
export const resolverInvestigar = (type: TipoInvestigar, payment_id: string, note?: string) =>
  api<OcorrenciaInvestigar>("/admin/investigate/resolve", { method: "POST", body: { type, payment_id, note: note?.trim() || undefined } });

/** GET /admin/indicators (OVERVIEW): percentuais de 0 a 100 com uma casa; nulo quando não há base. */
export type IndicadoresDoServidor = {
  from: string;
  to: string;
  finished: number;
  client_return: { weeks: number; eligible: number; returned: number; percent: number | null }[];
  no_shows: number;
  no_show_percent: number | null;
  chair_occupancy_percent: number | null;
  service_hours: number;
  revenue: number;
  revenue_per_service_hour: number | null;
  wait_avg_minutes: number | null;
  wait_median_minutes: number | null;
};
export const lerIndicadores = (from?: string, to?: string) =>
  api<IndicadoresDoServidor>(`/admin/indicators${consulta({ from, to })}`);

/** Diferença contra o período de comparação: "+3", "−2" ou "igual". */
export function variacao(agora: number, antes: number): string {
  const d = Math.round((agora - antes) * 100) / 100;
  if (d === 0) return "igual";
  const n = Math.abs(d).toLocaleString("pt-BR");
  return d > 0 ? `+${n}` : `−${n}`;
}

/** As telas do menu e a permissão que cada uma pede (Hoje = OVERVIEW etc.). */
export const PERMISSAO_DA_ROTA: Record<string, string> = {
  "/": "OVERVIEW",
  "/indicadores": "FINANCE",
  "/usuarios": "USERS",
  "/estabelecimentos": "ESTABLISHMENTS",
  "/campanhas": "CAMPAIGNS",
  "/calculadora": "CAMPAIGNS",
  "/testes": "ESTABLISHMENTS",
  "/investigar": "FINANCE",
  "/conta-de-teste": "FINANCE",
  "/dinheiro": "FINANCE",
  "/dividas": "FINANCE",
  "/premios": "FINANCE",
  "/a-pagar": "FINANCE",
  "/contas": "FINANCE",
  "/saldo": "FINANCE",
  "/asaas": "FINANCE",
  "/configuracoes": "FINANCE",
  "/multas": "FINANCE",
  "/multas-a-confirmar": "FINANCE",
  "/multas-contestadas": "FINANCE",
  "/pagamentos-contestados": "FINANCE",
  "/suporte": "SUPPORT",
  "/alertas": "ALERTS",
  "/auditoria": "AUDIT",
  "/acessos": "ADMIN_USERS",
  "/recursos": PERMISSAO_DO_DONO,
  "/inicios-sem-codigo": PERMISSAO_DO_DONO,
};

export function podeVer(rota: string, permissoes?: string[]): boolean {
  if (!permissoes) return true;
  const p = PERMISSAO_DA_ROTA[rota];
  return !p || permissoes.includes(p);
}

/** "ana@gmail.com" → "a***@gmail.com": o e-mail só aparece inteiro depois do clique. */
export function mascararEmail(email: string): string {
  const [usuario, dominio] = email.split("@");
  if (!dominio) return "***";
  return `${usuario.slice(0, 1)}***@${dominio}`;
}
