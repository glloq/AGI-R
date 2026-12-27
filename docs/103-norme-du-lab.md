# Norme d'usage du Lab (passe de finalisation)

Date : 2026-12-18. Statut : norme validée par greg (réponse 1100 : ordre 0-8 de l'inspecteur pour
tous les objets). Premier lot livré : INSPECTEUR-1 (docs/status/2026-12-18-inspecteur-1.md).
Audit complet et lots : document « Passe de finalisation du Lab AGI-R » (fil du même nom).

Tout nouvel atelier, outil ou réglage suit cette fiche. Un écart se justifie dans son compte rendu.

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
| 0 | En-tête | Nom, sorte, « Ouvrir dans Meshs › », réglages du plan ou de la forme, coût | Toujours visible |
| 1 | Réglages de l'objet (« Fonctionnement ») | Ce qui fait l'objet : écran, interrupteur, lampe, porte… | Ouvert |
| 1 ter | Porter, traîner, pousser | Ce que R-01 fait de l'objet : fixe, poussé, traîné, porté ; sa masse, sa prise (docs/193) | Ouvert, caché si la question ne se pose pas |
| 2 | Contenu | Texte, image, qui s'affiche, score | Ouvert (dans « Fonctionnement » jusqu'à INSPECTEUR-2) |
| 3 | Liens | Connexions, récompense, « Pourquoi ? » | Ouvert (dans « Fonctionnement » jusqu'à INSPECTEUR-2) |
| 4 | Apparence | Couleur, matériau, finition | Ouvert |
| 4 bis | Particules | Ce qui sort de l'objet, d'où et quand (docs/175) | Ouvert seulement si l'auteur en a mis |
| 5 | Son | Ce que l'objet joue et quand ; le reste dans Sons (LIENS-26) | Fermé |
| 5 bis | Ambiance | Animation en boucle avec le niveau | Ouvert seulement si l'objet en a une |
| 6 | Lecture (E) | Ce que R-01 lit | Ouvert seulement si l'objet se lit |
| 7 | Physique et collisions | Type de mesh, LOD, matière, collisions | Fermé |
| 8 | Place et taille | Position, dimensions | Fermé |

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
| Supprimer / Retirer | Détruire / enlever d'une liste | « Effacer » |
| Lampe / Lumière | L'objet / la lumière globale ou d'une pièce | « Lumière » pour un objet |
| Réglages du niveau | La fenêtre à onglets | « Réglages niveau… » |
| Physique et collisions | Le bloc 7 | « Config Mesh » (fait en INSPECTEUR-1) |

## 4. Lots

FINAL-0 (fait), INSPECTEUR-1 (fait), TEXTES-1 (8), INSPECTEUR-2 (8), INSPECTEUR-3 (7),
CONSTRUIRE-4 (6, dont un seul outil escaliers/ascenseurs), ORCHESTRER-1 (6), ANIMER-1 (5),
REGLAGES-1 (5), MESHS-2 (4), SONS-5 (4), ZIA-FIN (4), JEU-1 (3).
