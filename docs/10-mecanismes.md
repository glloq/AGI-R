# Assembler des mécanismes dans Studio

1. Ouvrir Studio et choisir un exemple ou importer un fichier JSON local. Le bouton de remplacement charge le JSON de l’exemple dans l’éditeur. L’import vérifie le fichier avant de remplacer le texte.
2. Modifier les entités et leurs liaisons. Chaque identifiant est unique dans la salle. Le catalogue Studio affiche les ports acceptés.
3. Cliquer sur « Jouer ici » pour valider et essayer les modifications. Les changements de signaux apparaissent dans la trace.
4. Exporter le JSON pour conserver la salle. Le schéma exportable aide un éditeur externe à compléter les propriétés. Studio vérifie en plus les références, les types des liaisons et les cycles. Un GLB peut fournir la géométrie avec les mêmes identifiants `agirId`.

## Liaisons

`from` désigne l’entité source et `to` l’entité cible. Le champ `input` sélectionne le port d’entrée. Il vaut `in` par défaut, ce qui préserve les anciennes salles v1. Un port reçoit au plus une liaison et une sortie peut alimenter plusieurs ports. Les entrées et sorties doivent avoir le même type : **oui/non** ou **nombre** (schéma v16, [docs/35](35-signaux-crans-et-nombres.md)). Un levier ou une manivelle envoie son **cran** (1 à N) ; une pièce qui bouge (miroir, lentille, séparateur, prisme, diaphragme, coulisse, transmission) traduit le nombre reçu par ses **positions** (`positions` : `{ start, step }`, cran 1 à `start` puis `step` par cran, ou `{ table: [...] }`, une valeur par cran ; degrés pour ce qui tourne, pourcentage pour la course d’une coulisse et l’ouverture d’un diaphragme). Sans commande, une pièce qui déclare des positions se tient à celle du cran 1. Les liaisons n’ont plus de rapport `factor` (avant v16, les angles circulaient en radians ; la migration v15 → v16 est exacte et vérifiée sur toutes les salles). Les cycles combinatoires sont refusés. Une boucle de rétroaction peut passer par une mémoire `tick-delay`.

```json
[
  {"from":"enable","to":"interlock","input":"a"},
  {"from":"pulse","to":"interlock","input":"b"},
  {"from":"interlock","to":"gate"}
]
```

## Composants combinables

| Type | Entrées | Sortie ou effet |
|---|---|---|
| `signal-timer` | `in` booléen | Selon `mode` (v31). `hold` (défaut) : actif après `seconds` continues, une interruption remet le délai à zéro. `pulse` : actif pendant `seconds` à chaque front montant de l’entrée, même si elle retombe ; un nouveau front relance la durée. `repeat` : s’allume et s’éteint, un cycle par `seconds` (allumé la première moitié) ; sans fil sur l’entrée il tourne toujours, avec un fil il ne tourne que tant qu’elle est active et repart du début |
| `latch` | `set`, `reset`, `toggle` booléens | Mémorise l’activation. `toggle` (v31) inverse l’état à chaque front montant : « à chaque appui ». Priorité : remise à zéro, puis `set`, puis `toggle` |
| `count` | `up`, `down`, `reset` booléens | v31. « Compteur de signaux » : nombre qui gagne 1 à chaque front montant de `up`, perd 1 à chaque front de `down`, vaut `min` tant que `reset` est actif. Borné entre `min` et `max` (défaut 0 et 9) ; avec `wrap: true`, il reboucle d’une borne à l’autre. À lire avec un comparateur |
| `game-state` | | v31. « État du jeu » : actif selon `read`. `started` : dès le premier pas du niveau. `complete` : quand les objectifs du niveau sont atteints. `objective` : quand l’étape `step` des objectifs est prouvée. Lu un pas plus tard |
| `tick-delay` | `in` booléen | Échantillonne son entrée au tick suivant. `initial` vaut faux par défaut |
| `sequence` | `a`, `b`, `c`, `reset` | Mémorise l’ordre des fronts montants défini dans `steps`. Sortie maintenue jusqu’au reset |
| `switch` | | Booléen alterné avec E |
| `timed-button` | | Booléen actif pendant `seconds` de simulation. Une nouvelle pression relance le délai |
| `counter` | | Actif après `presses` interactions. L’interaction suivante remet le compteur à zéro |
| `facing-sensor` | | Actif si le robot vise la balise dans un cône de demi-angle `halfAngle` (radians), à moins de `range` mètres et sans obstacle. Échantillonné au tick |
| `security-camera` | `in` booléen (alimentée, facultatif) | Actif si R-01 (centre ou œil) est dans son cône (`range`, `halfAngle`), sans obstacle ; la tête balaie ±`sweep` autour de `yaw` en `period` s, inclinée de `pitch`, et suit R-01 avec `track` (v29, docs/engine/29). Échantillonné au tick |
| `printer` | `in` booléen | Au front montant, imprime en `seconds` le marquage `sheet`, caché jusque-là, une seule fois ; actif une fois la feuille sortie (v29, docs/engine/29) |
| `speaker` | `in` booléen (facultatif) ; E | Au front montant ou à l’appui, annonce `message` (sous-titre, carnet) et joue `tones` (chiffres 0–9, écrits aussi) pendant `seconds` au moins ; actif pendant l’annonce (v30, docs/engine/30) |
| `push-block` | | Bloc solide poussé par R-01 qui roule contre lui (ralenti à 0,45 m/s, jusqu’au contact d’un obstacle) ou avec E d’un pas `step` (2 à 10 cm, 5 cm par défaut, v39). Le trajet est vérifié contre les obstacles ; ce qui est posé dessus part avec lui. `weight` définit sa masse logique ([ADR 0086](adr/0086-poussee-au-contact.md)). Avec `physics` (v60) : masse physique, seuil, élan, gravité, glissement sur rampe ([docs/56 § 8](56-physique-du-deplacement.md)) |
| `weight-plate` | | Additionne la masse des blocs dont le centre repose sur la plaque. Sortie vraie à partir de `threshold`. Déclarer `solid: false` |
| `plate` | | Actif tant que le centre du robot se trouve au-dessus de son rectangle. Déclarer `solid: false` |
| `socket` | | Actif si l’objet `item` désigné est posé |
| `lever` | | Nombre : le cran choisi (1 à N). `detents` (radians, croissants) ne règle que le dessin du levier et de son panneau. E ouvre son panneau : le joueur choisit un cran (flèches, glisser, clic). L’action `interact` (anciens rejeux) avance d’un cran et inverse le parcours aux butées |
| `gear` | `in` nombre | « Transmission (× et +) » : sortie égale à l’entrée multipliée par `ratio`, plus `offset`. Elle tourne visiblement selon ses `positions` (une silhouette qui fait une ombre, un engrenage) |
| `selector` | | v18. Sélecteur rotatif : nombre, la position choisie (1 à N) parmi `labels` (2 à 12 noms). E passe à la suivante ; son panneau montre les noms |
| `step-button` | | v18. Bouton à crans : nombre, 1 à `count` ; chaque appui (E) passe au cran suivant puis revient à 1. `labels` facultatif (un nom par cran) |
| `keypad` | | v18. Clavier à chiffres : nombre tapé puis validé dans son panneau (0 au départ), `digits` chiffres au plus (1 à 6). Avec un comparateur « égal à », un code |
| `crank` | | Nombre : sa position, 1 à `stops`, qui revient à 1 après un tour. E ouvre son cadran : le joueur va directement à un cran, en avant comme en arrière |
| `not`, `and`, `or`, `xor` | `in` pour NON ; `a`, `b`, `c`, `d` pour les autres (v32) | Booléen. `a` et `b` comptent toujours (sans fil : inactives) ; `c` et `d` comptent une fois reliées. `and` : toutes celles qui comptent. `or` : au moins `atLeast` d’entre elles (entier de 1 à 4, absent : 1). `xor` : exactement une |
| `sum` | `a`, `b` nombres | « Calcul » : selon `operation` (v31, défaut `add`), A + B, A − B (`subtract`), A × B (`multiply`), le plus petit (`min`) ou le plus grand (`max`) |
| `compare` | `in` nombre ; `with` nombre, facultative (v32) | Comparateur : actif si le nombre est égal à `value`, au moins (`at-least`), au plus (`at-most`), entre `value` et `max` (`between`), ou l’un de `values` (`one-of`). « Égal à » accepte une marge facultative `tolerance` (absente : égalité exacte). Un nombre relié à `with` prend la place de `value` pour `equal`, `at-least` et `at-most` ; `between` et `one-of` l’ignorent. Remplace le seuil et la fenêtre d’angle |
| `to-number` | `in` booléen | « Valeur » : `high` si l’entrée est active, sinon `low` (v31, défaut 1 et 0 : additionner des interrupteurs). Sans fil sur l’entrée, un nombre fixe : `low` |
| `projector`, `mirror`, `receiver` | `in` nombre pour le miroir (et `tilt` pour un miroir à cardan, avec `tiltPositions`) | Le projecteur trace un rayon 3D avec un azimut `radians` et une élévation facultative `elevation`, en radians. Un miroir plan réfléchit selon son axe de rotation X, Y ou Z. Avec `controlled: true`, son entrée `in` booléenne commande l’émission. Ensuite, le miroir le réfléchit et le détecteur produit un booléen |
| `optical-filter` | `in` booléen si commandé | Transmet les canaux RGB définis par `spectrum`. Un filtre commandé hors tension laisse passer le rayon |
| `photo-clue` | | Surface solide photographiable avec un identifiant `code` |
| `photo-reader` | | Sortie maintenue après projection d’une photo dont le code correspond |
| `photo-projector` | `in` booléen si commandé | Projecteur à disquette (schéma v22) : E y glisse la disquette photo du robot, E la reprend. Projette la photo de la disquette insérée selon `radians`, `elevation` facultative et `throwRatio` (0,6 à 2,5), avec les mêmes miroirs, lentilles, filtres et capteurs que le projecteur du robot. Sortie active tant qu’il projette. Deux au plus par salle ([docs/engine/20](engine/20-projecteur-a-disquette.md)) |
| `exit` | `in` booléen | Passage activé par E. Si `locked` vaut vrai, le signal doit être actif |
| `terminal` | | Booléen maintenu après validation d’une réponse locale. `prompt`, `answers`, `hint` facultatif |
| `slider` | `in` nombre | Translation linéaire de zéro à `travel`, selon ses `positions` en pourcentage de la course (bornées à 0–100 %). Une coulisse solide avec `blocksLight: true` occulte le rayon |
| `boolean-select`, `number-select` | `a`, `b`, `select` booléen | Sélection de A si le signal est faux ou absent, B sinon |
| `door`, `lamp` | `in` booléen | Translation `travel` (ou quart de tour sur gonds, `swing`, v27 ; charnière horizontale ±y, v28) dessinée sur `seconds`, ou indicateur visuel |

Une entrée booléenne absente vaut faux pour les opérateurs binaires. NON reste inactif sans entrée. Une entrée numérique absente vaut zéro pour la somme et le sélecteur. Le comparateur reste inactif sans nombre. Si la fin d’une temporisation ou la sortie d’une plaque ferait refermer une porte sur le robot, le moteur conserve l’état courant et réessaie au prochain tick.

## Séquences

Configurer par exemple `{"type":"sequence","steps":["a","c","b"]}` et relier trois boutons aux entrées correspondantes. Un appui maintenu compte une seule fois. Une erreur conserve le plus long préfixe valide, et deux nouveaux appuis au même tick annulent la progression en cours. Un signal vrai sur `reset` revient à l’état initial et prend la priorité. Les séquences lisent les entrées au tick de simulation. Elles restent soumises à la validation des cycles.

## Rétroaction

« Mémoire et réinitialisation » montre une mémoire booléenne qui se maintient par une porte OU après la fin de l’impulsion. Une seconde impulsion interrompt la rétroaction. La minuterie, la bascule et les mémoires lisent les mêmes signaux avant de publier leurs sorties ensemble. La sortie d’un composant cadencé n’atteint l’entrée d’un autre composant cadencé qu’au tick suivant. Si une mise à jour du lot bloquerait le robot dans une porte, le moteur conserve les valeurs précédentes et réévalue la transition au tick suivant.

## Inventaire et socles

Un robot peut transporter jusqu’à quatre modules dans une salle. Chaque module est unique. Un socle accepte l’identifiant indiqué dans son champ `item` et laisse récupérer le module tant qu’il reste une place libre. Combiner les sorties de deux socles avec une porte logique ET pour exiger les deux modules à la fois.

### Objets transportés entre salles (« item différé »)

Un objet peut suivre le robot d’une salle à l’autre grâce au champ `carry: { "key": "maintenance-fuse", "home": true }`. Dans une campagne, les salles qui déclarent la même clé partagent un seul objet. Une seule salle le déclare avec `home: true` : c’est là qu’il se trouve au départ. Les autres le déclarent avec `home: false`, et il n’y apparaît que si le robot l’apporte. Leur socle (`item`) l’accepte alors comme un module local.

- En quittant une salle, le robot emporte ses objets transportés. La salle de destination les reçoit si elle les déclare. Sinon, ils restent dans le sac du robot jusqu’à la prochaine salle qui les connaît.
- Un objet transporté se trouve toujours à un seul endroit : une salle ou le sac. La sauvegarde (`away` dans l’instantané de salle, `bag` dans le point de reprise) est refusée en bloc si un objet se retrouve à deux endroits.
- Recommencer une salle ne fait ni disparaître ni doubler un objet. Ceux qui sont ailleurs restent ailleurs, et ceux que le robot avait apportés lui sont rendus.
- Le Player affiche « Transporte : … ». Le manifeste est refusé si une clé n’a pas exactement une salle de départ.

Exemple de la campagne : le fusible de maintenance de la salle des relais traverse la baie optique et la chambre forte dans le sac. Il alimente ensuite le boîtier de maintenance du cœur du complexe. Ce bonus ne bloque pas le chemin principal.

## Panneaux d’interaction et lecture

E agit directement sur une commande à action unique : interrupteur, bouton, module, socle, bloc ou sortie. Il ouvre le **panneau de l’objet** dans trois cas ([étude et implémentation](22-interactions-focalisees.md), [ADR 0020](adr/0020-panneaux-d-interaction-focalises.md)) :
- un réglage : cadran de la manivelle, crans du levier ;
- un écran : terminal à réponse, console AGI-R avec ses boutons et le choix de la disquette ;
- quelque chose à lire.

Le panneau agit par des actions de monde typées (`set-step`, `console`), rejouables et validées par le monde. Tab change de cible, un clic sur un objet à portée l’ouvre, et Échap ou E referment le panneau.

**Lecture (schéma v6)** : toute entité peut porter une fiche `inspect` : `title` facultatif (40 caractères), `text` (600 caractères) et/ou `artwork` (œuvre procédurale). Le joueur la lit nette avec E jusqu’à 2,5 m, si l’entité est visible et non occultée. Les marquages `clue` sont lisibles sans fiche : le panneau repeint leur texte, document, symbole, œuvre ou image à pleine résolution. Le bouton « Noter dans le carnet » y ajoute une note de lecture.

```json
{ "id": "plaque", "label": "Plaque gravée", "position": [-1.9, 0.35, 1.3], "size": [0.3, 0.2, 0.04], "color": "#b9b2a3", "solid": true,
  "inspect": { "title": "Plaque gravée", "text": "Levier : cran haut. Manivelle : trois crans." } }
```

## Carnet du robot

Le carnet (touche **N**, bouton « Carnet » du Player) garde ce que le joueur a rencontré. Le moteur ne le remplit qu’avec du texte tiré des données de la salle, jamais avec une solution que le joueur n’a pas vue :

- la question d’un terminal, dès qu’on l’ouvre, puis son indice une fois déplié, puis la réponse acceptée ;
- le texte d’une disquette lue à une console ;
- ce qui a été lu dans un panneau, avec « Noter dans le carnet » ;
- le texte d’un indice photographié en vue robot : texte, document ou nom d’un symbole peint (`clue`) et révélé, à au moins 3 % de la largeur du cadre, ou une plaque photo. La sélection se fait par la géométrie, jamais par les pixels.

Une note par élément vu (même clé : mise à jour sans doublon), 60 notes au plus, classées par salle. Dans le Player, le carnet est enregistré avec la visite (`notes`, absent des anciennes sauvegardes). Dans le Lab et le Studio, chaque session a son propre carnet.

## Hauteurs : rampes, escaliers, plateformes

- **Rampe** (`shape: "ramp"`, `slope`) : pente continue de 30 cm par mètre au plus.
- **Escalier** (`shape: "stairs"`, `slope`) : la même boîte, mais montée par marches de 6 cm au plus, que le robot franchit comme des seuils. Il peut donc être deux fois plus raide qu’une rampe (60 cm par mètre). Une contremarche se trouve au pied et la dernière marche affleure le palier. Comme la rampe, il n’est ni solide ni un mécanisme, et on ne le franchit pas par le flanc côté haut.
- **Blocs poussés** : poussés au-delà d’un rebord, ils tombent sur ce qui se trouve dessous (ou au sol). Une plaque de poids les compte là où ils tombent.
- **Plateformes suspendues** : une dalle solide posée sur des piliers laisse passer le robot dessous dès que l’espace libre dépasse sa hauteur, car les collisions tiennent compte de l’étage. Des garde-corps de 30 cm bloquent le robot ; un bord sans garde-corps le laisse tomber.
- La salle « Hauteurs et passerelles » réunit tout cela sur trois niveaux sous 4 m : sol, mezzanine à 1,2 m, sommet et passerelle à 2,4 m, avec deux escaliers, deux ascenseurs, un dessous de mezzanine et un coin de chute.

### Matériaux physiques et équilibre (v60)

Toute entité solide, rampe ou escalier peut porter `physics` : un preset (béton, métal, métal poli, métal huileux, bois, caoutchouc, glace, plastique, gravier, personnalisée) et, au besoin, adhérence, friction, résistance. Le béton est la référence : sans `physics`, R‑01 roule comme avant. Au‑dessus du sol de base, R‑01 tient sur un bord tant que son centre de gravité a un sol, vacille, puis bascule ; les trois modes n'ont pas le même équilibre ni la même poussée. Détail, tables et guide : [docs/56](56-physique-du-deplacement.md), [ADR 0132](adr/0132-physique-du-deplacement.md).

## Terminal et optique pilotée

Le terminal accepte plusieurs réponses. Il compare après retrait des espaces de bord, normalisation Unicode NFC et conversion en minuscules. Les accents significatifs restent distincts. Les réponses sont des données locales de la scène et ne constituent pas un contrôle d’accès.

Chaque projecteur émet initialement les trois canaux RGB. Un filtre conserve uniquement les canaux de son spectre. Ainsi, deux filtres rouge et bleu successifs arrêtent le faisceau. Un détecteur sans `spectrum` accepte tous les faisceaux, tandis qu’un détecteur configuré exige le spectre exact. Les choix sont `red`, `green`, `blue`, `cyan`, `magenta`, `yellow` et `white`. Le calcul est indépendant du profil de rendu.

La géométrie et les signaux des obturateurs, filtres et projecteurs commandés participent aux dépendances optiques. Le validateur refuse une boucle immédiate entre détecteur et commande optique. Utiliser une mémoire `tick-delay` pour insérer un tick entre les deux.

## Étendre le moteur

Déclarer la structure et les ports d’un nouveau type dans `src/content/room.ts`. Ajouter les opérateurs purs au registre dans `src/runtime/signals.ts`. Les sources qui dépendent des interactions ou de la simulation sont mises à jour dans `src/runtime/world.ts`, qui applique aussi les vérifications de collision. Le rendu dans `src/rendering/view.ts` est requis lorsqu’un type a une représentation dédiée. Ajouter une scène JSON à `src/content/lab-scenes.ts` pour la rendre accessible dans le Lab et Studio, puis couvrir le comportement dans les tests.


## Indice photographique

Photographier en vue robot avec E en visant le centre de la plaque. La première surface solide rencontrée dans l’axe de la vue détermine l’indice enregistré. Projeter avec P sur un lecteur configuré avec le même code. La reconnaissance par la géométrie reste identique dans tous les profils. Une nouvelle photo remplace l’image et son éventuel indice. La reconnaissance reste active jusqu’à la réinitialisation de la salle.


### Secrets visuels en deux images (moiré, partage)

Un secret visuel ne contient pas de code : il se compose de deux **images**. L’image A se photographie, et l’image B est un marquage `texture` qui reçoit la projection. Le projecteur du robot est une vraie lampe dont la diapositive est la photo. La lumière multiplie la couleur de B, de sorte que la photo de A projetée sur B montre A × B, comme deux transparents empilés. Avec le **partage aléatoire**, chaque image seule est du bruit et le secret apparaît en noir sur la superposition. Avec le **moiré**, deux trames de lignes se superposent. Alignées, elles montrent le secret. Un écart d’échelle ou d’angle fait apparaître des franges.

- Les images viennent de la bibliothèque livrée (`img-…`, `src/content/images/library.json`) ou importées dans le Studio comme textures (`tex-…`), posées en matériau d’une face.
- La photo note par la géométrie les images marquées présentes dans son cadre. Le projecteur passe à 1:1 : projetée depuis la distance de prise de vue, l’image retrouve sa taille.
- Un marquage avec `match: { "image": "<id de A>", "snap": true }` est un **écran de superposition**. Il ne brille pas et son albédo est gris. Une projection proche (décalage, taille, incidence) y est calée exactement. Avec `snap: false`, l’alignement reste manuel.
- Le joueur lit le secret et le saisit à un terminal relié à la porte. Le moteur ne lit jamais les pixels.

Les anciens champs `cipher` et `moire` du lecteur photo sont retirés par la migration v4 → v5 ([ADR 0010](adr/0010-secrets-visuels-par-images.md)).

Les leviers et transmissions tournent autour de leur centre sur l’axe configuré. Pour leurs collisions, ajouter un support fixe séparé. Les crans d’un levier (`detents`) sont en radians ; les positions des pièces en degrés ou en pourcentage. Un rapport négatif inverse le sens d’une transmission.
