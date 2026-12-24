import { useState } from "react";
import { Text, View } from "react-native";

import { Leitura, Numero } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { Aviso, Cartao, Estado, Pilulas } from "../components/ui";
import { LIMITE_DE_PREMIOS, listarPremios, totalDosPremios, type EstadoDoPremio } from "../lib/admin";
import { dataHora, formatarReais } from "../lib/format";
import { somar } from "../lib/totais";
import { useCarga } from "../lib/useCarga";

const NOME_DO_ESTADO: Record<EstadoDoPremio, string> = { LOCKED: "Travado", TO_PAY: "A pagar", PAID: "Pago" };
const TODOS = "";

/** Prêmio a prêmio: quem cortou, quem recebe e o indicado. O prêmio de teste fica de fora, a não ser no "Mostrar testes". */
export function QuemCortou() {
  const [estado, setEstado] = useState<EstadoDoPremio | typeof TODOS>(TODOS);
  const [testes, setTestes] = useState(false);
  const p = usePeriodo();
  const status = estado || undefined;
  const r = useCarga(`premios:${estado}:${testes}:${p.periodo.from ?? ""}:${p.periodo.to ?? ""}`, async () => {
    const [itens, totais] = await Promise.all([
      listarPremios({ ...p.periodo, status, include_test: testes }),
      totalDosPremios({ ...p.periodo, status }),
    ]);
    return { itens, totais };
  });
  const linhas = r.dado?.itens ?? [];
  const totais = r.dado?.totais;
  // O total é do dinheiro real: ligar "Mostrar testes" muda a lista, não este número.
  const reais = linhas.filter((l) => !l.test);

  return (
    <View className="gap-5">
      <Pilulas<EstadoDoPremio | typeof TODOS>
        testID="estado"
        valor={estado}
        onChange={setEstado}
        opcoes={[
          { valor: TODOS, rotulo: "Todos" },
          { valor: "LOCKED", rotulo: "Travados" },
          { valor: "TO_PAY", rotulo: "A pagar" },
          { valor: "PAID", rotulo: "Pagos" },
        ]}
      />
      <Pilulas
        testID="testes"
        valor={testes ? "com" : "sem"}
        onChange={(v) => setTestes(v === "com")}
        opcoes={[
          { valor: "sem", rotulo: "Sem testes" },
          { valor: "com", rotulo: "Mostrar testes" },
        ]}
      />
      <CamposDePeriodo p={p} />
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        <View className="flex-row flex-wrap gap-4">
          <Numero rotulo="Prêmios reais" valor={String(totais?.credits ?? reais.length)} />
          <Numero rotulo="Valor real" valor={formatarReais(totais?.total ?? somar(reais.map((l) => l.amount)))} />
        </View>
        {linhas.length >= LIMITE_DE_PREMIOS ? (
          <Aviso tom="atencao" texto={`Mostrando só os ${LIMITE_DE_PREMIOS} mais novos${totais ? "" : ", e o total conta só eles"}. Filtre por período para ver o resto.`} />
        ) : null}
        {r.dado && !linhas.length ? (
          <Text testID="vazio-cortes" className="text-vupth-textSecondary">
            Nenhum prêmio neste filtro.
          </Text>
        ) : null}
        {linhas.map((l) => (
          <Cartao key={l.credit_id}>
            <View testID={`corte-${l.credit_id}`} className="gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="font-heading text-vupth-textPrimary">Cortou: {l.professional_name || "não informado"}</Text>
                {l.test ? <Estado tom="atencao" texto="Teste" /> : null}
              </View>
              <Text className="text-vupth-textSecondary">
                Recebe: {l.beneficiary_name || `Pessoa #${l.beneficiary_id.slice(0, 8)}`} · indicado: {l.client_name || "não informado"}
              </Text>
              <Text className="text-vupth-textSecondary">
                {l.campaign_name ?? "Campanha sem nome"} · {dataHora(l.created_at)}
              </Text>
              <Text className="font-mono text-vupth-textPrimary">
                {formatarReais(l.amount)} · {NOME_DO_ESTADO[l.status]}
              </Text>
            </View>
          </Cartao>
        ))}
      </Leitura>
    </View>
  );
}
