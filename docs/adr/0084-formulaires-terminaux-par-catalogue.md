# ADR 0084 — Les formulaires de la page « Terminaux » sont tirés d'un catalogue de données

Date : 2026-12-05. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Aucun auteur humain ne l'a encore essayé. Détail : [docs/47 § 12](../47-terminaux-programmables.md).

## Contexte

Après l'ADR 0083, la page « Terminaux » du Lab montrait les champs courants mais renvoyait au JSON pour les effets, les conditions, les réponses des commandes, les déclencheurs des réactions entrantes, la plupart des nœuds et les scénarios. Un auteur ne devait pas avoir à écrire de JSON. Il y a 24 effets, 19 termes de condition, 6 déclencheurs, 16 étapes de scénario et 17 types de nœuds : écrire un formulaire à la main pour chacun aurait produit un module énorme et des écarts avec le schéma.

## Décision

1. **Un catalogue de données** (`src/content/terminal-parts.ts`, sans DOM) décrit chaque sorte de pièce : sa clé, son libellé, son groupe, les valeurs fixes de l'objet et ses champs (`FieldSpec` : texte, nombre borné, liste fermée, référence à un objet, un message, une mémoire, une variable, un dialogue, un nœud, un visage, une valeur dépendant d'une autre référence). `blankPart` fabrique une pièce valide à partir des identifiants existants de la salle ; `setPartField` change un champ et garde la cohérence (changer l'objet remet une valeur compatible). Les opérations sur l'arbre des conditions (chemin, groupe, NON, profondeur) sont des fonctions pures.
2. **Un seul rendu générique** (`src/apps/terminal-editor/forms.ts`) tire les champs du catalogue. Les formulaires sont sans état : chaque changement produit le nouvel objet, passe par la modification commune (un pas d'annulation, validée par le schéma de la salle ; un refus laisse la salle intacte et s'affiche), puis la page se redessine et rend le focus au champ (`data-term-key`).
3. **Les opérations du graphe sont des fonctions pures** (`src/content/terminal-nodes.ts`) : sorties nommées d'un nœud, liaison d'une sortie donnée, copier / coller avec identifiants uniques, suppression de plusieurs nœuds, déplacement en groupe, renommage d'un nœud avec les flèches qui le suivent.
4. **Schéma v37** : note facultative de l'auteur sur chaque nœud (`note`, 300 caractères), donnée d'éditeur retirée à l'export pour le jeu comme la position `at`. Migration v36 → v37 : identité.
5. Le JSON reste un recours (« Tout le détail »), validé de la même façon.

## Options écartées

- **Formulaires écrits à la main par sorte** : plusieurs milliers de lignes, dérive avec le schéma à chaque ajout d'effet ou de terme.
- **Générer les formulaires depuis le schéma zod** : le schéma ne dit ni les libellés, ni les références à proposer, ni les valeurs par défaut valides dans la salle ; il aurait fallu l'annoter partout.
- **Formulaires avec état local et bouton « Appliquer »** : deux vérités, annulation incohérente.
- **Cadres et groupes visuels dans le graphe** : reportés ; les notes de nœud suffisent pour commencer.

## Conséquences

- Le module de la page, chargé à la demande et absent du jeu, passe de 54,40 kB (19,17 kB compressé) à 102,78 kB (33,92 kB compressé) ; `terminal-edit` de 20,05 à 25,02 kB ; CSS de 6,90 à 9,03 kB. Le moteur et le rendu du jeu ne changent pas.
- Ajouter un effet ou un terme au format impose d'ajouter son entrée au catalogue ; un test (`tests/terminal-parts.test.ts`) vérifie que chaque sorte du catalogue fabrique une pièce acceptée par le schéma de la salle, ou un refus qui dit ce qui manque (par exemple « Jouer » sans animation dans la salle).
- Prochain ADR libre : 0085.
