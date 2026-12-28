# ADR 0135 — Style BD : résolution adaptative par défaut, ombres franches, cartes de 512, aplats sur murs et sols

Date : 2026-12-07. Statut : accepté ; **points 3 et 4 à l'essai** (l'auteur : « on va tester, je reviendrai sur cette décision si besoin »). Implémenté et testé, **non qualifié matériel**. Documents : [étude 09](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/low-resource/09-memoire-et-style-bd.md) (§ 5, § 7 ter, § 9), ADR 0046 (filtrage des ombres), ADR 0048 (résolution adaptative), ADR 0128 (mode BD).

## Contexte

L'étude 09 demandait quatre décisions de style à l'auteur. Réponses du 2026-12-07 :

1. résolution adaptative **par défaut** ;
2. ombres **franches dans tous les profils** et cartes d'ombre de **512 en Normal**, à l'essai ;
3. **aplats sur les murs et les sols** ;
4. **reflets d'environnement gardés** en Qualité.

Le point 1 lève la réserve d'ADR 0048 (« activation par défaut : contraire à docs/03 sans accord du concepteur »).

## Décision

1. **Résolution adaptative activée par défaut.** Le réglage du joueur vaut « oui » tant qu'il ne l'a pas décoché. Un niveau peut toujours l'interdire ; jamais en édition, jamais dans le Benchmark.
2. **Plancher absolu.** La vue ne descend jamais sous la moitié des pixels de l'écran par axe, quel que soit le profil (`floorFor`). L'Économique, qui dessine déjà 65 %, ne peut donc rendre que 23 % de plus, au lieu de la moitié de ce qui lui reste (32 % de l'écran avant). Raison : activée d'office, l'option ne doit pas brouiller un indice sur les machines les plus lentes.
3. **Ombres franches dans tous les profils** (une lecture de la carte par pixel). « Automatique » ne donne plus le bord doux au profil Qualité ; un niveau l'obtient encore avec `softShadows: "required"`. *À l'essai.*
4. **Cartes d'ombre de 512 en Normal** (faces de 256 pour une lampe ponctuelle), comme en Économique. Qualité garde 1024. *À l'essai.*
5. **Aplats sur murs, sols et plafonds** : les matériaux de surface reçoivent les mêmes tons francs que les objets (`SurfaceLibrary`). La lumière y est rapportée à la couleur de la surface jusqu'aux textures les plus sombres : le seuil de cette division passe de 0,04 à 0,0005, sans quoi le bord d'un aplat suivait le grain d'un sol sombre.
6. **Reflets d'environnement** du profil Qualité : inchangés.
7. **Premier lancement.** Le Player ne juge le profil « Normal » qu'une fois la résolution au plancher (ou coupée, ou interdite) : la netteté baisse d'abord, « Économique » n'est conseillé que si cela ne suffit pas.

Les points 3 et 4 valent avec ou sans le mode BD : le réglage « Mode BD » ne commute que le trait et les aplats, sans recréer de carte d'ombre ni changer de filtrage en cours de partie.

## Conséquences

- Mesures en rendu logiciel : [étude 09 § 7 ter](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/low-resource/09-memoire-et-style-bd.md).
- La suite navigateur et les outils de mesure dessinent à résolution fixe (`playwright.config.ts`, `tools/engine-audit/fixed-resolution.mjs`) : sinon la taille de chaque image dépendrait de la vitesse de la machine qui mesure. Deux tests partent d'un stockage vide et vérifient le comportement d'origine.
- docs/03 : le tableau garde ses plafonds ; les valeurs en service y sont notées.
- ADR 0046 (bord doux en Qualité) et ADR 0048 (option désactivée par défaut) sont amendés sur ces deux points, le reste tient.
- Un joueur qui avait coché l'option la garde ; celui qui ne l'avait jamais touchée la reçoit.
- Lisibilité : l'ombre d'indice garde sa forme (test navigateur existant, une lecture contre cinq) ; les cartes de 512 sont celles que l'Économique utilisait déjà.

## Retour arrière

- Bord doux en Qualité : `SOFT_PROFILES = ['fluid']` dans `src/content/engine-settings.ts`.
- Cartes de 1024 en Normal : un chiffre dans `GRAPHICS_PROFILES` (`src/core/graphics-profiles.ts`).
- Résolution adaptative coupée par défaut : le test de `adaptiveResolution()` dans `src/apps/layout.ts`.
- Aplats des surfaces : l'appel `patchTones` de `src/rendering/surfaces/library.ts`.
