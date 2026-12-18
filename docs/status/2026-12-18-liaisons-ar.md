# 2026-12-18 — Liaisons des assemblages (lots AR-1 à AR-3)

Demande de greg (2026-12-18 15 h 51) : partir du bras robotisé d'atelier pour un système
d'animation/rigging dans un assemblage, le plus simple possible : lier le mouvement d'une pièce à
une autre, axe de rotation, angles min/max, puis des curseurs dans Animer. Étude : docs/105 ;
décision : ADR 0178.

## Fait

- AR-1 — Liaisons dans Meshs : champ optionnel `min` des pièces mobiles (`assetPartSchema`, sans
  montée de version) ; « Accrochée à » (la pièce qui porte), Min/Max à la place de « Course »,
  valeur lue à côté de « Essayer ». `partAmount`/`bakeLimits` (content/mesh-asset-parts.ts) ; à la
  publication le nœud repose au min et la course devient max − min (rig des salles inchangé),
  `min` gardé dans le manifeste pour l'affichage ; boîte et collisions mesurées au repos.
- AR-2 — Bras robotisé articulé : `robotArmPieces` (kit, même géométrie que le décor) découpé en 7
  pièces, 6 liaisons (tourelle Y, bras/avant-bras/poignet Z, deux doigts qui glissent) ;
  `rendering/mesh-asset/robot-arm-rig.ts` ; entrée dans Meshs › Kit › Assemblages animés.
- AR-3 — Curseurs d'articulations dans Animer : bloc « Articulations (N) » de l'inspecteur pour un
  modèle articulé choisi, un curseur par pièce (de son min à son max), clé au relâché, « ◆ Toute la
  pose » ; `keyModelParts`/`partTrack` (content/animation/edit.ts), `modelMotions(...).range`.
  Aperçu en direct pendant le glisser (réponse du coordinateur pour greg) : poses en attente
  `pendingParts`, aperçu reconstruit au plus une fois par image ; la vue écrit `data-model-parts`
  aussi quand une animation pose le modèle (diagnostic).

## Tests

- typecheck, lint : verts ; `npx vitest run` : 440 fichiers, 4461 tests verts (dont
  `tests/mesh-asset-liaisons.test.ts` : parité atelier / rig des salles avec min, bras, clés).
- Navigateur ciblé (Meshs et ses voisins directs) : `meshs-liaisons.spec.ts` (nouveau) et
  `meshs-parts.spec.ts`, `imported-models.spec.ts` : verts en local. Suite complète : CI sur la PR prête.

## Limites

- Complexe non modifiée : la nouveauté est un geste d'auteur (Meshs → Publier → poser → Animer) ;
  un modèle publié vit dans le stockage du Lab, l'ajouter à la carte demanderait d'embarquer un GLB
  de plus dans le jeu (poids). Test en direct : n'importe quelle salle du Lab.
- Le GLB bundlé du bras (cellule robotisée) n'a pas de min/max (curseurs de 0 à 100).
