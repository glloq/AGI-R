# ADR 0111 — Tester depuis le départ supposé : R‑01 posé par la session avant l'instantané initial

Date : 2026-12-07. Statut : accepté. Documents : docs/39 § 10.3. Suite de l'ADR 0110 (départ supposé).

## Contexte

Le départ supposé (ADR 0110) rend justes le trajet dessiné et le diagnostic d'une animation lancée par un signal, mais « Tester » partait toujours du départ de la salle : pour voir le vrai trajet, l'auteur devait d'abord conduire R‑01 jusqu'au bouton. Modifier le `spawn` de la salle testée aurait fait repartir « Recommencer » de là et aurait mélangé une donnée du niveau avec un réglage de test.

## Décision

1. **Une capacité générique du monde**, `World.placeRobot(x, z, heading)` : pose R‑01 (hauteur du départ, cap ramené dans ±π) tant que le temps n'a pas tourné ; refusé ensuite ou pour une valeur non numérique. Aucune salle n'y est nommée.
2. **Appliquée par la session à sa création** (option `start` de `startSession`), avant tout ce qui lit la position de R‑01 et avant l'instantané initial du journal de rejeu : le test reste rejouable tel quel.
3. **Le Lab relance** (`rebuild(room, false, start)`) avec la même salle ; « Recommencer » ne passe pas `start` et repart du départ de la salle.
4. **L'enregistrement suit les relances** : il écoute la session courante et oublie les actions sur place d'avant la relance (corrige une perte : après « Recommencer », les actions n'étaient plus entendues).

## Conséquences

- Le jeu n'appelle jamais `placeRobot` ; le Player n'a pas d'option `start`.
- Un départ posé dans un solide n'est pas refusé par le monde (il le traite comme un départ de salle mal placé) ; l'atelier le dit avant (`start-inside`, avec « Devant l'objet »).
- Coût : nul par image ; la relance coûte une reconstruction de session, comme « Recommencer ».
