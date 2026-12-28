# 0040 — Inspecteur contextuel : squelette unique, connexions de l’objet, application immédiate

Date : 2026-12-02. Conception et audit : [docs/34](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/34-inspecteur-contextuel.md).

## Contexte

L’inspecteur de l’éditeur du Lab réunissait trois couches (`sandbox-editor.ts`, `entity-fields.ts`, `object-panel.ts`) qui écrivaient dans le même panneau. Un relevé de 44 objets dans le build a montré les problèmes suivants :
- les signaux de toute la salle étaient affichés quel que soit l’objet choisi ;
- un marquage était réglé deux fois (« Marquage peint » et « Affichage ») ;
- une fiche de lecture vide et des messages de refus s’affichaient partout ;
- l’application était tantôt immédiate, tantôt réservée à un bouton « Appliquer ». Dans ce second cas, une saisie était perdue sans avertissement au changement de sélection ;
- un interrupteur occupait 1,5 écran pour une seule case.

Le concepteur a demandé que l’inspecteur ne montre que l’apparence (texture simple ou placée, textes et images) et la mécanique de jeu, adaptée au type d’objet, sans perdre aucune capacité d’édition.

## Décision

- **Un squelette unique**, dans cet ordre : Nom et type en clair, Apparence, Fonctionnement (ex-« Interactions »), Lecture (E), Place et taille. Une section sans rien pour l’objet n’est pas affichée. Lecture, Place et taille et Finition sont repliées. L’état replié ou ouvert de certaines sections est retenu par le navigateur (`localStorage`, facultatif).
- **Les connexions de l’objet seulement**, par le nom des objets (`content/connections.ts`, pur). La liste de toutes les liaisons n’apparaît que sans sélection, repliée (« Câblage de la salle »).
- **Un seul éditeur d’affichage**. Le contenu (texte, symbole, image, œuvre, document) relève de l’apparence ; la visibilité et l’indice nécessaire relèvent du fonctionnement. Le panneau garde les champs du mécanisme qu’il ne montre pas.
- **Application immédiate partout** : au changement, ou en quittant un champ de texte. Une étape d’annulation par changement, validée par le schéma. Il n’y a plus de bouton « Appliquer ».
- **Aide en info-bulle** : les raisons d’une absence (pas de matériau sur un modèle du kit) et les explications longues passent en info-bulle.
- `content/inspector-profile.ts` donne en plus le type en clair (`entityKind`), l’accès à la lecture (`reading`) et l’éligibilité à la pince (`grabEligible`).

## Conséquences

- Aucun changement de schéma, de runtime ni de rendu : seul le DOM de l’inspecteur change. Le module d’édition chargé à « Éditer » grossit d’environ 0,9 Kio gzip.
- Des capacités deviennent éditables : disquette emportée entre salles, console allumée au départ, couleur d’un texte ou d’un symbole peint, style d’un document.
- Les e2e qui reliaient par « Source / Destination » ou cliquaient « Appliquer… » sont réécrits sur la nouvelle interface. L’ancien atelier (`?page=atelier`) garde son propre formulaire de signaux.
- Suite (docs/34 § 8) : descripteurs de champs par type de mécanisme avec un test de couverture du schéma (INS-2), puis fiches spécialisées, texte enrichi (schéma v15) et connexions dans les fiches.
