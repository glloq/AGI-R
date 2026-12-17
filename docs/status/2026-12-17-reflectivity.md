# Lot REFLECTIVITY : « Reflectivity » au lieu de « Métal » sur les textures (2026-12-17)

Demande de greg : l'effet « Métal » des textures est à changer et à nommer en anglais ; il veut régler
combien une face renvoie la lumière.

## Ce qui change pour l'auteur

- Inspecteur (Finition) et modal des presets sol/murs/plafond : le curseur s'appelle **Reflectivity**
  (0 à 1). 0 : peinture, bois, plastique mat ; 1 : surface polie, presque un miroir.
- Avant, la valeur allait à Three.js comme `metalness` : sans environnement (Éco, Normal), une face
  métallique perdait sa couleur et devenait sombre. Maintenant la face garde sa couleur et la lumière de
  ses lampes ; seul son reflet grandit (teinté à 35 % par sa couleur), et elle cède au plus la moitié
  de sa couleur propre à 1. En Qualité, l'environnement est reflété dans la même proportion.

## Moteur

- `src/rendering/surfaces/reflectivity.ts` : correctif de shader après `lights_physical_fragment`
  (couleur du reflet et part diffuse), un uniform par matériau, un seul programme pour toutes les
  valeurs, aucun correctif à 0. Pas de passe, pas de texture, pas de carte d'environnement en plus.
- `SurfaceLibrary` : `metalness` Three.js à 0 pour les surfaces, valeur dans `userData.agiReflectivity`,
  lue par `applyReflections` (seuil `REFLECTIVE` inchangé).
- Schéma : inchangé, la valeur reste enregistrée sous `metalness` (aucune conversion de niveaux).
- Q. 890 (greg : oui) : le champ « Métal » des zones de l'atelier Meshs devient aussi « Reflectivity »
  (`materialFor`, même correctif).

## Face visée (q. 891, greg : oui)

- Un mur, un sol ou un plafond du plan choisi dans la vue : deux onglets en haut de l'inspecteur,
  « Face visée » (par défaut) et « Toute la pièce ». Face visée = la bibliothèque des revêtements du
  côté de la pièce où regarde la face cliquée (`aimedRoom`, objet-panel), puis sa finition ; un mur
  mitoyen offre « Autre côté : « … » ». Toute la pièce = les réglages d'avant (nom, style, sol,
  plafond, revêtements des pièces du mur).
- `Editor.aimedFace` / `onAimedFace` (sandbox-editor) : la face cliquée, valable pour la sélection en cours.
- Objets : la liste « Faces » s'appelle « Face réglée » (un clic sur une face la choisissait déjà).
- Q. 892 (texture d'un seul pan de mur) : plus tard.

## Complexe

Pas de matériau en plus (Complexe est à 100 % de son budget : un sol réglé à part l'a mis à 101 % et
bloqué l'export du test `game-export`). La tôle à pastilles de la Salle rouge a déjà Reflectivity 0,5
par défaut, les murs en panneaux aussi : c'est là qu'on voit le nouveau rendu. Pour pousser à 1, régler
le sol depuis l'inspecteur (onglet « Face visée »).

## Poids

Jeu sans boot 454,2 ko gz (main : 453,9 ; +0,3 ko).

## Tests

- Onglets : `tests/surface-aimed-room.test.ts` ; trois tests navigateur passent par l'onglet
  « Toute la pièce » (`floor-plan-height`, `floor-plan-raise`, `plan-inspector`), 15 tests du plan verts.

- `vitest run` complet : 4 331 verts (nouveau `tests/surface-reflectivity.test.ts` ; `bd-tones`,
  `surface-preview` adaptés).
- Playwright ciblé : `floor-presets.spec.ts`, tests de `agir-studio.spec.ts` sur l'inspecteur (8 verts ;
  un premier passage à froid de « panneaux séparés » a dépassé 5 s au chargement de Complexe, vert ensuite
  deux fois de suite).
- Rendu vérifié sous SwiftShader (compilation du shader, captures avant/après).
