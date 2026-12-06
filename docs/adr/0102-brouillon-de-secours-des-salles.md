# ADR 0102 — Brouillon de secours des salles du Lab

Date : 2026-12-06. Statut : accepté. Document : docs/39 § 10.6. Suite de l'ADR 0101 (Meshs).

## Contexte

Une salle éditée dans le Lab n'était gardée que par « Exporter ». Le travail d'Animer en fait partie : gestes de R‑01, timeline, comportements. Celui d'Automatiser, de Terminaux, du plan et des réglages aussi. Un rechargement le perdait.

## Décision

1. `DraftKeeper` devient générique (`apps/draft-keeper.ts`) et sert à Meshs comme aux salles.
   - Deux options : `worth`, un document qui ne vaut pas d'être gardé (asset vide) ; `unchanged`, revenu à sa source, jugé à l'échéance.
   - Le document déjà écrit n'est pas réécrit.
2. La base `agi-r-studio` passe en version 2 et ajoute le magasin `rooms` (migration additive). Un brouillon est rangé sous l'identifiant de la salle, `{ room, at }` ; 8 au plus, les plus récents.
3. Une salle n'a pas d'état « enregistré ». La référence est la salle telle que l'éditeur l'a ouverte pour la première fois depuis son chargement (scène, fichier). La comparaison se fait en JSON, une fois par pause, et non à chaque changement.
   - Entrer dans l'éditeur ajoute les liens de parenté déduits ; c'est pour cela que la référence est prise à l'entrée et non au chargement.
   - Une salle revenue du plan 2D compte comme modifiée.
4. « Exporter » vaut enregistrement : la référence devient la salle exportée et le brouillon s'efface. L'export « pour le jeu » n'efface rien, car il retire des données d'édition.
5. Validation à la lecture, par le schéma de salle et ses migrations. Rien n'est rouvert sans le choix de l'auteur (Reprendre / Écarter).

## Conséquences

- Coût : une sérialisation JSON de la salle et une écriture IndexedDB par pause (mesures dans docs/STATUS.md).
- Un brouillon par salle : deux onglets sur la même salle se remplacent.
- Tests : `tests/draft-keeper.test.ts`, `tests/mesh-editor-recovery.test.ts`, `tests/e2e/room-recovery.spec.ts`, `tests/e2e/meshs-recovery.spec.ts`.
