import { Text, View } from "react-native";

import { lerDetalheDaDivida, type ItemDaDivida } from "../lib/admin";
import { dataHora, formatarReais } from "../lib/format";
import { useCarga } from "../lib/useCarga";
import { Leitura } from "./leitura";

const MENOS = (v: number) => `−${formatarReais(v)}`;

function Linha({ i }: { i: ItemDaDivida }) {
  return (
    <View testID={`item-${i.appointment_id}`} className="gap-1 rounded-xl bg-vupth-background p-3">
      <Text className="text-vupth-textPrimary">
        {i.service_names.length ? i.service_names.join(", ") : "Atendimento"}
        {i.attendance_at ? ` · ${dataHora(i.attendance_at)}` : ""}
      </Text>
      <Text selectable className="text-xs text-vupth-textSecondary">
        Atendimento {i.appointment_id}
      </Text>
      <Text className="text-vupth-textSecondary">
        Pago por fora {formatarReais(i.paid_amount)}
        {i.payment_method ? ` (${i.payment_method})` : ""}
      </Text>
      <Text className="text-vupth-textSecondary">
        Multa {formatarReais(i.penalty_amount)} · valor do app {formatarReais(i.app_amount)}
        {i.abated_amount ? ` · abatido ${MENOS(i.abated_amount)}` : ""}
      </Text>
    </View>
  );
}

/** O detalhe da dívida de um profissional (DEC-420): multa, valor do app e abatimento, e uma linha por atendimento. Só leitura; o Painel não soma nada. */
export function DetalheDaDivida({ professionalId, simulada }: { professionalId: string; simulada: boolean }) {
  const r = useCarga(`divida-detalhe:${professionalId}`, () => lerDetalheDaDivida(professionalId));
  const parte = r.dado ? (simulada ? r.dado.simulated : r.dado.real) : null;
  return (
    <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
      {parte ? (
        <View testID="detalhe" className="gap-2">
          <Text className="text-vupth-textPrimary">
            Total <Text className="font-mono">{formatarReais(parte.total)}</Text> · multa{" "}
            <Text className="font-mono">{formatarReais(parte.penalty_amount)}</Text> · valor do app{" "}
            <Text className="font-mono">{formatarReais(parte.app_amount)}</Text> · abatido{" "}
            <Text className="font-mono">{parte.abated_amount ? MENOS(parte.abated_amount) : formatarReais(0)}</Text>
          </Text>
          {!parte.items.length ? (
            <Text testID="detalhe-vazio" className="text-vupth-textSecondary">
              Nenhum atendimento nesta dívida.
            </Text>
          ) : null}
          {parte.items.map((i) => (
            <Linha key={`${i.appointment_id}-${i.created_at}`} i={i} />
          ))}
        </View>
      ) : null}
    </Leitura>
  );
}
