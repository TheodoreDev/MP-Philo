# Les arcanes de la création — Plateforme personnelle de révision (CPGE MP)

Application web sobre, rapide et sécurisée destinée à centraliser vos révisions de Français-Philosophie autour du thème **« Les arcanes de la création »** :

- **Platon** — *Ion* et *La République* (livre X)
- **Émile Zola** — *L'Œuvre*
- **Virginia Woolf** — *Un lieu à soi*

Un seul service Python (**FastAPI + SQLite**) sert à la fois l'API authentifiée, les fichiers privés et l'interface statique (**React + Vite + Tailwind CSS v4**). Toutes les données persistantes tiennent dans `./data/` afin de simplifier l'auto-hébergement sur **Raspberry Pi (ARM64)** et les sauvegardes.

> La documentation technique détaillée est disponible dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). L'ancienne page statique de synthèse a été conservée dans [`docs/synthese-originale.html`](docs/synthese-originale.html).

---

## Prérequis

- **Python 3.12+** (ou 3.11+)
- **Node.js 22+** (pour le développement et le build frontend)
- Optionnel en production : **Docker** + **Docker Compose**, ou **Caddy** pour le HTTPS automatique.

---

## 1. Initialiser le mot de passe (`setup_auth.py`)

Aucun mot de passe ni clé secrète n'est présent dans le dépôt Git. Avant le premier lancement :

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements-dev.txt
backend/.venv/bin/python setup_auth.py
```

Le script :
- vous demande un mot de passe (minimum 10 caractères) avec confirmation masquée ;
- génère un hash **Argon2id** et une `SECRET_KEY` aléatoire ;
- écrit les valeurs entre guillemets simples dans `.env` (permissions `600`, ignoré par Git).

Pour changer de mot de passe ultérieurement (révoque immédiatement toutes les sessions actives) :

```bash
backend/.venv/bin/python setup_auth.py --keep-secret
```

> **Avec Docker** (sans Python installé sur l'hôte) :
> ```bash
> cp -n .env.example .env
> docker compose run --rm -v "$PWD:/work" -w /work app python setup_auth.py
> ```

---

## 2. Développement local (2 terminaux)

**Terminal 1 — Backend FastAPI :**
```bash
backend/.venv/bin/uvicorn app.main:app --app-dir backend --reload --port 8000
```

**Terminal 2 — Frontend Vite (proxy `/api` → `:8000`) :**
```bash
cd frontend
npm install
npm run dev
```

Ouvrez ensuite `http://localhost:5173`. En mode développement HTTP, laissez `COOKIE_SECURE=false` dans `.env`.

### Tester le mode production en local
```bash
cd frontend && npm run build && cd ..
backend/.venv/bin/uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```
L'application complète est alors servie sur `http://127.0.0.1:8000`.

---

## 3. Modifier les cartes mentales, la frise ou la matrice

Tout le contenu de la page `/cartes-mentales` est stocké dans `./data/content/` :
- `mindmap.json` (5 pôles, 15 notions)
- `timeline.json` (6 étapes historiques)
- `matrix.json` (matrice 2×2, 4 quadrants, 18 penseurs)
- `seed_quotes.json` (citations initiales insérées **une seule fois** à la création de `data/app.db`)

Chaque fichier comporte une clé `_doc` décrivant son format (voir aussi [`data/content/README.md`](data/content/README.md)).

Après modification, validez la syntaxe et les références :
```bash
backend/.venv/bin/python scripts/validate_content.py
```
Les fichiers JSON sont relus à chaque requête : **rechargez simplement la page** dans le navigateur, aucun redémarrage n'est nécessaire.

---

## 4. Tests automatisés

```bash
cd backend
.venv/bin/pytest -q
```

Les tests vérifient l'authentification (401 sur toutes les routes privées, rate-limiting 429, cookies altérés/expirés, révocation par changement de mot de passe), le CRUD des citations, la sécurité des uploads (extension, signature binaire, limite 413 sans fichier résiduel, *path traversal*), la validation des JSON et le fallback SPA.

---

## 5. Déploiement sur Raspberry Pi (ARM64)

### Option A — Docker Compose (recommandé)

1. Clonez le dépôt sur le Pi, préparez `.env` et les permissions (le conteneur tourne en **UID 1000**) :
   ```bash
   git clone <url-du-depot> MP-Philo && cd MP-Philo
   cp .env.example .env
   mkdir -p data/uploads
   sudo chown -R 1000:1000 data .env
   ```
   > Important : créez toujours `.env` **avant** de lancer `docker compose` — sinon Docker créerait un **dossier** `.env` à la place du fichier monté, ce qui ferait échouer `setup_auth.py`.

2. Construisez l'image et initialisez le mot de passe :
   ```bash
   docker compose build
   docker compose run --rm -v "$PWD:/work" -w /work app python setup_auth.py
   ```
3. Laissez **`COOKIE_SECURE=false`** dans `.env` si vous accédez à l'application en HTTP par l'IP du Raspberry Pi (ou via Tailscale). Ne passez `COOKIE_SECURE=true` que derrière HTTPS (Caddy, `tailscale serve`, etc.), sinon le navigateur refusera d'envoyer le cookie de connexion.
4. Lancez le conteneur :
   ```bash
   docker compose up -d
   ```
   Par défaut, le service écoute sur `0.0.0.0:8000` : il est donc directement joignable depuis n'importe quel appareil de votre réseau local via `http://<IP_DU_PI>:8000`. Il monte `./data` ainsi que `./.env` en lecture seule (montage fichier plutôt que `env_file` pour éviter l'interpolation des `$` du hash Argon2).
5. *(Optionnel)* Si vous placez un reverse proxy HTTPS (Caddy) sur l'hôte devant Docker, définissez dans l'environnement `BIND_HOST=127.0.0.1`, `FORWARDED_ALLOW_IPS=172.16.0.0/12,127.0.0.1` et `COOKIE_SECURE=true`.

#### Accès depuis l'extérieur sans nom de domaine

- **Tailscale (recommandé)** : gratuit, sans nom de domaine, sans port à ouvrir sur la box et chiffré de bout en bout. Installez Tailscale sur le Raspberry Pi et sur vos appareils (PC, iPad, téléphone), puis accédez à l'application via `http://<IP_TAILSCALE_DU_PI>:8000` (avec `COOKIE_SECURE=false`), ou en HTTPS automatique via `tailscale serve` (avec `COOKIE_SECURE=true`).
- **Redirection de port sur la box (déconseillé en HTTP pur)** : ouvrir le port `8000` en HTTP en clair sur Internet expose votre mot de passe et votre cookie de session à l'interception. Si vous souhaitez un accès direct sans VPN ni achat de nom de domaine, utilisez plutôt un sous-domaine gratuit **DuckDNS** associé à **Caddy** pour obtenir du HTTPS automatique.

#### Dépannage : `Build frontend introuvable`

L'image Docker contient bien `/app/frontend/dist/index.html`. Si vous voyez ce message JSON dans le navigateur, il s'agit en général d'un processus `uvicorn` lancé hors Docker qui occupe déjà le port `8000` (sans `frontend/dist` compilé), ou d'une variable `FRONTEND_DIST` erronée dans `.env` :

```bash
docker ps
sudo ss -tlnp | grep 8000
docker compose logs --tail=30 app
docker compose exec app ls -la /app/frontend/dist
```

(Pensez aussi à vérifier le port dans l'URL : `:8000` et non `:800`.)

### Option B — Sans Docker (`systemd` + `Caddy`)

1. Installez les dépendances Python et buildez le frontend :
   ```bash
   python3 -m venv backend/.venv
   backend/.venv/bin/pip install -r backend/requirements.txt
   backend/.venv/bin/python setup_auth.py
   cd frontend && npm ci && npm run build && cd ..
   ```
2. Définissez `COOKIE_SECURE=true` dans `.env`.
3. Adaptez les chemins/utilisateur dans `deploy/mp-philo.service`, puis :
   ```bash
   sudo cp deploy/mp-philo.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now mp-philo
   ```
4. Configurez Caddy avec `deploy/Caddyfile` (remplacez `revision.example.fr` par votre domaine) :
   ```bash
   sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```

---

## 6. Sauvegarde, restauration et mise à jour

### Sauvegarde à chaud
Le script `scripts/backup.sh` réalise un snapshot cohérent de la base SQLite (compatible mode WAL) ainsi qu'une archive `tar.gz` contenant `data/app.db`, `data/uploads/` et `data/content/` :

```bash
./scripts/backup.sh
# Ou pour inclure .env (à conserver en lieu sûr !) :
./scripts/backup.sh --include-env
```

Exemple de tâche `cron` quotidienne à 3 h 30 (`crontab -e`) :
```cron
30 3 * * * /home/pi/MP-Philo/scripts/backup.sh >> /home/pi/MP-Philo/backups/backup.log 2>&1
```

### Restauration
Arrêtez le service, extrayez l'archive dans un dossier temporaire, replacez `data/` (et éventuellement `.env`), puis relancez le service.

### Mise à jour
```bash
git pull
# Option Docker :
docker compose up -d --build
# Option systemd :
backend/.venv/bin/pip install -r backend/requirements.txt
(cd frontend && npm ci && npm run build)
sudo systemctl restart mp-philo
```

---

## 7. Rappels de sécurité

- **Ne commitez jamais `.env`, `data/app.db` ni `data/uploads/`.**
- En exposition publique sur Internet, passez impérativement par **HTTPS** (ex. Caddy) et activez `COOKIE_SECURE=true`.
- Conservez **1 seul worker Uvicorn** : le rate-limiting sur `/api/auth/login` est stocké en mémoire.
- Les fichiers déposés ne sont jamais accessibles par URL statique directe : ils passent uniquement par `/api/courses/{id}/file` après vérification de session et protection anti-*path traversal*.
- La limite de taille d'upload (`MAX_UPLOAD_MB`) est contrôlée côté application pendant l'écriture en streaming ; la barrière réseau en amont est assurée par `request_body { max_size 55MB }` dans `deploy/Caddyfile`.
