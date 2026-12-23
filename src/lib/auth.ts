import { api, ApiError, cabecalhoDoModo } from "./api";
import { modoCookie } from "./config";
import {
  guardarPermissoes,
  lerSessao,
  liberarSessao,
  limparSessao,
  PERMISSAO_DO_DONO,
  salvarSessao,
  trocarToken,
  type Sessao,
  type TokenDoPainel,
} from "./session";

type LoginResposta = {
  user: {
    first_name?: string;
    last_name?: string;
    email?: string;
    user_roles?: { role_type: string; is_active: boolean | null }[];
  } | null;
  tokens: { access_token: string; refresh_token: string } | null;
};

export function ehAdmin(resposta: LoginResposta): boolean {
  return (resposta.user?.user_roles ?? []).some((r) => r.role_type === "ADMIN" && r.is_active !== false);
}

/**
 * Entra com e-mail e senha (POST /auth/login) e só aceita o papel ADMIN.
 * O código do Google Authenticator ainda não existe no Backend (BAK painel-de-monitoramento):
 * quando existir, ele entra aqui.
 */
export async function entrar(email: string, senha: string): Promise<Sessao> {
  const cookie = modoCookie();
  const resposta = await api<LoginResposta>("/auth/login", {
    method: "POST",
    body: { email: email.trim(), password: senha },
    auth: false,
    headers: cookie ? { "X-Auth-Mode": "cookie" } : undefined,
  });
  // No modo cookie a resposta traz só o user: o token ficou no cookie HttpOnly.
  if (!resposta || (!cookie && !resposta.tokens?.access_token) || !ehAdmin(resposta)) {
    throw new ApiError(403, "NOT_ADMIN", "Esta conta não tem acesso ao painel.");
  }
  const nome = [resposta.user?.first_name, resposta.user?.last_name].filter(Boolean).join(" ");
  return salvarSessao({
    accessToken: cookie ? "" : (resposta.tokens?.access_token ?? ""),
    // O refresh do login não é guardado: o Painel não o usa, e o /admin/auth/logout encerra também o login (DEC-488).
    nome: nome || email.trim(),
    email: resposta.user?.email ?? email.trim(),
    pendente: true,
    ...(cookie ? { cookie: true } : {}),
  });
}

/* ───────── Segundo fator (Google Authenticator) — BAK-13, 3e4d261 ───────── */

export type Etapa = "pronto" | "configurar" | "codigo";
export type Configuracao = { secret: string; otpauth_uri: string };

/**
 * Depois da senha: já aberto, cadastrar o Authenticator ou pedir o código.
 * `verified` só é true com o código já dado; com o fator desligado no Backend (staging) ele vem false,
 * então uma rota do painel decide: 401 ADMIN_TOTP_REQUIRED pede o fator, qualquer outra resposta abre.
 */
export async function etapaDoSegundoFator(): Promise<Etapa> {
  const st = await api<{ totp_enabled: boolean; verified: boolean; owner?: boolean; permissions?: string[] }>("/admin/auth/status");
  if (Array.isArray(st.permissions)) guardarPermissoes(st.owner ? [...st.permissions, PERMISSAO_DO_DONO] : st.permissions);
  if (st.verified) return abrir();
  try {
    await api("/admin/campaigns");
    return abrir();
  } catch (e) {
    if (e instanceof ApiError && e.code === "ADMIN_TOTP_REQUIRED") return st.totp_enabled ? "codigo" : "configurar";
    if (e instanceof ApiError && e.status === 403) return abrir();
    throw e;
  }
}

function abrir(): Etapa {
  liberarSessao();
  return "pronto";
}

/** Para quem já está logado: `totp_enabled` diz se o fator já foi cadastrado (DEC-177). */
export const lerSegundoFator = () => api<{ totp_enabled: boolean }>("/admin/auth/status");

export const iniciarConfiguracao = () => api<Configuracao>("/admin/auth/totp/setup", { method: "POST" });

/** Confirma o primeiro código: devolve os 8 códigos de recuperação, que só aparecem agora. */
export async function confirmarConfiguracao(code: string): Promise<string[]> {
  const r = await api<TokenDoPainel & { recovery_codes: string[] }>("/admin/auth/totp/confirm", {
    method: "POST",
    body: { code: code.trim() },
    headers: cabecalhoDoModo(),
  });
  trocarToken(r, false);
  return r.recovery_codes;
}

/** O código de 6 dígitos ou um de recuperação ("ABCDE-FGHJK"). */
export async function verificarCodigo(code: string): Promise<void> {
  const r = await api<TokenDoPainel>("/admin/auth/totp/verify", {
    method: "POST",
    body: { code: code.trim() },
    headers: cabecalhoDoModo(),
  });
  trocarToken(r, true);
}

export { liberarSessao as concluirEntrada };

/**
 * Sai: encerra a sessão do painel (POST /admin/auth/logout, 204) quando ela é renovável e,
 * no modo cookie, também pede ao Backend para apagar os cookies (POST /auth/web/logout, 204).
 */
export function sair(): void {
  const s = lerSessao();
  if (s?.renovavel) {
    api("/admin/auth/logout", {
      method: "POST",
      auth: false,
      body: s.cookie ? undefined : { refresh_token: s.refreshDoPainel },
      headers: cabecalhoDoModo(),
    }).catch(() => undefined);
  }
  if (modoCookie()) api("/auth/web/logout", { method: "POST" }).catch(() => undefined);
  limparSessao();
}

/* ───────── Duração da sessão do painel (BAK sessao-configuravel-do-painel, 7a05de0) ───────── */

export type DuracaoDaSessao = { idle_minutes: number; options: number[]; max_days: number };

/** Só o dono lê e muda; convidado recebe 403. */
export const lerDuracaoDaSessao = () => api<DuracaoDaSessao>("/admin/session-settings");

export const mudarDuracaoDaSessao = (idle_minutes: number) =>
  api<DuracaoDaSessao>("/admin/session-settings", { method: "PUT", body: { idle_minutes } });

/** 60 → "1 hora", 480 → "8 horas", 10080 → "7 dias": a maior unidade inteira. */
export function rotuloDaDuracao(minutos: number): string {
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  if (minutos % 1440 === 0 && minutos >= 1440 && minutos !== 1440) return plural(minutos / 1440, "dia", "dias");
  if (minutos % 60 === 0) return plural(minutos / 60, "hora", "horas");
  return plural(minutos, "minuto", "minutos");
}
