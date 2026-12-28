# Architecture — Plateforme de révision « Les arcanes de la création »

Plateforme web personnelle, mono-utilisateur et légère, conçue pour centraliser les révisions de Français-Philosophie (CPGE MP) autour du thème **« Les arcanes de la création »** et de ses trois œuvres au programme : Platon (*Ion* / *La République*, livre X), Émile Zola (*L'Œuvre*) et Virginia Woolf (*Un lieu à soi*).

L'application est pensée pour un déploiement simple et économe en ressources sur **Raspberry Pi (ARM64)** : un seul processus Python (FastAPI + Uvicorn) sert à la fois l'API sécurisée et le build statique React/Vite, et l'ensemble des données persistantes réside dans `./data/`.

---

## 1. Flux de requête et modèle de sécurité

```mermaid
flowchart LR
    Client["Navigateur (PC / iPad / Mobile)"] --> Caddy["Caddy (HTTPS, optionnel)"]
    Caddy --> Uvicorn["Uvicorn (1 worker, proxy-headers)"]
    Uvicorn --> Headers["Middleware en-têtes sécurité\n(nosniff, SAMEORIGIN, Referrer-Policy)"]
    Headers --> Router{"Route"}
    Router -->|"/api/auth/login"| Login["RateLimiter (5 req / 60s / IP)\n+ vérification Argon2id\n→ cookie HttpOnly signé"]
    Router -->|"/api/* (protégé)"| Auth["require_auth\n(itsdangerous + empreinte hash + TTL)"]
    Auth --> API["Routeurs API\n(quotes, courses, content, auth)"]
    API --> SQLite[("SQLite WAL\ndata/app.db")]
    API --> Uploads["Fichiers UUID\ndata/uploads/"]
    API --> Content["JSON éditables\ndata/content/*.json"]
    Router -->|"hors /api"| SPA["Build statique React\nfrontend/dist (fallback index.html)"]
```

---

## 2. Arborescence du dépôt

```text
MP-Philo/
├─ backend/
│  ├─ app/
│  │  ├─ __init__.py
│  │  ├─ main.py              # Fabrique create_app(settings), routeurs, SPA fallback, en-têtes sécurité
│  │  ├─ config.py            # Dataclass Settings chargée depuis .env / variables d'environnement
│  │  ├─ db.py                # Connexion sqlite3, migrations (PRAGMA user_version), seed initial
│  │  ├─ security.py          # Argon2id, signature itsdangerous, require_auth, LoginRateLimiter
│  │  ├─ schemas.py           # Modèles Pydantic des requêtes et réponses API
│  │  ├─ content_models.py    # Validation Pydantic de mindmap.json, timeline.json, matrix.json
│  │  └─ routers/
│  │     ├─ auth.py           # /api/auth/{login,logout,me}
│  │     ├─ quotes.py         # /api/quotes (CRUD + random)
│  │     ├─ courses.py        # /api/courses (upload, liste, PATCH, DELETE, file)
│  │     └─ content.py        # /api/content/{mindmap,timeline,matrix}
│  ├─ tests/
│  │  ├─ conftest.py
│  │  ├─ test_auth.py
│  │  ├─ test_quotes.py
│  │  ├─ test_courses.py
│  │  └─ test_content.py
│  ├─ requirements.txt
│  └─ requirements-dev.txt
├─ frontend/                  # React + Vite + TypeScript + Tailwind CSS v4
│  ├─ index.html
│  ├─ package.json
│  ├─ package-lock.json
│  ├─ vite.config.ts
│  ├─ tsconfig.json
│  └─ src/
│     ├─ main.tsx
│     ├─ App.tsx
│     ├─ index.css
│     ├─ api/{client.ts,types.ts}
│     ├─ auth/AuthContext.tsx
│     ├─ lib/{works.ts,format.ts,search.ts}
│     ├─ components/
│     │  ├─ Layout.tsx, WorkBadge.tsx, FilterPills.tsx, SearchInput.tsx
│     │  ├─ Modal.tsx, ConfirmDialog.tsx, RichText.tsx
│     │  ├─ QuoteCard.tsx, QuoteForm.tsx, Dropzone.tsx, FilePreviewModal.tsx
│     │  └─ mindmap/{ArchitectureView.tsx,TimelineView.tsx,MatrixView.tsx}
│     └─ pages/{LoginPage.tsx,HomePage.tsx,MindmapPage.tsx,QuotesPage.tsx,CoursesPage.tsx}
├─ data/
│  ├─ content/                # Versionné : JSON éditables + README + seed_quotes.json
│  │  ├─ mindmap.json
│  │  ├─ timeline.json
│  │  ├─ matrix.json
│  │  ├─ seed_quotes.json
│  │  └─ README.md
│  └─ uploads/.gitkeep        # Contenu ignoré par Git ; app.db créé au démarrage (ignoré)
├─ deploy/
│  ├─ mp-philo.service        # Service systemd durci (alternative sans Docker)
│  └─ Caddyfile               # Reverse proxy HTTPS automatique
├─ scripts/
│  ├─ backup.sh               # Snapshot SQLite cohérent + archive tar.gz
│  └─ validate_content.py     # Validation hors-ligne des JSON de contenu
├─ docs/
│  ├─ ARCHITECTURE.md
│  └─ synthese-originale.html # Ancien index.html de synthèse conservé en référence
├─ setup_auth.py              # Script CLI pour définir/changer le mot de passe et SECRET_KEY
├─ Dockerfile                 # Build multi-stage ARM64-compatible (Node 22 -> Python 3.12 slim)
├─ .dockerignore
├─ docker-compose.yml
├─ .env.example
├─ .gitignore
└─ README.md
```

---

## 3. Schéma SQLite (`data/app.db`)

La base fonctionne en mode **WAL** (`journal_mode=WAL`) avec `foreign_keys=ON`. Les migrations sont gérées par `PRAGMA user_version` à chaque démarrage.

```sql
-- Migration 1 (user_version 0 -> 1)
CREATE TABLE quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL CHECK (length(trim(text)) > 0),
  analysis TEXT NOT NULL DEFAULT '',
  speaker TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL DEFAULT '',            -- texte libre : "534b", "p. 112"
  work TEXT NOT NULL CHECK (work IN ('platon','zola','woolf')),
  created_at TEXT NOT NULL,                 -- ISO 8601 UTC
  updated_at TEXT NOT NULL                  -- ISO 8601 UTC
);
CREATE INDEX idx_quotes_work ON quotes(work);

CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL UNIQUE,         -- uuid4().hex + extension
  mime_type TEXT NOT NULL,                  -- déduit côté serveur depuis l'extension
  extension TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  category TEXT NOT NULL DEFAULT 'Cours général',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_courses_created ON courses(created_at DESC);

CREATE TABLE app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### Seed initial
Après la migration, si `app_meta` ne contient pas la clé `quotes_seeded`, le serveur insère les citations de `data/content/seed_quotes.json` puis enregistre `quotes_seeded = "1"`. Ainsi, supprimer toutes ses citations par la suite ne déclenche pas de réinsertion automatique.

---

## 4. Endpoints API

Toutes les routes `/api/*` sont protégées par `require_auth`, à l'exception de `POST /api/auth/login`. Toute route `/api/...` inconnue retourne un `404` JSON (jamais `index.html`).

| Méthode | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Vérifie `{password}` (rate-limit 5/60 s/IP avant Argon2), pose le cookie `mpphilo_session` (`204` / `401` / `429` + `Retry-After`) |
| `POST` | `/api/auth/logout` | Requise | Supprime le cookie de session (`204`) |
| `GET` | `/api/auth/me` | Requise | Vérifie la session (`{"authenticated": true}` ou `401`) |
| `GET` | `/api/quotes?work=&q=` | Requise | Liste filtrable par œuvre et recherche insensible à la casse (texte, locuteur, page, analyse) |
| `GET` | `/api/quotes/random?exclude=` | Requise | Tire une citation aléatoire en évitant l'identifiant exclu (`404` si la base est vide) |
| `POST` | `/api/quotes` | Requise | Ajoute une citation (`201`) |
| `PUT` | `/api/quotes/{id}` | Requise | Modifie une citation (`200` / `404`) |
| `DELETE` | `/api/quotes/{id}` | Requise | Supprime une citation (`204` / `404`) |
| `GET` | `/api/courses?category=&sort=&order=` | Requise | Liste les cours (`sort` : `date\|name\|category`, `order` : `asc\|desc`) |
| `GET` | `/api/courses/latest` | Requise | Renvoie le dernier cours ajouté ou `null` |
| `POST` | `/api/courses` | Requise | Upload multipart (`file`, `title?`, `category?`), streaming + contrôle de signature et de taille (`201` / `400` / `413`) |
| `PATCH` | `/api/courses/{id}` | Requise | Renomme / recatégorise un cours (`200` / `404`) |
| `DELETE` | `/api/courses/{id}` | Requise | Supprime l'entrée SQLite et le fichier physique sur le disque (`204` / `404`) |
| `GET` | `/api/courses/{id}/file?download=0\|1` | Requise | Sert le fichier après validation anti-*path traversal* (`inline` pour PDF/images si `download=0`, sinon `attachment`) |
| `GET` | `/api/content/{name}` | Requise | Sert `mindmap`, `timeline` ou `matrix` depuis `data/content/` après validation Pydantic |

---

## 5. Sécurité

- **Aucun mot de passe en dur** : `setup_auth.py` génère un hash **Argon2id** et une `SECRET_KEY` aléatoire (`secrets.token_urlsafe(48)`), écrits entre guillemets simples dans `.env` (`chmod 600`, ignoré par Git). L'application refuse de démarrer si l'une des deux variables manque.
- **Sessions signées et révocables par changement de mot de passe** : cookie `mpphilo_session` (`HttpOnly`, `SameSite=Lax`, `Secure` selon `COOKIE_SECURE`) contenant un token `itsdangerous` (`URLSafeTimedSerializer`, `salt="mp-philo-session"`) avec charge utile `{"sub": "owner", "pwd": sha256(APP_PASSWORD_HASH)[:16]}`. Changer le mot de passe invalide immédiatement toutes les sessions actives.
- **Rate-limiting** : fenêtre glissante en mémoire par IP sur `/api/auth/login` (5 tentatives / 60 s par défaut), vérifiée *avant* le calcul Argon2 pour éviter la saturation CPU sur Raspberry Pi. Le compteur est remis à zéro en cas de connexion réussie.
- **Uploads sécurisés** :
  - Extensions autorisées : `pdf`, `docx`, `md`, `txt`, `png`, `jpg`, `jpeg`, `gif`, `webp` (ni SVG ni HTML).
  - Écriture par blocs de 1 Mo sous un nom UUID (`uuid4().hex + ext`) ; abandon et suppression immédiate du fichier partiel si `MAX_UPLOAD_MB` est dépassé (`413`).
  - Vérification légère de signature binaire (magic bytes PDF/PNG/JPEG/GIF/WEBP/DOCX, absence d'octet NUL dans les 8 premiers Ko pour TXT/MD).
- **Service des fichiers** : vérification regex de `stored_name` (`^[0-9a-f]{32}\.[a-z0-9]{1,5}$`), résolution absolue + contrôle `is_relative_to(UPLOAD_DIR.resolve())`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, type MIME imposé côté serveur.
- **En-têtes HTTP globaux** : `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` (autorise l'aperçu PDF en iframe sur la même origine), `Referrer-Policy: same-origin`.

---

## 6. Stratégie de build et déploiement (Raspberry Pi ARM64)

1. **Développement local** : backend FastAPI (`uvicorn --reload` sur `:8000`) et serveur Vite (`:5173` avec proxy `/api` vers `:8000`).
2. **Production (service unique)** : build statique React (`frontend/dist`) servi par FastAPI via `StaticFiles` sur `/assets` et un fallback SPA sécurisé.
3. **Polices auto-hébergées** : `@fontsource-variable/inter` (interface) et `@fontsource-variable/source-serif-4` (citations) — zéro dépendance à un CDN externe.
4. **Docker (multi-stage ARM64)** : stage `node:22-alpine` → stage `python:3.12-slim` (utilisateur non-root UID 1000). Le fichier `.env` est monté en lecture seule (`./.env:/app/.env:ro`) afin d'éviter l'interpolation des `$` du hash Argon2 par Docker Compose.
5. **Alternative sans Docker** : unité `systemd` durcie (`deploy/mp-philo.service`) + `Caddyfile` (`deploy/Caddyfile`) pour HTTPS automatique.
6. **Sauvegarde** : tout ce qui est persistant tient dans `./data/` ; `scripts/backup.sh` réalise un snapshot SQLite cohérent à chaud via l'API `sqlite3.Connection.backup` et crée une archive `tar.gz` horodatée.
