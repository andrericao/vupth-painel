import { useState } from "react";
import { Text, View } from "react-native";

import { Titulo } from "../components/leitura";
import { Aviso, Botao, Campo, Cartao } from "../components/ui";
import { criarContaDeTeste, type ContaDeTeste as Conta } from "../lib/admin";
import { ApiError } from "../lib/api";
import { ehProducao } from "../lib/config";

const MENSAGEM: Record<string, string> = {
  TEST_ACCOUNT_ASAAS_CONNECTED: "O Asaas está ligado. Desligue a conexão em Configurações antes de criar a conta de teste.",
  ADMIN_PERMISSION_DENIED: "Esta conta não tem a permissão para criar a conta de teste.",
};

export function erroDaContaDeTeste(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code && MENSAGEM[e.code]) return MENSAGEM[e.code];
    if (e.status === 422) return "A senha precisa ter de 6 a 64 caracteres.";
    return e.message;
  }
  return e instanceof Error ? e.message : "Não deu para criar a conta.";
}

/** Conta de profissional de teste com conta ativa, para o Maestro conferir o Saldo e o aviso de preço. Só fora da produção. */
export function ContaDeTeste() {
  const [senha, setSenha] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [conta, setConta] = useState<Conta | null>(null);

  if (ehProducao()) return <Aviso tom="atencao" texto="A conta de teste só existe fora da produção." />;

  async function criar() {
    setOcupado(true);
    setErro("");
    try {
      setConta(await criarContaDeTeste(senha));
      setSenha("");
    } catch (e) {
      setConta(null);
      setErro(erroDaContaDeTeste(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View className="gap-5">
      <Titulo
        titulo="Conta de teste"
        resumo="Cria um profissional com conta ativa e dados prontos para o Saldo e o aviso de preço. Apertar de novo apaga a conta anterior e cria outra igual."
      />
      <Cartao titulo="Criar a conta">
        <Campo testID="senha" rotulo="Senha da conta" senha valor={senha} onChange={setSenha} maxLength={64} dica="De 6 a 64 caracteres. Digite na hora; ela não fica guardada." />
        {erro ? <Aviso texto={erro} /> : null}
        <View className="flex-row">
          <Botao testID="criar" titulo="Criar conta de teste" carregando={ocupado} desabilitado={senha.length < 6} onPress={criar} />
        </View>
      </Cartao>
      {conta ? (
        <Cartao titulo="Conta criada">
          <View testID="resultado" className="gap-2">
            <Text className="text-vupth-textPrimary">
              E-mail: <Text testID="email" className="font-mono">{conta.email}</Text>
            </Text>
            <Text className="text-vupth-textSecondary">Valores esperados</Text>
            <Text selectable testID="esperado" className="font-mono text-vupth-textPrimary">
              {JSON.stringify(conta.expected, null, 2)}
            </Text>
            <Text className="text-vupth-textSecondary">Mudanças de preço</Text>
            <Text selectable testID="precos" className="font-mono text-vupth-textPrimary">
              {JSON.stringify(conta.price_changes, null, 2)}
            </Text>
          </View>
        </Cartao>
      ) : null}
    </View>
  );
}
