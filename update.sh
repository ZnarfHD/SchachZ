#!/usr/bin/env bash
set -euo pipefail

# SchachZ Update-Skript fuer Ubuntu + aaPanel
# Wichtig: Deine lokale SQLite-Datenbank (data/schachwerk.db) und deine .env werden NIEMALS geloescht!

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo "=== SchachZ Update gestartet ==="

# 1. Automatisches Datenbank-Backup vor dem Update
if [ -f "data/schachwerk.db" ]; then
  mkdir -p data/backups
  STAMP="$(date +%Y%m%d-%H%M%S)"
  cp "data/schachwerk.db" "data/backups/schachwerk-${STAMP}.db"
  echo "[1/4] Backup erstellt: data/backups/schachwerk-${STAMP}.db"
else
  echo "[1/4] Noch keine Datenbank vorhanden (wird beim Start neu angelegt)."
fi

# 2. Neuen Code von GitHub ziehen (data/ und .env sind in .gitignore geschuetzt)
echo "[2/4] Lade neuesten Code von GitHub..."
git pull --ff-only

# 3. Abhaengigkeiten aktualisieren & Produktions-Build erstellen
echo "[3/4] Installiere Pakete & baue Frontend..."
npm install
npm run build

echo "[4/4] Update erfolgreich abgeschlossen!"
echo "Bitte jetzt in aaPanel unter 'Website -> Node Project -> schachz' auf 'Restart' klicken."
echo "(Falls du Docker nutzt, starte stattdessen: docker compose up -d --build)"
