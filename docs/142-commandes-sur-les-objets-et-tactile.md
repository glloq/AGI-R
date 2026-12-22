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

- L'écran tactile seul (`hover: none` et `pointer: coarse`) active la disposition : la 3D prend tout
  l'écran, les touches PC disparaissent. Un PC à écran tactile garde l'affichage PC.
- **En haut à gauche** : les trois formes, les bras, le passage en vue du robot.
- **À droite au centre** : la lampe (maintenue : faisceau boost). **En bas à droite** : saut (maintenu :
  plus haut) et boost. **En bas à gauche** : le manche, progressif. Glisser sur la vue tourne la
  caméra, deux doigts la rapprochent ou zooment.
- **Vue du robot** : le déclencheur prend la place du saut ; zoom, projecteur et photos gardées à
  droite du cadre 4:3, qui prend 92 % de la hauteur. La photo contient exactement la même chose
  qu'au PC au même zoom : l'angle de la caméra compense (`runtime/phone-lens.ts`), les énigmes photo
  ne dépendent pas de l'écran.
- Chaque commande n'existe que si le robot a la capacité. Carnet, recommencer, aide et réglages sont
  derrière le bouton Menu, à côté de l'engrenage.
- **Couché** proposé d'abord : une page ne peut pas tourner un iPhone, elle le demande ; là où le
  navigateur le permet, « Plein écran couché » fait les deux. **Debout** reste jouable : la 3D en
  haut, les commandes dessous.
- Toucher l'écran passe une cinématique qui l'autorise (Entrée au PC).

## Lots

- **TACTILE-1** (fait) : boutons sur les objets, PC et téléphone.
- **TACTILE-2** (fait) : commandes tactiles, vue du robot au téléphone, orientation.
