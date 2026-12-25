# 193 · Porter, traîner, pousser : un seul réglage pour tous les objets

Demande de greg (2026-12-25, 2 h 15) : tout objet du Lab qui peut être porté, tiré ou poussé doit se régler comme tel, de la même
façon et facilement. Lot PORTER-1, ADR 0265. Suite des lots MAINS (docs/179).

## 1. Ce qui manquait

Relevé sur les 600 modèles du Catalogue, les meubles garnis, les assemblages, les formes réglables et les modèles importés.

| Manque | Portée | Réponse |
| --- | --- | --- |
| « Poussable » changeait l'objet en caisse | Environ 460 modèles solides | L'objet garde son modèle |
| Un petit objet solide n'était portable qu'après un passage en « Visuel » | Tous les petits objets | Un clic sur « Porter » |
| Une chaise ou un carton du Catalogue n'avait pas de masse, donc ne se portait pas | Objets avec une matière seule | Masse usuelle de l'objet, puis sa taille |
| Un objet tourné librement était refusé | Tous | Permis, il garde son angle |
| Ce qui est posé sur un meuble déplacé restait en l'air | Tout le « Mobilier garni » | Il suit le meuble |
| Les pièces d'optique ne se réglaient pas | Miroirs, prismes, lentilles | « Porter » ou « Fixe » |
| Les réglages étaient répartis sur trois endroits | Inspecteur | Un seul volet |

## 2. Le volet

Construire › un objet › « Porter, traîner, pousser », juste après son fonctionnement. Quatre choix : **Fixe, Pousser, Traîner, Porter**.
Celui qui convient à la taille et à la masse est marqué « conseillé ». Un choix impossible est grisé et dit pourquoi au survol.
Viennent ensuite seulement les réglages utiles : la masse, qui y arrive (compact, tank debout, humanoïde), et pour un objet porté la
prise (automatique, une main, deux mains, lourd) et « Se lance ». Plusieurs objets choisis se règlent ensemble.

Le volet n'apparaît pas pour les murs, les machines, les écrans et les commandes : la question ne s'y pose pas.

## 3. Le choix conseillé

1. Plat contre un mur ou posé à plat comme un tapis : Fixe.
2. Tient dans les mains (60 cm de large, 90 cm de haut) et R-01 le soulève : Porter.
3. L'humanoïde peut le tirer : Traîner.
4. Le tank compact peut le pousser : Pousser.
5. Sinon : Fixe.

La masse vient de l'auteur, sinon de la table `handling-mass.ts`, sinon du volume et de la matière.

## 4. Ce qui suit le meuble

Suivent les objets rattachés au meuble et posés dessus (`riders.ts`) : le décor, et depuis PORTER-2 ce qui marche où qu'il soit
(`WORKS_ANYWHERE`) : affiches et textes, lampes, voyants, boutons, interrupteurs, claviers, leviers, manivelles, sélecteurs,
haut-parleurs, compteurs, capteurs de lumière, objets à ramasser, prises, terminaux et consoles des IA.

Le jeu s'en sert là où le meuble les a emmenés, tournés avec lui : portée des mains (`World.position`), face d'une affiche lue ou
photographiée, cône d'un projecteur de lumière (`World.riderAngle`), écran d'un terminal (`World.standing`), son d'une radio.
La lampe dessinée suit (`RoomLights.carry`) : seuls des nombres changent, aucun shader n'est recompilé. Le décor est découpé pour
sa lumière 4 m au-delà de sa portée, dans les profils qui éclairent aux sommets.

Restent en place, et le volet les nomme (`leftBehind`) :

| Ce qui reste | Pourquoi | Ce que coûterait le suivi |
| --- | --- | --- |
| Projecteurs, miroirs, lentilles, prismes, lecteurs de photo | leur faisceau est calculé depuis une place et une face fixes | un lot : tourner les repères de l'optique et des photos, vérifier chaque énigme de lumière |
| Caméras de surveillance | balayage et cône fixes | un demi-lot |
| Plaques, zones, cibles de visée | tests au sol, sur une boîte droite | un demi-lot, peu utile sur un meuble |
| Portes, ascenseurs, tapis, machines, imprimantes | leur mouvement et leurs collisions partent d'une place fixe | un gros lot, non conseillé |

## 5. Champs du niveau

Aucun nouveau champ ni changement de version : `mechanism: push-block`, `grippable`, `hold`, `physics.mass`. Une règle s'assouplit :
`angle` est permis sur un `push-block`.

## 6. Pousser plusieurs petits objets, et ne plus rester pris (PORTER-3)

**Plusieurs à la fois.** Un bloc d'au plus 15 kg (`SMALL_MASS`, `push-blocks.ts`) dont l'auteur a donné la masse est « petit » : cône,
chaise, carton. R-01 en pousse plusieurs côte à côte, ou en file (6 de plus au plus). Chacun part comme son contact le pousse (`shove`).
Leur frottement s'ajoute à la charge : au-delà de ce que le mode pousse, rien ne bouge. Deux grosses caisses, ou une caisse sans
masse, arrêtent R-01 comme avant : les énigmes de caisses ne changent pas.

**Coque prise dans un bloc.** En descendant du bord d'une table basse, le sol cesse de porter R-01 quand sa boîte droite quitte la
table ; tourné de biais, un coin de sa coque la dépasse encore de quelques centimètres. Il se posait donc dans la table et tout
déplacement était refusé. `World.partHull` l'en fait sortir par le côté le plus proche (1,5 m/s) ; sans place de ce côté, c'est le
bloc qui s'écarte ; sans aucune place, le bloc ne le retient pas. Vaut aussi pour une partie sauvegardée dans cet état.
