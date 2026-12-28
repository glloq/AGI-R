# 2026-12-28 · OBJETS-NIVEAUX-1 · Bas de mur, retraits et remplacements

Choix de greg du 2026-12-28 sur les objets assemblés à la main (docs/206). Branche `claude/project-thread-zf3u7g`.

## Ce qui change dans le Lab

- **Bas de mur** (outil Pièces et inspecteur d'une pièce) : une matière sur le bas des murs, mur par mur, avec sa hauteur (20 cm à 4 m), sa couleur et un filet. Il se coupe tout seul aux portes, conduits et cloisons, et n'arrête pas R-01.
- **Plateformes** : liaison « Mât central » et hauteur jusqu'à 8 m.
- **Étagère réglable** : « Libre en bas » (la première tablette monte), et la garniture « Capsules ».
- **Affiches** : cadre « Doré ».

## Ce qui change dans les niveaux

- Niveau 1 : 100 objets de moins. Portes de décor en portes condamnées de l'outil Portes, rayonnages en étagères réglables, kakemonos, bannières suspendues, tables réglables et chevalets, tour sur pieds. Partis : cartons ouverts, portique d'orientation, tableau de marque, socles, mobile, poutres, canons (les confettis restent).
- Niveau 2 : même travail ; partis : tribune et tableau des scores.
- Les pièces du test 1 attendent sur une étagère murale, hors de portée, au lieu d'une caisse cachée au plafond.
- Les boîtes peintes ne sont plus vertes et écaillées.

## Schéma

`rooms[].wallBases`, champ facultatif ; pas de changement de version. Une boîte de structure « mur » non solide peut avoir plusieurs morceaux.

## Où regarder

Complexe, étage de ZIA : murs ouest et nord.

## Tests

`wall-bases`, `floor-plan-skirting`, `niveau-1*`, `niveau-2` (parties rejouées), `complexe-murets`, `platform*`, puis la suite complète sur la PR.
