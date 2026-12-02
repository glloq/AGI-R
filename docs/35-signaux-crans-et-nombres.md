# Signaux : crans et nombres plutôt qu'angles — audit et proposition

Statut : proposition, en attente des décisions du concepteur (§ 7). Audit sur `700f988` (2026-12-02).
Contrats en vigueur, que ce document ne remplace pas : [04 Mécanismes](04-mechanisms.md), [10 Mécanismes (référence)](10-mecanismes.md), [27 Moteur optique](27-moteur-optique-faisabilite.md) (parité `tests/optics-parity.test.ts`), [34 Inspecteur contextuel](34-inspecteur-contextuel.md).

Remarque du concepteur : « suivre l'angle des leviers » n'est pas intuitif. Un levier ou un bouton devrait plutôt envoyer **un nombre** (ou un oui/non). Il y aura plusieurs sortes de leviers et de boutons à plusieurs crans. Se limiter au booléen et à l'angle rend la logique entre objets peu lisible.

## 1. Ce qui existe

Deux types de signaux (`content/room.ts`, `ports`) : **oui/non** et **angle** (en radians).

| Rôle | Mécanismes | Ce qu'ils font de l'angle |
|---|---|---|
| Émettent un angle | levier (`detents` en radians), manivelle (`cran × 2π / stops`), transmission (`entrée × ratio + phase`), somme d'angles, sélecteur d'angle | Le **cran choisi** par le joueur sort sous la forme d'un angle |
| Reçoivent un angle et bougent | miroir (et son entrée `tilt`), lentille, séparateur, prisme, diaphragme (ouverture à π/2), coulisse (`radians` pour la course complète) | L'angle reçu **devient** leur orientation ou leur ouverture |
| Transforment un angle | transmission (rapport, phase), somme, sélecteur ; rapport `factor` d'une liaison | Calcul en radians |
| Comparent un angle | seuil (`≥ radians`), fenêtre (`target ± tolerance`, modulo un tour) | Conversion en oui/non |

**Usage mesuré** (73 scènes du Lab, stations et salles de campagne) : 75 liaisons d'angle dans 35 scènes, contre 281 liaisons oui/non. Les sources d'angle sont 35 leviers, 22 manivelles et 14 transmissions. Les liaisons les plus fréquentes :

| Liaison | Nombre |
|---|---|
| levier → miroir | 12 |
| manivelle → miroir | 8 |
| levier → lentille | 8 |
| levier → transmission | 7 |
| transmission → fenêtre d'angle | 5 |
| manivelle → coulisse | 4 |
| transmission → diaphragme | 4 |

Le rapport `factor` est utilisé 8 fois.

## 2. Le problème

1. **Un angle mélange deux choses** : ce que le joueur a **choisi** (le cran 2 sur 3) et la façon dont une pièce **bouge** (le miroir tourne de 30°). Pour ouvrir une porte au cran 2, l'auteur doit traduire le cran en radians, puis régler une fenêtre « 0,52 rad ± 0,1 ». La fenêtre affiche désormais des degrés (INS-2), mais il reste une conversion à faire de tête.
2. **Le levier décide de l'orientation du miroir.** Changer l'écart des crans du levier fait tourner autrement tous les miroirs qu'il commande. La position d'un miroir devrait appartenir au miroir.
3. **Rien pour plusieurs crans sans rotation** : sélecteur à 4 positions, bouton à plusieurs pressions, clavier à chiffres, compteur qui annonce son nombre. Tout passe par un angle fictif.
4. **Le calcul en radians** (somme, rapport, phase, modulo un tour) donne des égalités fragiles : deux manivelles de crans différents ne tombent pas juste.

## 3. Proposition : trois idées

**Idée 1 : deux types de signal pour l'auteur, oui/non et nombre.**
- **Oui/non** : inchangé.
- **Nombre** : un entier. C'est un cran (1, 2, 3…), un compte ou un code. Il est exact (aucun arrondi) et rejouable à l'identique.
- L'angle disparaît des liaisons. Il ne reste qu'à l'intérieur des pièces qui bougent.

**Idée 2 : les commandes envoient leur cran.**

| Commande | Sortie |
|---|---|
| Interrupteur, bouton, plaque, terminal… | oui/non (inchangé) |
| Levier à N crans | nombre : le cran choisi, 1 à N |
| Manivelle à N crans | nombre : la position, 1 à N, qui revient à 1 après un tour (voir Q2) |
| Nouveaux : sélecteur rotatif, bouton à N positions, clavier à chiffres | nombre |
| Compteur | oui/non comme aujourd'hui, plus (option) le nombre d'appuis |

Le dessin du levier (l'écart visuel de ses crans dans le panneau du joueur) reste un réglage d'**apparence** du levier. Il ne change plus le signal.

**Idée 3 : chaque pièce qui bouge déclare ses positions.**

Un miroir, une lentille, un prisme, un séparateur, une coulisse ou un diaphragme reçoit un nombre et le traduit lui-même. Deux formes :
- **régulière** (le cas courant) : « position de départ 0°, puis 15° par cran » ; pour une coulisse, « fermée, puis 25 % par cran » ;
- **tableau** (cas d'énigme) : « cran 1 → 0°, cran 2 → 40°, cran 3 → −10° ».

L'inspecteur l'affiche dans la fiche du miroir : « Tourne selon le cran de : Levier A », suivi des positions, avec un aperçu.

**La logique travaille sur des nombres, en mots :**

| Aujourd'hui | Proposé |
|---|---|
| Fenêtre d'angle (`target ± tolerance`) | **Comparateur** : égal à / entre / au moins / au plus → oui/non |
| Seuil d'angle | Comparateur « au moins » |
| Somme d'angles | **Somme** de nombres (et différence) |
| Transmission (rapport, phase) | **Opération** : × et + sur un nombre (ou supprimée : les positions de la pièce font le travail) |
| Sélecteur d'angle | **Sélecteur de nombre** |
| Rapport `factor` d'une liaison | Retiré : les positions de la pièce le remplacent |
| — | Nouveau : **Convertisseur oui/non → nombre** (non = 0, oui = 1), pour additionner des interrupteurs |

Exemples lus dans l'inspecteur :
- « La porte s'ouvre quand : *Levier A* est au cran 3 » : un comparateur « égal à 3 », proposé directement dans la liste « commandée par ».
- « Le miroir tourne selon le cran de *Manivelle* : 0°, 22,5°, 45°… (22,5° par cran) ».
- « Le coffre s'ouvre quand : *Levier A* + *Levier B* = 5 » : somme, puis comparateur.

## 4. Ce que cela ne change pas

- **L'optique** : l'angle final de chaque miroir ou lentille, pour chaque position des commandes, est le même qu'avant la migration. La parité optique (`tests/optics-parity.test.ts`) et les solutions des salles doivent rester identiques, ce qui sera vérifié par un test.
- **Le panneau du joueur** : le levier et la manivelle gardent leur cadran ou leur arc de crans, et leur jeu au clavier.
- Les liaisons oui/non (281), qui représentent l'essentiel.

## 5. Migration (schéma v16)

Elle est explicite, pure et testée :
- **Leviers et manivelles** : leur sortie devient le numéro de cran.
- **Pièce qui recevait un angle venu d'une seule commande**, directement ou à travers des transmissions et des rapports : elle reçoit un **tableau de positions** calculé en évaluant l'ancienne chaîne pour chaque cran de la commande. Le résultat est exactement le même, même avec un rapport ou une phase. Quand le tableau est régulier, il est réécrit sous la forme régulière.
- **Fenêtre et seuil d'angle** : ils deviennent un comparateur sur les crans qui les activaient, calculés de la même façon (par exemple « égal à 2 », « entre 2 et 3 »).
- **Somme de deux manivelles** (2 scènes) : réécrite en somme de crans quand les deux manivelles ont le même nombre de crans, ce qui donne le même angle. Sinon, tableau à deux entrées. Ce cas est à vérifier au cas par cas.
- **Sauvegardes et instantanés** : la valeur d'un levier ou d'une manivelle passe d'un angle à un cran. Il faut migrer les sauvegardes IndexedDB (v2 → v3) et les points de reprise, sinon ils sont refusés proprement.
- **Tests** :
  - pour chaque scène et salle de campagne, toutes les positions des commandes donnent les mêmes orientations et les mêmes sorties qu'avant (comparaison exhaustive, au plus quelques centaines de combinaisons par salle) ;
  - parité optique ;
  - rejeux des campagnes ;
  - e2e des énigmes d'optique.

## 6. Lots proposés

| Lot | Contenu |
|---|---|
| SN-1 | Type **nombre** dans le moteur ; levier et manivelle émettent leur cran ; positions des pièces (régulières et tableau) ; comparateur, somme, sélecteur, opération ; schéma v16 et migration exacte ; tests d'équivalence sur toutes les salles |
| SN-2 | Inspecteur : fiche « Tourne selon le cran de… » avec les positions et un aperçu ; comparateur proposé dans « commandée par » (« quand *Levier A* est au cran… ») ; retrait du rapport de liaison et des degrés de la logique |
| SN-3 | Nouvelles commandes à plusieurs crans : sélecteur rotatif, bouton à N positions, clavier à chiffres (panneau du joueur, kit, catalogue) |
| SN-4 | Sauvegardes v3 et documentation (docs/10, docs/22, docs/27, docs/28 guide optique) |

## 7. Décisions attendues

| # | Question | Proposition |
|---|---|---|
| Q1 | Garder un type « angle » visible pour l'auteur, ou n'avoir que oui/non et nombre ? | Seulement oui/non et nombre. L'angle n'existe plus qu'à l'intérieur d'une pièce qui bouge |
| Q2 | La manivelle donne sa **position** (1…N, puis retour à 1), ou le **nombre de crans tournés** depuis le départ (peut dépasser N, ou être négatif) ? | La position, comme aujourd'hui. Le compte de tours pourra devenir une option de la manivelle |
| Q3 | Crans numérotés à partir de 1 ou de 0 ? | À partir de 1, comme dans le panneau du joueur (« Cran 1 sur 3 ») |
| Q4 | Positions d'une pièce : forme régulière, tableau, ou les deux ? | Les deux, la forme régulière par défaut |
| Q5 | Garder la transmission (× et + sur un nombre) ? | Oui, sous le nom « Opération » pour les cas rares. La migration n'en a plus besoin, car les tableaux de positions la remplacent |
| Q6 | Ordre : SN-1 et SN-2 ensemble (moteur et inspecteur), puis SN-3 (nouvelles commandes) ? | Oui |
