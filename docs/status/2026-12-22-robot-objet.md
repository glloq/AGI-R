# ROBOT-OBJET-1 : R-01 se choisit, se déplace et se tourne comme un objet (2026-12-22)

Demande de greg (2026-12-22) : dans le Lab, le robot est un objet comme les autres (boîte de sélection,
déplacer, tourner), que l'on clique le robot ou sa boîte ; régler le robot ne lance rien dans la vue.

## Fait
- **Une seule sélection** : cliquer R-01 dans la vue, sa ligne de l'arborescence ou sa capsule de départ donne la
  même boîte, les mêmes poignées et le même inspecteur. Sans capsule, l'éditeur travaille sur une doublure du
  départ (`src/apps/robot-object.ts`) ; avec une capsule, c'est la capsule qui porte R-01.
- **Déplacer, tourner** : glisser, flèches, anneau vertical, touche R, saisie « g x 10 » et « r 30 »,
  « Place et taille ». R-01 suit pendant le geste ; un geste = un Ctrl+Z.
- **Orientation du départ** : champ « Orientation (°) » dans les réglages du robot. Le jeu, l'essai et Animer
  partent dans cette direction.
- **Refusé, avec un message** : copier, supprimer, cacher, verrouiller, coucher et redimensionner R-01.
- **Rien ne se lance** : modes, capacités, batterie, camisole, inactivité et chute s'appliquent dans la vue déjà
  chargée (`edit.robot`), R-01 directement dans sa pose finale. Avant, la vue entière était refaite. L'essai et
  Animer gardent leurs animations.
- Le bouton « Choisir la capsule » disparaît : R-01 et sa capsule ont la même sélection.

## Schéma
- Champ facultatif `spawnHeading` (degrés, 0 = −Z, 90 = −X). Absent : comme avant. Ni montée, ni conversion.

## Où tester
- Lab, Construire, salle vide ou Complexe : cliquer R-01, le glisser, tourner l'anneau, changer son mode.

## Coût
- Jeu : 449,7 ko sans l’écran de démarrage (449,6 sur main), cible 450.

## Tests
- Complets : typecheck, lint, `npm test` ; suite navigateur complète sur la pull request.
- Nouveaux : `tests/robot-object.test.ts`, `tests/e2e/robot-objet.spec.ts`. `robot-inspecteur` suit la sélection
  commune du robot et de sa capsule.

## Limites
- La taille de R-01 ne se règle pas encore : lot suivant (collisions, vitesse, portée et vue doivent suivre).
