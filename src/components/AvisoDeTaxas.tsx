import { CHAVE_DAS_TAXAS, listarRecursos } from "../lib/recursos";
import { useCarga } from "../lib/useCarga";
import { Aviso } from "./ui";

/** Só o dono lê as chaves: para o convidado a leitura dá 403 e, sem saber o estado, nada é avisado. */
export function AvisoDeTaxas() {
  const { dado } = useCarga("chave-das-taxas", listarRecursos);
  const chave = dado?.find((r) => r.key === CHAVE_DAS_TAXAS);
  return chave && !chave.enabled ? <Aviso tom="atencao" texto={`Taxas não cobradas: a chave ${CHAVE_DAS_TAXAS} está desligada.`} /> : null;
}
