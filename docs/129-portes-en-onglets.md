# 129 — Portes en onglets : chaque modèle s'ouvre comme il se doit (PORTES-1)

Demande de greg (2026-12-20) : rendre l'outil « Portes et trappes » plus lisible dans le volet de
gauche, vérifier que l'ouverture va avec chaque type de porte (une porte de sas ne bat pas sur des
gonds, une porte étanche ne coulisse pas), images plus grandes, types rangés en onglets.

## Vérification des ouvertures

Banc d'essai (script Playwright jetable) : 42 portes du plan dans une même salle, chaque modèle ×
chaque mouvement qu'il accepte (`DOOR_LOOK_SPECS[].motions`), ouvertes à 55 % par « Essayer
l'ouverture ». Constat :

- La liste des mouvements par modèle est juste : sas = coulisse (1 ou 2) ou monte ; étanche à
  volant = battante seule ; rideau métallique = monte ; grange et ascenseur = coulissent ; coupe-feu
  = battante (1 ou 2) ; trappe robot et grille = monte, descend ou coulisse. Les gonds sont du bon
  côté, le battant tourne vers la plus grande pièce (« Autre sens » l'inverse).
- Le défaut venait de l'interface : la rangée « Porte / Coulissante » était indépendante du
  mouvement. On pouvait choisir « Coulissante » puis « Étanche à volant » et obtenir une porte
  « coulissante » qui bat ; ou « Porte » + vitrée à deux vantaux qui coulisse.
- Les portes du catalogue (préfabriqués) gardaient un choix libre « Coulisse ou monte / Pivote sur
  des gonds » quel que soit leur modèle : une porte de sas pouvait pivoter.
- Limite connue, gardée : en double vantail, chaque moitié dessine le modèle entier rétréci (deux
  portes de sas côte à côte). Lisible, pas de nouveau mesh.

## Ce qui change

- `src/apps/plan/door-tabs.ts` (Lab seulement, CSS à part) : cinq onglets rangés par façon de
  s'ouvrir, **Battantes**, **Coulissantes**, **Montantes**, **Passages** (passage, arche, porte
  murée), **Robot** (passage bas ouvert, trappe robot, grille, trappe basculante). Chaque onglet ne
  montre que les modèles qui s'ouvrent ainsi, en grandes vignettes (≈ 80 px, nom dessous), puis les
  variantes de l'onglet (1 ou 2 vantaux, monte ou descend) et « Autre sens ». L'onglet de la porte
  choisie porte un point ; parcourir un autre onglet ne change rien tant qu'on ne clique pas un modèle.
- Le type suit l'onglet : une porte des « Coulissantes » est une porte coulissante (`kind: 'sliding'`),
  les autres des portes (`kind: 'door'`). Sur un mur extérieur la porte reste fermée : pas de
  mouvement proposé, type « porte ».
- Utilisé par l'outil « Portes et trappes » (Outils › Architecture) et par l'inspecteur d'une porte du
  plan. La fenêtre « Plan » garde sa rangée compacte, mais le type y suit maintenant le mouvement et
  « Coulissante » ne propose que les modèles qui coulissent.
- Inspecteur d'une porte du catalogue : le choix « Coulisse ou monte / Pivote sur des gonds » ne
  propose que ce que le modèle permet (`doorModelMotions`, object-panel.ts) ; une porte ancienne qui
  bougeait autrement garde son choix, marqué « ne va pas avec ce modèle ».
- `restyleDoor` : passer de porte à coulissante (ou l'inverse) garde la hauteur de l'ouverture.

## Schéma et poids

Rien de nouveau dans le schéma. Code et CSS dans des fichiers du Lab : poids du jeu inchangé.
