# INSPECTEUR-4 : Construire allégé (2026-12-22)

Premier lot des audits d'usage continus (docs/139, qui liste chaque constat et sa correction).

## Fait
- Inspecteur : volets repliés selon l'objet (`foldedAtFirst`, inspector-profile.ts), coût sur une ligne (`ElementCost.short`), titres et aides répétés retirés, cases et champs remis en forme, compte des liens.
- Plateforme : modèles de rambarde offerts seulement avec une rambarde.
- Arborescence : noms lisibles, outils sur une ligne. Barre de la vue 3D entière à 1366 px.
- Code du Lab seulement, aucun changement de schéma ni du jeu.

## Mesures
227 lignes de l'arborescence de Complexe à 1366 × 768 : hauteur moyenne de l'inspecteur 1 235 → 919 px.

## Tests
- Typecheck, lint, tests unitaires entiers ; `tests/inspector-folds.test.ts` ajouté.
- Navigateur, ciblés en local : inspecteur, plateformes, arborescence, plan, moniteur de ressources, mini-jeux ; « Construire allégé » ajouté à `inspecteur-ordre.spec.ts`. Suite complète : CI de la PR.

## Limites
Les volets que l'auteur a déjà ouverts ou fermés gardent son choix : un ancien réglage retenu passe avant le nouveau départ.
