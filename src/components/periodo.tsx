import { useState } from "react";
import { View } from "react-native";

import { periodoSP } from "../lib/format";
import { brParaIso, mascaraData } from "../lib/mascaras";
import { Campo } from "./ui";

/** Filtro De e Até em dd/mm/aaaa: data incompleta não filtra; data errada avisa e fica fora do `periodo`. */
export function usePeriodo() {
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const isoDe = brParaIso(de);
  const isoAte = brParaIso(ate);
  const erroDe = de.length === 10 && !isoDe ? "Data inválida." : undefined;
  const erroAte = ate.length === 10 && !isoAte ? "Data inválida." : isoDe && isoAte && isoAte < isoDe ? "A data final vem antes da inicial." : undefined;
  return { de, ate, setDe, setAte, erroDe, erroAte, periodo: periodoSP(isoDe, erroAte ? null : isoAte) };
}

export function CamposDePeriodo({ p }: { p: ReturnType<typeof usePeriodo> }) {
  return (
    <View className="flex-row flex-wrap gap-4">
      <Campo testID="de" rotulo="De" placeholder="dd/mm/aaaa" valor={p.de} onChange={(t) => p.setDe(mascaraData(t))} erro={p.erroDe} />
      <Campo testID="ate" rotulo="Até" placeholder="dd/mm/aaaa" valor={p.ate} onChange={(t) => p.setAte(mascaraData(t))} erro={p.erroAte} />
    </View>
  );
}
