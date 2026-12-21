# Bras robotique jaune disponible dans le Lab (BRAS-JAUNE)

Demande de greg (2026-12-21) : le bras jaune des animations de Complexe (sortie de boîte, salut de la
salle rouge) n'apparaissait ni dans les outils Industrie ni dans les assemblages animés de Meshs.

- Cause : ce bras est un fichier du jeu (`public/robot/agi-r-bras.glb`, modèle livré ADR 0065), pas un
  asset du kit. Il n'était posable que dans la « Cellule de bras » (avec grille et sélecteur). Le
  « Bras (décor) » et le « Bras robotisé articulé » de Meshs sont l'autre bras, orange, du kit.
- Construire : nouvel assemblage `prefab:robot-arm` (le bras jaune seul, articulé) dans Outils ›
  Déco › Industrie (« Bras jaune articulé ») et Catalogue › Assemblages › Ateliers et parcours. Ses
  articulations s'animent dans Animer comme dans Complexe (pistes « Articulation »).
- Meshs : « Bras robotique jaune » en tête de Bibliothèque › Kit › Assemblages animés
  (`[data-mesh-yellow-arm]`). Le fichier est reconstruit en chaîne de liaisons
  (`rendering/mesh-asset/bundled-arm-rig.ts`) : Socle › Base › Épaule › Coude › Poignet › deux doigts,
  ids du jeu (`base`, `epaule`…), angles min/max réglés. « Ouvrir dans Meshs » sur un bras jaune posé
  (Complexe, salle rouge) et « Ouvrir l'assemblage dans Meshs » ouvrent aussi ce mécanisme.
- Limite : un modèle publié depuis Meshs « cuit » le min des liaisons (AR-1) ; les pistes des clips de
  Complexe (part = degrés/100) ne le visent pas, elles gardent le bras d'origine.
- Poids du jeu : inchangé (Lab seulement).

## Tests
- `tests/bras-jaune.test.ts` (chaîne des liaisons, pièces à la place du fichier, présence dans Industrie).
- e2e : `meshs-assemblages-animes.spec.ts` (bras jaune depuis la bibliothèque, 6 liaisons),
  `construire-equipements.spec.ts` (bras jaune ajouté par Industrie), `construire-catalogue.spec.ts`.
- Typecheck, lint, suite unitaire complète verts ; suite navigateur complète sur la PR.

## À tester en direct
1. Lab › Construire › Outils › Déco › Industrie › « Bras jaune articulé » : le bras posé seul.
2. Lab › Meshs › Kit › Assemblages animés › « Bras robotique jaune » : Mouvement › Pièces mobiles, « Essayer ».
3. Complexe, salle rouge (coin nord-ouest) : choisir le bras qui salue › Ouvrir dans Meshs.
