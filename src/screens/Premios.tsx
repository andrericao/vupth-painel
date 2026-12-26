import { useState } from "react";
import { Text, View } from "react-native";

import { Dica, Leitura, Numero, Titulo } from "../components/leitura";
import { Aviso, Botao, Cartao, Pilulas } from "../components/ui";
import { liberarPremio, listarPremiosPendentes, totalALiberar } from "../lib/admin";
import { ApiError } from "../lib/api";
import { formatarReais } from "../lib/format";
import { somar } from "../lib/totais";
import { mensagemDe, useCarga } from "../lib/useCarga";
import { QuemCortou } from "./QuemCortou";

export const DICA_LIBERAR =
  "O prêmio do compartilhe e ganhe nasce travado. Só depois de liberado ele entra no a pagar e no a receber. Libere quando o corte da pessoa indicada estiver conferido.";

/** Prêmios do compartilhe e ganhe: o que espera liberação e, na outra visão, quem cortou prêmio a prêmio. */
export function Premios() {
  const [visao, setVisao] = useState<"liberar" | "cortes">("liberar");
  return (
    <View className="gap-5">
      <Titulo titulo="Prêmios" resumo="O que espera a sua liberação para entrar no a pagar e quem realmente cortou em cada prêmio." />
      <Pilulas
        testID="visao"
        valor={visao}
        onChange={setVisao}
        opcoes={[
          { valor: "liberar", rotulo: "A liberar" },
          { valor: "cortes", rotulo: "Quem cortou" },
        ]}
      />
      {visao === "cortes" ? <QuemCortou /> : <ALiberar />}
    </View>
  );
}

async function lerALiberar() {
  const [itens, totais] = await Promise.all([listarPremiosPendentes(), totalALiberar()]);
  return { itens, totais };
}

/** Esperando a liberação, por campanha e por pessoa. */
function ALiberar() {
  const lista = useCarga("premios-pendentes", lerALiberar);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const itens = lista.dado?.itens ?? [];
  const total = lista.dado?.totais?.total ?? somar(itens.map((p) => p.amount));
  const chave = (p: { campaign_id: string; beneficiary_id: string }) => `${p.campaign_id}-${p.beneficiary_id}`;

  async function liberar(campaignId: string, beneficiaryId: string) {
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const r = await liberarPremio(campaignId, beneficiaryId);
      setAviso(`Liberado: ${r.released_credits} ${r.released_credits === 1 ? "prêmio" : "prêmios"}.`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "REFERRAL_NOTHING_TO_RELEASE") setAviso("Este prêmio já foi liberado.");
      else setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
      setConfirmar(null);
      // Também na falha: o servidor pode ter gravado e só a resposta se perdeu.
      lista.recarregar();
    }
  }

  return (
    <View className="gap-5">
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      <Leitura carregando={lista.carregando} erro={lista.erro} onTentar={lista.recarregar}>
        <View className="flex-row flex-wrap items-center gap-4">
          <Numero rotulo="A liberar" valor={formatarReais(total)} />
          <Dica rotulo="Liberar" texto={DICA_LIBERAR} />
        </View>
        {!itens.length ? (
          <Text testID="vazio" className="text-vupth-textSecondary">
            Nenhum prêmio esperando liberação.
          </Text>
        ) : null}
        {itens.map((p) => (
          <Cartao key={chave(p)}>
            <View testID={`premio-${chave(p)}`} className="gap-2">
              <Text className="font-heading text-vupth-textPrimary">{p.beneficiary_name ?? `Pessoa #${p.beneficiary_id.slice(0, 8)}`}</Text>
              <Text className="text-vupth-textSecondary">
                {p.campaign_name} · {p.credits} {p.credits === 1 ? "indicação" : "indicações"}
              </Text>
              <Text className="font-mono text-vupth-textPrimary">{formatarReais(p.amount)}</Text>
              <View className="flex-row flex-wrap gap-2">
                {confirmar === chave(p) ? (
                  <>
                    <Botao
                      testID={`confirmar-liberar-${chave(p)}`}
                      titulo={`Confirmar: liberar ${formatarReais(p.amount)}`}
                      tipo="perigo"
                      carregando={ocupado}
                      onPress={() => liberar(p.campaign_id, p.beneficiary_id)}
                    />
                    <Botao testID={`cancelar-liberar-${chave(p)}`} titulo="Cancelar" tipo="secundario" onPress={() => setConfirmar(null)} />
                  </>
                ) : (
                  <Botao testID={`liberar-${chave(p)}`} titulo="Liberar" tipo="secundario" onPress={() => setConfirmar(chave(p))} />
                )}
              </View>
            </View>
          </Cartao>
        ))}
      </Leitura>
    </View>
  );
}
