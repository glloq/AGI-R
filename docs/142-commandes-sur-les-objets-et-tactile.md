# 142 — Commandes sur les objets et jeu sur téléphone (lots TACTILE)

Demande de greg (2026-12-22) : jouer sur téléphone sans charger l'écran, avec des commandes qui
dépendent des capacités du robot ; puis, une fois la maquette validée, poser aussi ces boutons
d'action sur les objets dans la version PC. Suite de VR-3 (docs/69). ADR 0214, questions 1920-1939.

## Règles

1. **L'action est sur l'objet.** Ce que R-01 peut faire d'où il est (appuyer, ouvrir, lire, saisir)
   est un bouton posé au-dessus de la chose. Même action, même code, que la touche.
2. **PC et téléphone ont les mêmes boutons.** Au PC la touche est écrite dessus (E, G, R, T) ; au
   doigt elle disparaît et le bouton grandit.
3. **Trois boutons au plus**, les plus proches, la cible de E d'abord ; un point discret sur ce qui
   est juste un peu trop loin (1,5 m de plus).
4. **Objet en main** : « Poser » au-dessus, un bouton de rotation de chaque côté, seulement pour ce
   qui se tourne (miroir, lentille, séparateur, prisme).
5. **« Saisir » sort les bras** si besoin, puis prend. La touche G garde sa règle : bras rangés, elle refuse.
6. Un objet à portée mais hors de l'écran garde son bouton, collé au bord.
7. Aucun bouton pendant un panneau, une lecture ou une cinématique. En vue du robot, seulement les
   commandes qui s'actionnent directement : pas d'écran ni d'affiche devant le viseur photo.

## Le téléphone

- Un appareil qui se conduit au doigt (`loading/phone.ts` : `pointer: coarse`, ou petit écran tactile) active la disposition :
  la 3D prend tout l'écran, les touches PC disparaissent. Un PC à écran tactile garde l'affichage PC.
- **En haut à gauche** : les trois formes, les bras, le passage en vue du robot.
  Sous les formes aussi, le **cou télescopique** (greg, 2026-12-27) : monter, baisser la tête, comme H
  et B. Un appui = un cran de 2 cm ; maintenu, il va jusqu'au bout en une seconde. Le bouton pâlit en
  bout de course. En compact, où le cou est fixe, les deux boutons disparaissent et rien ne bouge.
- **À droite au centre** : la lampe (maintenue : faisceau boost). **En bas à droite** : saut (maintenu :
  plus haut) et boost. **En bas à gauche** : le manche, progressif. Glisser sur la vue tourne la
  caméra, deux doigts la rapprochent ou zooment.
- **Vue du robot** : le déclencheur prend la place du saut ; zoom, projecteur et photos gardées à
  droite du cadre 4:3, qui prend 92 % de la hauteur. La photo contient exactement la même chose
  qu'au PC au même zoom : l'angle de la caméra compense (`runtime/phone-lens.ts`), les énigmes photo
  ne dépendent pas de l'écran.
- Chaque commande n'existe que si le robot a la capacité. Recommencer (deux
  touchers) et l'aide sont dans l'engrenage, au PC aussi ; la barre de la page est cachée.
- **Vue rapprochée** (affiche, panneau, code) : au-dessus de tout, avec un grand « Fermer » qui reste
  visible quand on fait défiler ; toucher à côté la ferme aussi. Un mini-jeu ne se ferme que par ses
  boutons, pour ne pas le perdre d'un doigt qui glisse.
- **Couché et plein écran** proposés dès l'ouverture du jeu, avant l'écran de démarrage, qui attend
  la réponse pendant que le moteur se télécharge (`turn-invite.ts`). « Plein écran couché » fait les
  deux là où le navigateur le permet ; un iPhone ne le permet pas : la page demande de le tourner, et
  ne demande rien s'il est déjà couché. « Continuer sans » vaut pour la visite. **Debout** reste jouable : la 3D en
  haut, les commandes dessous.
- Toucher l'écran passe une cinématique qui l'autorise (Entrée au PC).

## Rien en bas de l'écran pour les actions (greg, 2026-12-22)

Au PC comme au téléphone, ce que fait E est écrit sur l'objet, nulle part ailleurs : la ligne d'état
n'affiche plus « E · … ». Elle reste pour ce qu'aucun bouton ne dit : objet porté ou tenu, refus,
photo, projecteur, batterie, chute. Le texte des actions reste lu par les lecteurs d'écran, et
l'Aide liste toutes les touches.

## Le carnet n'est plus dans le jeu (greg, 2026-12-22)

Ni bouton, ni touche M, ni « Noter dans le carnet », ni capacité à régler. Un ancien niveau qui règle,
accorde ou change le carnet s'ouvre encore : son identifiant est lu et ne fait rien. Les notes d'une
ancienne sauvegarde sont lues puis abandonnées. Un son utile à l'énigme (« indice sonore »), que seul
le carnet montrait, s'affiche maintenant trois secondes en sous-titre.

## Lots

- **TACTILE-1** (fait) : boutons sur les objets, PC et téléphone.
- **TACTILE-2** (fait) : commandes tactiles, vue du robot au téléphone, orientation.
- **TACTILE-3** (fait) : le cou télescopique au doigt.
