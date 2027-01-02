# AGI-R — Épaves R01, V1

Dérivé du modèle `public/robot/r01-beta.glb` du dépôt AGI-R. Cinq carcasses et cinq pièces indépendantes : décapité, renversé, éventré, écrasé, démembré ; tête, chenille, bras, châssis et batterie.

- [Planche comparative](apercu.png)
- `preview.html` : aperçu 3D autonome, à ouvrir localement dans un navigateur. Rendu plafonné à 20 FPS lorsque l'image change.
- `manifest.json` : dimensions (X, Y, Z), triangles, tailles individuelles, choix de collisions.

## Import à la main dans le Lab

1. Dans le **Catalogue**, ouvrir **Textures et modèles importés…**, puis **Modèles importés (Blender)** / **Importer un modèle 3D…**.
2. Sélectionner un GLB de ce dossier. Choisir l'usage **Décor fixe** et **Ajouter au catalogue**.
3. Depuis **Mes modèles**, poser le décor en gardant ses dimensions d'origine (1 unité = 1 m). Configurer la collision dans l'inspecteur si nécessaire.

Ne pas placer une AABB unique autour des épaves dont les pièces sont dispersées : elle bloquerait les espaces vides. Préférer des boîtes simples autour du châssis et des grands éléments ; laisser les petits débris non bloquants. Les GLB ne contiennent pas de colliders et n'ont pas de LOD additionnels.

## Caractéristiques

- GLB 2.0 autonome, statique, sans squelette, animation, texture ni émission.
- Un maillage, une primitive et un matériau par asset, couleurs de sommets.
- Y vertical, avant -Z ; origine centrée horizontalement, base Y=0.
- Positions et normales quantifiées (KHR_mesh_quantization, extension utilisée par le R01 source).
- Entre 2 663 et 3 484 triangles pour les carcasses ; entre 72 et 1 191 pour les pièces.
- Cas d'usage : hangar du niveau 3, maintenance, stock de réforme, future ligne de recyclage du niveau 4.

## Intégration

Les dix modèles sont des objets du jeu depuis EPAVES-1 : `convert.mjs` les convertit vers `src/rendering/kit/wrecks/`. Procédure, identifiants et collisions : [docs/258](../../docs/258-epaves-de-r01.md). Les GLB restent la source ; le jeu ne les télécharge pas.

## Validation

Les dix GLB ont été importés dans Blender 4.3.2 : triangles, dimensions et pose au sol vérifiés. Contrôle du manifeste par rapport aux tailles exactes et aux plafonds documentés (8 000 triangles, dimensions de 1 cm à 10 m). Le JavaScript de l'aperçu passe `node --check`.
