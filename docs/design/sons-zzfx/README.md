# Compositeur Sons ZzFX : référence d’interface

Maquette validée le 17 décembre 2026. **Cette branche documente la direction UI. Elle n’implémente pas le modal et ne modifie ni le moteur ni le format des niveaux.**

![Modal Sons dans le Lab, avec catalogue, timeline et volet ZzFX](./modal-sons-zzfx.png)

## Disposition

- **En-tête du modal :** nom éditable, Enregistrer, Nouvelle compo, durée réelle totale, volume d’écoute et Fermer. Le volume d’écoute ne change pas le mix sauvegardé. Pas de deuxième rangée « Composition / Cible / Réel ».
- **Catalogue à gauche :** une recherche, les créations de l’auteur dans la même liste que les familles du Lab, préécoute et insertion. Classification détaillée à traiter séparément ; l’import reste possible, ZzFX est prioritaire.
- **Centre :** gros bouton Lecture/Pause dans la barre d’outils, puis ajout de piste, annulation, rognage, fondus, duplication, menu Bloc, grille et zoom. Règle cliquable pour déplacer le départ de lecture ; trait rouge pour la tête de lecture. En tête de piste : nom, menu de piste (dont supprimer), Solo/Muet, puis curseur de gain sur la largeur. L’insertion depuis le catalogue se fait au curseur.
- **Volet ZzFX à droite :** modifier la source sans quitter le montage, écoute isolée et avant/après, enveloppe, cinq réglages simples (hauteur, durée, attaque, bruit, vibration) et paramètres experts dépliables. Par défaut, modifier une copie propre au bloc, pas le son du catalogue. Ce volet ne duplique pas les commandes de montage. Les deux volets latéraux sont redimensionnables et repliables depuis leurs séparateurs ; aucun bouton Fermer dans l’inspecteur. Réutiliser les contrôles de volets du Lab si possible.

## Lire les modifications sans texte dans les blocs

Forme d’onde sur presque toute la hauteur de piste. Aucun nom ni valeur de hauteur imprimés dans les clips. Répétitions sur la même piste ; détail accessible au survol ou au clavier, édition dans le menu Bloc. Les **hachures grises** marquent la portion rognée hors lecture ; les **rampes turquoise** indiquent les fondus sur les portions réellement jouées. Les formes restent distinctes sans dépendre de la couleur. Au besoin, limiter l’extension visuelle de la zone rognée pour ne pas masquer un bloc voisin.

## Périmètre technique pour la suite

1. **Modal d’abord** : réutiliser le compositeur, les données existantes et les gestes déjà supportés (départ, gain, hauteur, répétitions). Garder la préécoute, Solo/Muet, la grille et les formes d’onde dans le Lab ; ne préparer que les sons utiles à la préécoute.
2. **Rognage et fondus ensuite** : pour les sons ZzFX et importés déjà en tampon, lire une portion et programmer le fondu sur le gain existant, sans nouveau fichier ni effet permanent par piste. Valider séparément la reprise en milieu de clip, les clips répétés et la parité Lab/export. Ne pas promettre la même opération sur les anciens sons à oscillateurs ou les composites imbriqués sans étude.
3. **Pas d’étirement à hauteur constante** dans ce lot. Les réglages de caractère modifient une recette ZzFX locale. Contrôler les voix simultanées et le coût réel avant d’étendre le lecteur.

**Scénario de validation :** trouver un relais, le répéter trois fois, placer le moteur, rogner sa fin, l’adoucir, puis écouter à partir du milieu sans toucher au son original du catalogue.
