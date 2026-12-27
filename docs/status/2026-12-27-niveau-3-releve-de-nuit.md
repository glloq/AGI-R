# 2026-12-27 · NIVEAU-3 · Relève de nuit, repris de la carte V13 et mis en ligne

Demande de greg : continuer et améliorer le niveau 3 de `codex/niveau-3-v13`, puis l'ajouter en dernier lien des niveaux.

## Ce qui change

- Le niveau 3 est du code, un fichier par pièce ([docs/204](../204-niveau-3-releve-de-nuit.md), ADR 0276) ; parcours, plan et mot de la carte V13 inchangés.
- Ajouts : dialogues de ZIA et de Bleu, formation T qui donne le projecteur et la mémoire photo, décor des pièces, porte des capsules, salle de repos facultative, R-01 qui se relève seul.
- En ligne à `/AGI-R/niveau-3/` (jeu exporté, Neural Boot), dernier lien des niveaux du README.
- Corrigé : disjoncteurs, réception et repos restaient noirs, courant rétabli ou non (plus de seize lampes dans le niveau).

## Tests

- Suite unitaire complète : 6 620 réussis, 2 ignorés. Build et `budget:game` : 435,7 ko hors démarrage.
- `tests/niveau-3.test.ts` (8) ; `tests/e2e/niveaux-en-ligne.spec.ts` couvre maintenant les niveaux 2 et 3 et remplace `tests/e2e/niveau-3.spec.ts`.

## Limites

- Images vues en rendu logiciel : la cadence sur un vrai PC modeste ou un téléphone reste à mesurer (hangar : 190 objets, 129 à 137 tracés, 35 000 triangles).
- La partie entière est jouée par un pilote simulé, pas à la main.
