import { useState } from "react";
import { Text, View } from "react-native";

import { Leitura, Numero } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { Cartao, Pilulas } from "../components/ui";
import { lerBalanco, type Campaign } from "../lib/campaigns";
import { formatarReais } from "../lib/format";
import { useCarga } from "../lib/useCarga";

const TODAS = "TODAS";

/** Quanto cada campanha gerou e onde esse dinheiro está: travado, a pagar ou pago. O período vale para a data em que o prêmio nasceu. */
export function BalancoDeCampanhas({ campanhas }: { campanhas: Campaign[] }) {
  const [campanha, setCampanha] = useState(TODAS);
  const p = usePeriodo({ padrao: "nenhum" });
  const id = campanha === TODAS ? undefined : campanha;
  const r = useCarga(`balanco:${id ?? ""}:${p.periodo.from ?? ""}:${p.periodo.to ?? ""}`, () => lerBalanco({ campaign_id: id, ...p.periodo }));
  const linhas = r.dado ?? [];
  const soma = (f: (l: (typeof linhas)[number]) => number) => formatarReais(linhas.reduce((s, l) => s + f(l), 0));

  return (
    <View className="gap-5">
      <Pilulas
        testID="balanco-campanha"
        valor={campanha}
        onChange={setCampanha}
        opcoes={[{ valor: TODAS, rotulo: "Todas" }, ...campanhas.map((c) => ({ valor: c.id, rotulo: c.name }))]}
      />
      <CamposDePeriodo p={p} />
      <Text className="text-vupth-textSecondary">O período conta pela data em que o prêmio nasceu, não pela data do pagamento.</Text>
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        <View className="flex-row flex-wrap gap-4">
          <Numero rotulo="Gerado" valor={soma((l) => l.generated)} />
          <Numero rotulo="Travado" valor={soma((l) => l.locked)} />
          <Numero rotulo="A pagar" valor={soma((l) => l.to_pay)} />
          <Numero rotulo="Pago" valor={soma((l) => l.paid)} />
        </View>
        {r.dado && !linhas.length ? (
          <Text testID="vazio-balanco" className="text-vupth-textSecondary">
            Nenhuma campanha neste filtro.
          </Text>
        ) : null}
        {linhas.map((l) => (
          <Cartao key={l.campaign_id}>
            <View testID={`balanco-${l.campaign_id}`} className="gap-1">
              <Text className="font-heading text-vupth-textPrimary">{l.name}</Text>
              <Text className="text-vupth-textSecondary">
                {l.credits} {l.credits === 1 ? "prêmio" : "prêmios"} · gerado {formatarReais(l.generated)}
              </Text>
              <Text className="text-vupth-textSecondary">
                Travado {formatarReais(l.locked)} · a pagar {formatarReais(l.to_pay)} · pago {formatarReais(l.paid)}
              </Text>
            </View>
          </Cartao>
        ))}
      </Leitura>
    </View>
  );
}
