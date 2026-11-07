import { useState } from "react";
import { Text, View } from "react-native";

import { Dica, Leitura, Titulo } from "../components/leitura";
import { Aviso, Botao, Campo, Cartao, Estado } from "../components/ui";
import { ligarAsaas, lerConexaoAsaas, lerValorMinimo, mudarValorMinimo } from "../lib/admin";
import { lerSegundoFator } from "../lib/auth";
import { dataCurta, formatarReais } from "../lib/format";
import { mensagemDe, useCarga } from "../lib/useCarga";
import { SegundoFator } from "./SegundoFator";

export const DICA_ASAAS =
  "Liga e desliga o pagamento pelo Asaas nos apps, sem deploy. A chave e o endereço (teste ou real) ficam no servidor; aqui só se liga ou desliga.";
export const AVISO_LIGAR_REAL =
  "Ao conectar o Asaas REAL, abre o aviso de 7 dias: todos os profissionais recebem push e e-mail agora. A cobrança pelo app só passa a valer depois desse prazo; até lá o corte segue no Pix direto. Quem não tiver CPF cadastrado não vai conseguir abrir a loja nem entrar em expediente no 7º dia.";
export const AVISO_DESLIGAR_REAL =
  "Ao desligar, o dia da conexão é apagado e o aviso de 7 dias deixa de valer. A cobrança pelo app para.";
export const DICA_MINIMO =
  "O menor preço de serviço que o profissional pode cadastrar sem aviso. O Partner lê este valor.";

/** Converte "5", "5,5" ou "5,50" em número; vazio ou inválido vira null. */
export function lerValor(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

/** Ativar o Authenticator com a sessão já aberta (DEC-177): depois de ativo, não há como desligar por aqui. */
function VerificacaoEmDuasEtapas() {
  const fator = useCarga("segundo-fator", lerSegundoFator);
  const [cadastrando, setCadastrando] = useState(false);
  const ativa = fator.dado?.totp_enabled ?? false;

  return (
    <Leitura carregando={fator.carregando} erro={fator.erro} onTentar={fator.recarregar}>
      <Cartao>
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="font-heading text-vupth-textPrimary">Verificação em duas etapas</Text>
          <Estado tom={ativa ? "ok" : "neutro"} texto={ativa ? "Ativa" : "Desativada"} />
        </View>
        {cadastrando ? (
          <SegundoFator
            etapa="configurar"
            onCancelar={() => setCadastrando(false)}
            onPronto={() => {
              setCadastrando(false);
              fator.recarregar();
            }}
          />
        ) : (
          <>
            <Text className="text-vupth-textSecondary">
              {ativa
                ? "Todo login pede o código do Google Authenticator."
                : "Depois de ativar, todo login vai pedir o código do Google Authenticator."}
            </Text>
            {ativa ? null : (
              <View className="flex-row">
                <Botao
                  testID="ativar-fator"
                  titulo="Ativar verificação em duas etapas"
                  tipo="secundario"
                  onPress={() => setCadastrando(true)}
                />
              </View>
            )}
          </>
        )}
      </Cartao>
    </Leitura>
  );
}

/** Configurações: o Asaas ligado ou desligado, o valor mínimo do serviço, o segundo fator e o atalho das permissões. */
export function Configuracoes({ onIrAcessos }: { onIrAcessos?: () => void }) {
  const conexao = useCarga("asaas-conexao", lerConexaoAsaas);
  const minimo = useCarga("valor-minimo", lerValorMinimo);
  const [confirmar, setConfirmar] = useState(false);
  const [texto, setTexto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  async function agir(acao: () => Promise<void>) {
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      await acao();
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
      setConfirmar(false);
    }
  }

  const ligado = conexao.dado?.connected ?? false;
  const real = !!conexao.dado && conexao.dado.mode.toLowerCase() !== "sandbox";
  const atual = minimo.dado?.min_price;
  const campo = texto ?? (atual === undefined ? "" : String(atual).replace(".", ","));
  const novo = lerValor(campo);

  return (
    <View className="gap-5">
      <Titulo titulo="Configurações" resumo="Liga o Asaas, define o valor mínimo do serviço, ativa a verificação em duas etapas e leva às permissões." />
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      <Leitura carregando={conexao.carregando} erro={conexao.erro} onTentar={conexao.recarregar}>
        <Cartao>
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-heading text-vupth-textPrimary">Asaas</Text>
            <Estado tom={ligado ? "ok" : "neutro"} texto={ligado ? "Ligado" : "Desligado"} />
            {conexao.dado?.mode ? <Estado tom="neutro" texto={conexao.dado.mode} /> : null}
            <Dica rotulo="Asaas" texto={DICA_ASAAS} />
          </View>
          {conexao.dado && !conexao.dado.configured ? (
            <Aviso tom="atencao" texto="A chave do Asaas não está configurada no servidor." />
          ) : null}
          {conexao.dado?.changes_at ? (
            <Text testID="vale-a-partir" className="text-vupth-textSecondary">
              Vale a partir de {dataCurta(conexao.dado.changes_at)}.
            </Text>
          ) : null}
          {confirmar && real ? (
            <Aviso tom="atencao" texto={ligado ? AVISO_DESLIGAR_REAL : AVISO_LIGAR_REAL} />
          ) : null}
          {confirmar ? (
            <View className="flex-row flex-wrap gap-2">
              <Botao
                testID="confirmar-asaas"
                titulo={ligado ? "Confirmar: desligar o Asaas" : "Confirmar: ligar o Asaas"}
                tipo="perigo"
                carregando={ocupado}
                onPress={() =>
                  agir(async () => {
                    await ligarAsaas(!ligado);
                    conexao.recarregar();
                  })
                }
              />
              <Botao testID="cancelar-asaas" titulo="Cancelar" tipo="secundario" onPress={() => setConfirmar(false)} />
            </View>
          ) : (
            <View className="flex-row">
              <Botao testID="mudar-asaas" titulo={ligado ? "Desligar" : "Ligar"} tipo="secundario" onPress={() => setConfirmar(true)} />
            </View>
          )}
        </Cartao>
      </Leitura>
      <Leitura carregando={minimo.carregando} erro={minimo.erro} onTentar={minimo.recarregar}>
        <Cartao>
          <Campo
            testID="campo-minimo"
            rotulo="Valor mínimo do serviço"
            valor={campo}
            onChange={setTexto}
            info={<Dica rotulo="Valor mínimo do serviço" texto={DICA_MINIMO} />}
            erro={texto !== null && novo === null ? "Digite um valor em reais, como 5,00." : undefined}
            dica={atual === undefined ? undefined : `Agora: ${formatarReais(atual)}`}
          />
          <View className="flex-row">
            <Botao
              testID="salvar-minimo"
              titulo="Salvar"
              carregando={ocupado}
              desabilitado={novo === null || novo === atual}
              onPress={() =>
                agir(async () => {
                  if (novo === null) return;
                  const r = await mudarValorMinimo(novo);
                  setTexto(null);
                  setAviso(`Valor mínimo salvo: ${formatarReais(r.min_price)}.`);
                  minimo.recarregar();
                })
              }
            />
          </View>
        </Cartao>
      </Leitura>
      <VerificacaoEmDuasEtapas />
      <Cartao titulo="Permissões por e-mail">
        <Text className="text-vupth-textSecondary">
          Quem entra no painel e até onde cada pessoa vai (Hoje, Usuários, Dinheiro etc.) se define em Acessos.
        </Text>
        <View className="flex-row">
          <Botao testID="ir-acessos" titulo="Abrir Acessos" tipo="secundario" onPress={() => onIrAcessos?.()} />
        </View>
      </Cartao>
    </View>
  );
}
