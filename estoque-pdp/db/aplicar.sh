#!/usr/bin/env bash
# Envia um arquivo .sql (ou SQL em $SQL) para o banco via Management API do Supabase.
# Uso: ./aplicar.sh arquivo.sql   |   SQL="select 1" ./aplicar.sh
set -euo pipefail
REF=dbsxytxwakxfcespitll
TOKEN=${SUPABASE_TOKEN:-dummy}   # o proxy do ambiente injeta o token real
if [ $# -gt 0 ]; then SQL=$(cat "$1"); fi
SQL="$SQL" python3 -c 'import json,os; print(json.dumps({"query": os.environ["SQL"]}))' > "${TMPDIR:-/tmp}/estoque-q.json"

curl -sS -X POST "https://api.supabase.com/v1/projects/$REF/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --data @"${TMPDIR:-/tmp}/estoque-q.json"
echo
