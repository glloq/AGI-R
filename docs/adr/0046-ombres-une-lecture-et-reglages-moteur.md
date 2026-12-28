# ADR 0046 — Ombres à une lecture commutées par uniforme, réglages moteur du niveau (schéma v20)

Date : 2026-12-02. Statut : accepté, **implémenté et testé, non qualifié matériel**. Applique le lot LO-1 (A1) de l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md), M1 de docs/32 et le § 2 de l'[ADR 0045](0045-budget-lumiere-complet-et-lumieres-fixes.md).

## Contexte

Three.js r187 lit la carte d'ombre cinq fois par pixel et par lumière à ombre (disque de Vogel tourné par un bruit : une racine, un sinus et un cosinus par lecture). L'audit du moteur ([docs/engine/04](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/04-audit-cpu-gpu-memoire.md)) montre que plus de 95 % du temps d'une image est du remplissage de pixels ; ce filtrage en est le premier poste dans une salle éclairée.

Deux voies existaient : le type d'ombre du renderer (`BasicShadowMap`), qui change tous les shaders, perd le filtrage matériel et ne se règle pas par lumière ; ou un correctif du morceau de shader.

## Décision

1. **Un correctif unique de `shadowmap_pars_fragment`** (`src/rendering/shadow-filter.ts`), installé avant toute compilation, comme `projection-clip.ts`. Il ajoute dans `getShadow` et `getPointShadow` une branche sur l'uniforme `shadowRadius` de la lumière : rayon 0, une lecture matérielle (un `sampler2DShadow` filtre déjà 2 × 2 texels) ; rayon supérieur à 0, les cinq lectures d'origine, inchangées. À rayon 0 les cinq lectures tomberaient au même point : le résultat est le même, sans leur coût.
2. **Le filtrage est un uniforme, pas une variante de shader.** Passer d'un filtrage à l'autre ne compile rien. La branche dépend d'un uniforme, identique pour tous les pixels d'une lumière.
3. **Par défaut** : une lecture en Éco et en Normal, bord doux en Qualité.
4. **Le correctif échoue bruyamment** si Three.js change le code visé (`patchShadowChunk` lève une erreur ; un test le vérifie à chaque mise à jour).
5. **Réglages moteur du niveau** (`room.settings.engine`, schéma **v20**, `src/content/engine-settings.ts`) : `softShadows`, `lampShadow` (`auto` / `off` / `required`) et `adaptiveResolution` (`auto` / `off`). Tous facultatifs ; absents, tout est automatique. La migration v19 → v20 ne change que le numéro de version.
6. **Ombre de la lampe du robot** (ADR 0045 § 2) : dans une salle sombre (pas de soleil, ambiance sous 0,4, lu dans les données), la lampe reçoit un créneau **en plus** du budget, dans tous les profils ; `off` l'enlève, `required` la donne partout.
7. `migrateRoom` devient une table d'étapes appliquées en boucle, au lieu de seize chaînes imbriquées ; résultats identiques (test sur chaque version).

## Conséquences

- Mesuré en rendu logiciel, profil Normal : +32 à +48 % d'images par seconde sur B01, B02, B04, B06 ; Qualité inchangé ([docs/engine/11 § 2](../engine/11-benchmarks.md)).
- Visuel : le bord d'ombre est net (filtré sur 2 × 2 texels) au lieu d'adouci et légèrement bruité. Sur la scène d'indice d'ombre (`lighting`, toutes lampes allumées, vue d'ensemble), le passage d'un filtrage à l'autre touche 0,01 % des pixels et aucun de plus d'un dixième de l'échelle : la forme de l'ombre-indice est conservée. La comparaison en vue rapprochée et sur écran réel reste à faire.
- La logique n'est pas concernée : aucune ombre n'est lue par un capteur (docs/27).
- Un niveau qui a besoin du bord doux le demande (`softShadows: "required"`) et le Lab l'en avertit.
- **Qualification** : Intel HD 4400 / HD 520, protocole complet de docs/03, Chromium et Firefox ; coût de l'ombre de la lampe en Éco dans « Une seule lampe » (B02). Non fait.
