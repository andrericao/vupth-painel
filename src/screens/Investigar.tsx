import { useState } from "react";
import { Text, View } from "react-native";

import { Leitura, Paginacao, paginaQueExiste, Titulo } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { Aviso, Botao, Campo, Cartao, Estado, Pilulas } from "../components/ui";
import {
  listarInvestigar,
  resolverInvestigar,
  TAMANHO_PAGINA,
  type OcorrenciaInvestigar,
  type StatusInvestigar,
  type TipoInvestigar,
} from "../lib/admin";
import { ApiError } from "../lib/api";
import { dataHora, formatarReais } from "../lib/format";
import { mensagemDe, useCarga } from "../lib/useCarga";

export const NOME_DO_TIPO: Record<TipoInvestigar, string> = {
  SPLIT_CANCELED: "Divisão cancelada",
  SPLIT_BLOCKED: "Divisão bloqueada",
  CHARGE_WITHOUT_SPLIT: "Cobrança sem divisão",
  PAID_TWICE: "Pago duas vezes",
  CHARGEBACK: "Estorno pedido pelo banco",
};

type FiltroDeTipo = TipoInvestigar | "TODOS";
type FiltroDeStatus = StatusInvestigar | "TODAS";

function mensagemDaMarca(e: unknown): string {
  if (e instanceof ApiError && e.code === "INVESTIGATION_NOT_FOUND") return "Esta ocorrência não existe mais.";
  return mensagemDe(e);
}

/** Só o que é realmente estranho no dinheiro (DEC-416). Leitura, sem alerta; o botão só marca como resolvido. */
export function Investigar({ hoje }: { hoje?: string }) {
  const p = usePeriodo({ hoje });
  const { from, to } = p.periodo;
  const [tipo, setTipo] = useState<FiltroDeTipo>("TODOS");
  const [status, setStatus] = useState<FiltroDeStatus>("OPEN");
  const [pagina, setPagina] = useState(0);
  const [marcando, setMarcando] = useState<string | null>(null);
  const [nota, setNota] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const r = useCarga(`investigar:${from ?? ""}:${to ?? ""}:${tipo}:${status}:${pagina}`, () =>
    listarInvestigar({ from, to, type: tipo === "TODOS" ? undefined : tipo, status: status === "TODAS" ? undefined : status, page: pagina }),
  );
  const existente = paginaQueExiste(pagina, r.dado, TAMANHO_PAGINA);
  if (existente !== null) setPagina(existente);
  const chave = (o: OcorrenciaInvestigar) => `${o.type}:${o.payment_id}`;

  /** A nota é de uma ocorrência só: abrir outra começa em branco. */
  function abrir(o: OcorrenciaInvestigar) {
    setNota("");
    setMarcando(chave(o));
  }

  async function resolver(o: OcorrenciaInvestigar) {
    setOcupado(true);
    setErro("");
    try {
      await resolverInvestigar(o.type, o.payment_id, nota);
    } catch (e) {
      setErro(mensagemDaMarca(e));
    } finally {
      setOcupado(false);
      setMarcando(null);
      setNota("");
      r.recarregar();
    }
  }

  return (
    <View className="gap-5">
      <Titulo
        titulo="Investigar"
        resumo="Só o que é realmente estranho no dinheiro, para você avaliar. Sem alerta. Marcar como resolvido não pode ser desfeito."
      />
      <CamposDePeriodo p={p} />
      <Pilulas<FiltroDeStatus>
        testID="status"
        valor={status}
        onChange={(v) => {
          setStatus(v);
          setPagina(0);
        }}
        opcoes={[
          { valor: "OPEN", rotulo: "Abertas" },
          { valor: "RESOLVED", rotulo: "Resolvidas" },
          { valor: "TODAS", rotulo: "Todas" },
        ]}
      />
      <Pilulas<FiltroDeTipo>
        testID="tipo"
        valor={tipo}
        onChange={(v) => {
          setTipo(v);
          setPagina(0);
        }}
        opcoes={[{ valor: "TODOS", rotulo: "Todos os tipos" }, ...(Object.keys(NOME_DO_TIPO) as TipoInvestigar[]).map((t) => ({ valor: t, rotulo: NOME_DO_TIPO[t] }))]}
      />
      {erro ? <Aviso texto={erro} /> : null}
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        {r.dado && !r.dado.items.length ? (
          <Text testID="vazio" className="text-vupth-textSecondary">
            Nada a investigar neste filtro.
          </Text>
        ) : null}
        {r.dado?.items.map((o) => (
          <Cartao key={chave(o)}>
            <View testID={`ocorrencia-${chave(o)}`} className="gap-2">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="text-base font-heading text-vupth-textPrimary">{NOME_DO_TIPO[o.type] ?? o.type}</Text>
                <Estado tom={o.status === "OPEN" ? "atencao" : "neutro"} texto={o.status === "OPEN" ? "Aberta" : "Resolvida"} />
              </View>
              <Text className="text-vupth-textSecondary">{dataHora(o.date)}</Text>
              <Text className="text-vupth-textPrimary">{o.reason}</Text>
              <Text className="text-vupth-textSecondary">
                Cobrança <Text className="font-mono text-vupth-textPrimary">{formatarReais(o.amount)}</Text>
                {o.professional_amount != null ? (
                  <>
                    {" "}
                    · parte do profissional <Text className="font-mono text-vupth-textPrimary">{formatarReais(o.professional_amount)}</Text>
                  </>
                ) : null}
              </Text>
              {o.professional_name ? <Text className="text-vupth-textSecondary">Profissional: {o.professional_name}</Text> : null}
              <Text selectable className="text-xs text-vupth-textSecondary">
                Pagamento {o.payment_id}
                {o.attendance_id ? ` · atendimento ${o.attendance_id}` : ""}
              </Text>
              {o.status === "RESOLVED" ? (
                <Text className="text-vupth-textSecondary">
                  Resolvida {o.resolved_at ? dataHora(o.resolved_at) : ""}
                  {o.resolved_by ? ` por ${o.resolved_by}` : ""}
                  {o.note ? `: ${o.note}` : ""}
                </Text>
              ) : marcando === chave(o) ? (
                <View className="gap-3">
                  <Campo testID={`nota-${chave(o)}`} rotulo="Nota (opcional)" valor={nota} onChange={setNota} maxLength={300} />
                  <View className="flex-row flex-wrap gap-2">
                    <Botao testID={`confirmar-${chave(o)}`} titulo="Confirmar: marcar como resolvido" carregando={ocupado} onPress={() => resolver(o)} />
                    <Botao
                      testID={`cancelar-${chave(o)}`}
                      titulo="Cancelar"
                      tipo="secundario"
                      onPress={() => {
                        setMarcando(null);
                        setNota("");
                      }}
                    />
                  </View>
                </View>
              ) : (
                <View className="flex-row">
                  <Botao testID={`resolver-${chave(o)}`} titulo="Marcar como resolvido" tipo="secundario" onPress={() => abrir(o)} />
                </View>
              )}
            </View>
          </Cartao>
        ))}
        {r.dado ? <Paginacao pagina={pagina} tamanho={TAMANHO_PAGINA} total={r.dado.total} onIr={setPagina} /> : null}
      </Leitura>
    </View>
  );
}
