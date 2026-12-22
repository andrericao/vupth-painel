// O Painel só usa o createPortal do react-dom (no balão da Dica, na web); sem instalar os tipos inteiros.
declare module "react-dom" {
  import type { ReactNode, ReactPortal } from "react";
  export function createPortal(children: ReactNode, container: Element | DocumentFragment): ReactPortal;
}
