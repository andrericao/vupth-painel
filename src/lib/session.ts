import { SESSAO_MS } from "./config";

// A sessão do painel mora no sessionStorage: fecha a aba, sai. Nada de token no localStorage.
const CHAVE = "vupth-painel:sessao";

export type Sessao = {
  accessToken: string;
  refreshToken: string;
  nome: string;
  email: string;
  expiraEm: number;
  /** Entrou com a senha, mas falta o segundo fator: o token ainda não abre as telas. */
  pendente?: boolean;
  /** As permissões do /admin/auth/status (o dono tem todas): o menu esconde a tela que a permissão não dá. */
  permissoes?: string[];
  /** Modo cookie (DEC-179): o token mora no cookie HttpOnly; aqui fica só o nome, o e-mail e o prazo. */
  cookie?: boolean;
  /**
   * Sessão do painel (BAK sessao-configuravel-do-painel): o refresh do painel, que renova o token de 15 min
   * sem pedir o código. No modo cookie ele mora no cookie HttpOnly vupth_art e aqui fica só `renovavel`.
   */
  refreshDoPainel?: string;
  renovavel?: boolean;
  /** Quando o token do painel (15 min) vence; `expiraEm` passa a ser o fim da sessão por tempo parado. */
  tokenExpiraEm?: number;
};

/**
 * No modo cookie, o token do painel que o 2º fator devolve no corpo fica só na memória da aba
 * (nunca no sessionStorage), até o Backend gravá-lo também em cookie.
 */
let tokenNaMemoria: string | null = null;

export function tokenEmMemoria(): string | null {
  return tokenNaMemoria;
}

function storage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function salvarSessao(s: Omit<Sessao, "expiraEm">, agora = Date.now()): Sessao {
  const sessao = { ...s, expiraEm: agora + SESSAO_MS };
  storage()?.setItem(CHAVE, JSON.stringify(sessao));
  return sessao;
}

export function lerSessao(agora = Date.now()): Sessao | null {
  const bruto = storage()?.getItem(CHAVE);
  if (!bruto) return null;
  try {
    const s = JSON.parse(bruto) as Sessao;
    if ((!s.accessToken && !s.cookie) || s.expiraEm <= agora) {
      limparSessao();
      return null;
    }
    return s;
  } catch {
    limparSessao();
    return null;
  }
}

/** O que o 2º fator e o /admin/auth/refresh devolvem (o refresh só vem com o Backend da sessão configurável). */
export type TokenDoPainel = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  session_expires_in?: number;
};

/**
 * Troca o token pelo do painel (15 min); `liberar` abre as telas só depois do fator.
 * Com `session_expires_in`, a sessão dura o tempo parado escolhido pelo dono, e o refresh renova o token.
 * Sem `refresh_token` na resposta (duas abas, ou modo cookie), fica o refresh que já havia.
 */
export function trocarToken(t: TokenDoPainel, liberar: boolean, agora = Date.now()): void {
  const atual = storage()?.getItem(CHAVE);
  if (!atual) return;
  const anterior = JSON.parse(atual) as Sessao;
  if (anterior.cookie) tokenNaMemoria = t.access_token;
  const tokenExpiraEm = agora + t.expires_in * 1000;
  const s: Sessao = {
    ...anterior,
    accessToken: anterior.cookie ? "" : t.access_token,
    tokenExpiraEm,
    expiraEm: t.session_expires_in ? agora + t.session_expires_in * 1000 : tokenExpiraEm,
  };
  if (t.session_expires_in) s.renovavel = true;
  if (t.refresh_token && !anterior.cookie) s.refreshDoPainel = t.refresh_token;
  if (liberar) delete s.pendente;
  storage()?.setItem(CHAVE, JSON.stringify(s));
}

/** Folga para renovar antes de o token do painel vencer. */
export const FOLGA_MS = 60 * 1000;

/** A sessão renova sozinha: tem refresh do painel e o token venceu, vai vencer ou (modo cookie) sumiu da memória. */
export function precisaRenovar(s: Sessao | null, agora = Date.now()): boolean {
  if (!s || s.pendente || !s.renovavel) return false;
  if (!s.cookie && !s.refreshDoPainel) return false;
  if (s.cookie && !tokenNaMemoria) return true;
  return (s.tokenExpiraEm ?? 0) - FOLGA_MS <= agora;
}

/** Não é permissão do Backend: marca a conta com `owner` no status, para o menu mostrar o que só o dono usa. */
export const PERMISSAO_DO_DONO = "DONO";

/** Esconde do convidado o que só o dono pode; sem a lista na sessão (Backend antigo), quem decide é o servidor. */
export function ehODono(): boolean {
  return lerSessao()?.permissoes?.includes(PERMISSAO_DO_DONO) ?? true;
}

export function guardarPermissoes(permissoes: string[]): void {
  const atual = storage()?.getItem(CHAVE);
  if (!atual) return;
  storage()?.setItem(CHAVE, JSON.stringify({ ...(JSON.parse(atual) as Sessao), permissoes }));
}

export function liberarSessao(): void {
  const atual = storage()?.getItem(CHAVE);
  if (!atual) return;
  const s = JSON.parse(atual) as Sessao;
  delete s.pendente;
  storage()?.setItem(CHAVE, JSON.stringify(s));
}

export function limparSessao(): void {
  tokenNaMemoria = null;
  storage()?.removeItem(CHAVE);
}
