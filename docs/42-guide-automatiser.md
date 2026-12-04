# 42. Guide de l'auteur : câbler une salle dans l'atelier « Automatiser »

Date : 2026-12-04. Pour qui : la personne qui construit une salle dans le Studio. Référence technique : [ADR 0065](adr/0065-atelier-automatiser.md), [docs/41 § 5](41-etude-ateliers-du-studio.md), [docs/10 Mécanismes](10-mecanismes.md), [docs/35 Signaux en crans et nombres](35-signaux-crans-et-nombres.md).

L'atelier montre **ce qui déclenche quoi** dans la salle, en un seul dessin, et permet de le changer. Il n'ajoute rien à la salle que vous ne pouviez déjà écrire dans l'inspecteur : ce sont les mêmes liaisons, vues d'ensemble.

## Ouvrir l'atelier

En édition, dans la barre du haut : **Automatiser** (à côté de « Construire » et « Animer »). La fenêtre se réorganise : l'arborescence à gauche, la vue 3D réduite en haut, l'inspecteur de l'objet à droite, et le graphe en bas. Le catalogue et le plan d'étage sont retirés tant que l'atelier est ouvert ; **Construire** les ramène.

![L'atelier « Automatiser » en édition](assets/automatiser/01-graphe.jpg)

## Lire le graphe

- **De gauche à droite** : ce qui émet un signal (en vert : bouton, plaque, capteur), ce qui calcule (en violet : portes logiques, mémoires, délais, comparateurs), ce qui réagit (en orange : porte, lampe, convoyeur).
- **Un nœud** = un objet de la salle. Son nom en titre ; dessous, son type, ou la liste de ses entrées s'il en a plusieurs. Un contour en pointillé : le bloc est **en coulisses** (il calcule, le joueur ne le voit pas).
- **Un fil** part du point à droite d'un nœud (sa sortie) et arrive sur le point à gauche d'un autre (une entrée). Turquoise : signal oui/non. Ambre : nombre ou cran. En pointillé : un fil qui **revient en arrière**, vers une mémoire ou un délai.
- **Une bande** = une **énigme** : un groupe d'objets reliés entre eux, nommé d'après ce qu'il commande. La bande « Non reliés » range les objets qui ont un port mais aucun fil. Le menu **Énigme** n'affiche qu'une bande.
- **Un clic sur un nœud** sélectionne l'objet dans la vue et dans l'arborescence, et ouvre ses réglages à droite. Dans l'autre sens, sélectionner un objet dans la vue ou l'arborescence amène le graphe sur son nœud.

Vous ne placez pas les nœuds : la disposition est calculée, et se refait quand le câblage change.

## Relier : la phrase

Pour le cas courant, la barre au-dessus du graphe se lit comme une phrase :

> **Quand** [ce qui émet] **alors** [ce qui réagit] — **Relier**

1. Choisissez la source dans « Quand ».
2. Choisissez la cible dans « alors ». La liste ne propose que les entrées que cette source peut commander ; une entrée déjà prise le dit (« déjà : … »).
3. Si l'entrée oui/non est déjà commandée, un troisième menu apparaît :
   - **ET ce qui la commande déjà** : il faudra les deux ;
   - **OU ce qui la commande déjà** : l'un des deux suffit ;
   - **à la place** : l'ancienne source est remplacée.
4. **Relier**. Pour « ET » et « OU », le Studio pose la porte logique en coulisses et tire les trois fils d'un coup.

La barre d'état, sous le graphe, dit ce qui vient d'être fait. **Ctrl+Z** défait le tout en une fois.

## Relier : le fil

Appuyez sur le point de sortie d'un nœud, tirez, relâchez sur une entrée. Pendant le geste, les entrées qui ne conviennent pas s'estompent ; survolez-en une et la barre d'état dit pourquoi. Relâcher sur le corps d'un nœud prend sa première entrée libre qui convient.

Ce qui est refusé, et quoi faire :

| Message | Cause | Solution |
|---|---|---|
| Un objet ne se commande pas lui-même | Sortie et entrée du même nœud | Passez par une mémoire ou un délai si c'est voulu |
| … passez par un comparateur | Un nombre vers une entrée oui/non | Posez un bloc « Comparateur » entre les deux |
| … « Oui/non en nombre » | Un oui/non vers une entrée nombre | Posez ce bloc entre les deux |
| Ce fil fermerait une boucle sans mémoire ni délai | Le signal dépendrait de lui-même dans le même pas | Mettez une mémoire ou un délai dans la boucle |

## Poser un bloc logique

**+ Bloc logique…** crée le bloc choisi (ET, OU, NON, mémoire, délai, compteur, comparateur…) **en coulisses** : il apparaît dans « Non reliés », sélectionné, ses réglages à droite. Tirez un fil vers ses entrées, puis de sa sortie. Pour qu'il soit visible du joueur, décochez « En coulisses » dans l'inspecteur ([guide des animations § 7](40-guide-animations.md#blocs-logiques--en-scène-ou-en-coulisses)).

## Couper un fil

Cliquez sur le fil (il s'épaissit), puis **Couper le fil** ou la touche **Suppr**. Le bloc logique qui reste sans fil n'est pas supprimé : il retourne dans « Non reliés » ; supprimez-le comme n'importe quel objet si vous n'en voulez plus.

## Essayer

**Tester** lance le niveau sans quitter l'atelier : le jeu prend toute la largeur, le graphe reste dessous.

![Le graphe pendant que le niveau joue](assets/automatiser/02-test.jpg)

- Un fil **allumé** porte un signal ; un fil sombre n'en porte pas. La valeur de chaque nœud est écrite à droite de son nom (actif, inactif, cran, nombre).
- **Cliquez un capteur** oui/non pour le **forcer** dans l'autre sens sans y envoyer le robot (un drapeau ⚑ le marque) ; recliquez pour le relâcher. Rien n'est écrit dans la salle, et tout est relâché en quittant l'atelier.
- On ne modifie pas le câblage pendant le test : **Éditer** ramène à l'atelier.

## Régler la place

La poignée au-dessus du graphe change sa hauteur (mémorisée). Le bouton **Ajuster** fait tenir toute la largeur du graphe dans le panneau ; le chevron replie le panneau. La molette fait défiler ; glisser le fond déplace la vue.

## Ce que l'atelier ne fait pas (encore)

- Déplacer un nœud à la main : la disposition est calculée.
- Montrer ce que vous n'avez pas câblé vous-même : un laser qui atteint un capteur, une zone qui ouvre une porte automatique posée par le plan apparaissent seulement s'ils passent par une liaison.
- Forcer un signal **nombre** d'un clic (faites-le depuis l'objet, en jouant).
- Zoomer : « Ajuster » est le seul changement d'échelle.
- Remplacer l'onglet « Logique » d'« Animer », qui reste le chemin le plus court pour relier *une* animation à son déclencheur.
