import { Text, View } from "react-native";

import { Leitura, Numero, Titulo } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { lerFinanceiro, lerIndicadores, lerOverviewDoPeriodo, type Janela } from "../lib/admin";
import { ApiError } from "../lib/api";
import { indicadores, indicadoresDeAtendimento, type Grupo } from "../lib/indicadores";
import { useCarga } from "../lib/useCarga";

/** O overview pede a permissão Hoje; o convidado só com Dinheiro segue vendo a receita. Outro erro continua subindo. */
function semPermissao(e: unknown): null {
  if (e instanceof ApiError && e.code === "ADMIN_PERMISSION_DENIED") return null;
  throw e;
}

function janelaAnterior({ from, to }: Janela): Janela {
  const inicio = Date.parse(from);
  return { from: new Date(2 * inicio - Date.parse(to)).toISOString(), to: new Date(inicio).toISOString() };
}

async function carregar(from?: string, to?: string) {
  const [overview, finance] = await Promise.all([lerOverviewDoPeriodo(from, to).catch(semPermissao), lerFinanceiro(from, to)]);
  // A janela anterior é a que o Backend usou na comparação; sem o overview, a mesma conta: o mesmo tamanho, logo antes.
  const antes = overview?.compare_period ?? janelaAnterior(finance.period);
  const financeAntes = await lerFinanceiro(antes.from, antes.to);
  return {
    atual: { overview, finance },
    anterior: {
      overview: overview && { ...overview, funnel: overview.funnel_compare, money: overview.money_compare },
      finance: financeAntes,
    },
  };
}

function Grupos({ grupos, contra }: { grupos: Grupo[]; contra?: string }) {
  return grupos.map((g) => (
    <View key={g.titulo} className="gap-3">
      <Text className="text-lg font-heading text-vupth-textPrimary">{g.titulo}</Text>
      <View className="flex-row flex-wrap gap-4">
        {g.itens.map((i) => (
          <Numero key={i.rotulo} {...i} contra={contra} />
        ))}
      </View>
    </View>
  ));
}

/** Indicadores para decisão (ADM-1): por dia, semana, mês ou datas livres, contra o período anterior. */
export function Indicadores({ hoje }: { hoje?: string }) {
  const p = usePeriodo({ hoje });
  const { from, to } = p.periodo;
  const chave = `${from ?? ""}:${to ?? ""}`;
  const r = useCarga(`indicadores:${chave}`, () => carregar(from, to));
  // Leitura à parte: permissão própria (OVERVIEW), e a falha dela não esconde os números de receita.
  const a = useCarga(`atendimento:${chave}`, () => lerIndicadores(from, to));

  return (
    <View className="gap-5">
      <Titulo titulo="Indicadores" resumo="Receita, operação e perdas têm a diferença contra o período anterior do mesmo tamanho." />
      <CamposDePeriodo p={p} />
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        {r.dado ? <Grupos grupos={indicadores(r.dado.atual, r.dado.anterior)} contra="período anterior" /> : null}
      </Leitura>
      <Leitura carregando={a.carregando} erro={a.erro} onTentar={a.recarregar}>
        {a.dado ? <Grupos grupos={indicadoresDeAtendimento(a.dado)} /> : null}
      </Leitura>
    </View>
  );
}
