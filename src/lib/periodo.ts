// Teto de busca de 12 meses (ADM-3, contrato do Backend 39461dc): acima disso o servidor responde 422 PERIOD_TOO_LONG.
// A tela nunca mostra esse erro: limita o período e diz "para períodos maiores, peça ao Suporte".

export const MESES_DO_TETO = 12;
export const DIAS_DO_PADRAO = 30;

/** Soma dias a AAAA-MM-DD (n negativo volta). */
export function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Soma meses como o Backend (Java plusMonths): o dia que não existe no mês vira o último dia dele. */
export function somarMeses(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const ano = Math.floor(total / 12);
  const mes = total - ano * 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return `${String(ano).padStart(4, "0")}-${String(mes + 1).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

/** O primeiro dia que ainda cabe no teto para uma busca que termina em `ate` (incluso). */
export function inicioMaisAntigo(ate: string): string {
  // O servidor compara o dia seguinte ao `ate` (o `to` não incluso) com `from` + 12 meses.
  const fim = somarDias(ate, 1);
  const inicio = somarMeses(fim, -MESES_DO_TETO);
  return somarMeses(inicio, MESES_DO_TETO) < fim ? somarDias(inicio, 1) : inicio;
}

export type Atalho = "hoje" | "7dias" | "30dias";

/** Atalhos dia, semana e mês: de quando até quando (os dois inclusos). */
export function intervaloDoAtalho(atalho: Atalho, hoje: string): { de: string; ate: string } {
  const dias = atalho === "hoje" ? 1 : atalho === "7dias" ? 7 : DIAS_DO_PADRAO;
  return { de: somarDias(hoje, -(dias - 1)), ate: hoje };
}

/**
 * O período que vai ao servidor: sem `de` vale o padrão (30 dias até o `ate`), sem `ate` vale hoje, e acima do teto
 * o começo sobe até caber. `limitado` diz à tela que o período pedido foi cortado.
 */
export function periodoNoTeto(de: string | null, ate: string | null, hoje: string): { de: string; ate: string; limitado: boolean } {
  const fim = ate ?? hoje;
  const inicio = de ?? somarDias(fim, -(DIAS_DO_PADRAO - 1));
  const minimo = inicioMaisAntigo(fim);
  return inicio < minimo ? { de: minimo, ate: fim, limitado: true } : { de: inicio, ate: fim, limitado: false };
}
