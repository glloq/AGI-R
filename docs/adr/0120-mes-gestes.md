# ADR 0120 — « Mes gestes » : bibliothèque de gestes dans le navigateur

Date : 2026-12-07. Statut : accepté. Documents : docs/36 § 12.10. Suite des ADR 0112 (gestes) et 0118 (gestes gardés, fichier v2).

## Contexte

Un geste de R‑01 vit dans une salle (`animations.gestures`). Pour le reprendre ailleurs, l'auteur doit aujourd'hui l'exporter dans un fichier, puis l'importer dans l'autre salle. C'est trop lourd pour un usage courant : l'auteur qui anime le robot réutilise les mêmes gestes (salut, clin d'œil, s'assoupit) d'une salle à l'autre.

## Décision

1. Une bibliothèque « **Mes gestes** » est rangée dans la base `agi-r-assets`, qui passe en **version 6**. La montée de version ajoute un magasin `gestures` et ne touche pas aux magasins existants.
2. Chaque enregistrement est versionné : `{ version: 1, gesture, savedAt }`, rangé sous l'id du geste. Il est validé à chaque lecture par le schéma des gestes de la salle ; un enregistrement abîmé est écarté et compté, jamais lu à moitié. La bibliothèque en garde 64 au plus.
3. La logique est pure (`content/animation/gesture-library.ts`) : relire, garder (remplacer sous le même id), mettre dans la salle (renommer un id déjà pris, 16 gestes au plus par salle). L'accès à IndexedDB est dans `loading/gesture-store.ts`.
4. « Mettre dans la salle » passe par le même chemin que toute modification des animations : une étape de l'historique de la salle, validée par le schéma de la salle.

## Conséquences

- Le fichier `agi-r-animations` reste le moyen d'échange entre navigateurs ; la bibliothèque ne le remplace pas.
- Un geste gardé n'est lié à aucune salle : le modifier dans une salle ne change pas la version gardée tant qu'on ne la garde pas de nouveau.
- Si le schéma des gestes change un jour de façon incompatible, l'enregistrement versionné permettra une migration explicite à la lecture.
