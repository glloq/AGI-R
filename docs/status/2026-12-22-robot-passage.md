# ROBOT-OBJET-3 : passages trop petits pour la taille de R-01 (2026-12-22)

Suite de ROBOT-OBJET-2 : quand la taille donnée à R-01 l'empêche de passer quelque part, le Lab le dit.

## Fait
- **« À vérifier »** (inspecteur sans rien de choisi, réglages du niveau, Orchestrer) : une ligne par passage trop
  petit, avec son nom et la taille maximale (« R-01 à 200 % ne passe pas par le conduit « c » : 114 % au plus »).
  « Choisir » sélectionne le passage. Les plus étroits d'abord ; au-delà de 6, les autres sont comptés sur une ligne.
- **Passages lus** : portes et passages, conduits, escaliers et cages, ascenseurs, trappes du plan.
- **Une seule règle** : `src/content/robot-passage.ts`, à réutiliser par tout ce qui demande si R-01 passe.
  R-01 y est pris replié, ou debout sur des marches humaines quand le niveau permet l'humanoïde ; 2 cm d'air.

## Quand
- Seulement si le niveau change la taille de R-01 (`robotScale`) : à 100 %, rien de nouveau n'est signalé.
- Calculé une fois par version du niveau, avec le reste de la liste. Rien n'est ajouté au jeu, ni au schéma.

## Tests
- Complets : typecheck, lint, `npm test` ; suite navigateur complète sur la pull request.
- `tests/robot-passage.test.ts` : R-01 roule dans le moteur à la taille annoncée (il passe) puis 10 points au-dessus
  (il ne passe pas), pour neuf passages ; textes et objet choisi. Un test dans `tests/e2e/robot-objet.spec.ts`.

## Limites
- Seuls les passages du plan sont lus : pas l'espace entre deux meubles, ni une porte posée à la main.
- Une ouverture traversée par un conduit est comptée avec ce conduit.
