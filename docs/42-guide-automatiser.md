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
- **Un contrôleur d'animation** ne montre que « démarrer » et « arrêter », plus ce qui est relié ; la ligne « + 6 autres commandes » rappelle le reste (remettre à zéro, pause, autoriser, inverser, vitesse, avancement). Le bouton **Toutes les entrées**, à droite de la barre, les déplie pour y tirer un fil ; la phrase « Quand… alors… » les propose toujours.
- **Un clic sur un nœud** sélectionne l'objet dans la vue et dans l'arborescence, et ouvre ses réglages à droite. Dans l'autre sens, sélectionner un objet dans la vue ou l'arborescence amène le graphe sur son nœud.

Vous ne placez pas les nœuds : la disposition est calculée, et se refait quand le câblage change.

## Relier : la phrase

Pour le cas courant, la barre au-dessus du graphe se lit comme une phrase :

> **Quand** [quoi] [dans quel état] **alors** [faire quoi] — **Relier**

![Une règle vers une animation, écrite en phrase](assets/automatiser/03-regles.jpg)

1. **Quand** : choisissez ce qui déclenche. La liste est rangée en trois groupes : les *objets de la salle* (bouton, plaque, capteur…), les *animations, cinématiques, robot* (chaque animation de la salle), les *blocs logiques*.
2. **L'état** : pour un objet, « est actif » ou « est inactif » ; pour une animation, « est terminée », « n'est pas terminée », « est en cours », « n'est pas en cours ». Un objet qui émet un nombre (levier, sélecteur) n'a pas d'état : il commande par sa valeur.
3. **alors** : choisissez l'action. Elle est dite par ce qu'elle fait : « Ouvrir « Porte nord » », « Allumer « Lampe » », « Faire tourner « Convoyeur » », « Lancer « Arrivée » (cinématique) », « Arrêter « Chenillard » (animation) ». La liste ne propose que ce que cette source peut commander ; une action déjà commandée le dit (« déjà : … »).
4. Si l'action oui/non est déjà commandée, un menu de plus apparaît :
   - **ET ce qui la commande déjà** : il faudra les deux ;
   - **OU ce qui la commande déjà** : l'un des deux suffit ;
   - **à la place** : l'ancienne source est remplacée.
5. **Relier**.

Deux compléments, facultatifs :

- **Durée** (bouton à droite de la phrase) ajoute deux cases. **depuis … s**, après l'état : la source doit le rester ce temps-là (« quand la plaque est active depuis 3 s »). **pendant … s**, après l'action : elle dure ce temps-là à chaque déclenchement, même si la source retombe (« ouvrir la porte pendant 5 s »). Une case vide ne compte pas. Les deux ne valent que pour un signal oui/non.
- **Régler un nombre par un oui/non.** Une source oui/non propose aussi les entrées nombre (la vitesse d'un convoyeur, une entrée d'un calcul), marquées « à… ». Deux cases apparaissent : la valeur **quand la source est active**, et la valeur **sinon** (« régler la vitesse à 0,8, sinon 0,2 »).

![La phrase avec une durée](assets/automatiser/07-duree.jpg)

Le Studio pose en coulisses les blocs que la phrase demande, et tire les fils du même geste :

| Vous écrivez | Le Studio ajoute |
|---|---|
| … alors **Lancer** (ou **Arrêter**) une animation que rien ne commandait | son **contrôleur** (« Contrôle · nom ») |
| Quand une animation **est terminée** | un **lecteur d'état** (« Fin · nom ») ; « est en cours » se lit sur le contrôleur s'il existe |
| Quand … **est inactif**, **n'est pas** … | un **inverseur** (« Inverse · nom »), une fois par source |
| … **ET** / **OU** ce qui la commande déjà | une porte **ET** ou **OU** |
| … **depuis** N s | un bloc **Temps** réglé « après la durée » (« Depuis 3 s · nom ») |
| … **pendant** N s | un bloc **Temps** réglé « pendant la durée » (« Pendant 5 s · nom ») |
| … **à** X (sinon Y) | un bloc **Valeur** (« Valeur · nom ») |

La barre d'état, sous le graphe, redit la règle écrite : « Quand « Alarme » est actif : Arrêter « Chenillard » (animation) (bloc ajouté en coulisses : « Contrôle · Chenillard ») ». **Ctrl+Z** défait la règle entière en une fois.

Trois choses à savoir sur les animations :

- **Lancer** une animation qui démarrait avec le niveau la fait attendre votre signal : « Démarre avec le niveau » est décoché du même geste, et la barre d'état le dit. **Arrêter** n'y touche pas.
- Une **cinématique**, une **action du robot**, une **séquence** se lancent comme une animation : ce sont des animations (leur nature est rappelée entre parenthèses).
- Une règle que la salle refuse le dit ici (« Refusé — … ») et ne change rien. Exemple : allumer par un signal une lumière qu'une animation allume déjà.

## Relier : le fil

Appuyez sur le point de sortie d'un nœud, tirez, relâchez sur une entrée. Pendant le geste, les entrées qui ne conviennent pas s'estompent ; survolez-en une et la barre d'état dit pourquoi. Relâcher sur le corps d'un nœud prend sa première entrée libre qui convient.

Ce qui est refusé, et quoi faire :

| Message | Cause | Solution |
|---|---|---|
| Un objet ne se commande pas lui-même | Sortie et entrée du même nœud | Passez par une mémoire ou un délai si c'est voulu |
| … passez par un comparateur | Un nombre vers une entrée oui/non | Posez un bloc « Comparateur » entre les deux |
| … passez par un bloc « Valeur » | Un oui/non vers une entrée nombre | Posez ce bloc entre les deux, ou écrivez la règle par la phrase (« à… ») |
| Ce fil fermerait une boucle sans mémoire ni délai | Le signal dépendrait de lui-même dans le même pas | Mettez une mémoire ou un délai dans la boucle |

## Poser un bloc : la palette

Entre une action et une réaction, on met des **blocs**. La barre les range en cinq familles, par ce qu'ils servent à dire :

| Famille | Bloc | Pour dire | Variantes, réglages |
|---|---|---|---|
| **Conditions** | **Combiner** | « il faut les deux », « l'un suffit », « un seul des deux » | Toutes (ET) · Au moins une (OU) · Une seule |
| | **Inverser (NON)** | « quand ce n'est pas… » | — |
| **Mémoire** | **Retenir** | « une fois déclenché, ça reste » ; « à chaque appui, ça change » | Entrées : *mémoriser*, *remettre à zéro*, *inverser* |
| | **Ordre** | « A puis B puis C » ; « trois fois » | Dans l'ordre · Trois fois (les pas se règlent à droite) |
| | **Compter** | « 3 fusibles posés sur 5 », un score | Entrées : *compter +1*, *compter −1*, *remettre à zéro*. Réglages : minimum, maximum, « reboucle » |
| **Temps** | **Temps** | « rester 3 s sur la plaque » ; « ouvert pendant 5 s » ; « clignote toutes les 2 s » | Après N s · Pendant N s · Toutes les N s |
| **Nombres** | **Comparer** | « le levier est au cran 3 », « le total vaut au moins 3 » | Égal, au moins, au plus, entre, l'un de |
| | **Calculer** | « la somme vaut 7 », « l'écart », « le plus grand des deux » | A + B · A − B · A × B · le plus petit · le plus grand |
| | **Valeur** | « la vitesse vaut 0,8 si…, sinon 0,2 » ; un nombre fixe | Valeur si actif, valeur sinon |
| | **Choisir** | « l'une ou l'autre, selon un oui/non » | Entre deux nombres · Entre deux oui/non |
| **Jeu** | **État du jeu** | « au début du niveau » ; « quand les objectifs sont atteints » | Début du niveau · Objectifs atteints (une étape précise : à droite) |

Un clic sur une famille ouvre ses blocs, chacun avec une ligne qui dit ce qu'il fait. Un bloc qui a des variantes les montre en boutons sous son nom : cliquez celle que vous voulez. Sous « Temps », à part, le **Délai d'un pas** : il ne sert qu'à fermer une boucle. Dans une fenêtre étroite, les cinq familles tiennent dans un seul bouton **+ Bloc**.

![La palette, ouverte sur un fil sélectionné](assets/automatiser/05-palette.jpg)

**Le bloc se place d'après ce qui est sélectionné**, et le menu le dit avant que vous ne choisissiez :

| Vous avez sélectionné | Le bloc… | Il reste à tirer |
|---|---|---|
| **Un fil** | **s'insère sur ce fil** : la source entre dans le bloc, le bloc entre dans la cible | rien (ou sa seconde entrée, pour un bloc à deux entrées) |
| **Un nœud qui émet** | est **branché à sa sortie** | le fil de sa sortie |
| Rien, ou un nœud qui n'émet pas | attend dans « Non reliés » | ses entrées et sa sortie |

Un bloc ne s'insère que s'il convient au fil : un comparateur lit un nombre, il ne s'insère pas sur un fil oui/non. Le menu l'indique (« s'insère sur le fil », « se branche à la sortie », ou rien). Tout se fait en **une** étape : **Ctrl+Z** retire le bloc et rend le fil.

Le bloc naît **en coulisses** (calculé, jamais dessiné en jeu), sélectionné, ses réglages à droite. Pour qu'il soit visible du joueur, décochez « En coulisses » dans l'inspecteur ([guide des animations § 7](40-guide-animations.md#blocs-logiques--en-scène-ou-en-coulisses)).

**Changer un « Combiner » sur place.** Sélectionnez une porte ET, OU ou « une seule » : une liste apparaît dans la barre (« Toutes », « Au moins une », « Une seule »). Le bloc change de règle, ses fils restent ; un nom comme « Porte ET » ou « A ET B » suit.

Les blocs d'une animation (contrôleur, lecteur d'état) ne sont pas dans la palette : la phrase les pose (« Lancer… », « est terminée »).

### Les blocs de temps, de mémoire et de nombres, en détail

![La scène « Temps, mémoire et nombres » dans l'atelier](assets/automatiser/06-blocs.jpg)

La scène **« Temps, mémoire et nombres »** du Lab (`?scene=automates`, ou Studio › scène « automates ») montre chacun de ces blocs dans un montage à jouer.

- **Temps, « après N s »** : la sortie s'allume quand l'entrée est restée active N secondes ; elle retombe avec l'entrée. C'est « depuis » dans la phrase.
- **Temps, « pendant N s »** : chaque déclenchement de l'entrée allume la sortie N secondes, même si l'entrée retombe avant, même si elle reste active après. Un nouveau déclenchement pendant ce temps relance la durée entière.
- **Temps, « toutes les N s »** : la sortie s'allume la première moitié de chaque durée, s'éteint la seconde. **Sans fil sur son entrée, il tourne dès le début du niveau** ; avec un fil, seulement tant que l'entrée est active, et il repart du début à chaque fois.
- **Retenir, entrée « inverser »** : chaque déclenchement change l'état — une plaque qui allume au premier passage, éteint au second. « Remettre à zéro » l'emporte sur « mémoriser », qui l'emporte sur « inverser ».
- **Compter** : le total part du minimum, monte de 1 par déclenchement de « compter +1 », descend de 1 par « compter −1 », s'arrête aux bornes (ou reboucle, si coché). Tant que « remettre à zéro » est actif, il vaut le minimum. Pour en faire un oui/non : un bloc **Comparer** à sa sortie.
- **Valeur** : sans fil sur son entrée, c'est un nombre fixe (la valeur « sinon ») à brancher sur un calcul ou une vitesse.
- **État du jeu** : « Début du niveau » est actif dès le premier instant et le reste ; « Objectifs atteints » le devient quand le dernier objectif du niveau est prouvé. Pour une **étape** précise des objectifs, choisissez « Une étape des objectifs » dans ses réglages et donnez l'identifiant de l'étape (Réglages niveau › Objectifs).

Ces blocs comptent des **déclenchements** : le passage d'inactif à actif. Une plaque sur laquelle le robot reste ne compte qu'une fois.

## Couper un fil

Cliquez sur le fil (il s'épaissit) : la barre d'état le relit comme une règle (« Quand « Plaque » est actif : Ouvrir « Porte » »). Puis **Couper le fil** ou la touche **Suppr**. Le bloc logique qui reste sans fil n'est pas supprimé : il retourne dans « Non reliés » ; supprimez-le comme n'importe quel objet si vous n'en voulez plus.

## Essayer et commander le jeu

**Tester** lance le niveau sans quitter l'atelier : le jeu prend toute la largeur, le graphe reste dessous.

![Le graphe pendant que le niveau joue](assets/automatiser/02-test.jpg)

- Un fil **allumé** porte un signal ; un fil sombre n'en porte pas. La valeur de chaque nœud est écrite à droite de son nom (actif, inactif, cran, nombre).
- On ne modifie pas le câblage pendant le test : **Éditer** ramène à l'atelier.

La barre de la règle laisse la place aux **commandes du jeu** :

![Les commandes du jeu pendant le test](assets/automatiser/04-test-commandes.jpg)

| Commande | Effet |
|---|---|
| **Pause** / **Reprendre** | Fige le jeu ; le graphe garde ses valeurs. Forcer un signal reste possible pendant la pause |
| **Un pas** | Pendant la pause : avance d'un seul pas de simulation, pour suivre un enchaînement |
| **× 0,25 … × 2** | Vitesse du jeu, pour ce test seulement |
| **Lancer…** | Fait partir tout de suite une animation, une cinématique ou une action du robot |

**Cliquez un nœud** : ses commandes viennent dans la barre, avec sa valeur.

- Un objet **oui/non** (capteur, bouton, mais aussi porte ou lampe) : le clic le **force** dans l'autre sens (drapeau ⚑), un second clic le relâche. Dans la barre : **Actif**, **Inactif**, **Relâcher**. Forcer une lampe « active », c'est l'allumer à la main, quoi que disent ses entrées.
- Un objet qui émet un **nombre** (levier, sélecteur, coulisse) : entrez la valeur, puis **Tenir** (ou Entrée). **Relâcher** la rend au jeu. C'est la valeur brute du signal : un cran pour un levier ou un sélecteur, des radians pour un miroir, 0 à 1 pour une coulisse.
- Le **contrôleur d'une animation** : **Lancer**, **Arrêter**, **Pause**, **Début**, et son état (en attente, en cours à 1,2 s, en pause, terminée, ce qu'elle attend).

**Lancer à la main, c'est faire arriver le déclencheur.** Si un contrôleur retient l'animation — elle attend « démarrer », ou « autoriser » est faux —, le Studio tient *actif* ce qui la commande (drapeau ⚑ sur ce nœud), au lieu de la faire partir dans son dos : le contrôleur l'arrêterait aussitôt. Conséquence voulue : tout ce que ce même signal commande réagit aussi, comme en jeu. **Arrêter** relâche ces signaux. Une animation que rien ne retient part directement.

Rien de tout cela n'est écrit dans la salle ; revenir à l'éditeur, ou quitter l'atelier, relâche tout et remet la vitesse normale.

## Régler la place

La poignée au-dessus du graphe change sa hauteur (mémorisée). Le bouton **Ajuster** fait tenir toute la largeur du graphe dans le panneau ; le chevron replie le panneau. La molette fait défiler ; glisser le fond déplace la vue.

## Ce que l'atelier ne fait pas (encore)

- Déplacer un nœud à la main : la disposition est calculée.
- Montrer ce que vous n'avez pas câblé vous-même : un laser qui atteint un capteur, une zone qui ouvre une porte automatique posée par le plan apparaissent seulement s'ils passent par une liaison.
- Zoomer : « Ajuster » est le seul changement d'échelle.
- Créer ou modifier une animation : cela reste dans « Animer ». Ici on dit seulement **quand** elle part et ce qui se passe **quand elle finit**.
- Choisir le mode d'un contrôleur depuis la phrase : elle crée un contrôleur « déclenché par des impulsions ». « Suit le signal » (porte, barrière) se règle dans l'inspecteur, à droite, ou dans l'onglet « Logique » d'« Animer ».
- Dire « au moins 2 parmi 3 » ou combiner plus de deux signaux en un bloc : il faut enchaîner des « Combiner », ou additionner des « Valeur » et comparer. Étudié dans [docs/43](43-etude-blocs-et-palette.md) (lot AT-12, non fait).
- Réutiliser un bloc de temps : chaque règle écrite avec « depuis » ou « pendant » pose le sien.
- Régler le rapport allumé/éteint de « toutes les N s » : c'est moitié-moitié.
- Tirer un bloc de la palette vers le graphe : il se place d'après la sélection.
- Rejouer un test : les commandes du jeu (forcer, lancer, pause) ne sont ni enregistrées ni rejouées.
