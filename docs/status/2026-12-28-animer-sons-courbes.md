# 2026-12-28 · ANIMER-12 · Sons de « Voir tourner » et courbes dessinées

Demande de greg (2026-12-28, point 4) : entendre les sons dans « Voir tourner », et dessiner librement une courbe de mouvement. Détail : [docs/227](../227-sons-et-courbes-dans-animer.md), ADR 0299.

## Ce qui change
- Animer › Cycles › « Voir tourner » s'entend, depuis l'endroit que la vue regarde. Case « Sons » pour couper.
- Une clé › « Arrivée à cette clé » › « Dessinée » : un trait dessine la courbe, un clic ajoute un point, un double-clic le retire.

## Où regarder
- Usine, Animer › Cycles : « Voir tourner », puis rapprocher la vue d'une machine.
- Complexe, Animer : « Bras orange : prendre et ramener », clé de la tourelle à 4,2 s. Il dépasse sa place, y revient, avec un choc. En jeu : la pédale à côté du bras, à l'étage de ZIA.

## Schéma
`ease` accepte une liste de points. Champ élargi, pas de migration.

## Poids et coût
Jeu : 443,8 → 444,2 ko gz (cible 450). Aucun coût par image pour un niveau sans courbe dessinée ; l'écoute du jeu est la même, rangée dans `world-ears.ts`.

## Limites
Voir docs/227 : ni chocs de caisses, ni R-01, ni voix des IA dans « Voir tourner ».

## Tests

- `tsc` et ESLint (`src/` et les fichiers de test ajoutés) : propres.
- Unitaires, suite complète : 7032 passés, 2 ignorés, 1 échec (`doc-reference`, docs/227 n'était pas encore écrit) ; ce fichier passe depuis.
- Navigateur, 52 scénarios voisins (Animer, Usine, gestes, sons) : 51 passés. « Pelure » (`robot-gestures.spec.ts:401`) a échoué une fois avant d'ouvrir Animer : la vue 3D n'était pas là en 5 s, trois tests tournant à la fois. Relancé seul trois fois : passé.
- Non lancé ici : le reste de la suite navigateur (dont sandbox, neural-boot, zia-jeu), laissé à la CI.
