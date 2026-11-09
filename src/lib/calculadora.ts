// Calculadora de campanha (só front): nada aqui vem do Backend; os números são os que o André digita.

export type Periodicidade = "mensal" | "anual" | "unica";
export type Moeda = "BRL" | "USD";
export type Custo = { nome: string; valor: number; periodicidade: Periodicidade; moeda: Moeda };

/** "1.234,56" ou "2,5" → número; campo vazio vale 0. */
export function numeroDoCampo(texto: string): number {
  const n = Number(texto.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** Custo em reais por mês: anual divide por 12; o de pagamento única divide pelos meses em que o André quer diluir. */
export function custoPorMes(c: Custo, cotacao: number, mesesDaUnica: number): number {
  const reais = c.moeda === "USD" ? c.valor * cotacao : c.valor;
  if (c.periodicidade === "anual") return reais / 12;
  if (c.periodicidade === "unica") return mesesDaUnica > 0 ? reais / mesesDaUnica : 0;
  return reais;
}

export const custoTotalPorMes = (custos: Custo[], cotacao: number, mesesDaUnica: number) =>
  custos.reduce((s, c) => s + custoPorMes(c, cotacao, mesesDaUnica), 0);

/** Ganho da VUPTH por serviço: a porcentagem do preço, mais o arredondamento médio e as multas médias. */
export const ganhoPorServico = (preco: number, percentual: number, arredondamento: number, multas: number) =>
  (preco * percentual) / 100 + arredondamento + multas;

/** Serviços por mês para pagar o custo; nulo quando o ganho por serviço não é positivo (nunca fecha). */
export function pontoDeEquilibrio(custoMes: number, ganho: number): number | null {
  if (ganho <= 0) return null;
  return Math.ceil(custoMes / ganho - 1e-9);
}

export type TipoDesconto = "porcento" | "reais";

/** Desconto em reais: em porcentagem, sobre o preço do serviço. */
export const descontoEmReais = (tipo: TipoDesconto, valor: number, preco: number) => (tipo === "porcento" ? (preco * valor) / 100 : valor);

/** Com o desconto saindo do ganho: o novo equilíbrio e quantos serviços a mais ele pede; nulo se o desconto come todo o ganho. */
export function simularDesconto(custoMes: number, ganho: number, desconto: number) {
  const antes = pontoDeEquilibrio(custoMes, ganho);
  const depois = pontoDeEquilibrio(custoMes, ganho - desconto);
  if (antes === null || depois === null) return null;
  return { ganho: ganho - desconto, servicos: depois, aMais: depois - antes };
}

export type Fidelidade = {
  /** A cada X cortes do mesmo valor. */
  cortes: number;
  /** Y: o desconto, já em reais. */
  desconto: number;
  /** v: o valor de um corte. */
  preco: number;
  percentual: number;
  cortesPorMes: number;
};

/** "A cada X cortes, Y de desconto": a receita do ciclo é X × percentual × v, e o equilíbrio é Y ≤ essa receita. */
export function simularFidelidade({ cortes, desconto, preco, percentual, cortesPorMes }: Fidelidade) {
  const porCorte = (preco * percentual) / 100;
  const receita = cortes * porCorte;
  return {
    receita,
    saldo: receita - desconto,
    descontoPercentual: preco > 0 ? (desconto / preco) * 100 : 0,
    cortesMinimos: porCorte > 0 ? Math.ceil(desconto / porCorte - 1e-9) : null,
    mesesAteODesconto: cortesPorMes > 0 ? cortes / cortesPorMes : null,
  };
}

export type CustoNoCampo = { id: number; nome: string; valor: string; periodicidade: Periodicidade; moeda: Moeda };
export type CustosGuardados = { linhas: CustoNoCampo[]; cotacao: string; meses: string };

const CHAVE_CUSTOS = "vupth-painel:calculadora-custos";
const VAZIO: CustosGuardados = { linhas: [], cotacao: "", meses: "12" };

function custoValido(c: Partial<CustoNoCampo> | null): c is CustoNoCampo {
  return (
    !!c &&
    typeof c.id === "number" &&
    typeof c.nome === "string" &&
    typeof c.valor === "string" &&
    (c.periodicidade === "mensal" || c.periodicidade === "anual" || c.periodicidade === "unica") &&
    (c.moeda === "BRL" || c.moeda === "USD")
  );
}

/** Os custos ficam só neste navegador; storage bloqueado ou conteúdo estragado começa do zero. */
export function lerCustos(): CustosGuardados {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_CUSTOS) ?? "null") as Partial<CustosGuardados> | null;
    if (!g || !Array.isArray(g.linhas)) return VAZIO;
    return {
      linhas: g.linhas.filter(custoValido),
      cotacao: typeof g.cotacao === "string" ? g.cotacao : VAZIO.cotacao,
      meses: typeof g.meses === "string" ? g.meses : VAZIO.meses,
    };
  } catch {
    return VAZIO;
  }
}

export function guardarCustos(g: CustosGuardados): void {
  try {
    localStorage.setItem(CHAVE_CUSTOS, JSON.stringify(g));
  } catch {
    // Sem storage, os custos valem só enquanto a tela estiver aberta.
  }
}
