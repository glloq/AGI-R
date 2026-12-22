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

## Le téléphone (maquette validée, lot TACTILE-2)

- **En haut à gauche** : les trois formes, les bras, le passage en vue du robot.
- **À droite au centre** : la lampe. **En bas à droite** : saut et boost. **À gauche** : manche à balai.
- **Vue du robot** : photo, zoom et projection comme au PC, avec les photos gardées ; le cadre 4:3
  prend 92 % de la hauteur. Changer le cadre ne doit pas changer ce que la photo contient (énigmes) :
  l'angle de la caméra se resserre d'autant.
- Chaque commande n'existe que si le robot a la capacité.
- **Couché** proposé d'abord, avec une invitation à tourner le téléphone (iPhone ne permet pas de
  bloquer l'orientation) ; **debout** reste jouable : la 3D en haut, les commandes dessous.

## Lots

- **TACTILE-1** (fait) : boutons sur les objets, PC et téléphone.
- **TACTILE-2** : commandes tactiles, vue du robot au téléphone, orientation.
