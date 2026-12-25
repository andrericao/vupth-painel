import type { ReactNode } from "react";

/** Fora da web, o balão fica onde nasceu (aqui não há cartão por cima). */
export const NA_WEB = false;

export function NoTopo({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
