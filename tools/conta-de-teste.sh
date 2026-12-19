#!/usr/bin/env sh
# DEC-421: cria a conta de teste do Saldo sem o André (login do Painel, 2º fator e a rota, por API).
# Uso: bash tools/conta-de-teste.sh   (depois: set -a; . ~/.vupth-conta-de-teste.env; set +a)
set -e
cd "$(dirname "$0")/.."
exec node tools/conta-de-teste.js
