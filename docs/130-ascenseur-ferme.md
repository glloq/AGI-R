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
  humain), nommée « Gaine d'ascenseur (…) », éclairée par un plafonnier plat.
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

## Limites

- Pas de porte de cabine (les portes palières suffisent : entre deux étages, la gaine est fermée).
- Deux portes au plus par palier. Le bouton est toujours du même côté de la porte (+x ou +z).
- Coût : +41 objets dans Complexe (gaine sur 2 étages, portes, cabine, appels, voyants).

## Tests

- `tests/lift-cabin.test.ts` : portes, cabine, bouton et voyant posés ; palier ouvert là où attend
  la cabine, fermeture avant le départ, parois emportées.
- Complexe : `tests/complexe.test.ts`, `tests/sound-source-tree.test.ts` (portes de l'étage entre deux pièces).
