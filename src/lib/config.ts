// Render = teste (staging); produção no domínio próprio (DEC-180), como nos apps (vupth-partner/src/lib/api.ts).
export const API_URLS: Record<string, string> = {
  local: "http://localhost:8080",
  staging: "https://vupth-backend-ia.onrender.com",
  prod: "https://api.vupth.com",
};

/**
 * O ambiente vem do build (EXPO_PUBLIC_API_ENV); sem ele, ou com um nome que não existe, é o staging.
 * O build da main (produção) falha sem EXPO_PUBLIC_API_ENV=prod: scripts/conferir-ambiente.js.
 */
export function apiBaseUrl(env: string | undefined = process.env.EXPO_PUBLIC_API_ENV): string {
  return API_URLS[env ?? ""] ?? API_URLS.staging;
}

/** Produção (api.vupth.com): a rota de conta de teste não existe lá, então o botão só aparece fora dela. */
export function ehProducao(env: string | undefined = process.env.EXPO_PUBLIC_API_ENV): boolean {
  return env === "prod";
}

/** Sessão do admin: 15 minutos (proposta do ADM-1, BAK painel-de-monitoramento). */
export const SESSAO_MS = 15 * 60 * 1000;

/**
 * Token da web em cookie HttpOnly (DEC-172/179, BAK token-web-httponly): desligado até o domínio próprio (DEC-155).
 * Ligado (EXPO_PUBLIC_WEB_COOKIE=1), o login pede X-Auth-Mode: cookie e nenhum token vai ao sessionStorage.
 */
export function modoCookie(v: string | undefined = process.env.EXPO_PUBLIC_WEB_COOKIE): boolean {
  return v === "1";
}
