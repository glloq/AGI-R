# ADR 0149 — Normal dessine la même image que Qualité, à 20 images par seconde

Date : 2026-12-09. Statut : accepté (demande de greg). Lot GR-2 ([docs/61](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/61-optimisation-et-rendu-du-jeu.md)).

## Contexte

greg (2026-12-09) : « faire passer le mode qualité 30 fps sur le même rendu mais en 20 fps normal ; mon vieux PC gère bien la version 30 FPS et c'est plus propre visuellement ». Jusqu'ici Normal allégeait l'image (3 lumières dynamiques, 2 ombres, cartes 512², lampes sans ombre éclairées au sommet, pas de reflets d'environnement).

## Décision

1. `GRAPHICS_PROFILES.normal` = celui de Qualité sauf la cadence : 6 lumières dynamiques, 3 ombres, cartes 1024², échelle 1, **20 images par seconde** (Qualité garde 30).
2. `fullLook(profile)` (`core/graphics-profiles.ts`) remplace les tests « `=== 'fluid'` » : lampes sans ombre par pixel, reflets d'environnement, part des lumières dans le Resource Monitor. Seul Éco garde l'image allégée et le chemin fixe des lampes au sommet.
3. Le contrat de pire cas (`WORST_CASE`, docs/03) de Normal devient celui de Qualité : 9 lumières, 6 cartes d'ombre.
4. Le contrat FPS ne change pas : 20 images par seconde en Normal, 30 au plus.

## Conséquences

- Un PC qui tenait Qualité tient Normal, avec un tiers d'images en moins à dessiner. Un PC trop faible pour Qualité doit passer en Éco (le conseiller de profil le propose déjà au démarrage sur un rendu logiciel).
- Les profils de conception Low Spec et Balanced (Resource Monitor, ADR 0095) se jugent désormais sur l'image complète.
- Non qualifié sur le matériel de référence (HD 4400 / HD 520) : à mesurer.
