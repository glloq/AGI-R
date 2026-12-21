# 124 — Les cinq IA dans Orchestrer (lot ORCH-IA)

Demande de greg (2026-12-20, 7 h) : « il manque encore à adapter toute la logique de gestion des
différentes ZIA dans Orchestrer ». L'onglet ZIA sait déjà faire parler ZIA, Rouge (id `noir`), Bleu,
Gris et Roux dans ses dialogues, chacune avec son humeur (docs/96, docs/98, docs/108). Orchestrer, qui
déclenche, ne savait parler que de ZIA.

## Ce qui manquait

| Où, dans Orchestrer | Avant | Après |
|---|---|---|
| Action « ZIA écrit » | toujours ZIA (le champ `who` existait dans les données depuis IA-3 mais n'avait pas de réglage) | **« Une IA écrit »** : premier champ « Qui parle » (5 noms, aux couleurs de l'IA) ; message, humeur, réplique type et note au nom de l'IA choisie |
| Phrase de la réaction | « ZIA écrit … » même pour Rouge | « Rouge écrit … », « Gris change d'humeur (fatiguée) » |
| Condition | « Humeur de ZIA » seulement | « Humeur de ZIA / Rouge / Bleu / Gris / Roux » (champ facultatif `who` du terme `ziaMood`) |
| Déclencheur | rien sur les humeurs | **« Humeur de <IA> devient … »** (`{ on: 'mood-becomes', mood, who? }`) |
| Nœud Condition des dialogues (onglet ZIA) | « Humeur de ZIA » | les mêmes 5 humeurs (même terme) |
| Index Logique | « Dialogues de ZIA » | « Dialogues des IA » |

Restent à ZIA seule, comme décidé avec greg (réponses 901-902) : l'affection pour R-01, les
mots-clés entendus au téléphone, le réseau (c'est le réseau du lieu, toutes les IA s'en servent).

## Données

- Terme `{ ziaMood, is, who? }` : `who` absent = ZIA. Un ancien niveau reste valide et lit la même
  chose. `TermReader.ziaMood(who?)` lit `ZiaRuntime.moodOf(who)` (monde, réactions, terminaux, mots-clés).
- Déclencheur `{ on: 'mood-becomes', mood, who? }` : part quand l'humeur de l'IA **devient** celle-ci
  (pas au premier regard du niveau, où rien n'a changé). Valeur précédente gardée dans `state.last`
  (déjà sauvée avec la partie).
- Champs facultatifs ajoutés : pas de montée de schéma, pas de migration (docs/80).

## Complexe

`parties/99-orchestrer-ia.ts` : quand **Roux devient vexée** (le joueur répond « Non » à sa caisse
dans le dialogue « Roux veut une caisse », lancé après un « oui » à ZIA), Gris le remarque ; puis,
**si Rouge est fière** (elle l'est depuis sa présentation à 16 s), Rouge recadre Roux et s'énerve ;
sinon Bleu apaise. Une seule fois.

## Suites possibles

- Une rangée de visages (comme dans l'onglet ZIA) au lieu de la liste « Qui parle ».
- Un nœud du graphe d'Orchestrer teinté de la couleur de l'IA qui parle.

## 2. Affection et mots entendus de chaque IA (lot ORCH-IA-2, 2026-12-21)

Après le lot ALL-IA (PR 365 : chaque IA a son affection, ses mots-clés et son téléphone), greg :
« ajouter la gestion des 5 ZIA dans Orchestrer ». Ce qui restait propre à ZIA dans Orchestrer :

| Où | Après |
|---|---|
| Conditions | un groupe par IA (ZIA, Rouge, Bleu, Gris, Roux) : « Humeur de », « Affection de (0 à 100) », « <IA> a entendu : » ses mots-clés et les familles de mots (champ `who` des termes `ziaAffection`, `ziaHeard`, posé par ALL-IA) |
| Déclencheurs | sujet « <IA> (humeur, affection) » : « devient <humeur> » ou **« a une affection qui atteint… »** (`{ on: 'affection-reaches', compare, value, who? }`, ne part qu'au passage du seuil, jamais au premier regard) |
| « Une IA écrit » | champ **« affection +/− »** (−100 à +100), sur l'affection de l'IA qui parle ; la phrase dit « (affection +10) » |

Reste commun aux cinq : le réseau (c'est celui du lieu).

Complexe (`parties/99-orchestrer-ia.ts`) : écrire deux fois « merci » à Roux au téléphone (C, choisir
« Roux ») fait passer son affection à 60 ; elle le dit, puis Bleu répond selon ce qu'elle a entendu
elle-même (merci ou pas).
