# 2026-12-12 · Modal du plan 2D rangé

Demande de greg (2026-12-12, 18 h 24) sur l'éditeur du plan 2D.

## Conduits : montrés, plus édités

- L'outil « Conduits » (D), la barre de réglages du conduit et sa fiche (points, trappes,
  ouvertures, ventilateurs, téléportations, flèches) sont retirés du plan.
- Les conduits restent dessinés (case « Conduits »), avec leurs repères d'étage. Un clic sur un
  conduit le choisit et propose « Modifier dans la vue 3D › », qui ferme le plan et le choisit dans
  Outils › Conduits.
- Ce qui ne se réglait que dans le plan passe dans Outils › Conduits, section « Grilles et
  ventilateurs » :
  - « + Ouverture en haut » (une grille d'abord, case « Grille » pour la laisser ouverte, × pour la
    retirer) ;
  - un ventilateur par côté.
- Le plan ne règle plus « dans les deux sens » d'une téléportation de conduit à conduit, ni le
  conduit entier glissé (la vue 3D le fait par sa poignée). Les données restent, rien ne change en
  jeu.

## Disposition

- **En-tête** : une seule ligne avec le nom (plus petit), les outils (icône et nom, groupes
  séparés par un trait), annuler/rétablir, « Niveau » et la croix. La ligne d'outils à part a
  disparu, et le plan gagne cette hauteur.
- **En bas à droite du plan** : les étages RdC, +1, +2, collés au zoom horizontal (−, curseur, +,
  tout voir).
  - Un étage qui n'existe pas encore est grisé ; un clic le crée.
  - +2 n'apparaît qu'une fois +1 créé, pour qu'il n'y ait pas de trou entre les étages.
  - Un étage sans pièce est grisé aussi.
  - « × » retire l'étage du haut.
- **En haut à droite du plan** : la taille de la grille.
- **En bas au centre** : les cases Conduits, Tuyaux, Câbles, Marquage au sol, Objets. Le choix est
  gardé dans le navigateur.
  - Les tuyaux, câbles et marquages sont montrés à leur étage (ils ne l'étaient qu'au
    rez-de-chaussée).
  - Les objets de la salle sont montrés par leur emprise au sol : un rectangle pâle de leur
    couleur, tourné comme eux. Ils sont dessinés à la demande sur le canevas, sans coût en jeu.

Pas de schéma, rien de changé en jeu ; le jeu pèse 417,9 ko.

## À tester

1. Ouvrir Complexe dans Construire, puis Plan.
2. Cocher et décocher les calques en bas.
3. Passer à +1 en bas à droite, puis essayer +2.
4. Cliquer un conduit, puis « Modifier dans la vue 3D ».
5. Dans Outils › Conduits, poser une grille et un ventilateur.
