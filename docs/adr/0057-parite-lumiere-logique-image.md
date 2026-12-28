# ADR 0057 — La forme visuelle d'une lampe est dérivée de sa forme logique

Date : 2026-12-03. Statut : **implémenté et testé** ; aspect à valider à l'œil, non qualifié sur matériel. Détail et mesures : [docs/engine/23](../engine/23-parite-lumiere-logique-image.md). Applique la proposition B2 de l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md) (lot LO-2), corrige ses constats H1 et H2.

## Contexte

La logique éclaire un point dans un cône net et jusqu'à la portée. Le moteur de rendu estompe une lampe au bord de son cône et vers le bout de sa portée. Les deux recevaient les mêmes nombres : l'image était noire là où la logique s'arrêtait. Sur des points échantillonnés, 13 à 20 % des points éclairés pour la logique recevaient moins de 15 % de la lumière à l'image.

## Décision

- Les données et la logique ne changent pas : `angle` et `range` restent les valeurs que l'auteur règle et que les capteurs lisent.
- Le moteur de rendu reçoit une **forme visuelle** calculée par `src/content/light-shape.ts` :
  - demi-angle élargi pour qu'il reste exactement la moitié de la lumière au demi-angle logique ;
  - portée divisée par 0,8 : il reste 35 % de la lumière à la portée logique.
- La règle vaut pour les lampes de salle par pixel, les lampes au sommet (ADR 0056) et la lampe du robot. Les projections photo gardent leur bord net.
- Un test de parité (`tests/light-parity.test.ts`), sur le modèle de `optics-parity`, compare l'état logique et la part de lumière gardée par l'image, et épingle les formules du moteur de rendu.

## Écarté

- **Changer la logique** (bord doux, seuil d'éclairement). La logique doit rester géométrique et identique dans tous les profils ; un seuil la rendrait dépendante de l'intensité et du rendu.
- **Réduire la pénombre** jusqu'à un bord net. Les lampes y perdent leur aspect, et le bout de portée reste noir.
- **Faire régler la forme visuelle par l'auteur.** Deux jeux de nombres par lampe, que rien n'empêcherait de diverger.
- **La formule approchée de l'audit** (`angle / (1 − pénombre / 2)`). Elle place le bord logique au milieu de la pénombre en angle, mais le fondu se fait en cosinus : il restait 54 à 66 % de la lumière selon l'angle, au lieu de la moitié.

## Conséquences

- Plus aucun point éclairé pour la logique n'est sombre à l'image (0 % au lieu de 13 à 20 % des points échantillonnés).
- Toutes les salles changent d'aspect : spots environ 19 % plus larges, lampes portant 25 % plus loin ; lampe du robot en pleine lumière dans 15,9° au lieu de 12°.
- Une bande à demi éclairée, sans effet logique, entoure le cône logique.
- Les cartes d'ombre des spots couvrent un champ plus large à taille égale.
- Dans une salle sans plan d'étage, une lampe porte plus loin à travers une cloison.
