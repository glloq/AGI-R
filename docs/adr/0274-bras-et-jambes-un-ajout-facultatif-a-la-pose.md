# ADR 0274 — Bras et jambes d'un geste : un ajout facultatif à la pose de R-01

Date : 2026-12-27. Lot GESTES-2 (docs/202).

## Décision

- Les bras et les jambes sont des canaux de clé comme les autres, en écarts depuis le repos, avec des mots d'auteur (lever, écarter, plier) et non les charnières du modèle.
- La pose les porte dans deux champs facultatifs, `arms` et `legs`. Leur présence, même à zéro, demande les bras sortis pour toute la durée du geste.
- Le modèle les ajoute au dessin, par-dessus sa propre pose : la prise d'objets et la vie au repos ne les voient pas.
- Une main prise, la camisole et le tank compact passent avant le geste.
- La jambe d'un geste a son propre calcul, genou toujours devant.

## Pourquoi

- Un geste écrit une fois se joue dans deux formes dont les bras n'ont pas le même repos.
- Un geste sans bras ni jambes ne coûte rien de plus.
- Le calcul des marches choisit la jambe la plus proche de l'image d'avant : dans un geste il sautait d'une solution à l'autre.

## Limites

- Dans une forme qui ne peut pas aller jusqu'à la valeur demandée, l'articulation s'arrête à sa butée.
