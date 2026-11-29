# Mission Codex — démarrage autonome du prototype

Copier la mission ci-dessous dans Codex, ou demander « Exécute docs/09-codex.md en respectant AGENTS.md ».

## Mission
Tu travailles dans glloq/AGI-R. Lis README, AGENTS.md et tous les documents docs/01 à 08. Le projet est un moteur d'énigmes 3D navigateur pour anciens PC, 20 FPS normal et plafond strict de 30 FPS, pas un monde ouvert. Priorité à la modularité, aux performances et à Blender. Les docs sont une spécification initiale, pas du code existant ni des mesures.

1. Inspecte le dépôt, les branches et le statut réel. Si vide de code, initialise un projet TypeScript strict + Vite + Three.js WebGL2, lockfile, tests et scripts. Utilise des versions stables compatibles et documente leur sélection. Configure base path /AGI-R/ et routes hash ; Player chargé indépendamment des outils.
2. Implémente P0 puis P1 selon roadmap, avec architecture simple, horloge et tests de cadence avant rendu. Lance une salle de référence minimale visible dans le navigateur ; affiche le diagnostic et le FPS réellement rendu. Ajoute CI et commandes reproductibles. Ne pas déclarer qualification sur GPU ancien en CI.
3. Continue P2–P4 dans l'ordre des dépendances : robot chenilles (modèle provisoire autorisé explicitement), collisions, caméra, zoom, import/export Blender GLB et metadata, composants et signaux. Démontrer une machine manipulable et reconfigurable en JSON ; ne pas coder la logique dans la salle.
4. Poursuis P5–P8 si les lots précédents fonctionnent : optique, transitions, inventaire, terminal, sauvegarde, Studio, Lab, benchmarks, packaging. Si une fonctionnalité est coûteuse ou non supportée, isoler derrière contrat et fallback explicite sans supprimer indice nécessaire. Pas de faux résultat, ni placeholders déclarés terminés.
5. Pour chaque lot, écris tests avant/avec code, lance npm run typecheck, npm run lint, npm test, npm run test:e2e et npm run build lorsque disponibles. Corrige les échecs liés au lot. Exécute les scénarios reproductibles. Documente commandes, résultats, limites et fichiers modifiés. Utilise une branche cohérente et évite les conflits avec autres agents.
6. Crée docs/STATUS.md avec tableau lot/état/preuves/limites/prochaine action ; maintiens-le à jour. Ajoute ADR pour les arbitrages réels et instructions de lancement. À la fin, résume les lots validés, partiels et non faits, preuves de tests, mesures matérielles réelles ou NON QUALIFIÉ, lien de déploiement seulement s'il est vérifié.

## Priorité en cas de limite de temps
Livrer P0–P2 réellement jouables, puis P3/P4 ; préférer une tranche testée à des dizaines de modules vides. Les composants futurs non codés restent dans la roadmap. Ne pas modifier les exigences utilisateur ni demander validation pour chaque choix réversible ; documenter les hypothèses. Ne pas publier de secrets, de backend payant ou de licence non autorisée.
