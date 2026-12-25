import { useState } from "react";
import { Text, View } from "react-native";

import { Leitura, Numero, Titulo } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { Aviso, Botao, Cartao, Estado, Pilulas } from "../components/ui";
import {
  estornarAtendimento,
  lerConexaoAsaas,
  lerRelatorioAsaas,
  MOTIVOS_ESTORNO,
  type CobrancaAsaas,
  type MotivoEstorno,
} from "../lib/admin";
import { ApiError } from "../lib/api";
import { formatarReais } from "../lib/format";
import { lerSessao, PERMISSAO_DO_DONO } from "../lib/session";
import { mensagemDe, useCarga } from "../lib/useCarga";

const reais = (v?: number) => (v == null ? "—" : formatarReais(v));

async function ler(from?: string, to?: string) {
  const [conexao, relatorio] = await Promise.all([lerConexaoAsaas(), lerRelatorioAsaas(from, to)]);
  return { conexao, relatorio };
}

type CobrancaProps = { c: CobrancaAsaas; onFeito: (aviso: string) => void; onErro: (erro: unknown) => void };

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="text-vupth-textSecondary">{rotulo}</Text>
      <Text className="font-mono text-vupth-textPrimary">{valor}</Text>
    </View>
  );
}

export const MOTIVO_ESTORNO: Record<MotivoEstorno, string> = {
  CLIENT_CANCELLED: "Cliente cancelou",
  PROFESSIONAL_NO_SHOW: "Profissional não foi",
  NOT_FINISHED: "Atendimento não finalizado",
  DOUBLE_PAYMENT: "Pagou duas vezes",
  DISPUTED: "Contestado",
};
export const AVISO_ESTORNO =
  "Devolve o valor total ao cliente, sem volta. A multa do cliente volta a ficar pendente e o cupom usado não volta.";
const PAGA = ["RECEIVED", "CONFIRMED"];

/** A rota do estorno é só do dono; sem a lista de permissões na sessão (Backend antigo), quem decide é o servidor. */
function podeEstornar(): boolean {
  return lerSessao()?.permissoes?.includes(PERMISSAO_DO_DONO) ?? true;
}

/** O botão de estorno de uma cobrança paga: motivo, aviso do que muda e confirmação. */
function Estorno({ c, onFeito, onErro }: CobrancaProps) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState<MotivoEstorno | null>(null);
  const [ocupado, setOcupado] = useState(false);
  if (!podeEstornar() || !c.attendance_id || !PAGA.includes(c.status ?? "")) return null;
  const id = c.attendance_id;

  async function estornar() {
    if (!motivo) return;
    setOcupado(true);
    try {
      const r = await estornarAtendimento(id, motivo);
      onFeito(
        `Estornado: ${c.payment_id}.${r.penalties_released ? ` ${r.penalties_released} multa(s) voltou a pendente.` : ""}`,
      );
    } catch (e) {
      onErro(e);
      setOcupado(false);
    }
  }

  if (!aberto) {
    return (
      <View className="flex-row">
        <Botao testID={`estornar-${c.payment_id}`} titulo="Estornar" tipo="secundario" onPress={() => setAberto(true)} />
      </View>
    );
  }
  return (
    <View className="gap-2">
      <Text className="text-vupth-textPrimary">Motivo do estorno</Text>
      <Pilulas
        testID={`motivo-${c.payment_id}`}
        opcoes={MOTIVOS_ESTORNO.map((valor) => ({ valor, rotulo: MOTIVO_ESTORNO[valor] }))}
        valor={motivo ?? []}
        onChange={setMotivo}
      />
      <Text className="text-xs text-vupth-textSecondary">{AVISO_ESTORNO}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Botao
          testID={`confirmar-estorno-${c.payment_id}`}
          titulo={`Confirmar: estornar ${c.client_paid == null ? "o total pago" : formatarReais(c.client_paid)}`}
          tipo="perigo"
          carregando={ocupado}
          desabilitado={!motivo}
          onPress={estornar}
        />
        <Botao testID={`cancelar-estorno-${c.payment_id}`} titulo="Cancelar" tipo="secundario" onPress={() => setAberto(false)} />
      </View>
    </View>
  );
}

function Cobranca({ c, onFeito, onErro }: CobrancaProps) {
  const diferente = (c.difference_cents ?? 0) !== 0;
  return (
    <Cartao>
      <View testID={`cobranca-${c.payment_id}`} className="gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="font-heading text-vupth-textPrimary">{c.payment_id}</Text>
          <Text className="text-vupth-textSecondary">{[c.billing_type, c.status].filter(Boolean).join(" · ")}</Text>
        </View>
        <Linha rotulo="Total pago" valor={reais(c.client_paid)} />
        <Linha rotulo="Preço de lista" valor={reais(c.list_price)} />
        <Linha rotulo="Cupom" valor={reais(c.coupon_discount)} />
        <Linha rotulo="Bônus" valor={reais(c.bonus)} />
        <Linha rotulo="Profissional quer receber" valor={reais(c.professional_planned)} />
        <Linha rotulo="Taxa real do Asaas" valor={reais(c.asaas_fee_real)} />
        <Linha rotulo="Taxa cobrada no preço" valor={reais(c.fee_charged_in_price)} />
        <Linha rotulo="Sobra da taxa" valor={reais(c.fee_leftover)} />
        <Linha rotulo="Parte líquida do app" valor={reais(c.app_net)} />
        {diferente ? (
          <View testID={`diferenca-${c.payment_id}`}>
            <Estado tom="erro" texto={`Diferença: ${c.difference_cents} centavo(s)`} />
          </View>
        ) : null}
        {c.note ? <Text className="text-xs text-vupth-textSecondary">{c.note}</Text> : null}
        <Estorno c={c} onFeito={onFeito} onErro={onErro} />
      </View>
    </Cartao>
  );
}

/** Aba só do Asaas: conexão, modo e o relatório por cobrança (só leitura). */
export function Asaas() {
  const filtro = usePeriodo();
  const { from, to } = filtro.periodo;
  const carga = useCarga(`asaas:${from ?? ""}:${to ?? ""}`, () => ler(from, to));
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const d = carga.dado;
  const t = d?.relatorio.totals;

  return (
    <View className="gap-5">
      <Titulo titulo="Asaas" resumo="A conexão com o Asaas e para onde vai cada centavo das cobranças." />
      <CamposDePeriodo p={filtro} />
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      <Leitura carregando={carga.carregando} erro={carga.erro} onTentar={carga.recarregar}>
        {d && t ? (
          <>
            <View testID="conexao" className="flex-row flex-wrap items-center gap-2">
              <Estado tom={d.conexao.connected ? "ok" : "neutro"} texto={d.conexao.connected ? "Conectado" : "Desconectado"} />
              <Estado tom={d.conexao.mode === "REAL" ? "atencao" : "neutro"} texto={d.conexao.mode === "REAL" ? "Real" : "Sandbox"} />
              {!d.conexao.configured ? <Estado tom="atencao" texto="Chave não configurada" /> : null}
            </View>
            <View className="flex-row flex-wrap gap-4">
              <Numero rotulo="Cliente pagou" valor={formatarReais(t.client_paid)} />
              <Numero rotulo="Taxa real do Asaas" valor={formatarReais(t.asaas_fee_real)} />
              <Numero rotulo="Profissional" valor={formatarReais(t.professional_planned)} />
              <Numero rotulo="Líquido do app" valor={formatarReais(t.app_net)} />
            </View>
            {!d.relatorio.payments.length ? (
              <Text testID="vazio" className="text-vupth-textSecondary">
                Nenhuma cobrança neste período.
              </Text>
            ) : null}
            {d.relatorio.payments.map((c) => (
              <Cobranca
                key={c.payment_id}
                c={c}
                onFeito={(a) => {
                  setErro("");
                  setAviso(a);
                  carga.recarregar();
                }}
                // O servidor pode ter gravado e só a resposta se perdeu: a cobrança relida mostra o que valeu.
                onErro={(e) => {
                  const jaFeito = e instanceof ApiError && e.code === "ALREADY_REFUNDED";
                  setAviso(jaFeito ? "Este atendimento já foi estornado." : "");
                  setErro(jaFeito ? "" : mensagemDe(e));
                  carga.recarregar();
                }}
              />
            ))}
          </>
        ) : null}
      </Leitura>
    </View>
  );
}
