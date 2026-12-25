import { useState } from "react";
import { View } from "react-native";

import { ApiError } from "../lib/api";
import { mensagemDe } from "../lib/useCarga";
import { erroDoCodigo } from "../screens/SegundoFator";
import { Aviso, Botao, Campo } from "./ui";

function erroDaChave(e: unknown): string {
  if (e instanceof ApiError && e.code === "ADMIN_TOTP_NOT_SET_UP") return "Cadastre o Authenticator antes de mudar uma chave.";
  if (e instanceof ApiError && e.code?.startsWith("ADMIN_TOTP")) return erroDoCodigo(e);
  return mensagemDe(e);
}

type Props = {
  /** Sufixo dos testIDs: codigo-<id>, confirmar-<id> e cancelar-<id>. */
  id: string;
  titulo: string;
  onConfirmar: (codigo: string) => Promise<void>;
  onCancelar: () => void;
};

/** Ligar ou desligar chave que envolve dinheiro (DEC-187): só confirma com o código; código errado fica aqui, para tentar de novo. */
export function ConfirmarComCodigo({ id, titulo, onConfirmar, onCancelar }: Props) {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function confirmar() {
    if (ocupado) return;
    if (!codigo.trim()) {
      setErro("Digite o código.");
      return;
    }
    setOcupado(true);
    setErro("");
    try {
      await onConfirmar(codigo.trim());
    } catch (e) {
      setErro(erroDaChave(e));
      setCodigo("");
      setOcupado(false);
    }
  }

  return (
    <View className="gap-3">
      {erro ? <Aviso texto={erro} /> : null}
      <Campo testID={`codigo-${id}`} rotulo="Código do Authenticator" valor={codigo} onChange={setCodigo} maxLength={40} onEnviar={confirmar} />
      <View className="flex-row flex-wrap gap-2">
        <Botao testID={`confirmar-${id}`} titulo={titulo} tipo="perigo" carregando={ocupado} onPress={confirmar} />
        <Botao testID={`cancelar-${id}`} titulo="Cancelar" tipo="secundario" desabilitado={ocupado} onPress={onCancelar} />
      </View>
    </View>
  );
}
