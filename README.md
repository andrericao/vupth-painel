# vupth-painel

O painel de operação do Andre (equipe Painel, prefixo ADM). Expo web + NativeWind, o mesmo Backend dos apps.

- `npm run web` — abre no navegador (staging; `EXPO_PUBLIC_API_ENV=prod` para a produção)
- `npm run build:web` — gera o `dist/` (Cloudflare Pages; `public/_redirects` manda tudo para o index)
- `sh tools/testes-ci.sh` — o teste do pre-push e do GitHub (DEC-286): lint, typecheck, jest (piso de 80%), expo-doctor e build web, em UTC

Regras e fila: `../vupth-docs` (aba Painel).
