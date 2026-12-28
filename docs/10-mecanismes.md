# Mécanismes : l'inventaire

Un **mécanisme** est ce qui donne un comportement à un objet. Cette page les liste tous, avec leurs ports. Le schéma fait foi : `src/content/room.ts` (`ports` et `mechanismSchema`). `tests/doc-reference.test.ts` échoue si un type manque ici.

## Signaux

- Deux sortes seulement : **oui/non** et **nombre**. Un levier donne son cran (1 à N), jamais un angle.
- Une liaison va d'une sortie (`from`) à une entrée (`to`, `input`, qui vaut `in` par défaut). Une entrée reçoit une seule liaison, une sortie en alimente autant qu'on veut. Les deux doivent être de la même sorte.
- Un mécanisme **cadencé** (⏱) publie sa sortie au pas suivant. Une boucle de signaux doit en contenir un, sinon le niveau est refusé.
- Une entrée oui/non sans liaison vaut non, une entrée nombre sans liaison vaut zéro. Un comparateur sans nombre reste inactif.
- Une réaction d'Orchestrer peut commander toute entrée et lire toute sortie : voir [logique](reference/logique.md).

E = le joueur l'actionne.

## Commandes et capteurs

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `switch` | | oui/non, E | interrupteur va-et-vient |
| `timed-button` | | oui/non, E | actif pendant `seconds` |
| `counter` | | oui/non, E | actif après `presses` appuis |
| `step-button` | | nombre, E | un cran de plus à chaque appui, puis revient à 1 |
| `selector` | | nombre, E | position choisie parmi des noms |
| `keypad` | | nombre, E | nombre tapé puis validé |
| `lever`, `crank` | | nombre, E | cran choisi ; la manivelle fait le tour |
| `terminal` | | oui/non, E | question et réponses, ou programme ([docs/47](47-terminaux-programmables.md)) |
| `ai-console` | | oui/non, E | console à disquettes, support de ZIA |
| `plate` | | oui/non | R-01 est dessus |
| `weight-plate` | | oui/non | la masse posée atteint `threshold` |
| `zone` | | oui/non | R-01, un véhicule ou une pièce est dans le volume |
| `facing-sensor` | | oui/non | R-01 regarde la balise, à portée, sans obstacle |
| `security-camera` ⏱ | `in` alimentée | oui/non | voit R-01 dans son cône ([engine/29](engine/29-surveillance-impression.md)) |
| `light-sensor` | | oui/non | assez de lumière calculée |
| `decal` | | oui/non | marquage, affiche ; oui quand son indice est révélé |

## Portes et mouvements

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `door` | `in` | oui/non | porte ou trappe ; dit elle-même si elle est ouverte |
| `slider` | `in` nombre | | coulisse à la position donnée |
| `elevator` | `in` | oui/non | ascenseur ou plateforme ([docs/118](118-ascenseur-a-etages.md)) |
| `articulated` | `in`, `value` nombre | | pièce articulée d'un modèle importé |
| `gear` | `in` nombre | nombre | transmission : × `ratio` + `offset` |
| `animation` ⏱ | `start`, `stop`, `reset`, `pause`, `enable`, `reverse`, `speed`, `progress` | oui/non | commande une animation |
| `animation-state`, `animation-value` | | oui/non, nombre | lit une animation |
| `exit` | `in` | E | fin du niveau ou passage, fermée si `locked` |
| `teleport` | | | déplace R-01 sans qu'il le voie |
| `capsule` | | oui/non | départ et recharge ([docs/66](66-capsule-de-depart.md)) |

## Objets

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `item` | | E | objet à prendre : clé, disquette, module |
| `socket` | | oui/non, E | reçoit l'objet désigné |
| `push-block` | | E | caisse ou meuble à pousser, traîner, porter ([docs/193](193-porter-trainer-pousser.md), [docs/56](56-physique-du-deplacement.md)) |

## Logique, temps, nombres

Une réaction les remplace souvent. Ils restent utiles pour une logique permanente et courte.

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `not`, `and`, `or`, `xor` | `in` ; ou `a`, `b`, puis `c`, `d` si reliées | oui/non | `or` : au moins `atLeast` ; `xor` : exactement une |
| `latch` ⏱ | `set`, `reset`, `toggle` | oui/non | garde l'état ; priorité à `reset` |
| `signal-timer` ⏱ | `in` | oui/non | `hold` retarde, `pulse` allonge, `repeat` clignote |
| `tick-delay` ⏱ | `in` | oui/non | un pas de retard |
| `sequence` | `a`, `b`, `c`, `reset` | oui/non | bon ordre des appuis |
| `count` ⏱ | `up`, `down`, `reset` | nombre | compteur borné |
| `compare` | `in`, `with` nombres | oui/non | égal, au moins, au plus, entre, l'un de |
| `sum` | `a`, `b` nombres | nombre | + − × min max |
| `to-number` | `in` | nombre | oui/non vers deux valeurs |
| `boolean-select`, `number-select` | `a`, `b`, `select` | la valeur choisie | A si `select` est inactif, B sinon |
| `game-state` ⏱ | | oui/non | niveau commencé, étape prouvée, objectifs atteints |

## Lumière et optique

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `light` | `in` | | vraie lampe |
| `lamp` | `in` | | voyant |
| `projector` | `in` | | émetteur de rayon laser |
| `mirror` | `in`, `tilt` nombres | | plan ou courbe |
| `lens`, `aperture`, `splitter`, `prism` | `in` nombre | | lentille, diaphragme, séparateur, prisme |
| `optical-filter` | `in` | | ne laisse passer que son spectre |
| `receiver` | | oui/non | détecte un rayon |
| `photo-clue`, `photo-reader` | `angle` nombre pour le lecteur | oui/non | indice à photographier, lecteur qui le reconnaît |
| `photo-matrix` | | oui/non | motif de lumière reçu |
| `photo-projector` | `in` | oui/non, E | projecteur à disquette ([engine/20](engine/20-projecteur-a-disquette.md)) |

Guide complet : [docs/28](28-guide-enigmes-optiques.md).

## Sons, papiers et personnages

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `speaker` ⏱ | `in` | oui/non, E | annonce ou son ([engine/30](engine/30-haut-parleurs.md)) |
| `printer` ⏱ | `in` | oui/non | imprime une feuille |
| `clerk` ⏱ | `in` | oui/non, E | CLERK ([docs/197](197-clerk.md)) |
| `z-pet` ⏱ | `in` | oui/non, E | Z-PET ([docs/199](199-z-pet.md)) |

Les slimes, le robot chien, les bornes d'arcade et les tables d'énigme ne sont pas des types de cette liste : ce sont des champs d'un objet, pilotés par Orchestrer.

## Usine

| Type | Entrées | Sortie | Effet |
|---|---|---|---|
| `conveyor` ⏱ | `in`, `reverse`, `speed` nombre | oui/non | tapis |
| `part-source` ⏱ | `in` | oui/non | fait naître des pièces |
| `part-station` ⏱ | `in` | oui/non | machine qui transforme |
| `part-arm` ⏱ | `in` | oui/non | bras qui transfère |
| `part-merge` ⏱ | | oui/non | réunit des pièces |
| `part-stock` ⏱ | | oui/non | réserve |
| `part-exit` ⏱ | `in` | oui/non | sortie de ligne |

Réglages et branchements des machines : [docs/172](172-options-des-machines.md).

## Séquences

Configurer par exemple `{"type":"sequence","steps":["a","c","b"]}` et relier trois boutons aux entrées correspondantes. Un appui maintenu compte une seule fois. Une erreur conserve le plus long préfixe valide, et deux nouveaux appuis au même tick annulent la progression en cours. Un signal vrai sur `reset` revient à l’état initial et prend la priorité. Les séquences lisent les entrées au tick de simulation. Elles restent soumises à la validation des cycles.

## Inventaire et socles

Un robot peut transporter jusqu’à quatre modules dans une salle. Chaque module est unique. Un socle accepte l’identifiant indiqué dans son champ `item` et laisse récupérer le module tant qu’il reste une place libre. Combiner les sorties de deux socles avec une porte logique ET pour exiger les deux modules à la fois.

### Objets transportés entre salles (« item différé »)

Un objet peut suivre le robot d’une salle à l’autre grâce au champ `carry: { "key": "maintenance-fuse", "home": true }`. Dans une campagne, les salles qui déclarent la même clé partagent un seul objet. Une seule salle le déclare avec `home: true` : c’est là qu’il se trouve au départ. Les autres le déclarent avec `home: false`, et il n’y apparaît que si le robot l’apporte. Leur socle (`item`) l’accepte alors comme un module local.

- En quittant une salle, le robot emporte ses objets transportés. La salle de destination les reçoit si elle les déclare. Sinon, ils restent dans le sac du robot jusqu’à la prochaine salle qui les connaît.
- Un objet transporté se trouve toujours à un seul endroit : une salle ou le sac. La sauvegarde (`away` dans l’instantané de salle, `bag` dans le point de reprise) est refusée en bloc si un objet se retrouve à deux endroits.
- Recommencer une salle ne fait ni disparaître ni doubler un objet. Ceux qui sont ailleurs restent ailleurs, et ceux que le robot avait apportés lui sont rendus.
- Le Player affiche « Transporte : … ». Le manifeste est refusé si une clé n’a pas exactement une salle de départ.


## Lecture

E agit sur une commande simple. Sur un réglage, un écran ou un texte, il ouvre le panneau de l'objet ([ADR 0020](adr/0020-panneaux-d-interaction-focalises.md)). Tout objet peut porter une fiche `inspect` : `title` (40 caractères), `text` (600) et/ou `artwork`. Le joueur la lit jusqu'à 2,5 m s'il voit l'objet.

## Terminal et optique pilotée

Le terminal accepte plusieurs réponses. Il compare après retrait des espaces de bord, normalisation Unicode NFC et conversion en minuscules. Les accents significatifs restent distincts. Les réponses sont des données locales de la scène et ne constituent pas un contrôle d’accès.

Chaque projecteur émet initialement les trois canaux RGB. Un filtre conserve uniquement les canaux de son spectre. Ainsi, deux filtres rouge et bleu successifs arrêtent le faisceau. Un détecteur sans `spectrum` accepte tous les faisceaux, tandis qu’un détecteur configuré exige le spectre exact. Les choix sont `red`, `green`, `blue`, `cyan`, `magenta`, `yellow` et `white`. Le calcul est indépendant du profil de rendu.

La géométrie et les signaux des obturateurs, filtres et projecteurs commandés participent aux dépendances optiques. Le validateur refuse une boucle immédiate entre détecteur et commande optique. Utiliser une mémoire `tick-delay` pour insérer un tick entre les deux.

Ajouter un mécanisme : [architecture](02-architecture.md#ajouter-un-mécanisme).
