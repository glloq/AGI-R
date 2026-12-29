# 228 · Le bruit d'un objet poussé suit le sol

Demande de greg (2026-12-28) : une caisse poussée change de bruit selon le sol. Lot POUSSEE-SON.

## Avant

Pousser une caisse en roulant ne faisait aucun bruit propre : on n'entendait que R-01. Seule la poussée d'un coup (E) jouait un choc, le même partout.

## Ce qui s'entend

- Un frottement continu quand R-01 **pousse** ou **traîne** un objet, et quand l'objet **glisse** encore après.
- Un son par famille de sol, les sept du roulement ([docs/89](89-audio-v2.md), A9) : béton, métal, grille, carrelage, bois, moquette, caoutchouc.
- Il suit la vitesse de l'objet. Un objet qui glisse seul s'entend selon sa distance, et pas à travers un mur.
- Le sol est celui qui est **sous le centre de l'objet**, zones de sol (tapis, tôle) comprises. Le roulement de R-01 tient compte des mêmes zones, ce qu'il ne faisait pas.
- Volontairement sourd et bas : filtres sous 1 kHz, volume réglé à peu près au niveau des moteurs de R-01.

## Réglage

**Sons › Robot › Objet poussé ou traîné selon le sol** : une ligne par sol, avec Écouter, tout son en boucle de la bibliothèque, « Aucun son » et « Son d'origine ». La poussée d'un coup garde sa ligne, « Objet poussé d'un coup (E) ».

## Code

| Fichier | Rôle |
|---|---|
| `audio/scrape.ts` | les sept recettes, le volume selon la vitesse |
| `audio/sound-player.ts` (`scrape`) | une seule voix, créée à la première poussée |
| `runtime/world.ts` (`rubbing`), `runtime/push-blocks.ts` (`footing`, `gliding`) | l'objet qui frotte, sa vitesse, son sol |
| `content/floor-cover.ts` | la zone de sol posée à un endroit |

Champ facultatif `settings.materialSounds[famille].push` : un son du niveau ou `silent`. Pas de changement de version.

## Limites

- Un seul objet s'entend à la fois : celui que R-01 pousse, sinon le plus rapide de ceux qui glissent.
- La matière de l'objet s'entend aussi depuis MATIERES-1 ([docs/237](237-sons-de-r-01.md)), qui a refait les sept frottements.
- Les tapis, grilles et plaques du Catalogue comptent comme sol depuis [docs/237](237-sons-de-r-01.md) ; une flaque ou des papiers, non.
