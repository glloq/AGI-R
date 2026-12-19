# COMPOUI · Syllabes expérimentales — 18 décembre 2026

Base c1a80d08. Sons → Création → Composer un son → Parlé → Syllabes · 2 blocs. Huit paires natives, écoute ponctuelle, ajout en fin de piste, un geste d’historique, deux blocs ZzFX indépendants. Le remplacement reste individuel. Aucun changement du lecteur. Coûts dans docs/couts/lab.md.

- npm run build (TypeScript et Vite, avertissement sur certains modules volumineux), npm run lint et node tools/bundle-budget.mjs --check réussis.
- Vitest ciblé audio-ucs-catalogue et audio-v2-timeline, 18 réussites dont export sélectif des huit modèles et plafonds. Vitest run --testTimeout=20000, 4 355 réussites, deux ignorés.
- Chromium local, Playwright sons-timeline filtré sur syllabes, Parlé et remplacer un bloc, 3 réussites. Audition, insertion, annulation et rétablissement, huit blocs, abandon de sources, enregistrement et réouverture. Pas de suite navigateur intégrale ni de qualification matérielle.
- node tools/compoui/phonemes.mjs ../sy-wav. A natif avant normalisation, 206 à 290 ms, crêtes 0,613 à 0,719, blanc de 0 à 1 échantillon à 22 050 Hz et écart absolu entre fin et début au plus 0,0048. RMS de /p/ 0,095 contre 0,205 et 0,212 pour /t/ et /k/. Noyaux /i y/ très proches (cosinus PCM 0,968 en A, 0,994 en B), /i u/ 0,816 et 0,945. Comparaison de signaux hors lecteur, sensible à la phase. Tester à l’oreille selon tools/compoui/README.md, sans présumer d’un avantage des résonances.
