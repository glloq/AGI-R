# 128 — Bibliothèque de Meshs en images, fenêtre de réglage des formes

Demande de greg (2026-12-20) : revoir la mise en forme de la Bibliothèque de l'onglet Meshs pour
mieux présenter les outils paramétriques (formes) et les assets du kit AGI-R, utiliser l'image de
chaque asset, et créer une forme paramétrique plus simplement, avec une fenêtre volante dans la vue
3D qui montre ses réglages et les valide. Lot **MESHS-6**, ADR 0200, questions 1620-1639.

## 1. Ce qui change pour l'auteur

- **Images partout** : chaque forme (Cube, Cylindre, Profilé U, Engrenage…), chaque élément du kit,
  chaque meuble garni et chaque assemblage animé est une vignette (image au-dessus du nom, 2 à 3 par
  ligne selon la largeur du volet). Les images sont dessinées par le moteur des vignettes du
  catalogue de Construire (`rendering/thumbnails.ts`, valeurs `kit:`, `prefab:` et nouvelle valeur
  `shape:<forme>`), une à la fois, par lots, et gardées entre deux visites du même build.
- **☰ / ▦** à côté de la recherche : liste compacte (petite image + nom) ou vignettes ; le choix
  est gardé par le navigateur (`agi-r.meshs.library-display`). Les résultats de recherche restent
  une liste (nom, section).
- **Kit AGI-R par famille** : une puce par famille du catalogue (Construction, Portes, Commandes,
  Lumière, Indices, Décor, Autres), ses sections en groupes repliables, la première dépliée. Le
  filtre « Kit » déplie le kit d'office. Les 528 éléments ne sont dessinés qu'à l'ouverture de leur
  groupe.
- **Forme en un clic** : un clic sur une forme la pose tout de suite dans la vue, sélectionnée, et
  ouvre la fenêtre « <forme> » au-dessus de la vue (`shape-window.ts`, la fenêtre flottante du Lab :
  déplaçable, repliable, place gardée). Chaque réglage a un curseur et un champ ; la forme change en
  direct (sa base reste au sol). **Valider** (ou Entrée) la garde, **Annuler** (ou Échap) la retire.
  Le double-clic pose la forme telle quelle, fenêtre fermée. La forme suivante du même type part des
  réglages utilisés.
- Le panneau de paramètres qui s'ouvrait dans la liste puis « Ajouter » disparaît.

## 2. Règles

- Ajout + réglages = deux pas d'annulation (« Ajouter Cube », « Régler Cube », ce dernier fusionné
  pendant le geste). « Annuler » est un pas de plus (« Retirer Cube »), annulable lui aussi.
- La fenêtre lâche la forme (gardée telle quelle) dès que quelque chose d'autre la change :
  modélisation, suppression, annulation, autre onglet, autre mode que Assemblage. Elle n'écrase
  jamais un changement fait à la main.
- Aucun changement du schéma des assets ni des salles ; rien dans le jeu (Lab seulement).

## 3. Tests

- `tests/e2e/meshs-fenetre-forme.spec.ts` : image de la forme, clic = posée, réglage en direct,
  Valider, Annuler, double-clic = une seule forme, Échap.
- `tests/e2e/meshs-bibliotheque.spec.ts` : la puce « Décor » avant la section « Bureau ».
- `tests/mesh-library-index.test.ts` : `kitFamilies`.

## 4. Suites possibles

- Image des « Mes créations » en vignette (elles gardent leur ligne avec Ouvrir / Insérer).
- Même fenêtre pour les panneaux texte/image et pour les plateformes paramétriques de Construire.
- Glisser une vignette dans la vue pour poser à l'endroit visé.
