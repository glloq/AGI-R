# 22/12/2026 — Étude du slime, essai dans le moteur

- Branche d'essai à partir de `feat/slime-monochenille` et de `main` ; pas de fusion prévue en l'état.
- Pour l'auteur : carte « Essai slime », fiche « Slime » (Curieux, Chasseur, vue, vitesse), déclencheurs « voit, perd de vue, touche R-01 ».
- Schéma : champ optionnel `entities[].slime`, déclencheur `slime` ; pas de migration.
- Poids : 446,1 → 452,4 ko gz (chargé au départ dans l'essai ; à la demande avant toute fusion).
- Mesures et limites : docs/147. Complexe n'est pas modifiée.
- Tests : suite Vitest entière lancée une fois (5 025 verts, 2 échecs sur la liste des cartes d'exemple, corrigés puis rejoués seuls) ; pas de suite navigateur, pas de mesure sur le PC cible.
