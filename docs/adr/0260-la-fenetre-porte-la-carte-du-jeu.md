# ADR 0260 — La fenêtre porte la carte du jeu, pas le plateau

Date : 2026-12-27. Lot JEUX-4 (docs/188).

## Décision

- Un jeu dit à sa fenêtre où il en est (`context.card` : départ, pause, réussi, perdu). La fenêtre dessine la carte en HTML, avec la règle et les commandes. Sans fenêtre (« Jouer ici » dans la fiche du Lab), le jeu garde sa carte dessinée.
- Les commandes sont des données (`content/mini-game-controls.ts`), une ligne par geste, pour le clavier et pour le doigt.
- Les flèches à l'écran envoient les touches du clavier au plateau : aucun jeu n'a de code tactile à lui.
- Le plateau est dessiné en 1 ou 2 pixels par unité, jamais entre les deux, pour garder des cases nettes.

## Pourquoi

- Écrite dans le plateau, la carte était petite, floue, et sans vrai bouton.
- 27 jeux auraient sinon chacun leur aide, leur pause et leurs boutons.
