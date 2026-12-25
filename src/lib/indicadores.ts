import { formatarReais, umaCasa } from "./format";
import { variacao, type Financeiro, type IndicadoresDoServidor, type Overview } from "./admin";

/**
 * Os indicadores que marketplaces de serviço acompanham (volume, receita, take rate, ticket médio, conversão, perdas),
 * calculados só com o que o Backend já entrega. Retenção, ocupação e tempo de espera pedem endpoint novo.
 */
/** `overview` é nulo para quem não tem a permissão Hoje: os números que dependem dele saem da tela. */
export type Retrato = { overview: Overview | null; finance: Financeiro };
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
  const doFunil = (rotulo: string, formato: Formato, de: (f: Overview["funnel"]) => number | null, dica: string) =>
    atual.overview ? [um(rotulo, formato, (r) => (r.overview ? de(r.overview.funnel) : null), dica)] : [];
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
        ...doFunil("Taxa de conclusão", "percentual", (f) => razao(f.finished, f.attendances_created), "Concluídos sobre criados. Conta lojas em teste; é uma aproximação, porque o criado num período pode concluir no seguinte."),
        ...doFunil("Taxa de cancelamento", "percentual", (f) => razao(f.cancelled, f.attendances_created), "Cancelados sobre criados."),
        ...doFunil("Removidos da fila", "percentual", (f) => razao(f.removed, f.attendances_created), "Removidos pelo profissional sobre criados."),
      ],
    },
    {
      titulo: "Crescimento e perdas",
      itens: [
        ...doFunil("Cadastros novos", "numero", (f) => f.signups, "Contas criadas no período, de qualquer papel."),
        um("A receber", "percentual", (r) => razao(r.finance.money.pending_amount + r.finance.money.awaiting_amount, r.finance.money.gross_revenue), "Parte do volume ainda pendente ou aguardando confirmação."),
        um("Multas geradas", "reais", (r) => r.finance.money.penalties_generated, "Multas criadas no período."),
        um("Multas recuperadas", "percentual", (r) => razao(r.finance.money.penalties_charged, r.finance.money.penalties_generated), "Das multas criadas no período, o valor que já entrou num corte."),
      ],
    },
  ];
}

const ouTraco = (v: number | null, texto: (n: number) => string) => (v === null ? "—" : texto(v));
const porcento = (v: number | null) => ouTraco(v, (n) => `${umaCasa(n)}%`);
const minutos = (v: number | null) => ouTraco(v, (n) => `${umaCasa(n)} min`);

/** Retorno, faltas, cadeira e espera: o Backend calcula (GET /admin/indicators), sem comparação com o período anterior. */
export function indicadoresDeAtendimento(d: IndicadoresDoServidor): Grupo[] {
  return [
    {
      titulo: "Retorno do cliente",
      itens: d.client_return.map((r) => ({
        rotulo: `Voltou em ${r.weeks} semanas`,
        valor: porcento(r.percent),
        dica: `${r.returned} de ${r.eligible} clientes voltaram até ${r.weeks} semanas depois do primeiro corte no período. Só entra quem já completou a janela.`,
      })),
    },
    {
      titulo: "Atendimento",
      itens: [
        { rotulo: "Faltas (no-show)", valor: porcento(d.no_show_percent), dica: `${d.no_shows} faltas do cliente, sobre faltas mais concluídos.` },
        { rotulo: "Ocupação da cadeira", valor: porcento(d.chair_occupancy_percent), dica: "Por profissional e dia: minutos de serviço sobre o tempo entre o primeiro início e o último fim." },
        {
          rotulo: "Receita por hora de serviço",
          valor: ouTraco(d.revenue_per_service_hour, formatarReais),
          dica: `O que os clientes pagaram (${formatarReais(d.revenue)}) sobre as horas de serviço (${umaCasa(d.service_hours)} h).`,
        },
        { rotulo: "Espera média", valor: minutos(d.wait_avg_minutes), dica: "Sem hora marcada: da entrada na fila ao início. Com hora marcada: do horário pedido ao início." },
        { rotulo: "Espera mediana", valor: minutos(d.wait_median_minutes), dica: "Metade esperou menos que isso, metade mais." },
      ],
    },
  ];
}
