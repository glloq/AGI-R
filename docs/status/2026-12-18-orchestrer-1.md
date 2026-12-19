# 2026-12-18 — Colonne droite d'Orchestrer réduite (ORCHESTRER-1)

Norme docs/103 (audit : la colonne droite d'Orchestrer répétait tout l'inspecteur de Construire).

## Fait

- Dans « Orchestrer », l'inspecteur sous la fiche de l'objet ne garde que son nom, « Ouvrir dans
  Meshs », « Fonctionnement » et « Liens ». Apparence, Ambiance, Lecture, Physique et collisions,
  Place et taille et le coût restent dans « Construire » (CSS de `automation-editor.css`).
- « Ambiance » ne retient plus son volet par sorte d'objet : il garde sa propre règle (ouvert quand
  l'objet a une ambiance).

## Où regarder dans Complexe

Choisir le bouton de la salle rouge, passer dans « Orchestrer » : à droite, la vue, la fiche de
l'objet, puis seulement Fonctionnement et Liens. Revenir dans « Construire » : tout est là.

## Tests

- typecheck, lint, `npm test` (verts).
- Navigateur : `inspecteur-ordre` (nouveau test Orchestrer), `reaction-motions` (7 verts).

## Non fait

- Filtres du graphe dans un seul menu : la barre tient sur une ligne à 1366 px depuis la PR 286 ;
  gardé tel quel.
