#!/usr/bin/env sh
#
# DEC-286: o teste do PC e o do GitHub sao o mesmo. O pre-push e o ci.yml chamam este script;
# passo novo entra aqui, nunca direto num dos dois.
#   sh tools/testes-ci.sh              tudo (pre-push e PR)
#   sh tools/testes-ci.sh --so-build   so o build web (push na dev/main, de PR ja testado: DEC-276)
#
set -e
cd "$(dirname "$0")/.."
export TZ=UTC CI=1

case "${1:-}" in
  "")
    echo "[testes] lint (eslint --max-warnings 0)"
    npm run --silent lint

    echo "[testes] typecheck (tsc --noEmit)"
    npm run --silent typecheck

    echo "[testes] jest --coverage (piso 80%, DEC-82)"
    npm test -- --ci --coverage --silent

    echo "[testes] config (expo-doctor)"
    npx expo-doctor
    ;;
  --so-build) ;;
  *)
    echo "[testes] opção desconhecida: $1" >&2
    exit 2
    ;;
esac

# O build que o Pages faz: se o export quebrar, quebra aqui antes do deploy.
echo "[testes] build web (expo export)"
npm run build:web
