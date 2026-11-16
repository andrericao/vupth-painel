import { useState } from "react";
import { View } from "react-native";

import { hojeSP, periodoSP } from "../lib/format";
import { brParaIso, isoParaBr, mascaraData } from "../lib/mascaras";
import { intervaloDoAtalho, MESES_DO_TETO, periodoNoTeto, type Atalho } from "../lib/periodo";
import { Aviso, Campo, Pilulas } from "./ui";

/**
 * O padrão do filtro: "30dias" (as listas de histórico, ADM-3) já abre com os últimos 30 dias e sempre manda as datas;
 * "nenhum" (o balanço, que soma a campanha inteira) abre vazio e só filtra o que a pessoa digitar.
 */
export type PadraoDoPeriodo = "30dias" | "nenhum";

const ATALHOS: { valor: Atalho; rotulo: string }[] = [
  { valor: "hoje", rotulo: "Hoje" },
  { valor: "7dias", rotulo: "7 dias" },
  { valor: "30dias", rotulo: "30 dias" },
];

/**
 * Filtro De e Até em dd/mm/aaaa, com atalhos e o teto de 12 meses do Backend: data incompleta vale o padrão, data
 * errada avisa e fica fora do `periodo`, e período acima do teto é cortado (com o aviso de pedir ao Suporte), nunca erro.
 */
export function usePeriodo({ padrao = "30dias", hoje = hojeSP() }: { padrao?: PadraoDoPeriodo; hoje?: string } = {}) {
  const inicial = padrao === "30dias" ? intervaloDoAtalho("30dias", hoje) : null;
  const [de, setDe] = useState(inicial ? isoParaBr(inicial.de) : "");
  const [ate, setAte] = useState(inicial ? isoParaBr(inicial.ate) : "");
  const isoDe = brParaIso(de);
  const isoAte = brParaIso(ate);
  const erroDe = de.length === 10 && !isoDe ? "Data inválida." : undefined;
  const erroAte = ate.length === 10 && !isoAte ? "Data inválida." : isoDe && isoAte && isoAte < isoDe ? "A data final vem antes da inicial." : undefined;
  const ateValido = erroAte ? null : isoAte;

  let limite: { de: string; ate: string } | null = null;
  let periodo: { from?: string; to?: string };
  if (padrao === "nenhum" && !isoDe) {
    periodo = periodoSP(null, ateValido);
  } else {
    const p = periodoNoTeto(isoDe, ateValido, hoje);
    if (p.limitado) limite = p;
    periodo = periodoSP(p.de, padrao === "nenhum" && !ateValido ? null : p.ate);
  }

  const atalho = ATALHOS.find(({ valor }) => {
    const a = intervaloDoAtalho(valor, hoje);
    return a.de === isoDe && a.ate === isoAte;
  })?.valor;
  const escolherAtalho = (valor: Atalho) => {
    const a = intervaloDoAtalho(valor, hoje);
    setDe(isoParaBr(a.de));
    setAte(isoParaBr(a.ate));
  };

  return { de, ate, setDe, setAte, erroDe, erroAte, periodo, limite, atalho, escolherAtalho };
}

export function CamposDePeriodo({ p }: { p: ReturnType<typeof usePeriodo> }) {
  return (
    <View className="gap-3">
      <Pilulas<Atalho | ""> testID="atalho" valor={p.atalho ?? ""} onChange={(v) => v && p.escolherAtalho(v)} opcoes={ATALHOS} />
      <View className="flex-row flex-wrap gap-4">
        <Campo testID="de" rotulo="De" placeholder="dd/mm/aaaa" valor={p.de} onChange={(t) => p.setDe(mascaraData(t))} erro={p.erroDe} />
        <Campo testID="ate" rotulo="Até" placeholder="dd/mm/aaaa" valor={p.ate} onChange={(t) => p.setAte(mascaraData(t))} erro={p.erroAte} />
      </View>
      {p.limite ? (
        <Aviso
          tom="atencao"
          texto={`Até ${MESES_DO_TETO} meses por busca: mostrando de ${isoParaBr(p.limite.de)} a ${isoParaBr(p.limite.ate)}. Para períodos maiores, peça ao Suporte.`}
        />
      ) : null}
    </View>
  );
}
