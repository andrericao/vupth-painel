import { formatarReais, umaCasa } from "./format";
import { variacao, type Financeiro, type Overview } from "./admin";

/**
 * Os indicadores que marketplaces de serviço acompanham (volume, receita, take rate, ticket médio, conversão, perdas),
 * calculados só com o que o Backend já entrega. Retenção, ocupação e tempo de espera pedem endpoint novo.
 */
export type Retrato = { overview: Overview; finance: Financeiro };
export type Indicador = { rotulo: string; valor: string; variacao?: string; dica: string };
export type Grupo = { titulo: string; itens: Indicador[] };

/** Atendimentos concluídos fora de teste (a mesma base do faturamento). */
const concluidos = (f: Financeiro) => f.by_payment_status.reduce((t, s) => t + s.count, 0);
const razao = (parte: number, todo: number) => (todo > 0 ? parte / todo : null);

type Formato = "reais" | "numero" | "percentual";

function indicador(rotulo: string, formato: Formato, agora: number | null, antes: number | null, dica: string): Indicador {
  const escala = formato === "percentual" ? 100 : 1;
  const valor =
    agora === null
      ? "—"
      : formato === "reais"
        ? formatarReais(agora)
        : formato === "percentual"
          ? `${umaCasa(agora * escala)}%`
          : agora.toLocaleString("pt-BR");
  let diferenca: string | undefined;
  if (agora !== null && antes !== null) {
    const v = variacao(Math.round(agora * escala * 10) / 10, Math.round(antes * escala * 10) / 10);
    diferenca =
      formato === "percentual" && v !== "igual"
        ? `${v} p.p.`
        : formato === "reais"
          ? variacao(agora, antes)
          : v;
  }
  return { rotulo, valor, variacao: diferenca, dica };
}

export function indicadores(atual: Retrato, anterior: Retrato): Grupo[] {
  const um = (rotulo: string, formato: Formato, de: (r: Retrato) => number | null, dica: string) =>
    indicador(rotulo, formato, de(atual), de(anterior), dica);
  return [
    {
      titulo: "Receita",
      itens: [
        um("Volume transacionado", "reais", (r) => r.finance.money.gross_revenue, "Valor total dos atendimentos concluídos no período, pagos ou não (GMV). Lojas em teste ficam fora."),
        um("Receita do app", "reais", (r) => r.finance.money.app_fee, "A parte do app, só dos atendimentos com a divisão gravada. A multa fica à parte."),
        um("Take rate", "percentual", (r) => razao(r.finance.money.app_fee, r.finance.money.gross_revenue), "Receita do app dividida pelo volume transacionado."),
        um("Ticket médio", "reais", (r) => razao(r.finance.money.gross_revenue, concluidos(r.finance)), "Volume transacionado dividido pelos atendimentos concluídos."),
      ],
    },
    {
      titulo: "Operação",
      itens: [
        um("Atendimentos concluídos", "numero", (r) => concluidos(r.finance), "Concluídos no período, fora os de lojas em teste."),
        um("Taxa de conclusão", "percentual", (r) => razao(r.overview.funnel.finished, r.overview.funnel.attendances_created), "Concluídos sobre criados. Conta lojas em teste; é uma aproximação, porque o criado num período pode concluir no seguinte."),
        um("Taxa de cancelamento", "percentual", (r) => razao(r.overview.funnel.cancelled, r.overview.funnel.attendances_created), "Cancelados sobre criados."),
        um("Removidos da fila", "percentual", (r) => razao(r.overview.funnel.removed, r.overview.funnel.attendances_created), "Removidos pelo profissional sobre criados."),
      ],
    },
    {
      titulo: "Crescimento e perdas",
      itens: [
        um("Cadastros novos", "numero", (r) => r.overview.funnel.signups, "Contas criadas no período, de qualquer papel."),
        um("A receber", "percentual", (r) => razao(r.finance.money.pending_amount + r.finance.money.awaiting_amount, r.finance.money.gross_revenue), "Parte do volume ainda pendente ou aguardando confirmação."),
        um("Multas geradas", "reais", (r) => r.finance.money.penalties_generated, "Multas criadas no período."),
        um("Multas recuperadas", "percentual", (r) => razao(r.finance.money.penalties_charged, r.finance.money.penalties_generated), "Das multas criadas no período, o valor que já entrou num corte."),
      ],
    },
  ];
}
