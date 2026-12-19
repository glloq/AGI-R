# 111 — Notes reportées du plan global (état au 2026-12-19)

Le plan global issu des 86 notes de greg (doc Claude « Tri des notes de greg et plan global
d'évolution », 2026-12-16) est terminé. Ce document dit, pour chaque note encore ouverte, ce qui a
été fait ou pourquoi elle attend, pour qu'un autre fil reprenne sans relire tout le plan.

| Note | Sujet | État | Où / pourquoi |
|---|---|---|---|
| 22 | Escaliers, tapis, ascenseurs dans Architecture | Fait | Tuile « Escaliers et ascenseurs » (OUTILS-2, ESC-1 à 4) ; cloisons = mode Cloison de l'outil Pièces (PIECES-3, PIECES-20) |
| 25 | Ambiances sonores | Fait | Tuile « Ambiances sonores » des Médias (AMBIANCES-1, PR 269) |
| 31 | Un sprite par point lumineux | Fait | LUMIERE-2 : veilleuses en sprites face caméra (`glow-dots.ts`), 16 → 2 triangles par point |
| 69 | Bruits du robot dans Matières | Fait | SONS-4 (PR 269) |
| 71 | Boutons à plusieurs positions dans des armoires électriques | Fait (1re forme) | ARMOIRE-1 : « Armoire électrique à commutateurs » dans Actionneurs (3 commutateurs 0/I/II) |
| 20 | Retirer l'édition du plan 2D | Prête, pas faite | Réponse 840 : seulement quand l'outil 3D fait tout. Depuis PIECES-9 à 20, l'outil Pièces a tous les contrôles du plan 2D (carte de pièce, styles, plinthes, sol surélevé, mur brisé, grille, calques). Reste le retrait lui-même : bouton « Plan » de l'en-tête, outils d'édition de la fenêtre du plan, et environ 24 fichiers de tests navigateur qui passent par elle ; le plan reste la vue au choix des ateliers (docs/91, réponse 680) et le départ d'un niveau (« Nouvelle scène »). Lot à part, à lancer sur un oui de greg. |
| 11 | Découpe booléenne par formes | Reportée | Réponse 844 : temps réel trop cher ; « calculée une fois » à l'import, chantier Meshs |
| 37 | Conduit à tapis qui monte et tourne en virage relevé | Reportée | Le fil « Simplifier la pose des conduits » (docs/110) refait les conduits : à faire après lui |
| 44 | Cinématique de sortie de boîte avec d'autres robots | Reportée | Demande Animer + Orchestrer en séquence ; Orchestrer change encore (fil Automatiser) |
| 52 | Gestion des bras | Reportée | Le robot bêta a ses bras (RB-BETA, ROBOT-3 stagiaire) ; le jeu des bras (saisir, tourner) est un chantier de game design à cadrer avec greg |
| 72 | Circuits logiques que le joueur emporte | Reportée | Gros chantier de game design, après les niveaux simples |

## LUMIERE-2 — un sprite par veilleuse

- Une veilleuse d'un balisage (`profile: 'glow'`, `kind: 'dots'`) était un petit cylindre et son
  couvercle : 16 triangles, 18 sommets. C'est maintenant un quad tourné vers la caméra dans le
  vertex shader : 2 triangles, 4 sommets, un disque découpé (`discard`) au cœur plus clair.
- Toutes les veilleuses simples d'un niveau : un seul maillage, un seul dessin, opaque (pas de tri
  ni de mélange). Une veilleuse commandée par un signal garde son maillage, caché tant que son
  objet est éteint, comme avant. Les bandeaux LED ne changent pas.
- Le disque est avancé vers l'œil de son rayon (comme les halos des lampes, GR-13) : le mur qui le
  porte ne le coupe jamais.
- Coût : 1 programme de plus si le niveau a des veilleuses ; le module est dans le morceau des
  tracés (`floor-lines`), chargé à la demande : 0 octet au premier chargement du jeu.

## ARMOIRE-1 — armoire électrique à commutateurs

- Groupe `electric-cabinet` (`src/content/electric-cabinet-prefab.ts`), dans Outils › Interactions
  › Actionneurs : un caisson contre un mur, une porte qui bascule vers le haut (charnière en haut,
  au-dessus de R-01 : elle ne gêne aucun commutateur), une poignée basse (interrupteur), trois
  commutateurs rotatifs Q1 à Q3 à trois positions 0, I, II, un voyant vert et un schéma au mur.
- Réglée comme le schéma (II, I, II par défaut ; aucun sur 0, la position de départ), l'armoire
  allume son voyant ; son bloc « Armoire réglée » se relie dans Orchestrer à ce qu'il doit ouvrir.
- Rien de caché : les trois comparateurs et le « et » sont des blocs de logique visibles dans
  l'éditeur (coulisses) et listés dans Orchestrer, comme les autres groupes.
