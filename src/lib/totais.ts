import { api, ApiError } from "./api";

/**
 * Totais prontos do Backend (DEC-479): a tela mostra o que o servidor mandou. Backend ainda sem a rota
 * (404; ou 400 e 405, quando o caminho cai em outra rota) devolve null, e a tela soma como antes.
 */
export async function totalPronto<T>(caminho: string): Promise<T | null> {
  try {
    return await api<T>(caminho);
  } catch (e) {
    if (e instanceof ApiError && [400, 404, 405].includes(e.status)) return null;
    throw e;
  }
}

/** Soma em centavos, para a tela sem a rota não mostrar sobra de ponto flutuante. */
export const somar = (valores: number[]) => Math.round(valores.reduce((s, v) => s + v, 0) * 100) / 100;
