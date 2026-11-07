import { api, ApiError } from "./api";
import { modoCookie } from "./config";
import { guardarPermissoes, liberarSessao, limparSessao, PERMISSAO_DO_DONO, salvarSessao, trocarToken, type Sessao } from "./session";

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
    refreshToken: cookie ? "" : (resposta.tokens?.refresh_token ?? ""),
    nome: nome || email.trim(),
    email: resposta.user?.email ?? email.trim(),
    pendente: true,
    ...(cookie ? { cookie: true } : {}),
  });
}

/* ───────── Segundo fator (Google Authenticator) — BAK-13, 3e4d261 ───────── */

export type Etapa = "pronto" | "configurar" | "codigo";
type TokenDoPainel = { access_token: string; expires_in: number };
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
  });
  trocarToken(r.access_token, r.expires_in, false);
  return r.recovery_codes;
}

/** O código de 6 dígitos ou um de recuperação ("ABCDE-FGHJK"). */
export async function verificarCodigo(code: string): Promise<void> {
  const r = await api<TokenDoPainel>("/admin/auth/totp/verify", { method: "POST", body: { code: code.trim() } });
  trocarToken(r.access_token, r.expires_in, true);
}

export { liberarSessao as concluirEntrada };

/** Sai; no modo cookie também pede ao Backend para apagar os cookies (POST /auth/web/logout, 204). */
export function sair(): void {
  if (modoCookie()) api("/auth/web/logout", { method: "POST" }).catch(() => undefined);
  limparSessao();
}
