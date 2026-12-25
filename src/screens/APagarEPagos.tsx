import { useState } from "react";
import { Text, View } from "react-native";

import { Dica, Leitura, Numero, Titulo } from "../components/leitura";
import { CamposDePeriodo, usePeriodo } from "../components/periodo";
import { Aviso, Botao, Campo, Cartao, Estado, Pilulas } from "../components/ui";
import {
  estornarPagamento,
  listarAPagar,
  listarPagamentosFeitos,
  marcarCampanhaPaga,
  marcarPessoaPaga,
  resumirPagamentos,
  totaisAPagar,
  totalDosPagamentos,
  type APagar,
  type PagamentoFeito,
  type TotaisAPagar,
} from "../lib/admin";
import { ApiError } from "../lib/api";
import { dataHora, formatarReais } from "../lib/format";
import { somar } from "../lib/totais";
import { mensagemDe, useCarga } from "../lib/useCarga";

export const DICA_MARCAR =
  "Faça o Pix no banco e só então marque. O valor é sempre o total da semana fechada, sem pagamento parcial, e a data é a do momento em que você marca.";

function mensagemDoPagamento(e: unknown): string {
  if (e instanceof ApiError && e.code === "REFERRAL_NOTHING_TO_PAY") return "Não há mais nada em aberto para esta pessoa.";
  if (e instanceof ApiError && e.code === "PAYMENT_ALREADY_REVERSED") return "Este pagamento já foi estornado.";
  if (e instanceof ApiError && e.code === "PAYMENT_NOT_FOUND") return "Este pagamento não existe mais.";
  if (e instanceof ApiError && e.code === "PAYOUT_UNCONFIRMED")
    return "O Asaas não confirmou. Confira no Asaas pelo código do pagamento antes de pagar de novo.";
  return mensagemDe(e);
}

type Pessoa = { id: string; nome: string; itens: APagar[]; total: number };

/** Backend ainda sem a rota dos totais (404): soma na tela, como antes. */
async function lerAPagar() {
  const [itens, totais] = await Promise.all([
    listarAPagar(),
    totaisAPagar().catch((e: unknown): TotaisAPagar | null => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }),
  ]);
  return { itens, totais };
}

function porPessoa(itens: APagar[], totais: TotaisAPagar | null): Pessoa[] {
  const mapa = new Map<string, Pessoa>();
  for (const i of itens) {
    const nome = i.beneficiary_name ?? `Pessoa #${i.beneficiary_id.slice(0, 8)}`;
    const p = mapa.get(i.beneficiary_id) ?? { id: i.beneficiary_id, nome, itens: [], total: 0 };
    p.itens.push(i);
    mapa.set(i.beneficiary_id, p);
  }
  for (const p of mapa.values()) {
    p.total = totais?.beneficiaries.find((b) => b.beneficiary_id === p.id)?.total ?? somar(p.itens.map((i) => i.amount));
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

/** O que falta pagar, por profissional: paga uma campanha escolhida ou tudo da pessoa, sempre pelo valor exato. */
function AbaAPagar() {
  const lista = useCarga("a-pagar", lerAPagar);
  const [escolha, setEscolha] = useState<{ pessoa: string; campanha?: string; valor: number } | null>(null);
  const [nota, setNota] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const totais = lista.dado?.totais ?? null;
  const pessoas = porPessoa(lista.dado?.itens ?? [], totais);
  const total = totais?.total ?? somar(pessoas.map((p) => p.total));

  function escolher(pessoa: string, valor: number, campanha?: string) {
    setNota("");
    setEscolha({ pessoa, campanha, valor });
  }

  async function marcar() {
    if (!escolha) return;
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const pago = escolha.campanha
        ? await marcarCampanhaPaga(escolha.campanha, escolha.pessoa, nota, escolha.valor)
        : await marcarPessoaPaga(escolha.pessoa, nota, escolha.valor);
      setAviso(`Marcado como pago: ${formatarReais(pago.amount ?? escolha.valor)}.`);
    } catch (e) {
      setErro(mensagemDoPagamento(e));
    } finally {
      setOcupado(false);
      setEscolha(null);
      lista.recarregar();
    }
  }

  const confirmacao = (id: string) => (
    <View className="gap-2">
      <Campo testID={`nota-${id}`} rotulo="Nota ou ID do Pix (opcional)" valor={nota} onChange={setNota} maxLength={200} />
      <View className="flex-row flex-wrap gap-2">
        <Botao
          testID={`confirmar-${id}`}
          titulo={`Confirmar: paguei ${formatarReais(escolha?.valor ?? 0)}`}
          tipo="perigo"
          carregando={ocupado}
          onPress={marcar}
        />
        <Botao testID={`cancelar-${id}`} titulo="Cancelar" tipo="secundario" onPress={() => setEscolha(null)} />
      </View>
    </View>
  );

  return (
    <>
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      <Leitura carregando={lista.carregando} erro={lista.erro} onTentar={lista.recarregar}>
        <View className="flex-row flex-wrap items-center gap-4">
          <Numero rotulo="Total a pagar" valor={formatarReais(total)} />
          <Dica rotulo="Marcar como pago" texto={DICA_MARCAR} />
        </View>
        {lista.dado && !pessoas.length ? (
          <Text testID="vazio-a-pagar" className="text-vupth-textSecondary">
            Nada a pagar agora.
          </Text>
        ) : null}
        {pessoas.map((p) => {
          const pix = p.itens.find((i) => i.pix_key);
          const tudo = escolha?.pessoa === p.id && !escolha.campanha;
          return (
            <Cartao key={p.id}>
              <View testID={`pessoa-${p.id}`} className="gap-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <Text className="font-heading text-vupth-textPrimary">{p.nome}</Text>
                  <Text className="font-mono text-base text-vupth-textPrimary">{formatarReais(p.total)}</Text>
                </View>
                {pix ? (
                  <Text testID={`pix-${p.id}`} className="text-vupth-textSecondary">
                    Pix ({pix.pix_key_type}): {pix.pix_key}
                    {pix.pix_holder_name ? ` · ${pix.pix_holder_name}` : ""}
                  </Text>
                ) : (
                  <Estado tom="atencao" texto="Sem chave Pix" />
                )}
                {p.itens.map((i) => {
                  const id = `${i.campaign_id}-${p.id}`;
                  return (
                    <View key={id} className="gap-2">
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <Text className="text-vupth-textSecondary">
                          {i.campaign_name} · {formatarReais(i.amount)}
                        </Text>
                        {escolha?.campanha === i.campaign_id && escolha.pessoa === p.id ? null : (
                          <Botao
                            testID={`pagar-${id}`}
                            titulo="Marcar como pago"
                            tipo="secundario"
                            onPress={() => escolher(p.id, i.amount, i.campaign_id)}
                          />
                        )}
                      </View>
                      {escolha?.campanha === i.campaign_id && escolha.pessoa === p.id ? confirmacao(id) : null}
                    </View>
                  );
                })}
                {tudo ? (
                  confirmacao(p.id)
                ) : p.itens.length > 1 ? (
                  <Botao testID={`pagar-tudo-${p.id}`} titulo="Marcar tudo como pago" tipo="secundario" onPress={() => escolher(p.id, p.total)} />
                ) : null}
              </View>
            </Cartao>
          );
        })}
      </Leitura>
    </>
  );
}

type LinhaPagaProps = { p: PagamentoFeito; onEstornado: () => void; onErro: (m: string) => void; onFalhou: (e: unknown) => void };

function LinhaPaga({ p, onEstornado, onErro, onFalhou }: LinhaPagaProps) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const estorno = p.type === "REVERSAL";

  async function estornar() {
    setOcupado(true);
    onErro("");
    try {
      await estornarPagamento(p.id, motivo);
      onEstornado();
    } catch (e) {
      onFalhou(e);
      setOcupado(false);
    }
  }

  return (
    <Cartao>
      <View testID={`pago-${p.id}`} className="gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="font-mono text-base text-vupth-textPrimary">
            {estorno ? "−" : ""}
            {formatarReais(p.amount)}
          </Text>
          {estorno ? <Estado tom="atencao" texto="Estorno" /> : null}
          {p.reversed ? <Estado tom="neutro" texto="Estornado" /> : null}
        </View>
        <Text className="text-vupth-textPrimary">
          {p.professional_name ?? `Pessoa #${p.professional_id.slice(0, 8)}`}
          {p.campaign_name ? ` · ${p.campaign_name}` : ""}
        </Text>
        <Text className="text-vupth-textSecondary">
          {dataHora(p.paid_at)}
          {p.note ? ` · ${p.note}` : ""}
        </Text>
        {estorno || p.reversed ? null : aberto ? (
          <View className="gap-2">
            <Campo testID={`motivo-${p.id}`} rotulo="Motivo do estorno" valor={motivo} onChange={setMotivo} maxLength={200} />
            <View className="flex-row flex-wrap gap-2">
              <Botao
                testID={`confirmar-estorno-${p.id}`}
                titulo={`Confirmar: estornar ${formatarReais(p.amount)}`}
                tipo="perigo"
                carregando={ocupado}
                desabilitado={!motivo.trim()}
                onPress={estornar}
              />
              <Botao testID={`cancelar-estorno-${p.id}`} titulo="Cancelar" tipo="secundario" onPress={() => setAberto(false)} />
            </View>
          </View>
        ) : (
          <View className="flex-row">
            <Botao testID={`estornar-${p.id}`} titulo="Estornar" tipo="secundario" onPress={() => setAberto(true)} />
          </View>
        )}
      </View>
    </Cartao>
  );
}

/** O que já foi pago no período, por profissional e linha a linha; o estorno devolve os prêmios ao a pagar. */
function AbaPagos() {
  const filtro = usePeriodo();
  const { periodo } = filtro;
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const r = useCarga(`pagos:${periodo.from ?? ""}:${periodo.to ?? ""}`, async () => {
    const [linhas, resumo, totais] = await Promise.all([
      listarPagamentosFeitos(periodo),
      resumirPagamentos(periodo),
      totalDosPagamentos(periodo),
    ]);
    return { linhas, resumo, totais };
  });

  const pagos = (r.dado?.resumo ?? []).filter((x) => x.paid !== 0);
  const total = r.dado?.totais?.paid ?? somar(pagos.map((x) => x.paid));

  return (
    <>
      <CamposDePeriodo p={filtro} />
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        <Numero rotulo="Pago no período" valor={formatarReais(total)} />
        {pagos.length ? (
          <Cartao titulo="Por profissional">
            <View className="gap-2">
              {pagos.map((x) => (
                <View key={x.professional_id} testID={`resumo-${x.professional_id}`} className="flex-row flex-wrap items-center justify-between gap-2">
                  <Text className="text-vupth-textPrimary">{x.professional_name ?? `Pessoa #${x.professional_id.slice(0, 8)}`}</Text>
                  <Text className="font-mono text-vupth-textPrimary">{formatarReais(x.paid)}</Text>
                </View>
              ))}
            </View>
          </Cartao>
        ) : null}
        {r.dado && !r.dado.linhas.length ? (
          <Text testID="vazio-pagos" className="text-vupth-textSecondary">
            Nenhum pagamento neste período.
          </Text>
        ) : null}
        {(r.dado?.linhas ?? []).map((p) => (
          <LinhaPaga
            key={p.id}
            p={p}
            onErro={setErro}
            // O servidor pode ter gravado e só a resposta se perdeu: a lista relida mostra o que valeu.
            onFalhou={(e) => {
              const jaFeito = e instanceof ApiError && e.code === "PAYMENT_ALREADY_REVERSED";
              setAviso(jaFeito ? mensagemDoPagamento(e) : "");
              setErro(jaFeito ? "" : mensagemDoPagamento(e));
              r.recarregar();
            }}
            onEstornado={() => {
              setAviso("Estornado: os prêmios voltaram ao a pagar.");
              r.recarregar();
            }}
          />
        ))}
      </Leitura>
    </>
  );
}

/** Pagamento ao profissional: o que falta pagar e o que já foi pago. */
export function APagarEPagos() {
  const [aba, setAba] = useState<"a-pagar" | "pagos">("a-pagar");
  return (
    <View className="gap-5">
      <Titulo titulo="A pagar" resumo="Prêmios e créditos já liberados, ganhos até o último domingo. O ganho desta semana fica para a próxima quarta." />
      <Pilulas
        testID="aba"
        valor={aba}
        onChange={setAba}
        opcoes={[
          { valor: "a-pagar", rotulo: "A pagar" },
          { valor: "pagos", rotulo: "Pagos" },
        ]}
      />
      {aba === "a-pagar" ? <AbaAPagar /> : <AbaPagos />}
    </View>
  );
}
