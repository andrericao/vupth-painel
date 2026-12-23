import { lerSaldoDoApp } from "../lib/admin";
import { formatarReais } from "../lib/format";
import { useCarga } from "../lib/useCarga";
import { Aviso } from "./ui";

/** DEC-312: o saldo do app não cobre o cupom, então avisa e deixa seguir. Sem a permissão Dinheiro ou sem o Asaas, nada é dito. */
export function AvisoDeSaldo({ gasto }: { gasto: number }) {
  const { dado } = useCarga("saldo-do-app", lerSaldoDoApp);
  if (!dado?.asaas_connected || dado.app_balance == null || dado.app_balance >= gasto) return null;
  return (
    <Aviso
      tom="atencao"
      texto={`O saldo do app (${formatarReais(dado.app_balance)}) não cobre o gasto máximo desta campanha (${formatarReais(gasto)}). O saldo não desconta o que o app já deve às pessoas. Dá para criar assim mesmo: a decisão é sua.`}
    />
  );
}
