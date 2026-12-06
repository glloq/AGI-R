# ADR 0094 — Sélection Point / Arête / Face et outils d'arête dans l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/49 § 5.5, 6, 7.3 bis](../49-atelier-meshs.md).

## Contexte

L'atelier ne choisissait que des faces ou des sommets. Les opérations courantes du low-poly (ajouter une boucle pour plier une pièce, couper une face entre deux coins, retirer une arête devenue inutile) demandent des arêtes. La demande : des boutons Point / Arête / Face et les outils utiles de la vue.

## Décision

1. **Une arête est la paire non orientée de ses deux sommets** (`edgeKey`, déjà la clé de l'adjacence et des diagnostics). Pas d'identifiant d'arête stocké : le document ne change pas de format (pas de migration), et une arête choisie disparaît d'elle-même quand la topologie change (la sélection est élaguée).
2. **`MeshSelection.edges` est optionnel**. Les sélections existantes (`{ faces, vertices }`) restent valides. Le choix suit d'un type à l'autre (faces → arêtes → sommets et retour) au lieu d'être perdu.
3. **Les outils d'arête sont purs** (`geometry/edges.ts`) et gardent le mesh fermé. La subdivision insère le nouveau sommet dans *toutes* les faces qui utilisent l'arête. La dissolution retire les extrémités restées alignées : une coupe en boucle puis sa dissolution rendent exactement le mesh d'origine.
4. **Arêtes seulement en Modélisation.** En Peinture et en Configuration, le choix d'arêtes devient les faces qu'elles ferment : la couleur et la protection portent sur des faces ou des sommets.
5. **Préselection** : en mode Arête, l'arête qu'un clic choisirait est éclairée sous le pointeur. C'est une ligne unique, réécrite en place (pas d'allocation par mouvement), et l'image n'est redemandée que si l'arête change.

## Options écartées

- **Stocker des arêtes dans le document** : format modifié, migration, et une donnée redondante avec les faces.
- **Arête sous le pointeur par lancer de rayon sur des lignes** : imprécis (la tolérance des lignes de three.js est en unités du monde). La distance au segment projeté, dans la face touchée, donne une tolérance en pixels (12 px).
- **Dissolution sans retrait des sommets alignés** : des hexagones de sommets alignés, donc des triangles en plus. Le test navigateur a montré le défaut (68 triangles au lieu de 44).

## Conséquences

- Survol en mode Arête : moins de 0,1 ms médiane, 0,2 ms au 95ᵉ centile, 1,1 ms au maximum par mouvement (1024 × 600, SwiftShader, 600 mouvements).
- Prochain ADR libre : 0095.
