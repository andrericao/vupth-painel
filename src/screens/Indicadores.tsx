import { Text, View } from "react-native";

import { Leitura, Numero, Titulo } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { lerFinanceiro, lerOverviewDoPeriodo } from "../lib/admin";
import { indicadores } from "../lib/indicadores";
import { useCarga } from "../lib/useCarga";

async function carregar(from?: string, to?: string) {
  const [overview, finance] = await Promise.all([lerOverviewDoPeriodo(from, to), lerFinanceiro(from, to)]);
  // A janela anterior é a que o Backend usou na comparação: as duas leituras falam do mesmo período.
  const antes = overview.compare_period;
  const financeAntes = await lerFinanceiro(antes.from, antes.to);
  return {
    atual: { overview, finance },
    anterior: {
      overview: { ...overview, funnel: overview.funnel_compare, money: overview.money_compare },
      finance: financeAntes,
    },
  };
}

/** Indicadores para decisão (ADM-1): por dia, semana, mês ou datas livres, contra o período anterior. */
export function Indicadores({ hoje }: { hoje?: string }) {
  const p = usePeriodo({ hoje });
  const { from, to } = p.periodo;
  const r = useCarga(`indicadores:${from ?? ""}:${to ?? ""}`, () => carregar(from, to));

  return (
    <View className="gap-5">
      <Titulo titulo="Indicadores" resumo="Cada número com a diferença contra o período anterior do mesmo tamanho." />
      <CamposDePeriodo p={p} />
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        {r.dado
          ? indicadores(r.dado.atual, r.dado.anterior).map((g) => (
              <View key={g.titulo} className="gap-3">
                <Text className="text-lg font-heading text-vupth-textPrimary">{g.titulo}</Text>
                <View className="flex-row flex-wrap gap-4">
                  {g.itens.map((i) => (
                    <Numero key={i.rotulo} {...i} contra="período anterior" />
                  ))}
                </View>
              </View>
            ))
          : null}
      </Leitura>
    </View>
  );
}
