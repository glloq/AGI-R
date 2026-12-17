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
- Hors lot : le champ « Métal » des zones de l'atelier Meshs (objets) garde le vrai métal (q. 890).

## Complexe

Salle rouge : sol en tôle à pastilles, rugosité 0,3, Reflectivity 1 (renvoie la lumière rouge).

## Poids

Jeu sans boot 454,2 ko gz (main : 453,9 ; +0,3 ko).

## Tests

- `vitest run` complet : 4 331 verts (nouveau `tests/surface-reflectivity.test.ts` ; `bd-tones`,
  `surface-preview` adaptés).
- Playwright ciblé : `floor-presets.spec.ts`, tests de `agir-studio.spec.ts` sur l'inspecteur (8 verts ;
  un premier passage à froid de « panneaux séparés » a dépassé 5 s au chargement de Complexe, vert ensuite
  deux fois de suite).
- Rendu vérifié sous SwiftShader (compilation du shader, captures avant/après).
