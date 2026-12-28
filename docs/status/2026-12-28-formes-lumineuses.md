# 2026-12-28 · FORMES-LUMINEUSES · Cercle, contour de porte, tour de pièce (question 3194)

Branche `claude/project-thread-zf3u7g`, docs/206.

## Ce qui change dans le Lab

Outil Lampes, « Tracés lumineux » : trois formes posées d'un clic, montrées sous le pointeur. Le cercle se règle par son diamètre, le tour de pièce par sa hauteur et les murs qu'il suit (des murs voisins, en une seule ligne). Le contour de porte se place du côté cliqué. Le tour passe au-dessus des portes. Contour et tour suivent la porte et la pièce quand le plan change. Un point déplacé à la main en fait une ligne ordinaire. Comme les bandeaux, ces formes brillent sans éclairer.

## Ce qui change dans les niveaux

Niveau 1 : contour de la sortie basse, lueurs du test 3, anneau de l'estrade. Niveau 2 : porte et plafond du sas, verres des lunettes, objectif, veilleuses de la réserve, or des résultats. Les dessins (pont des lunettes, appareil photo) restent à la main. Complexe : la porte rouge, le local perché et le grand hall en montrent une chacun.

## Schéma

`routes[].shape` d'une ligne lumineuse, champ facultatif ; pas de changement de version. Le jeu ne lit que les points.

## Code

`light-shapes.ts` (calcul, `withLightShapes` à chaque changement), `tube-tool.ts` (pose et réglages).

## Tests

`light-shapes`, `niveau-1`, `niveau-2`, e2e `formes-lumineuses`.
