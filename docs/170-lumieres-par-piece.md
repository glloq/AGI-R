# 170 — Lumières par pièce : une seule loi, sans halo (LUMIERE-3)

Demande de greg (2026-12-23) : « refaire une passe sur les lumières par pièces et chercher à harmoniser tout ça et rendre les halos moins visibles (tout en réduisant le calcul pour optimiser sans descendre la qualité) ». Décision : [ADR 0242](adr/0242-lampes-de-piece-douces.md).

## 1. Ce qu'on voyait

Constaté en images sur l'Usine complète et Complexe, profil Normal :

- **des anneaux** sur les murs clairs près de chaque lampe : les aplats BD découpent la lumière en paliers, et chaque palier dessine un cercle sur une grande face unie ;
- **un disque blanc** au plafond et sur le mur voisin : la lampe était un point, sa lumière montait sans limite tout près ;
- **deux rendus différents dans une même pièce** : les cinq premières lampes par pixel, les suivantes aux sommets, avec échange quand R-01 bouge ;
- **des lampes éteintes** : sur 34 lampes de l'Usine, 22 n'éclairaient rien faute de place ;
- **une halle sans lumière au sol** : une portée de 3 m sous des lampes accrochées plus haut.

## 2. Ce qui change

- Toute lampe ponctuelle suit `lampFalloff` (`src/content/light-shape.ts`) : un cœur doux au lieu d'un point, une fin progressive. La portée logique garde un tiers de la fenêtre : capteurs et énigmes ne changent pas.
- Une lampe de plafond envoie 30 % de sa lumière au-dessus d'elle.
- Une lampe du plan 2D atteint le sol quelle que soit la hauteur de sa pièce, avec une force proportionnée.
- Sans ombre, une lampe de pièce est calculée aux sommets dans tous les profils (16 à la fois alors, sans limite depuis [docs/209](209-lampes-sans-limite.md)). Les lampes à ombre et les spots restent par pixel.
- Murs, sols et plafonds n'ont plus d'aplats ; les objets et R-01 les gardent, le contour noir aussi.

## 3. Mesures

Lumière moyenne calculée sur les faces d'une pièce, avant réglage final du gain : murs et sols d'abord 20 à 90 % plus clairs avec un gain égal à mi-hauteur ; le gain retenu (égal à 80 % de la portée) le ramène d'environ un cinquième. Les images avant/après ont la même clarté d'ensemble.

Images par seconde, rendu logiciel, Normal, 1000 × 620, R-01 qui tourne, passes alternées :

| Scène | Avant | Après |
|---|---|---|
| Usine, salle de réunion | 6,8 et 7,6 | 9,9 et 10,2 |
| Complexe, accueil | 1,7 et 1,6 | 4,6 et 3,0 |

**Non qualifié matériel.** Le rapport sur une vraie carte graphique sera différent.

## 4. Limites

- Les petits reflets des lampes sans ombre sur les sols brillants ne sont plus calculés ; ceux de l'environnement restent.
- La vue d'édition garde ses lampes par pixel (décor non découpé), avec la même loi mais seulement cinq à la fois.
- ~~Au-delà de 16 lampes, les plus proches de R-01 gagnent.~~ Plus de limite depuis [docs/209](209-lampes-sans-limite.md).
