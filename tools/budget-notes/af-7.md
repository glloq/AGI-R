# AF-7 : bibliothèque de symboles (docs/77)

- **Quoi** : douze pictogrammes vectoriels de plus pour les affichages (sortie, toilettes, information, danger, sens interdit, interdit, premiers secours, incendie, flèche vers le haut, escalier, ascenseur, accueil), et la plaque de couleur derrière un symbole. Les dessins sont de courtes fonctions de canvas dans `rendering/surfaces/marking.ts`.
- **Combien** : +0,7 ko de JavaScript initial par rapport à main mesuré en local (408,6 → 409,3 ko). La CI compte +1,9 ko parce que sa référence de main (ff4389c) date d'avant AF-6 (PR 123, +0,8 ko) et d'avant HJ-5. Mesure de la branche en CI : 409,7 ko.
- **Pourquoi pas à la demande** : un panneau fixe se peint dans l'atlas des affiches au chargement de la salle, dans le même lot que les affiches. Charger ces dessins à part retarderait les panneaux et ajouterait un module et une requête pour moins d'un kilo-octet.
