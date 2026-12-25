import { useState } from "react";
import { Text, View } from "react-native";

import { Leitura, Paginacao, paginaQueExiste, Titulo } from "../components/leitura";
import { Aviso, Botao, Cartao, Estado } from "../components/ui";
import { listarMultasContestadas, resolverMultaContestada, TAMANHO_PAGINA, type DecisaoDeMulta } from "../lib/admin";
import { ApiError } from "../lib/api";
import { dataHora, formatarReais, maisNovoPrimeiro } from "../lib/format";
import { mensagemDe, useCarga } from "../lib/useCarga";
import { NOME_TIPO } from "./Multas";

function mensagemDaDecisao(e: unknown): string {
  if (e instanceof ApiError && e.code === "PENALTY_ALREADY_RESOLVED") return "Esta multa já foi decidida por outra pessoa.";
  if (e instanceof ApiError && e.code === "PENALTY_NOT_CONTESTED") return "Esta multa não está mais contestada.";
  return mensagemDe(e);
}

const TEXTO: Record<DecisaoDeMulta, string> = { UPHOLD: "Manter multa", VOID: "Anular multa" };

/** Multas que o cliente contestou: o financeiro mantém (volta a valer) ou anula, com confirmação. */
export function MultasContestadas() {
  const [pagina, setPagina] = useState(0);
  const r = useCarga(`multas-contestadas:${pagina}`, () => listarMultasContestadas(pagina));
  const existente = paginaQueExiste(pagina, r.dado, TAMANHO_PAGINA);
  if (existente !== null) setPagina(existente);
  const [escolha, setEscolha] = useState<{ id: string; decisao: DecisaoDeMulta } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const itens = maisNovoPrimeiro(r.dado?.items ?? [], (m) => m.contested_at);

  async function decidir(id: string, decisao: DecisaoDeMulta) {
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      await resolverMultaContestada(id, decisao);
      setAviso(decisao === "UPHOLD" ? "Multa mantida: volta a valer." : "Multa anulada.");
    } catch (e) {
      setErro(mensagemDaDecisao(e));
    } finally {
      setOcupado(false);
      setEscolha(null);
      r.recarregar();
    }
  }

  return (
    <View className="gap-5">
      <Titulo
        titulo="Multas contestadas"
        resumo="O cliente contestou a multa. Ler o motivo e decidir: manter (volta a valer) ou anular."
      />
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        {r.dado && !itens.length ? (
          <Text testID="vazio" className="text-vupth-textSecondary">
            Nenhuma multa contestada.
          </Text>
        ) : null}
        {itens.map((m) => (
          <Cartao key={m.id}>
            <View testID={`multa-${m.id}`} className="gap-2">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="font-mono text-base text-vupth-textPrimary">{formatarReais(m.amount)}</Text>
                {m.test ? <Estado tom="atencao" texto="Teste" /> : null}
              </View>
              <Text className="text-vupth-textPrimary">
                {m.client_name}
                {m.establishment_name ? ` · ${m.establishment_name}` : ""}
              </Text>
              <Text className="text-vupth-textSecondary">
                {NOME_TIPO[m.type] ?? m.type} · acusada por {m.accused_by} em {dataHora(m.created_at)}
              </Text>
              <Text className="text-vupth-textSecondary">
                Contestada em {dataHora(m.contested_at)}: {m.contest_reason}
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                {escolha?.id === m.id ? (
                  <>
                    <Botao
                      testID={`confirmar-${m.id}`}
                      titulo={`Confirmar: ${TEXTO[escolha.decisao].toLowerCase()}`}
                      carregando={ocupado}
                      onPress={() => decidir(m.id, escolha.decisao)}
                    />
                    <Botao testID={`cancelar-${m.id}`} titulo="Cancelar" tipo="secundario" onPress={() => setEscolha(null)} />
                  </>
                ) : (
                  <>
                    <Botao testID={`manter-${m.id}`} titulo={TEXTO.UPHOLD} tipo="secundario" onPress={() => setEscolha({ id: m.id, decisao: "UPHOLD" })} />
                    <Botao testID={`anular-${m.id}`} titulo={TEXTO.VOID} tipo="secundario" onPress={() => setEscolha({ id: m.id, decisao: "VOID" })} />
                  </>
                )}
              </View>
            </View>
          </Cartao>
        ))}
        {r.dado ? <Paginacao pagina={pagina} tamanho={TAMANHO_PAGINA} total={r.dado.total} onIr={setPagina} /> : null}
      </Leitura>
    </View>
  );
}
