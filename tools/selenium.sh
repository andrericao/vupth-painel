#!/usr/bin/env bash
# DEC-462: testes do Painel no navegador (Selenium, Chromium do PC, sem janela) contra a prévia da dev.
# Uso: bash tools/selenium.sh [grupo ...]   — prints e relatorio.txt em .selenium/<rodada>/ (fora do git).
# É teste pesado: só com a vez da fila (Solicitadas). A trava é a mesma do Maestro e dos pre-push.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -d "${NVM_DIR:-$HOME/.nvm}/versions/node" ]; then
  ULTIMO=$(ls -1 "${NVM_DIR:-$HOME/.nvm}/versions/node" | sort -V | tail -1)
  [ -n "$ULTIMO" ] && PATH="${NVM_DIR:-$HOME/.nvm}/versions/node/$ULTIMO/bin:$PATH"
fi
mkdir -p .selenium
LOG=".selenium/ultima-rodada.log"
set +e
flock /tmp/vupth-maestro.lock node tools/selenium/rodar.js "$@" 2>&1 | tee "$LOG"
STATUS=${PIPESTATUS[0]}
set -e
if [ "$STATUS" -ne 0 ] && [ -f ../vupth-docs/tools/falha.sh ]; then
  bash ../vupth-docs/tools/falha.sh "$LOG" >/dev/null 2>&1 || true
fi
exit "$STATUS"
