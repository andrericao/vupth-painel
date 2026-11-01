import { router } from "expo-router";

import { Configuracoes } from "../../src/screens/Configuracoes";

export default function ConfiguracoesRota() {
  return <Configuracoes onIrAcessos={() => router.push("/acessos" as never)} />;
}
