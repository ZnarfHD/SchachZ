# SchachZ auf Ubuntu + aaPanel hosten (`schach.townstar.de`)

## 1. Worauf basiert SchachZ?
- **Frontend**: React + TypeScript + Tailwind CSS als Web-App und installierbare PWA. Alle 48 Schach-Kapitel, Taktikrätsel, die Trainings-Engine und die Partie-Analyse laufen direkt im Browser der Nutzer. Das spart Server-Leistung.
- **Backend**: Schlanker Node.js 22 + Express Server (`server.ts`) auf Port `3000`.
- **Datenbank**: Lokale SQLite-Datei unter `data/schachwerk.db` (kein MySQL, kein PostgreSQL, kein Firebase, ca. 60-90 MB RAM).

## 2. Node-Projekt in aaPanel vs. Docker: Was ist besser?
- **Empfehlung für aaPanel**: Direkt als **aaPanel Node-Projekt** betreiben. Es ist einfacher, braucht weniger RAM, bietet 1-Klick-Restart und SSL direkt in aaPanel, und Updates laufen in wenigen Sekunden über `./update.sh`.
- **Alternative**: Docker Compose (`Dockerfile` und `docker-compose.yml` liegen ebenfalls im Projekt). In beiden Varianten bleibt `data/schachwerk.db` bei jedem Update erhalten.

---

## 3. Schritt-für-Schritt: Erst-Einrichtung (von AI Studio bis `schach.townstar.de`)

### Schritt A: Code aus AI Studio zu GitHub pushen
1. Klicke in AI Studio auf **GitHub** (oder auf den GitHub-Button im Chat) und verbinde ein neues **privates** GitHub-Repository (z. B. `schachz`).
2. Immer wenn wir hier im Chat etwas ändern, klickst du einfach wieder auf **Push to GitHub**.

### Schritt B: Subdomain `schach.townstar.de` einrichten
1. Gehe bei deinem Domain-Anbieter (dort, wo `townstar.de` liegt) in die **DNS-Einstellungen**.
2. Lege einen neuen **A-Record** an:
   - **Typ**: `A`
   - **Host / Name**: `schach` (ergibt `schach.townstar.de`)
   - **Wert / Ziel**: Die IPv4-Adresse deines Ubuntu-Servers.

### Schritt C: Projekt einmalig auf deinen Ubuntu-Server holen
1. In **aaPanel -> App Store**: Prüfen, dass **Nginx** und **Node.js Version Manager** (mit **Node v22.x**) installiert sind.
2. Im Server-Terminal (SSH oder aaPanel Terminal):
   ```bash
   sudo apt-get update && sudo apt-get install -y git build-essential python3
   cd /www/wwwroot
   git clone https://github.com/DEIN-USER/schachz.git schach.townstar.de
   cd schach.townstar.de
   cp .env.example .env
   npm install
   npm run build
   chmod +x update.sh
   ```
   *(Hinweis: Bei einem privaten GitHub-Repo fragt `git clone` nach deinem GitHub-Benutzernamen und einem Personal Access Token statt dem normalen Passwort.)*
3. Optional in `.env`: `PORT=3000` (Standard) und optional `ADMIN_PASSCODE=...` setzen. Wenn du `ADMIN_PASSCODE` leer lässt, legst du beim ersten Aufruf von `https://schach.townstar.de` dein Admin-Konto einfach direkt im Browser an.

### Schritt D: In aaPanel starten & HTTPS aktivieren
1. Öffne in aaPanel: **Website -> Node Project -> Add Node Project**.
2. Ausfüllen:
   - **Project Path**: `/www/wwwroot/schach.townstar.de`
   - **Project Name**: `schachz`
   - **Run opt**: `start` (`npm start` startet `node server.ts` im Produktionsmodus)
   - **Port**: `3000`
   - **Node Version**: `v22.x`
   - **Domain**: `schach.townstar.de`
3. Auf **Submit** klicken. aaPanel richtet den Nginx Reverse Proxy automatisch ein.
4. In den Projekt-Einstellungen auf **SSL -> Let's Encrypt** klicken, `schach.townstar.de` auswählen und **Apply** sowie **Force HTTPS** aktivieren.
5. Fertig: Rufe `https://schach.townstar.de` auf und lege dein erstes Admin-Konto an.

---

## 4. Spätere Updates einspielen (ohne Datenverlust)
Weil `data/` (deine SQLite-Datenbank mit allen Benutzern, Lernständen, Partien und Chats) sowie `.env` in `.gitignore` stehen, überschreibt Git sie nie.

Wenn wir hier in AI Studio etwas geändert haben:
1. In AI Studio: **Push to GitHub**.
2. Auf deinem Ubuntu-Server:
   ```bash
   cd /www/wwwroot/schach.townstar.de
   ./update.sh
   ```
   *(Das Skript erstellt zuerst ein Backup von `data/schachwerk.db` in `data/backups/`, zieht den neuen Code per `git pull`, installiert bei Bedarf neue Pakete und baut das Frontend neu.)*
3. In aaPanel bei `schachz` auf **Restart** klicken. Nach wenigen Sekunden ist das Update live und alle Konten und Spielstände bleiben erhalten.

### Alternative mit Docker (falls gewünscht):
```bash
cd /www/wwwroot/schach.townstar.de
git pull --ff-only
docker compose up -d --build
```
Danach in aaPanel eine normale Website `schach.townstar.de` mit **Reverse Proxy -> `http://127.0.0.1:3000`** und Let's Encrypt SSL anlegen.
