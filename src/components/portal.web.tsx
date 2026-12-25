import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Na web, cada View do react-native-web tem z-index 0 e vira uma camada própria: um balão dentro dela fica
 * por baixo do cartão vizinho, por maior que seja o z-index dele. No fim do <body> nada o cobre nem o corta.
 */
export const NA_WEB = true;

export function NoTopo({ children }: { children: ReactNode }) {
  const corpo = typeof document === "undefined" ? null : document.body;
  return corpo ? createPortal(children, corpo) : <>{children}</>;
}
