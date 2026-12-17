# Rendu : vue, caméra, animations dessinées

- **Contenu** : le reste de `src/rendering` (`view.ts`, animation, projections, photo).
- **Mesuré** (2026-12-11, 3e2c1fa) : 22,2 ko gz initiaux ; `view.ts` 14,8. Image : Normal = Qualité à 20 images/s (GR-2, ADR 0149), Qualité 30.
- **Déjà fait (ne pas refaire)** : OP-5 (chaque vue construite dans son profil, reflets de l'éditeur après la première image) ; OP-9 (lumière de travail de l'éditeur au budget Éco).
- **Pistes restantes** : code d'édition encore dans `view.ts` (OP-2, ~2 ko) ; compter les shaders compilés à l'ouverture après tout changement de rendu.
- **Revu le** : 2026-12-10.

## Grain des matières (branche dot/lab-grain-meshs, 2026-12-16)

Grain opt-in, préparé à la demande : quatre recettes RGBA 64² partagées par vue, soit au plus 85,3 Kio de texels (mipmaps comprises, hors mémoire du pilote). Une lecture logique en plus sur un fragment de matière activée et perturbation locale de la normale, aucun passage supplémentaire, aucune géométrie. Le GLB embarque les paramètres, pas les images de grain. Les autres matériaux gardent leur shader. Sans mesure matérielle, aucun gain ou objectif FPS n'est déclaré qualifié. Voir [le rapport](../status/2026-12-16-grain-lab.md).

## Contour par assemblage (RENDU-1, 2026-12-16)

Le contour lit le numéro d'assemblage dans le stencil (état des appels existants, aucune passe). Le décor fixe contouré reste fusionné en une classe d'encre (`rendering/ink-classes.ts`, chaque classe en plus coûte ses lots et une coque, +3 appels dans le hall de Complexe) ; capsule en une coque reposée, tête de R-01 et lueur en une. Budget « PC modeste » de Complexe inchangé (100 %). Mesures et options (1 à 4 classes) : [le rapport](../status/2026-12-16-rendu-1.md).
