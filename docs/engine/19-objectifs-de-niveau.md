# 19 — Objectifs de niveau dans les données

État : **implémenté et testé** (unitaire et navigateur), non qualifié sur matériel (aucun effet attendu sur le rendu). Décision : [ADR 0053](../adr/0053-objectifs-de-niveau-dans-les-donnees.md). Répond au § 15 de la mission et aux points A et B de [08 § 5.2](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/08-audit-mecanismes-physique.md) (décision V7 de [17](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/17-decisions-limites-feuille-de-route.md)).

## 1. Ce que cela fait

Un niveau peut déclarer ce qu'il doit avoir montré une fois résolu : une liste d'étapes, chacune désignant **un objet de la salle** et **la valeur attendue de son signal**. Le monde suit ces étapes pendant le jeu ; le Lab les montre et dit ce qui bloque la suivante.

Un objectif **ne calcule rien et n'ouvre rien**. Il référence une sortie du graphe de signaux ; toute condition composée (deux socles **et** un interrupteur) reste un nœud visible du câblage. Il n'y a ni opérateur, ni expression, ni second système de validation.

## 2. Données (schéma de salle v21)

```json
"objectives": {
  "order": "sequence",
  "steps": [
    { "id": "etape-1", "label": "Ouvrir la première porte", "signal": "gate", "expected": true },
    { "id": "etape-2", "signal": "mirror", "expected": 1.047, "tolerance": 0.02 }
  ],
  "note": "Franchir la porte ouverte."
}
```

| Champ | Règle |
|---|---|
| `objectives` | Facultatif. Absent : rien n'est suivi, rien n'est stocké. |
| `order` | `sequence` (par défaut) : une étape ne compte qu'une fois les précédentes obtenues. `any` : chaque étape compte dès qu'elle est vue. |
| `steps` | 1 à 24 étapes, identifiants uniques. |
| `signal` | Identifiant d'un objet de la salle qui a une valeur dans le graphe : sa sortie, ou ce que reçoit son entrée (une porte, un voyant). Validé à l'ouverture. |
| `expected` | Oui/non ou nombre, **du type du signal** (validé). |
| `tolerance` | Nombres seulement : écart accepté, 0,001 par défaut. |
| `label` | Facultatif. Sans libellé, le Lab écrit « nom de l'objet : valeur attendue ». |
| `note` | Facultatif : ce que l'auteur doit encore vérifier à l'œil. Jamais évalué. |

Migration v20 → v21 : la version seule change (champ facultatif). Les salles plus anciennes s'ouvrent sans objectif.

## 3. Suivi par le monde

- `World` crée une vérification (`core/sandbox-check.ts`, la classe qui servait déjà aux tests) et lui donne **chaque changement de signal**, à l'endroit où le monde le publie déjà. Aucun sondage, rien dans le tick : une salle sans objectif ne paie rien, une salle avec objectifs paie une comparaison par signal changé.
- Une étape obtenue le reste, même si son signal retombe (une impulsion compte).
- L'état est la liste des étapes obtenues, dans l'ordre où elles l'ont été. Il est dans l'instantané du monde (`objectives`, absent sans objectif), donc dans les points de reprise et les retours en arrière. Un instantané qui cite une étape inconnue, ou hors de l'ordre que la règle permet, est refusé en entier.
- Lecture : `world.objectiveProgress` (`proven`, `complete`). **La simulation ne le lit jamais** : les mêmes entrées donnent les mêmes états avec et sans objectifs (`tests/objectives.test.ts`, et les 312 empreintes du banc de simulation).

## 4. Dans le Lab

| Endroit | Ce qu'on y fait |
|---|---|
| Réglages niveau → onglet **Objectifs** (édition) | Ajouter, ordonner, retirer des étapes ; choisir l'objet observé parmi ceux qui donnent un signal ; valeur attendue selon le type du signal ; tolérance pour un nombre ; ordre ; note. Chaque changement passe par l'éditeur : validé, annulable. |
| « Pourquoi ? » (essai) | En tête, « Objectifs du niveau : 1 sur 3 (dans l'ordre) », chaque étape marquée *obtenu*, *à obtenir* ou *ensuite*. Le diagnostic s'ouvre sur l'étape attendue et nomme ce qui la bloque ; cliquer une autre étape l'explique à son tour. |
| Suppression d'un objet observé (édition) | Refusée avec un message : retirer d'abord l'étape, comme pour un objet encore câblé. |

Le Player n'affiche pas les objectifs et ne charge pas ce code (`play` : 36,89 kB, inchangé).

## 5. Scènes du Lab

Les suites d'étapes des scènes du Lab (`src/content/sandbox-objectives.ts`, 58 entrées) étaient une table lue par les tests seulement. Elles sont maintenant dans le document de chaque scène :

- une **scène sans stations** (Vitrine, Démo, Hauteurs… : 13 scènes) reçoit ses objectifs à son chargement ; le Lab les suit, un export les garde ;
- le **montage autonome de chaque station** (45 montages) les reçoit de même ; c'est sur eux que `tests/sandbox-check.test.ts` vérifie chaque suite ;
- une **salle de présentation à stations** n'en déclare pas : ses stations sont indépendantes, et une seule liste ordonnée ne dit pas « cinq suites, chacune dans son ordre ».

La table reste la source unique de ces scènes (elle vit dans son propre morceau du paquet, 10,1 kB, chargé avec la scène) ; `tests/sandbox-check.test.ts` garde sa forme et vérifie en plus que chaque document porte bien sa suite et que le monde la suit.

## 6. Mesures

Banc de simulation (`npm run bench:sim`, `data/sim-bench-objectifs.json`, 78 salles dont 58 avec objectifs, 5 passes, minimum) : 312 empreintes finales identiques à la référence, l'état des objectifs mis à part. Tick sommé sur les salles : 228 µs au repos et 516 µs en conduite, contre 216 et 483 µs dans la passe précédente du même jour : écart de 6 à 7 %, sous le seuil de 15 % en dessous duquel rien n'est établi ([11 § 5](11-benchmarks.md)). **Aucun coût mesurable.**

Paquets : `session` 225,6 kB (+1,8 kB depuis le lot précédent, schéma et suivi compris), `why-dialog` 8,4 kB (+1,9), `level-dialog` 42,4 kB, `play` inchangé.

## 7. Limites

- Pas de groupes : une salle a une seule liste. Les salles à stations n'ont donc pas d'objectifs (§ 5).
- Le joueur ne voit pas les objectifs. Les lui montrer est une décision de design (texte, emplacement, révélation d'indices) : non faite.
- Le niveau se termine toujours par sa sortie. « Objectifs tous obtenus » ne déclenche rien ; pour qu'ils ouvrent la sortie, la sortie doit être câblée sur les mêmes signaux.
- Un instantané pris entre une action et le tick suivant est exact : le suivi est fait au moment où le signal change, pas à la vidange du bus d'événements.
- Changer le type d'un objet observé (un interrupteur devenu sélecteur) rend le document invalide : l'éditeur refuse le changement et le dit ; il faut retirer l'étape d'abord.
