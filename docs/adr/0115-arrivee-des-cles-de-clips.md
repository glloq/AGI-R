# ADR 0115 — Arrivée des clés des clips d'asset

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire jusqu'au rig des salles, aléatoire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/53 § 7.6 bis](../53-atelier-meshs.md). Suite de l'[ADR 0114](0114-clips-des-assets.md).

## Contexte

Les clips d'asset (ADR 0114) allaient linéairement d'une clé à l'autre : une porte démarrait et s'arrêtait d'un coup. Les gestes de R‑01 (docs/36 § 12) offrent déjà trois arrivées par clé : douce, régulière, sèche. Le GLB publié n'a qu'une interpolation par piste, `LINEAR` (ou `STEP`, ou `CUBICSPLINE`, que l'importeur des salles ne garde pas par clé). L'ADR 0114 avait reporté les courbes pour cette raison.

## Décision

1. **Les trois arrivées des gestes**, avec les mêmes noms (`ease` : `smooth`, `linear`, `snap`). Une clé sans `ease` arrive régulièrement : c'est ce que jouait la v5, donc la migration v5 → v6 ne change aucun document.
2. **Points de cassure communs** (`clipPoints`, `content/mesh-asset-parts.ts`) :
   - une arrivée douce est le `smoothstep` dessiné par 8 morceaux droits ;
   - une arrivée sèche tient la pose précédente jusqu'à 10 ms avant la clé (la moitié de l'écart si les clés sont plus proches).
   - L'atelier interpole droit entre ces points, le GLB les écrit en `LINEAR` et le rig des salles les rejoue. La courbe **est** la ligne brisée : il n'y a pas d'écart entre ce que montre l'atelier et ce que joue la salle.
3. **Arrivée par défaut douce** pour les clés créées par l'atelier (« Nouveau clip », clé au bout). Une clé ajoutée au milieu arrive comme le tronçon qu'elle coupe.
4. **Document v6**, avec une migration explicite. Elle n'ajoute rien, mais une version d'AGI‑R antérieure refuse un document v6 avec le message de version, plutôt qu'avec une erreur de champ inconnu.

## Options écartées

- **`smoothstep` exact dans l'atelier, échantillonné dans le GLB** : l'atelier et la salle différeraient entre deux échantillons (jusqu'à 3° sur une porte de 270° avec 8 morceaux).
- **`CUBICSPLINE` du glTF** : les tangentes ne rendent pas une tenue suivie d'un saut. Elles demanderaient aussi une lecture particulière dans le rig, et l'export Blender devrait les traduire.
- **Courbe libre par poignées** : un second éditeur de courbes à côté de celui d'Animer. Reportée.

## Conséquences

- **Coût du pire cas permis** (8 clips × 16 clés douces, tours de 3 600°) : 1,36 ms pour construire les animations, environ 103 Kio de GLB, contre 0,91 ms et 94 Kio en arrivées régulières.
- L'export pour Blender porte les mêmes points : un clip doux y est une suite de clés linéaires serrées, pas une courbe de Bézier.
- Changer une valeur pour la même (une arrivée sur la première clé, une part remise telle quelle) n'ajoute plus d'étape d'historique.
