# Contenu éditable — Cartes mentales, Frise & Matrice

Tous les textes affichés sur la page **Cartes mentales** (`/cartes-mentales`) sont stockés dans ces fichiers JSON afin que vous puissiez les enrichir, corriger ou réorganiser sans toucher au code React ni recompiler l'application.

> Les fichiers sont relus à chaque requête par FastAPI : un simple rechargement de la page suffit pour voir vos modifications.

## Fichiers

| Fichier | Vue correspondante | Structure principale |
|---|---|---|
| `mindmap.json` | 1. Architecture en 5 pôles (15 notions) | `title`, `centralNode`, `filters`, `branches[]` → `cards[]` |
| `timeline.json` | 2. Frise chronologique (6 étapes) | `title`, `caption`, `legend[]`, `steps[]` |
| `matrix.json` | 3. Matrice analytique 2×2 | `title`, `legend[]`, `axes`, `quadrants[]`, `thinkers[]`, `defaultSelected`, `nuance` |
| `seed_quotes.json` | Citations initiales | Utilisé **une seule fois** lorsque `app.db` est initialisé (drapeau `quotes_seeded`). |

## Conventions

- **Clé `_doc`** : le format JSON n'accepte pas les commentaires `//`. Chaque fichier commence par une clé `_doc` purement documentaire, ignorée par la validation Pydantic et l'interface.
- **Mise en gras** : certains champs (`title`, `caption`, `nuance`) acceptent la syntaxe `**mot en gras**`. Le HTML brut n'est jamais interprété.
- **Identifiants d'œuvres** : uniquement `platon`, `zola`, `woolf`.
- **Cohérence de la matrice** : dans `matrix.json`, chaque `thinker.quad` doit correspondre à un `quadrants[].id`, et chaque `thinker.opposeId` ainsi que `defaultSelected` doivent correspondre à un `thinkers[].id`.

## Workflow de modification

1. Éditez le fichier JSON souhaité (ex. `data/content/mindmap.json`).
2. Vérifiez la syntaxe et les contraintes référentielles :
   ```bash
   backend/.venv/bin/python scripts/validate_content.py
   ```
3. Rechargez `/cartes-mentales` dans votre navigateur. Aucun redémarrage du serveur n'est nécessaire.
