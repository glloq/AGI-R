# ADR 0047 — Compilateur de niveau : un manifeste recalculé, jamais stocké

Date : 2026-12-02. Statut : accepté, **implémenté et testé**. Étend l'[ADR 0037](0037-chargement-selon-les-besoins-du-niveau.md).

## Contexte

Le moteur savait déjà ce qu'un niveau utilise (`levelNeeds`) pour ne préparer que cela. Les autres faits connus avant l'affichage (plan de lumière par profil, pire cas avec les projections, décor fusionnable, dépendances des sorties, éléments à ne jamais dégrader) étaient recalculés à plusieurs endroits ou n'existaient pas, et l'auteur ne les voyait nulle part.

## Décision

- `compileLevel(room)` (`src/content/level-manifest.ts`) calcule un **manifeste versionné** : besoins, comptes, plan de lumière et d'ombre par profil, pire cas, éléments critiques, dépendances, alertes. Contrat : [docs/engine/12](../engine/12-contrat-compilateur-niveau.md).
- Le manifeste est **pur et recalculé** : il n'est pas écrit dans le JSON du niveau (pas de donnée dérivée à migrer, pas de manifeste périmé livré). Une empreinte (`source`) et `manifestCurrent` permettent de reconnaître un manifeste gardé ailleurs comme périmé.
- **Une règle par notion** : le manifeste appelle les fonctions que le moteur applique (`planLights`, `staticEntity`), il ne les recopie pas.
- Les avertissements du manifeste entrent dans la vérification du niveau.
- Le manifeste ne contient **aucune mesure** (triangles, appels, mémoire) : elles demandent le rendu.

## Conséquences

- Les 78 salles livrées sont vérifiées par test contre les pires cas de docs/03.
- Le classement des lumières fixes (ADR 0045 § 4) et la lumière cuite pourront s'appuyer sur ce manifeste ; ils ne sont pas faits.
- Écarté : un format binaire ou un manifeste produit à la construction. Le calcul est linéaire dans la taille de la salle (≤ 87 entités aujourd'hui) ; le stocker ajouterait une invalidation à maintenir sans gain mesurable.
