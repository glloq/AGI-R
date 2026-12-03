# ADR 0053 — Objectifs de niveau dans les données de la salle (schéma v21)

Date : 2026-12-03. Statut : **implémenté et testé**. Détail : [docs/engine/19](../engine/19-objectifs-de-niveau.md). Suit l'[ADR 0050](0050-diagnostic-pourquoi.md).

## Contexte

Ce qu'un niveau résolu doit avoir montré n'était écrit nulle part dans le niveau. Pour les scènes du Lab, une table TypeScript (`sandbox-objectives.ts`) le disait aux tests ; pour une salle d'auteur, rien. L'audit des mécanismes (docs/engine/08 § 5) concluait que le « système commun d'énigmes » existe déjà — le graphe de signaux — et qu'il lui manquait trois choses, dont celle-ci. Le changement touchant le schéma, il attendait une décision (V7) ; la consigne « mettre en place toutes les améliorations » du 2026-12-03 la donne.

## Décision

- `room.objectives` facultatif : `order` (`sequence` | `any`), 1 à 24 étapes `{ id, label?, signal, expected, tolerance? }`, `note?`. Une étape **référence** un objet de la salle et la valeur attendue de son signal, du même type. Aucun opérateur, aucune expression : pas de second évaluateur à côté du graphe.
- Schéma de salle v21, migration v20 → v21 sans autre effet que la version.
- Le monde suit les étapes à partir des changements de signaux qu'il publie déjà (`core/sandbox-check.ts`, étendu : ordre libre, tolérance par étape, reprise d'un état). L'état est dans l'instantané. **La simulation ne lit jamais les objectifs.**
- Le Lab les édite (Réglages niveau, onglet Objectifs) et les suit (« Pourquoi ? »). Le Player ne les montre pas.
- Les scènes du Lab portent les leurs dans leur document ; la table reste leur source.

## Écarté

- **Objectifs qui ouvrent la sortie.** Ce serait une seconde logique à côté du câblage, invisible dans le graphe. Une sortie se câble.
- **Conditions composées dans une étape** (`a et b`, comparaisons). Le graphe a déjà ces nœuds, visibles et testables ; les recopier dans les objectifs ferait deux vérités.
- **Suivi par sondage à chaque tick.** Le monde sait déjà quand un signal change.
- **Groupes d'étapes** pour les salles à stations. Aucun besoin hors des salles de présentation du Lab ; non fait tant qu'un niveau réel ne le demande pas.

## Conséquences

- Un niveau exporté dit ce qu'il attend ; un test peut le rejouer sans table à part.
- 312 empreintes du banc de simulation identiques ; coût du tick dans le bruit ; `play` inchangé.
- Tout document v20 ou antérieur s'ouvre comme avant.
