# COMPOUI · Parlé expérimental — 18 décembre 2026

Base 524615a6. Banque Lab de 411 recettes dont 36 cibles françaises. Bibliothèque → Parlé ouvre la même banque filtrée que Création → Composer un son → Parlé. Pas de modification du lecteur, du format ni des plafonds. Mesures de poids dans docs/couts/lab.md.

- npm run build, npm run typecheck, npm run lint et node tools/bundle-budget.mjs --check réussis. Avertissement Vite sur la taille de certains modules.
- npm test en parallèle a dépassé 5 s sur game-export. Relance Vitest de game-export et audio-ucs-catalogue aux délais normaux, 13 réussites. Vitest run --testTimeout=20000, 4 353 réussites et 2 ignorés, sans modifier la configuration du dépôt.
- Playwright Chromium local sur build Vite, sons-timeline filtré sur « 411 recettes », « remplacer un bloc », « Parlé », 3 réussites. Suite navigateur complète et qualification sur PC modeste non réalisées.
- node tools/compoui/phonemes.mjs ../parle-wav. /i y u/ durent 183 ms, crêtes 0,848 / 0,859 / 0,817, même fréquence de passages par zéro. /s ʃ/ durent 92 et 107 ms (12 123 et 11 030 passages/s), /z/ 104 ms (250/s). Attaques /p t k/ de 23, 26 et 32 ms. Comparer à l’aveugle les timbres et syllabes selon tools/compoui/README.md. Aucune intelligibilité validée.
