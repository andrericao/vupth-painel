import { Text, View } from "react-native";

import { Leitura, Titulo } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { Cartao } from "../components/ui";
import { listarIniciosSemCodigo } from "../lib/admin";
import { useCarga } from "../lib/useCarga";

/** Quem inicia muito atendimento sem o código do cliente (DEC-303). A ordem é a do Backend: maior percentual primeiro. */
export function IniciosSemCodigo({ hoje }: { hoje?: string }) {
  const p = usePeriodo({ hoje });
  const { from, to } = p.periodo;
  const r = useCarga(`inicios-sem-codigo:${from ?? ""}:${to ?? ""}`, () => listarIniciosSemCodigo({ from, to }));

  return (
    <View className="gap-5">
      <Titulo titulo="Inícios sem código" resumo="Quem começa atendimento sem o código do cliente. Lojas em teste ficam fora." />
      <CamposDePeriodo p={p} />
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        {r.dado && !r.dado.items.length ? (
          <Text testID="vazio" className="text-vupth-textSecondary">
            Nenhum início sem código no período.
          </Text>
        ) : null}
        {r.dado?.items.map((i) => (
          <Cartao key={`${i.professional_id}:${i.establishment_name}`} titulo={i.professional_name}>
            <Text className="text-vupth-textSecondary">{i.establishment_name}</Text>
            <Text className="text-vupth-textPrimary">
              <Text className="font-heading">{i.without_code_percent}%</Text> sem código: {i.without_code} de {i.started}{" "}
              {i.started === 1 ? "início" : "inícios"}
            </Text>
            <Text className="text-vupth-textSecondary">
              Contestados pelo cliente: {i.contested}
            </Text>
          </Cartao>
        ))}
      </Leitura>
    </View>
  );
}
