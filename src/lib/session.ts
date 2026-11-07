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

/** Troca o token pelo do painel (15 min, sem refresh); `liberar` abre as telas só depois do fator. */
export function trocarToken(accessToken: string, expiresIn: number, liberar: boolean, agora = Date.now()): void {
  const atual = storage()?.getItem(CHAVE);
  if (!atual) return;
  const anterior = JSON.parse(atual) as Sessao;
  if (anterior.cookie) tokenNaMemoria = accessToken;
  const s = { ...anterior, accessToken: anterior.cookie ? "" : accessToken, expiraEm: agora + expiresIn * 1000 };
  if (liberar) delete s.pendente;
  storage()?.setItem(CHAVE, JSON.stringify(s));
}

/** Não é permissão do Backend: marca a conta com `owner` no status, para o menu mostrar o que só o dono usa. */
export const PERMISSAO_DO_DONO = "DONO";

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
