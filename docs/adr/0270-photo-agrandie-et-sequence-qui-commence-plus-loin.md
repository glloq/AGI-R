# ADR 0270 : photo agrandie sans projecteur, séquence qui commence plus loin

Date : 2026-12-26. Lot NIVEAU-2 (docs/198).

## Décision

- Quand le projecteur est coupé par le niveau, la vignette de la dernière photo l'agrandit à l'écran. Quand il existe, elle garde son rôle : choisir la photo projetée.
- `grid.from` (1 à 20) est la longueur de la première séquence. Champ facultatif : sans montée de schéma ; absent, le jeu commence à 1 comme avant.
- Un mini-jeu peut exister sur d'autres générations de borne que la sienne (`also`) ; Séquence est aussi proposé en G0.
- Le modèle « porte blindée » accepte le mécanisme de sortie.

## Pourquoi

- Le niveau 02 donne un appareil photo sans projecteur : la photo doit servir d'aide-mémoire, et une vignette de 110 pixels est illisible.
- greg demande 3, 4 puis 5 signaux : commencer à 1 aurait doublé la durée de l'exercice.
