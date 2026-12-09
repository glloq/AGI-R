# ADR 0155 — Visage animé de la console, déterministe et chargé à la demande

Date : 2026-12-09. Statut : accepté (choix A de greg). Lot TF-1 ([docs/69](../69-visage-anime-du-terminal.md)).

## Contexte

Le prototype V9D anime le visage du terminal (transitions, clignement, bouche, séquences) mais tourne sur ses propres minuteurs, le temps réel et `Math.random`, dans un seul fichier de 54 Kio (16 ko gz). Le jeu a 0,9 ko de marge sur son plafond (411 ko) et le Lab rejoue les terminaux dans son simulateur.

## Décision

1. Le **choix du visage** reste `consoleScreen()` (pure, inchangée). Le **mouvement** entre deux visages est une fonction pure des visages montrés et du temps du monde (`FaceMotion`) : pas de minuteur, pas de hasard réel.
2. Chaque visage de `console-faces.ts` a une pose continue (`face-poses.ts`) ; les dessins discrets restent le repli (avant chargement, panneau de la console, listes).
3. Le mouvement fait partie de la signature d'image (`View.consoleKey`) : la clé change au plus 5 fois par seconde (cadence choisie par greg) pendant un mouvement, jamais au repos.
4. Le module (`rendering/console/motion.ts`) est chargé par `import()` au premier écran de console : il n'entre pas dans le poids initial du jeu.

## Conséquences

- Jeu : +0,3 ko initial (410,4 ko mesurés), module à la demande 2,0 ko gz.
- Un visage `blink` n'est plus un visage mais un geste : les yeux se ferment sur l'expression courante.
- Les séquences, nouvelles expressions et réglages de l'atelier Terminal (TF-2) passeront par le schéma, avec migration.
