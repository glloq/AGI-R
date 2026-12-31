# 244 · L'ombre au sol de ce qui bouge

**Demande** (greg, 2026-12-30) : « dans le cas où on pose un objet déplaçable ou un personnage qui se déplace, il faut gérer l'ombre statique qui ne reste pas au même emplacement ».

## Ce qui n'allait pas

L'ombre douce sous un objet est peinte au sol, dans un seul maillage pour tout le décor. Ce qui bougeait devait en être exclu, sur une liste écrite à la main.

| Cas | Avant |
|---|---|
| Slime, compagnon ou coursier sans trajet, objet monté sur un curseur | l'ombre restait au point de départ |
| Objet glissé dans le Lab, ou déplacé par l'aperçu d'Animer | l'ombre restait à l'ancienne place jusqu'au relâchement |
| Robot sur trajet, objet que R-01 prend, objet animé | aucune ombre au sol, même posé |
| Caisse poussée, ascenseur, porte coulissante | l'ombre suivait déjà |
| Porte sur charnière | l'ombre restait devant l'ouverture |

## La règle

- **Tout ce qui bouge emporte son ombre**, là où il est dessiné, tournée comme lui.
- Elle se pose sur ce qui est dessous : sol, table, rampe, plateforme en marche.
- Elle pâlit quand l'objet monte et disparaît à 1,5 m : drone, objet porté.
- Un objet que la liste ne connaît pas est repéré à son premier mouvement : son ombre quitte alors le décor. Aucun réglage pour l'auteur.

## Code

`rendering/moving-contacts.ts` : un maillage et un appel de dessin pour toutes ces ombres (avant : un par caisse, porte ou ascenseur), même matériau que les ombres du décor. Seuls les coins de ce qui a bougé sont réécrits. `staysPut` (`contact-shadows.ts`) dit ce qui reste en place ; `strayed` (`view.ts`) retient ce qui a été vu ailleurs.

## Limites

- Ce qui est posé sur un meuble mobile (livres d'une étagère) n'a pas d'ombre propre.
- L'ombre légère étirée à l'opposé d'une lampe reste réservée à ce qui ne bouge pas, et à R-01.
- Une plateforme à vérins, qui penche, n'en a pas.
