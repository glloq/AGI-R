# 0041 — Texte des affichages : plusieurs lignes et style (schéma v15)

Date : 2026-12-02. Contexte : [docs/34](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/34-inspecteur-contextuel.md), décision Q3 du concepteur (« enrichir pour adapter »).

## Contexte

Un affichage de type texte ne portait qu'une ligne de 24 caractères. Elle était dessinée en gras, sans empattement, centrée et aussi grande que possible, dans la couleur de l'entité. Ce n'était pas réglable dans l'éditeur du Lab. Les auteurs ont besoin de panneaux, d'étiquettes, de plaques et d'écrans, souvent sur deux ou trois lignes.

## Décision

- **Schéma v15.**
  - `decal.text` admet 4 lignes de 40 caractères.
  - `decal.textStyle` est facultatif, avec des champs fermés : `font` (`sans`, `serif`, `mono`), `bold`, `align`, `size` (0,2–1, part du plus grand texte qui tient) et `background` (couleur `#rrggbb`).
  - Aucun CSS ni nom de police libre ; uniquement des polices système, sans téléchargement.
- **Migration v14 → v15 explicite et neutre** : elle ne change que la version. Un texte sans style est dessiné exactement comme avant, et l'empreinte de rejeu ne change pas.
- **Rendu** : un texte de plusieurs lignes est peint en 512 px au lieu de 256. C'est une texture par affichage, bornée par le nombre d'affichages de la salle, pour qu'un indice textuel reste lisible dans tous les profils.
- **Éditeur** : six styles prêts, puis les réglages fins. Le style par défaut (« Peint ») n'enregistre rien.

## Conséquences

- Les salles v14 et plus anciennes s'ouvrent sans changement. Un document v15 qui utilise plusieurs lignes ou un style ne s'ouvre pas dans une version antérieure du jeu.
- La couleur du texte reste celle de l'entité : il n'y a pas de second champ couleur.
- Pistes à mesurer avant de les proposer : plus de lignes, interlignage réglable, contour des lettres.
