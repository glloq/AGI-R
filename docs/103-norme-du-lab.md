# Norme d'usage du Lab

Validée par greg. Tout nouvel atelier, outil ou réglage suit cette fiche. Un écart se justifie dans le compte rendu du lot.

## 1. Placement des contrôles

| Zone | Contient | Ne contient pas |
| --- | --- | --- |
| Barre du haut | Nom du niveau, annuler/refaire, fichiers, Tester, ateliers, réglages | Aucun réglage d'objet |
| Colonne gauche | Ce qu'on ajoute ou cherche : Outils, Catalogue, Arborescence (Animer : Animations ; Orchestrer : Capacités, Logique) | Les réglages de l'objet choisi |
| Barre de la vue | Actions sur la sélection, aides d'affichage, grille et angle | Les sous-outils d'un outil (barre de l'outil) |
| Colonne droite | L'inspecteur de la sélection ; rien de choisi = résumé du niveau | Les aides longues (dans « ? ») |
| Barre d'état | Une phrase sur l'atelier ou le geste en cours | Une 2e aide qui répète celle de l'atelier |

Forme : un bouton dit un verbe et son objet ; « › » mène à un autre atelier, « … » ouvre une
fenêtre ; une fenêtre a la croix en haut à droite et « Fermer » en bas à droite ; 5 choix ou moins =
tuiles, plus = liste ; un nombre = champ + curseur, unité dans le libellé ; une aide = une ligne sous
le titre, le reste en info-bulle ; rien ne déborde en largeur à 1366 px.

## 2. Ordre de l'inspecteur

Chaque bloc est un volet (`details.edit-group`) avec, si utile, le résumé de sa valeur sur la ligne
du titre (`.summary-detail`). Un bloc sans objet pour la sélection est caché. Les volets marqués
`data-remember` sont retenus **par sorte d'objet** (`foldKind`, src/content/inspector-profile.ts :
`mechanism-<type>`, `structure-<sorte>`, `form-<forme>`, `decor`, `imported`, `block`, `level`).

| Ordre | Bloc | Contenu | Par défaut |
| --- | --- | --- | --- |
| 0 | En-tête | Nom ; sorte et « Meshs › », « Remplacer… » sur une ligne ; réglages du plan ou de la forme | Toujours visible |
| 1 | Réglages de l'objet (« Fonctionnement ») | Ce qui fait l'objet : écran, interrupteur, lampe, porte… | Ouvert |
| 1 ter | Porter, traîner, pousser | Ce que R-01 fait de l'objet : fixe, poussé, traîné, porté ; sa masse, sa prise, puis « Réglages de la poussée » repliés (docs/193) | Ouvert, caché si la question ne se pose pas |
| 2 | Contenu | Texte, image, qui s'affiche, score | Ouvert |
| 3 | Liens | Ce qui le commande, ce qu'il commande, ses réactions : une ligne par liaison, en mots, jamais répétée ailleurs ; « Pourquoi ? » (docs/246) | Ouvert |
| 4 | Apparence | Couleur, matériau, finition | Ouvert |
| 4 bis | Particules | Ce qui sort de l'objet, d'où et quand (docs/175) | Caché sans particules, proposé par « Ajouter » |
| 5 | Son | Ce que l'objet joue et quand ; le reste dans Sons (LIENS-26) | Fermé |
| 5 bis | Mouvement en boucle | Animation en boucle avec le niveau | Caché sans mouvement, proposé par « Ajouter » |
| 6 | Lecture (E) | Ce que R-01 lit | Caché sans texte, proposé par « Ajouter » |
| 6 bis | Ajouter | Une ligne de boutons pour ce que l'objet n'a pas encore : particules, mouvement en boucle, texte à lire | Visible s'il en reste |
| 7 | Physique et collisions | Type de mesh, LOD, matière, collisions | Fermé |
| 8 | Place et taille | Position, dimensions | Fermé |
| 9 | Coût | Ce que l'objet coûte au niveau | Une ligne, toujours visible |

Test de garde : tests/e2e/inspecteur-ordre.spec.ts.

## 3. Vocabulaire

| Mot | Sens | Remplace |
| --- | --- | --- |
| Niveau | Le fichier entier | « Salle » quand il s'agit du niveau |
| Pièce | Un espace du niveau | « Salle » dans l'interface (noms propres gardés) |
| Objet | Tout ce qui est posé | « Élément », « entité » |
| Mécanisme | Objet qui a un signal | — |
| Orchestrer | Atelier du câblage et de la logique | « Automatiser », « Automatismes » |
| Liens / Relier | Signaux entre objets | « Câblage » / « Connexions » mélangés |
| Commander | Ce qu'un objet fait faire à un autre par son signal | « Récompense » |
| Mouvement en boucle | Un objet qui tourne, se balance ou clignote avec le niveau | « Ambiance » d'un objet |
| Supprimer / Retirer | Détruire / enlever d'une liste | « Effacer » |
| Humeur | Un état d'un personnage : calme, en colère, phase 2, vaincu | « Mode » d'un personnage |
| Mouvement / Animation | Ce que fait le corps d'un personnage (Personnages, Construire) / une animation du niveau (Animer) | « Animation » dans la fiche d'un personnage |
| Lampe / Lumière | L'objet / la lumière globale ou d'une pièce | « Lumière » pour un objet |
| Réglages du niveau | La fenêtre à onglets | « Réglages niveau… » |
| Physique et collisions | Le bloc 7 | « Config Mesh » |
