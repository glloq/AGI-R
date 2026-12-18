# Ateliers qui plantent après une publication : les fichiers d'avant restent en ligne (2026-12-17)

**Signalé par greg (Firefox, 23 h 11)** : le Lab plante à l'ouverture de l'onglet ZIA, et les
onglets autres que Construire ne s'ouvrent pas ; il a fallu cliquer d'autres onglets d'abord.

## Cause

La même que [2026-12-17-ateliers-bloques](2026-12-17-ateliers-bloques.md) : le site est republié
très souvent (chaque build de branche republie tout le site, cinq fois entre 21 h 50 et 23 h 11 ce
soir-là) et chaque publication retirait les fichiers du build précédent. Un Lab ouvert avant une
fusion sur main ne trouve plus les ateliers qu'il n'a pas encore ouverts. La PR 247 n'affichait qu'un
avis « Recharger » ; un changement dans un seul atelier renomme pourtant plus de la moitié des
fichiers du build (171 sur 313 mesurés), donc presque tous les ateliers tombent.

Reproduit en local (build A ouvert, build B publié à la place) : Animer, ZIA et Meshs échouent
(404), l'avis s'affiche. Aucune erreur JS sur une page chargée à neuf (ZIA en premier, Lab vide et
Complexe, Chromium).

## Correction

`tools/apercus.mjs` (assemblage du site) : les fichiers `assets/` des 4 builds précédents de main
(2 pour un aperçu de branche), un par commit et de moins de 3 jours, restent publiés à côté des
nouveaux, sans jamais les remplacer. Une page ouverte sur une version précédente charge donc encore
ses propres ateliers ; l'avis « Recharger » reste pour un onglet plus vieux que ça.
Vérifié en local : build A ouvert, build B publié avec les fichiers de A gardés → ZIA, Animer et
Meshs s'ouvrent, pas d'avis. Test : `tests/apercus.test.ts`. Rien dans le jeu ni le Lab, poids inchangé.

## À tester en direct

Garder le Lab ouvert pendant une fusion sur main, puis ouvrir ZIA (ou un autre atelier pas encore
ouvert) : il s'ouvre normalement. Effet seulement après la prochaine publication (la première
garde les fichiers des builds déjà dans la liste des artefacts).
