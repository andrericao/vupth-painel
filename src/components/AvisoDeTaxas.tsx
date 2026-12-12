import { lerConexaoAsaas } from "../lib/admin";
import { useCarga } from "../lib/useCarga";
import { Aviso } from "./ui";

/** Sem o Asaas ligado, o profissional não paga as taxas (DEC-331). Só o dono lê a conexão: para o convidado a leitura dá 403 e nada é avisado. */
export function AvisoDeTaxas() {
  const { dado } = useCarga("asaas-conexao", lerConexaoAsaas);
  return dado && !dado.connected ? <Aviso tom="atencao" texto="Taxas não cobradas: o Asaas está desligado." /> : null;
}
