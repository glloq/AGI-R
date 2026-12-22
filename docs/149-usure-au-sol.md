# 149 — Usure au sol

Demande de greg (2026-12-22) : des traces d'usure sur le sol, tracées comme les marquages ; un style humain (une zone grise d'environ 60 cm, une autre plus fine) et un style robot à chenilles (deux chemins, usure et taches). Décision : ADR 0221.

## Pour l'auteur
Outils › Marquage au sol › **Usure au sol** : trois modèles, puis un clic par point, comme une ligne peinte (« Éviter », « Relier », points déplacés, annulation).

| Modèle | Style | Largeur | Autres largeurs |
|---|---|---|---|
| Passage usé | `steps` | 60 cm | 15, 25, 40, 90 cm |
| Passage étroit | `steps` | 25 cm | les mêmes |
| Chenilles | `tracks` | 34 cm (R-01, d'un bord à l'autre) | 25, 50, 80 cm |

À la place des couleurs peintes et des flèches :
- la force (légère, moyenne, forte) et la couleur : gris (le sol, en plus sombre), terre, rouille, poussière claire, sol poli, ou une autre par le sélecteur du Lab. Une couleur claire se voit sur un sol sombre ;
- **Réglages fins**, repliés : largeur de 10 cm à 1,2 m, arrondi des angles de 0 (vifs) à 2 m, transparence, retour aux réglages du modèle.

Chaque style garde ses réglages : passer aux chenilles puis revenir au passage rend ceux du passage.

## Jonctions
Un point tracé près d'une autre usure s'y pose (carré vert) : sur son bout à moins de 20 cm, sinon sur son milieu. Le bout posé sur une autre usure ne s'efface pas avant elle, il s'y fond. Là où plusieurs usures se croisent, le sol n'est noirci qu'une fois : la plus foncée des trois l'emporte. Déplacer une usure ne déplace pas celles qui la rejoignent.

### Aiguillages des chenilles
Des chenilles qui arrivent sur d'autres chenilles y tournent en arc, comme un aiguillage, puis les suivent sur 30 cm (greg, 2026-12-22) :
- en biais (45°) : un arc, du côté où la branche penche ;
- à peu près d'équerre (70° à 110°) : un arc de chaque côté, si l'autre trace continue des deux côtés ;
- bout à bout en coin : un seul arc, la première trace s'arrête où il la rejoint.

La taille de l'arc suit « Arrondi des angles » (1,8 fois l'arrondi, environ 60 cm par défaut) et se réduit si la branche ou l'autre trace est plus courte. À 0, la branche entre tout droit. Sur un passage usé, les chenilles s'y fondent droit, comme avant.

## Dans le niveau
Une usure est un tracé `floor-line` : `style` vaut `steps` ou `tracks`, `width` va jusqu'à 1,2 m (20 cm pour une ligne peinte), `strength` (0,1 à 1) est facultatif et vaut 0,7 ; `tint` (couleur) et `bend` (arrondi, en mètres, à peu près la largeur par défaut) aussi. Pas de montée de version ni de migration.

## Rendu
- `rendering/floor-wear.ts` : coins arrondis (personne ne marche à angle droit), bande découpée tous les 60 cm environ dont l'intensité varie, bouts qui s'effacent. Un passage humain ondule un peu, une chenille non.
- `rendering/floor-wear-joints.ts` : ce que devient chaque bout posé sur une autre usure. Le deuxième arc d'une branche d'équerre est une bande de plus de la même usure, dont les barres suivent celles de la première.
- `rendering/floor-line-mesh.ts` : la bande suit les rampes, les marches basses et les trappes comme une ligne. Rien sur la contremarche.
- `rendering/floor-wear-cells.ts` : le sol usé est découpé en morceaux qui ne se recouvrent jamais ; chacun connaît les usures posées sur lui (trois au plus) et le shader garde la plus foncée.
- Une image de 512 × 256, dessinée une fois par le moteur, ne contient qu'une opacité : du noir qui assombrit le sol éclairé. L'usure prend donc la teinte de tout sol, ne brille jamais dans le noir et salit aussi les lignes peintes qu'elle croise. Dès qu'une usure du niveau a une couleur, le même maillage est éclairé comme le sol (matériau Lambert).

## Limites
- Sans couleur, l'usure ne fait qu'assombrir : sur un sol presque noir, choisir une couleur claire.
- Au-delà de trois usures au même endroit, les trois plus foncées comptent.
- Elle se pose sur le sol du rez-de-chaussée, comme toutes les lignes au sol.
- C'est un décor posé par l'auteur : R-01 ne laisse pas de trace en roulant.
