# 2026-12-27 · PIECES-23 · Pièces très hautes et pièces posées en hauteur

Demande de greg (2026-12-27), docs/205, ADR 0277. Branche `claude/project-thread-v65v60`. Aucune question posée (plage 3160-3179).

## Fait

- « Monte jusqu'à », « Posée à », boule orange, « La poser à » dans l'outil Pièces ; « Posée à » dans l'inspecteur et le plan 2D ; « Garde-corps côté vide » et « Marches jusqu'à l'ouverture » dans l'inspecteur d'une ouverture.
- Une pièce d'étage s'ouvre sur une pièce haute. Plafond jusqu'à 24 m.
- Corrigé au passage : l'éclairage et la coupe de la vue ignoraient la hauteur fixe d'un étage ; lampes, piliers et cloisons d'une pièce haute s'arrêtaient au premier étage ; une pièce à peine plus haute que son étage était mal vérifiée ; une nouvelle pièce copiait la hauteur d'un hall voisin.
- Complexe : grand hall au sud de l'accueil (`parties/42-grand-hall.ts`). Plafond d'objets du test passé de 165 à 205 (201 objets).

## Tests

- `tests/room-levels.test.ts` (dont quatre parties jouées), `tests/complexe-grand-hall.test.ts` (deux parties jouées), `tests/e2e/pieces-hauteur.spec.ts` (l'outil en entier).
- Images relues : outil, grand hall, balcon, local posé.

## Limites

Voir docs/205. Pas de mesure sur le PC de greg : le moniteur donne 76 % du budget « PC modeste » pour Complexe.
