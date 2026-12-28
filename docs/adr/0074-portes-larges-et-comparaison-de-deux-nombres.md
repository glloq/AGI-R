# ADR 0074 — Des portes de deux à quatre entrées, « au moins N », et un comparateur à deux nombres (schéma v32)

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

Deux besoins courants restaient chers après les lots AT-8 à AT-15 ([docs/43 § 3](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/43-etude-blocs-et-palette.md), [docs/44 § 5](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/44-critique-automatiser.md)) :

- **« Au moins 2 parmi 3 »** demandait six blocs (trois « Valeur », deux « Calculer », un « Comparer ») ;
- **le code à trois molettes** demandait deux portes ET en chaîne, parce qu'une porte n'avait que deux entrées. La phrase « Quand A et B et C et D » posait de même trois portes.

Un troisième manquait : comparer **un nombre à un autre** (« le levier vaut au moins autant que le seuil »). Le comparateur ne connaissait qu'une valeur écrite.

L'étude docs/43 avait décrit cette extension (lot AT-12) et recommandé d'attendre le retour d'un auteur. Le concepteur l'a lancée le 2026-12-04 sans ce retour.

Trois formes étaient possibles pour « au moins N » :

1. un **type de bloc nouveau** (« seuil de vote ») à côté des portes ;
2. un **nombre libre d'entrées** sur les portes (`in1` … `inN`) ;
3. **quatre entrées nommées** sur les portes existantes, et un réglage sur `or`.

## Décision

1. **Aucun type nouveau : les portes existantes s'élargissent.** `and`, `or` et `xor` ont les ports `a`, `b`, `c`, `d`. Le plafond de quatre est celui de la phrase (quatre conditions, ADR 0073) ; au-delà, on enchaîne deux portes.
2. **`a` et `b` comptent toujours ; `c` et `d` comptent une fois reliées.** Une porte ET dont `b` n'a pas de fil reste inactive, comme avant : une salle v31 se joue à l'identique, et un bloc à moitié câblé ne s'ouvre pas tout seul. Une entrée `c` ou `d` sans fil n'existe pas pour le calcul.
3. **Une règle par porte, sur les entrées qui comptent** : `and` — toutes ; `or` — au moins `atLeast` d'entre elles ; `xor` — exactement une.
4. **« Au moins N » est un réglage de `or`** : `atLeast`, entier de 1 à 4, facultatif ; absent, il vaut 1 — le « ou » d'avant. Un `or` qui demande plus d'entrées qu'il n'en a de reliées n'est jamais actif ; le Studio le signale dans « À vérifier », la validation ne le refuse pas (on règle souvent le bloc avant de le câbler).
5. **Le comparateur reçoit une entrée facultative `with`**, un nombre. Reliée, elle remplace `value` pour les modes `equal` (avec la tolérance du bloc), `at-least` et `at-most`. `between` et `one-of` l'ignorent : ils comparent à plusieurs valeurs. Si rien n'arrive par `with` alors qu'elle est reliée, le comparateur est inactif.
6. **Schéma v32, migration sans contenu** : `toV28` ne change que le numéro. Tous les ajouts ont pour défaut le comportement d'avant.
7. **Le diagnostic « Pourquoi ? » suit la même règle** (`src/runtime/explain.ts`) : il nomme les entrées qui comptent, dit combien suffisent (« 2 des entrées signalées suffisent »), et pour un comparateur à deux nombres signale les deux.
8. **Dans l'atelier, les entrées facultatives libres sont repliées.** Un nœud montre `a`, `b` et ce qui est relié ; l'entrée suivante (`spare`) s'ouvre quand un fil est lâché sur le corps du nœud, et « Toutes les entrées » les déplie. Le même repli vaut pour les entrées d'un bloc « Ordre » que ses pas ne nomment pas. Sans cela, chaque porte des salles existantes aurait gagné deux lignes vides.
9. **La phrase pose une seule porte.** `writeRule` écrit pour deux à quatre conditions un `and`, un `or`, ou un `or` réglé sur `atLeast` (« ou — N au moins », proposé à partir de trois conditions, N de 2 à une de moins que leur nombre). « vaut (au moins, au plus) autant que… » pose un comparateur dont `with` reçoit l'autre nombre. La relecture (`wiring-reading.ts`) dit « au moins N de ces M conditions sont vraies : … », « une seule de ces M conditions est vraie : … », « vaut au moins autant que « X » ».

## Pourquoi pas les autres formes

- **Un type « vote »** aurait ajouté une entrée de palette pour un besoin que « Combiner » décrit déjà (« toutes », « au moins une », « une seule »), et un second endroit où changer de règle. D45 demande d'étendre par réglages plutôt que par types.
- **Un nombre libre d'entrées** aurait demandé des ports dynamiques dans le schéma, la validation, le graphe et la phrase, pour un gain rare : au-delà de quatre conditions, une énigme se lit mieux en deux portes nommées.

## Conséquences

- « Au moins 2 parmi 3 » passe de six blocs à un ; le code à trois molettes de cinq à quatre ; une phrase à quatre conditions pose une porte au lieu de trois, soit deux objets et deux fils de moins dans le plafond de la salle (150 et 150).
- La phrase sert dix des quatorze besoins de docs/44 § 5 (neuf avant).
- Le moteur ne gagne ni type, ni état, ni boucle : une porte lit au plus quatre valeurs par évaluation au lieu de deux, un comparateur au plus deux.
- La palette gagne une variante (« Au moins 2 ») : vingt choix au lieu de dix-neuf.
- `xor` à trois ou quatre entrées vaut « exactement une », pas la parité. C'est ce que dit son nom dans le Studio (« Une seule ») ; à deux entrées, les deux lectures coïncident, donc rien ne change pour une salle existante.

## Limites

- Quatre entrées au plus par porte, quatre conditions au plus par phrase.
- Le **nombre** d'entrées actives n'est pas une sortie : « au moins N » répond par oui ou non. Un total se fait toujours en additionnant des « Valeur ».
- « Entre » et « l'un de » ne se comparent pas à un autre nombre.
- Une entrée `c` ou `d` reliée à une source qui n'émet jamais compte quand même : la porte ET ne s'ouvrira pas. C'est voulu (point 2), et lisible dans « Pourquoi ? ».
- Un seul mot de liaison par phrase : « A et (B ou C) » s'écrit toujours en deux temps (ADR 0073).
- Lot fait sans le retour d'usage que docs/43 (§ 8, point 4) attendait.

## Vérification

`tests/logic-blocks.test.ts` (portes à deux, trois, quatre entrées ; `atLeast` ; « une seule » ; comparateur à deux nombres ; schéma v32, bornes ; scène « combinaisons » jouée de bout en bout), `tests/explain.test.ts` (« N suffisent »), `tests/wiring-rules.test.ts` (une seule porte, « au moins N », « autant que », refus), `tests/wiring-reading.test.ts` (relecture, point à vérifier), `tests/wiring-graph.test.ts` (entrées repliées, `spare`), `tests/e2e/automation-editor.spec.ts` (huit parcours, dont la scène « Combiner et comparer » : fil lâché sur une porte pleine, liste « Combiner », phrase « ou — 2 au moins », « vaut au plus autant que… », jeu). Résultats et mesures datés : [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).
