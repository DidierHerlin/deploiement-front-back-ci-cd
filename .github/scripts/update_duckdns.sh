#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
#  update_duckdns.sh — Mise à jour automatique du DNS DuckDNS
#  Domaine : gestion-immobilier.duckdns.org
# ═══════════════════════════════════════════════════════════════════════════════
set -e

DOMAIN="${DUCKDNS_DOMAIN:-gestion-immobilier}"
TOKEN="${DUCKDNS_TOKEN:-81f07ec1-3677-4123-b622-4a9a7204ad81}"

if [ -z "$DOMAIN" ] || [ -z "$TOKEN" ]; then
  echo "[ERROR] DUCKDNS_DOMAIN et DUCKDNS_TOKEN sont requis." >&2
  exit 1
fi

# Récupère l'IP publique de la machine
PUBLIC_IP=$(curl -s --max-time 10 https://api.ipify.org 2>/dev/null \
         || curl -s --max-time 10 https://checkip.amazonaws.com 2>/dev/null | tr -d '[:space:]')

if [ -z "$PUBLIC_IP" ]; then
  echo "[ERROR] Impossible de récupérer l'IP publique." >&2
  exit 1
fi

echo "[INFO] Mise à jour de ${DOMAIN}.duckdns.org → ${PUBLIC_IP}"

RESPONSE=$(curl -s --max-time 10 \
  "https://www.duckdns.org/update?domains=${DOMAIN}&token=${TOKEN}&ip=${PUBLIC_IP}")

if [ "$RESPONSE" = "OK" ]; then
  echo "[OK] DNS mis à jour avec succès : ${DOMAIN}.duckdns.org → ${PUBLIC_IP}"
else
  echo "[ERROR] Réponse DuckDNS inattendue : $RESPONSE" >&2
  exit 1
fi
