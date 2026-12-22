# CHARGEMENT-LAB : une petite fenêtre à la place des écrans de chargement du Lab (2026-12-22)

docs/154, ADR 0226. Fenêtre au cube AGI-R / LAB pour l'ouverture, les changements de niveau, « Tester », « Éditer » et les ateliers lents ; Neural Boot et carte V5 retirés du Lab, gardés dans le jeu.

## Tests
- Typecheck, lint, tests unitaires entiers. Navigateur : chargement, Neural Boot, réglages du niveau, barre des ateliers, version publiée, entrée du jeu. Suite complète jouée par la CI de la PR.

## Mesures
- Rendu logiciel seulement (tableau de docs/154) ; pas de mesure sur le PC de greg.
- Jeu : aucun module ajouté, une fonction de moins au Neural Boot.

## Limites
- « Tester » construit toujours une nouvelle vue (le contexte WebGL et les programmes compilés sont gardés).
- Une fenêtre modale ouverte passe au-dessus de la fenêtre de chargement.
