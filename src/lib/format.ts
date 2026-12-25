import { fusoDeQuemVe } from "./fuso";

/** O dia do sistema (campanhas, filtros e fechamento) é o de São Paulo; só o instante mostrado usa o fuso de quem vê. */
const FUSO = "America/Sao_Paulo";

/** O padrão único de valor em reais: "R$ 53,90", "R$ 1.234,56" (símbolo, espaço comum, vírgula, duas casas). */
export function formatarReais(valor: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(valor)
    .replace(/\u00a0/g, " ");
}

export function dataCurta(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: FUSO }).format(new Date(iso));
}

/** Data e hora de um instante, no fuso de quem vê (DEC-274). */
export function dataHora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fusoDeQuemVe(),
  }).format(new Date(iso));
}

/** Do mais novo para o mais antigo (as listas do painel); sem data vai para o fim. Não muda a lista original. */
export function maisNovoPrimeiro<T>(itens: T[], data: (x: T) => string | undefined): T[] {
  const tempo = (x: T) => {
    const t = Date.parse(data(x) ?? "");
    return Number.isNaN(t) ? -Infinity : t;
  };
  return [...itens].sort((a, b) => tempo(b) - tempo(a));
}

/** Hoje em São Paulo, AAAA-MM-DD. */
export function hojeSP(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
}

/** Número com uma casa, em português: 5 → "5,0". */
export function umaCasa(n: number): string {
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
}

/** Dias AAAA-MM-DD em São Paulo → período do Backend: `from` no começo do dia e `to` (não incluso) no começo do dia seguinte. */
export function periodoSP(de: string | null, ate: string | null): { from?: string; to?: string } {
  const seguinte = ate ? new Date(Date.parse(`${ate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : null;
  return {
    from: de ? `${de}T00:00:00-03:00` : undefined,
    to: seguinte ? `${seguinte}T00:00:00-03:00` : undefined,
  };
}

/** O dia com o ano, em São Paulo: "01/12/26" (DEC-504, para distinguir as edições da mesma campanha). */
export function dataComAno(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: FUSO }).format(new Date(iso));
}
