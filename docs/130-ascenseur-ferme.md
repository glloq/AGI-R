# 130 — Ascenseur fermé : cabine, portes d'ascenseur, appel et voyant à chaque palier

Demande de greg (2026-12-20 20 h 20 UTC) : « pour l'ascenseur avec boutons pour sélectionner
l'étage voulu, il faudrait que ce soit une box fermée comme un vrai ascenseur, pas simplement une
plaque ; il faut utiliser les portes type ascenseur pour ouvrir la porte vers l'ascenseur ; il faut
un bouton pour appeler l'ascenseur et surtout un voyant au-dessus pour indiquer si l'ascenseur est
présent ou non, comme en réel ».

## Constat (main 857f36e)

- L'ascenseur à étages (docs/118, lot ESC-5) était une plaque de 1 m dans une « cage » de 1,84 m,
  reliée aux pièces par un passage ouvert. Rien n'empêchait d'entrer dans la gaine sans la cabine.
- Le bouton d'appel était un plot dans la cage, à 55 cm d'un mur : la cage d'un ascenseur robot
  ne laisse que 42 cm, donc aucun bouton n'était posé.
- Monter sur la plaque en bas l'envoyait seule en haut.

## Fait (lot ASC-1)

- **Gaine** : un ascenseur à étages posé par « ⇅ Ascenseur à étages » (Outils › Architecture ›
  Escaliers et ascenseurs) a une gaine à la taille de la cabine (1,24 m en robot, 1,64 m en
  humain), nommée « Ascenseur (…) », éclairée par un plafonnier plat.
- **Portes** : chaque pièce voisine est reliée par une porte de l'aspect « Ascenseur » (2 vantaux
  coulissants, cadre métal, pas d'ouverture automatique). Elle s'ouvre quand la cabine attend à
  cet étage, se ferme dès qu'on l'appelle ailleurs ; la cabine part 1,2 s après (portes fermées).
  Si R-01 est dans la porte, elle reste ouverte et la cabine attend.
- **Cabine** : trois parois en métal brossé et un toit, montés sur la plateforme (le côté des
  portes reste ouvert). Ils montent avec elle, les parois arrêtent le robot.
- **Palier** : à côté de chaque porte, côté pièce, un bouton d'appel orange sur une plaque murale
  (à hauteur de R-01, [E]) ; au-dessus de la porte, un voyant vert « présent », allumé tant que la
  cabine est là.
- **Panneau** : dans la cabine, on choisit l'étage dans le panneau de droite (ESC-3). Une cabine à
  portes ne part plus seule quand on y entre.

## Moteur

- `elevator.landings` (champ optionnel, pas de montée de schéma) : par arrêt, de bas en haut, les
  portes et voyants « présents » (`Elevators.landings()`). Le monde écrit leur état comme une sortie
  (il passe devant l'entrée de la porte) ; `shut` fait attendre la cabine que ses portes soient
  fermées (`DOORS_CLOSE`).
- Ce qui a pour `parent` la plateforme d'un ascenseur (`content/lift-cabin.ts`, `liftRiders`) monte
  avec elle : position dans `World.position`, corps mobiles, pas de collision avec sa propre
  plateforme, et objet à part dans la vue (`animatedEntities`).
- Le plan construit tout (`floor-plan-lifts.ts` : `landingDoors`, `landingLamp`, `wallButton`,
  `cabin`) pour un ascenseur de cage « à la demande » qui a au moins une porte. L'ascenseur posé
  dans une pièce (sans cage) reste une plateforme, comme avant.

## Où le tester dans Complexe

Une gaine contre le mur sud de l'accueil (x 4,2 à 5,44), de l'accueil à l'étage de ZIA. Le panneau
de l'accueil le signale. Le panneau de l'étage de ZIA est passé à gauche (x 2,9) pour laisser la porte.

## Retours de greg du 21 décembre (lot ASC-2)

Demande (2026-12-21 10 h 33 UTC) : « une cinématique avec la caméra derrière la tête du robot le
temps que ça monte/descende, et idéalement le robot orienté vers la porte ; une porte devant la
porte pour une boîte fermée propre qui ne montre pas les déplacements ; attention au sol/plafond des
pièces ascenseur, il reste le sol et ça se voit quand on passe à travers ».

- **Porte de cabine** : le côté ouvert de la cabine a sa propre porte, portée par la plateforme.
  Elle est ouverte quand la cabine attend à un étage et fermée pendant le trajet ; elle s'efface
  sous le plancher de la cabine (rien à côté de la baie, invisible depuis le palier). La cabine
  part une fois ses portes et celles du palier fermées.
- **Gaine dégagée** : les sols et plafonds sont retirés sur toute la gaine, d'un mur à l'autre, du
  plancher du bas au plancher du haut (avant : seulement au-dessus de la plateforme, un anneau
  restait et la cabine le traversait).
- **Cinématique du trajet** : pendant que la cabine roule, la caméra se place juste derrière la tête
  de R-01 (`session.ts`, `World.liftRide`) et R-01 pivote seul vers la porte par laquelle il va
  sortir (2,5 rad/s). À l'arrivée, la vue habituelle reprend.

## Retours de greg du 22 décembre (lot ASC-3)

greg : « un double des portes extérieures à l'intérieur… agrandir l'intérieur… les boutons à droite
des portes (gauche en entrant)… une vitre/miroir à mi-hauteur en face de la porte… un temps pour
fermer les portes après un moment… moquette, un contour jusqu'à 1,2 m, une fausse lumière au
plafond… bien gérer la contamination de lumière si ça ouvre vers une pièce sombre ».

- **Portes de cabine doublées** : sur le côté du palier, une façade avec une baie aussi large que la
  porte palière, et deux vantaux du même modèle (`elevator-doors`, même couleur) qui s'écartent en
  même temps que ceux du palier (même signal, même durée 0,8 s). Ils glissent entre la cabine et le
  palier, cachés derrière la façade une fois ouverts. La porte qui s'effaçait sous le plancher (ASC-2) disparaît.
- **Cabine plus grande** : 1,8 m pour R-01, 2 m pour l'humain (avant 1 m et 1,4 m), assez pour que
  chaque vantail se range derrière la façade. Les cages déjà posées gardent leur taille ; une cage
  humaine de 1,4 m reste reconnue comme humaine. Complexe : gaine de 2,04 m, centrée au même endroit.
- **Fermeture automatique** : `elevator.doorTime` (s, optionnel) : les portes se referment seules
  après ce temps ; un appel à l'étage (bouton du palier ou du panneau) les rouvre. Elles ne se
  ferment jamais sur R-01 (la sortie d'une porte est refusée tant qu'il est dans la baie). Le voyant
  reste allumé tant que la cabine est là, portes fermées ou non. Plan : `lifts[].doorTime` (6 s par défaut).
- **Panneau d'étages** dans la cabine, à droite de la baie vue de l'intérieur : une plaque et un
  bouton par étage (6 au plus), à hauteur de R-01. Le panneau à l'écran reste celui qui commande.
- **Habillage** : moquette au sol (la plateforme), parois en deux parties (bas jusqu'à 1 m, abaissé depuis 1,2 m à la demande de greg, en bois,
  métal brossé ou plastique noir, `lifts[].trim`, haut en métal brossé), miroir à mi-hauteur sur la
  paroi en face de la porte (faux miroir : panneau clair, brillant, sans second rendu), une seule dalle blanche lumineuse au plafond.
  Réglages dans Construire › Pièces › Escaliers et ascenseurs : « Habillage », « Portes ouvertes ».
- **Lumière** : la gaine d'une cabine est toujours éclairée (`litShafts`, `darkRooms`), même découpée
  dans une pièce noire dont elle avait copié la lumière (elle était noire). Portes ouvertes sur une
  pièce noire, sa lumière déborde par la baie (GR-5c) ; portes fermées, rien ne passe.

## ASC-4 : une gaine qui part d'un étage plus haut que les autres

greg (2027-01-01) : « ça bloque et n'ouvre pas la porte de l'ascenseur quand je dois arriver au second
étage […] la cage d'ascenseur n'est pas liée avec l'étage au-dessus ».

- La pièce d'une gaine n'a pas de hauteur à elle : elle prenait celle du plan (2,8 m dans Complexe),
  alors que l'étage de ZIA fait 4,5 m. Son plafond arrêtait la cabine, et il restait un vide jusqu'à
  l'étage du dessus.
- À la construction (`withCoreHeights`, `floor-plan-storeys.ts`), chaque pièce d'une gaine ou d'une cage
  d'escalier, sauf la dernière, monte jusqu'au plafond de son étage. Rien n'est écrit dans le plan :
  changer la hauteur d'un étage ensuite emmène la gaine.
- L'ascenseur posé dans une pièce (sans gaine) perce aussi le plafond d'une pièce plus basse que son étage.

## ASC-5 : l'entrée de plain-pied

greg (2027-01-01) : « il y a un trou entre l'entrée et la cage d'ascenseur et le sol n'est pas au même
niveau, l'ascenseur est légèrement plus haut ».

- Le sol de la cabine est exactement celui de chaque étage (il était 6 cm plus haut). Au départ, la
  plateforme se pose dans une fosse (`withPit`) ; au-dessus d'une pièce, le plafond de cette pièce
  continue sous la fosse, dans son aspect.
- Un seuil de métal à chaque porte palière (`landingSill`) et un autre porté par la cabine, sous ses
  vantaux : il reste une fente de 5 mm, le jeu dont la cabine a besoin pour passer.
- L'ascenseur posé dans une pièce (sans gaine) reste une plateforme de 6 cm sur le sol.

## Limites

- Deux portes au plus par palier. Le bouton du palier est toujours du même côté de la porte (+x ou +z).
- ASC-3 : +13 objets dans Complexe (cabine de 18 pièces au lieu de 5) ; jauge PC modeste 185 % → 197 %.
- Coût : +41 objets dans Complexe (gaine sur 2 étages, portes, cabine, appels, voyants).

## Tests

- `tests/lift-cabin.test.ts` : portes, cabine et sa porte, bouton et voyant posés, gaine sans
  dalle ; palier ouvert là où attend la cabine, fermeture avant le départ, parois emportées, R-01
  tourné vers la porte pendant le trajet.
- ASC-4 : de l'étage de ZIA à un étage ajouté au-dessus, gaine sans vide, cabine arrivée, porte ouverte.
- Complexe : `tests/complexe.test.ts`, `tests/sound-source-tree.test.ts` (portes de l'étage entre deux pièces).
