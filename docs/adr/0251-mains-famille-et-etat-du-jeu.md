# ADR 0251 — Les mains de R-01 : une famille à la demande, une main décidée par le jeu

Date : 2026-12-24. Statut : accepté. Demande de greg. Détail : [docs/153](../153-demarrage-en-peu-de-fichiers.md) et les comptes rendus `docs/status/2026-12-24-mains-*.md`.

## Décision

1. Tout ce que R-01 fait de ses mains est dans la famille `hands` (`runtime/gripper.ts`), chargée seulement par un niveau qui s'en sert.
2. Le jeu décide quelle main tient quoi (`Hold.by`), et le sauvegarde. Le modèle dessiné montre ce choix, il ne le fait pas.
3. R-01 tient une liste d'objets, le dernier pris à la fin. Une commande sans nom agit sur le dernier ; `entity` en désigne un autre.

## Pourquoi

Une règle prise dans le modèle donnerait un autre résultat sans modèle chargé, en rejeu ou après une reprise. Une liste, plutôt que deux champs « gauche » et « droite », laisse un objet large prendre les deux mains sans cas à part.

## Conséquences

Un niveau sans objet à prendre ne charge rien. Schéma des salles inchangé ; la sauvegarde gagne des champs optionnels. Les niveaux et animations qui utilisent `grip` sans nom se comportent comme avant tant qu'un seul objet est à portée.

## Retour arrière

Limiter `Gripper.free()` à une prise rend le jeu à un seul objet, sans toucher aux niveaux.
