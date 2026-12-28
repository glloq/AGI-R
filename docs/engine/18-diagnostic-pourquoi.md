# 18 — Diagnostic « Pourquoi ? »

État : **implémenté et testé** (unitaire et navigateur). Décision : [ADR 0050](../adr/0050-diagnostic-pourquoi.md). Répond au § 15 de la mission et aux points C, D, E et F de [08 § 5.2](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/08-audit-mecanismes-physique.md).

## 1. Ce que cela fait

Pour un objet du niveau (une porte, une sortie, un voyant), le diagnostic remonte le graphe de signaux jusqu'aux sources et répond à trois questions :

- que reçoit cet objet, entrée par entrée ;
- qu'attend chaque nœud de ses entrées pour que l'objet s'active ;
- quels objets bloquent, c'est-à-dire où le joueur ou l'auteur doit agir (lignes marquées « à faire »).

Exemple, salle de démonstration au départ :

```
Porte · Porte : inactif — attendu : actif
  entrée ← Autorisation de la porte · Porte logique ET : inactif — attendu : actif (toutes les entrées signalées sont nécessaires)
    entrée a ← Socle du module · Socle : inactif — attendu : actif ← à faire
    entrée b ← Interrupteur de la porte · Interrupteur : inactif — attendu : actif ← à faire
```

## 2. Où le trouver dans le Lab

| Endroit | Monde lu | Usage |
|---|---|---|
| Bouton **« Pourquoi ? »** de l'en-tête, pendant l'essai d'un niveau | Le monde en cours, à l'ouverture de la fenêtre | « J'ai tout fait et la porte reste fermée. » La liste propose d'abord une sortie, puis une porte, qui n'a pas son signal. |
| Inspecteur, section « Connexions », bloc **« Pourquoi ? (au départ du niveau) »** | Un monde neuf construit depuis le brouillon | « Que faut-il pour ouvrir ceci ? » Chaque ligne sélectionne son objet. |

Le bloc de l'inspecteur n'apparaît que pour un objet qui reçoit au moins un signal. Il n'est calculé que lorsqu'il est déplié.

## 3. Règles

1. **Pas de second évaluateur.** `explain` (`src/runtime/explain.ts`) lit les valeurs que le monde a déjà calculées (`World.signalValue`). Il ne recalcule aucun signal.
2. **Pur et hors du tick.** Aucun état, aucun abonnement, aucun coût par image : le calcul a lieu à l'ouverture de la fenêtre ou au changement de l'objet choisi. Un test vérifie que l'instantané du monde est identique avant et après.
3. **Données typées dans le runtime, phrases dans les applications** (`src/apps/why.ts`). Le Player ne charge ni l'un ni l'autre : le module est chargé à la première demande dans le Lab.
4. **Aucune expression dans les contenus.** Le diagnostic ne lit que les mécanismes et les liaisons existants.

## 4. Ce que chaque nœud demande à ses entrées

| Nœud | Pour devenir actif | Pour devenir inactif |
|---|---|---|
| ET | toutes les entrées actives | une entrée inactive suffit |
| OU | une entrée active suffit | toutes les entrées inactives |
| NON | entrée inactive | entrée active |
| OU exclusif, somme | une des entrées doit changer | idem |
| Sélecteur de signal ou de nombre | la branche choisie par `choix` | idem |
| Bascule | `mise à un` | `remise à zéro` |
| Comparateur, transmission, oui/non en nombre | le nombre reçu doit changer (la règle du comparateur est rappelée) | idem |
| Porte, sortie, voyant, lumière, minuterie, délai, ascenseur | leur entrée | leur entrée |
| Séquence, lecteur photo | désignés comme cause, sans blâmer leurs entrées ; leur raison est donnée dessous (§ 5) | idem |

Un nœud bloquant dont aucune entrée ne peut être blâmée est une **cause** : une commande, un capteur, une mémoire qui attend une suite d'actions, ou une porte logique dont l'entrée attendue n'est pas reliée (« rien n'est relié »).

Une boucle passant par une mémoire est suivie une fois ; le second passage est marqué « déjà montré plus haut ».

## 5. Raisons physiques

| Source | Raison donnée | État |
|---|---|---|
| Détecteur de rayon | Fin de chaque trajet qui l'atteint : reçu, mauvaise couleur, pas assez concentré. S'il est éteint et qu'aucun rayon ne l'atteint : fin de chaque trajet du niveau (arrêté par tel objet, absorbé, perdu, trop de rebonds), ou « aucun rayon ne l'atteint ». | **Implémenté et testé** |
| Capteur de lumière | Pour chaque lumière de la salle : éteinte, trop loin, ne pointe pas vers lui, masquée par un obstacle, ou l'éclaire. C'est le test du capteur lui-même (`illumination`), qui rend sa première raison d'échec. | **Implémenté et testé** |
| Lecteur photo | La première chose qui manque, du robot au lecteur : pas de projecteur dans ce niveau ; aucune photo à projeter ; la photo ne montre aucun indice ; elle montre un autre indice ; le projecteur est éteint ; le centre de la photo tombe sur tel objet (ou sur aucun). L'indice attendu est nommé. Une fois lu : « la bonne photo a été projetée dessus ». | **Implémenté et testé** |
| Matrice photosensible | Les cellules qui diffèrent du motif, une à une (« ligne 2 colonne 2 (sombre, attendue éclairée) »), sur le nombre de cellules qui comptent ; « aucune photo n'est projetée » quand c'est le cas. Six cellules sont nommées, le reste est compté. | **Implémenté et testé** |
| Plaque de poids | Poids posé, poids attendu et blocs comptés (empilements compris) : « poids posé : 3 pour 4 attendus (« Bloc bas », « Bloc haut ») ». | **Implémenté et testé** |
| Séquence | Étapes reconnues et entrée attendue ensuite : « suite : 1 sur 3 reconnue, attend ensuite l'entrée c (ordre : entrée a, entrée c, entrée b) » ; remise à zéro active signalée. | **Implémenté et testé** |
| Capteur de lumière, autres sources | lampe du robot, projection photo, couleur attendue | Absent |

Pour les sources sans raison, le diagnostic s'arrête à « attendu : actif ← à faire ».

Ces quatre raisons viennent de `World.detectorReason(id)` (type `DetectorReason` de `src/runtime/explain.ts`), sur le modèle de `lightReasons` : lecture seule, jamais appelée par le tick. Les phrases sont dans `detectorLines` (`src/apps/why.ts`).

| Raison | Test de la simulation réutilisé |
|---|---|
| Lecteur photo | les conditions de `readProjectedPhoto` et `readPhoto`, dans l'ordre où l'auteur les corrige ; même rayon central (`followRay`) |
| Matrice | `matrixMatches` lui-même : le tick s'arrête à la première cellule fausse, le diagnostic lui passe un relevé et les parcourt toutes |
| Plaque de poids | `PushBlocks.loads()`, dont `signals()` est désormais la comparaison au seuil |
| Séquence | `Sequence.state.progress`, déjà dans l'instantané |

Règle tenue : une raison vient toujours du test que la simulation applique, jamais d'un second calcul. `illuminates` est devenu `illumination(...) === 'lit'` ; le comportement du capteur est inchangé (suite de tests et 312 empreintes du banc de simulation).

## 6. Limites

- La fenêtre d'essai montre un état figé à son ouverture ; elle ne se met pas à jour seule.
- Les objectifs de niveau déclarés dans les données (point A de 08 § 5.2) sont faits depuis ([19](19-objectifs-de-niveau.md)) : quand le niveau en déclare, « Pourquoi ? » s'ouvre sur l'étape attendue.
- Pour un objet commandé par un nombre (miroir, coulisse), aucune valeur n'est « attendue » : l'arbre montre seulement les valeurs.
- Un capteur de lumière éteint ne dit rien de la lampe du robot ni de la projection photo qui pourraient l'éclairer.
- Un lecteur photo donne une seule raison à la fois, dans l'ordre où elles se corrigent : une mauvaise photo est signalée avant une mauvaise visée.

## 7. Tests

| Fichier | Vérifie |
|---|---|
| `tests/explain.test.ts` | arbre et causes pour ET, OU, NON, comparateur, sélecteur, bascule, boucle par une mémoire, entrée non reliée, détecteur de rayon ; salle de démonstration réelle ; monde inchangé ; texte des lignes ; détail d'un capteur de lumière |
| `tests/lighting.test.ts` | raison d'éclairement (portée, cône, obstacle) ; raisons d'un capteur réel, cohérentes avec son état ; monde inchangé |
| `tests/detector-reason.test.ts` | lecteur photo (six raisons, puis lu), matrice (rien projeté, image ouverte, diaphragme fermé : accord avec le tick), plaque de poids (scène du Lab et empilement), séquence (progression pas à pas dans la scène du Lab) ; monde inchangé ; tolérance du comparateur |
| `tests/e2e/why.spec.ts` | fenêtre d'essai avant et après l'appui sur l'interrupteur ; bloc de l'inspecteur ; une cause sélectionne son objet ; raison d'une plaque de poids |

## 8. Tolérance du comparateur (point E)

Le comparateur « Égal à » accepte un champ facultatif `tolerance` (0 à 100 000). Absent ou nul : égalité exacte, comme avant. Sinon le comparateur est actif quand l'écart au nombre attendu ne dépasse pas la tolérance. Le champ est refusé sur les autres modes (« Entre » sert déjà de fenêtre). Il appartient au schéma v21, introduit sur cette branche avec les objectifs : aucune migration supplémentaire.

| Endroit | Effet |
|---|---|
| `src/content/room.ts` | champ `tolerance` du mécanisme `compare`, validé |
| `compareNumber` (`src/content/signal-migration.ts`) | `|nombre − valeur| ≤ tolérance` ; sans tolérance, `===` |
| Inspecteur, section « Comparateur » | champ « Tolérance (±) », visible en mode « Égal à », écrit seulement s'il n'est pas nul |
| Phrases | « vaut 3 à 0.5 près », rappelé dans « Pourquoi ? » |

Usage : un nombre qui n'est pas un cran (une somme, la sortie d'une transmission à rapport fractionnaire). Mesure : aucune (fonction, pas optimisation) ; les 312 empreintes du banc de simulation sont identiques.
