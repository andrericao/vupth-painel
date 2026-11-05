// Roda antes do `npm run build:web` (prebuild:web). O EXPO_PUBLIC_API_ENV entra no bundle no build:
// sem ele o Painel cai no staging. Na produção (branch main do Cloudflare Pages) isso quebrou o login
// em painel.vupth.com (05/11), então lá o build falha; fora da main só avisa (prévia = staging de propósito).

function conferirAmbiente(env) {
  const api = env.EXPO_PUBLIC_API_ENV;
  const producao = env.CF_PAGES_BRANCH === "main";
  if (producao && api !== "prod")
    return {
      ok: false,
      mensagem: `Build de produção (main) sem EXPO_PUBLIC_API_ENV=prod (veio "${api ?? ""}"): defina a variável no Cloudflare Pages, em Produção, e refaça o deploy.`,
    };
  if (!api) return { ok: true, mensagem: "Aviso: EXPO_PUBLIC_API_ENV não definido; o Painel vai usar o staging." };
  return { ok: true, mensagem: `API do Painel: ${api}.` };
}

module.exports = { conferirAmbiente };

if (require.main === module) {
  const r = conferirAmbiente(process.env);
  (r.ok ? console.log : console.error)(r.mensagem);
  if (!r.ok) process.exit(1);
}
