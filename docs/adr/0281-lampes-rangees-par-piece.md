# ADR 0281 : les lampes sans ombre dans une table rangée par pièce

Date : 2026-12-28. Statut : accepté. Complète l'[ADR 0056](0056-lampes-fixes-au-sommet.md) et l'[ADR 0242](0242-lampes-de-piece-douces.md) ; voir [docs/209](../209-lampes-sans-limite.md).

## Contexte
Les lampes calculées aux sommets tenaient dans des tableaux d'uniformes de 16 places, parcourus en entier par chaque sommet. Un niveau de plus de 16 lampes en laissait de noires.

## Décision
- Une texture de nombres (`agiFixedLamps`, quatre texels par ligne) porte toutes les lampes allumées, rangées par pièce, et l'index « première lampe, nombre » de chaque pièce. Le shader de sommet lit l'index de sa pièce, puis ses seules lampes.
- Les lampes hors de toute pièce viennent en tête et éclairent partout, comme avant ; un sommet hors de toute pièce (ou un niveau sans plan) lit toutes les lampes.
- La table double de taille quand il le faut, sans recompiler de shader.

## Écarté
- **Choisir les 16 lampes utiles à R-01** (sa pièce et celles qu'il voit) : il faut calculer ce qui se voit à travers les portes, et une longue enfilade dépasse encore 16 ; une lampe s'éteindrait alors sous les yeux du joueur.
- **Agrandir les tableaux** : chaque sommet paierait toutes les lampes du niveau, et WebGL 2 ne garantit que 256 vecteurs d'uniformes au shader de sommet.

## Conséquences
- Une lecture de texture de plus par lampe au sommet, contre beaucoup moins de lampes parcourues ; une unité de texture de plus par matériau éclairé.
- Un niveau **sans plan 2D** n'a pas de pièces : chaque sommet y parcourt toutes ses lampes.
