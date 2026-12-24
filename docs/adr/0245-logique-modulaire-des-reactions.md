# ADR 0245 — Une logique modulaire dans les réactions, toujours sans formule

Date : 2026-12-24. Statut : accepté. Testé, **non qualifié matériel**. Détail : [docs/173](../173-orchestrer-modulaire.md).

## Décision

1. Les réactions gagnent des valeurs lues (objet, mémoire, statistique, hasard), une opération à deux valeurs par action, des groupes de conditions sur un niveau, des cas et des blocs appelés. Tout reste choisi dans des listes fermées : ni texte de formule, ni code.
2. Un bloc est une réaction sans déclencheur. Il n'a pas de format à part : il s'affiche, se teste et se copie comme les autres.
3. Le hasard est déterministe : il dépend de l'instant et du nombre de tirages, jamais de `Math.random`.
4. Tous les champs sont facultatifs : pas de montée de version du schéma, les niveaux existants se relisent à l'identique.
5. Une seule fonction, `innerLists`, sait quelles actions en contiennent d'autres.

## Pourquoi

Un champ de formule aurait couvert plus de cas, mais il se lit mal, se valide mal et cache la logique. Un second graphe de calcul aurait doublé l'onglet. Des briques qui se combinent gardent une phrase lisible pour chaque réaction.

## Conséquences

L'exécuteur du jeu pèse environ 1,6 ko gz de plus. Un calcul long demande plusieurs actions et une mémoire.

## Retour arrière

Retirer les actions `calc`, `call` et `choose`, les champs `from`, `also` et `until`, et les nouveaux termes. Un niveau qui les utilise serait refusé à la lecture.
