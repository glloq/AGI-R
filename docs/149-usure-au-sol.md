# 149 — Usure au sol

Demande de greg (2026-12-22) : des traces d'usure sur le sol, tracées comme les marquages ; un style humain (une zone grise d'environ 60 cm, une autre plus fine) et un style robot à chenilles (deux chemins, usure et taches). Décision : ADR 0221.

## Pour l'auteur
Outils › Marquage au sol › **Usure au sol** : trois modèles, puis un clic par point, comme une ligne peinte (« Éviter », « Relier », points déplacés, annulation).

| Modèle | Style | Largeur | Autres largeurs |
|---|---|---|---|
| Passage usé | `steps` | 60 cm | 15, 25, 40, 90 cm |
| Passage étroit | `steps` | 25 cm | les mêmes |
| Chenilles | `tracks` | 34 cm (R-01, d'un bord à l'autre) | 25, 50, 80 cm |

Un réglage remplace la couleur et les flèches : la force, légère, moyenne ou forte.

## Dans le niveau
Une usure est un tracé `floor-line` : `style` vaut `steps` ou `tracks`, `width` va jusqu'à 1,2 m (20 cm pour une ligne peinte), `strength` (0,1 à 1) est facultatif et vaut 0,7. Pas de montée de version ni de migration.

## Rendu
- `rendering/floor-wear.ts` : coins arrondis (personne ne marche à angle droit), bande découpée tous les 60 cm environ dont l'intensité varie, bouts qui s'effacent. Un passage humain ondule un peu, une chenille non.
- `rendering/floor-line-mesh.ts` : la bande suit les rampes, les marches basses et les trappes comme une ligne. Rien sur la contremarche.
- Une image de 512 × 256, dessinée une fois par le moteur, ne contient qu'une opacité : du noir qui assombrit le sol éclairé. L'usure prend donc la teinte de tout sol, ne brille jamais dans le noir et salit aussi les lignes peintes qu'elle croise.

## Limites
- L'usure ne fait qu'assombrir : sur un sol presque noir, elle se voit peu.
- Elle se pose sur le sol du rez-de-chaussée, comme toutes les lignes au sol.
- C'est un décor posé par l'auteur : R-01 ne laisse pas de trace en roulant.
