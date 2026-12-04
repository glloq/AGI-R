# ADR 0066 — Charnières horizontales : le quart de tour sur les trois axes (schéma v28)

Date : 2026-12-04. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel. Détail : [docs/engine/28](../engine/28-portes-animees.md). Prolonge l’[ADR 0064](0064-portes-animees.md).

## Contexte

Les vantaux battants de l’ADR 0064 ne tournaient qu’autour d’un axe vertical. Le concepteur demande des ouvrants qui basculent : barrière levante, pont-levis, trappe de sol, imposte qui se relève au-dessus de R-01.

## Décision

1. **`swing.hinge` et `swing.toward` acceptent `±y`** (schéma v28, migration sans changement de contenu). L’axe de rotation est le troisième axe ; le sens se déduit par la règle de la main droite, et reproduit exactement celui de v27 pour les charnières verticales.
2. **Même règle de collision** : ouvert d’un quart de tour, le vantail est encore une boîte alignée (tailles selon les axes des gonds et d’ouverture échangées), deux états du même identifiant. Rien de nouveau dans le monde.
3. **Le dessin compose la rotation** autour de l’axe du monde avec l’orientation propre du modèle (quaternion), au lieu d’ajouter un angle à `rotation.y`.

## Écarté

- **Champ d’axe libre ou angle d’ouverture** : boîte non alignée, hors du moteur (ADR 0064).
- **Trappe qui creuse le sol** : changerait le terrain ; un trou reste du décor construit par l’auteur.

## Conséquences

- Barrières, pont-levis, trappes et couvercles sont des portes ordinaires, commandées par les mêmes blocs.
- Un ouvrant qui se lève vers le plafond doit y tenir : la validation ne connaît pas la hauteur de la salle, le prefab la garantit.
