# ROBOT-OBJET-2 : R-01 plus grand ou plus petit dans un niveau (2026-12-22)

Demande de greg (2026-12-22) : pouvoir redimensionner le robot dans un niveau, en gardant toujours ses proportions ;
le robot ou sa boîte réagissent pareil.

## Fait
- **Outil Échelle, « s 1.5 », « Place et taille » ou « Taille (%) »** des réglages du robot : de 50 à 200 %, pieds au
  sol, proportions toujours gardées, un geste = un Ctrl+Z. La vue n'est pas refaite.
- **Capsule de départ** : la redimensionner redimensionne R-01, et l'inverse. Une capsule ou une station posée ensuite
  prend la taille de R-01.
- **Vrai en jeu** : corps et passages, hauteur des yeux, lampe, portée des commandes et de la pince, vitesse, appui des
  chenilles, ombre, recul de la caméra. Animer (trajets, portée, regard), l'aide au saut et le contrôle des tuyaux
  suivent aussi.
- **Ne change pas** : la hauteur des marches franchies, la hauteur de saut et la masse poussée.

## Schéma
- Champ facultatif `robotScale` (0,5 à 2). Absent : 1, rien ne change. Ni montée, ni conversion.

## Où tester
- Lab, Construire, Complexe ou une salle vide : cliquer R-01, outil Échelle, puis Tester.

## Coût
- Jeu : +0,4 ko (450,7 ko sans l’écran de démarrage après la fusion de main), cible 450, limite 500. Rien de plus par image.

## Tests
- Complets : typecheck, lint, `npm test` ; suite navigateur complète sur la pull request.
- Nouveaux : `tests/robot-scale.test.ts`, deux tests dans `tests/e2e/robot-objet.spec.ts`.

## Limites
- R-01 se redimensionne seul, pas au milieu d'une sélection de plusieurs objets.
- Les portes, conduits et stations déjà posés gardent leur taille : un grand R-01 peut ne pas y passer, et le Lab ne le
  signale pas encore.
