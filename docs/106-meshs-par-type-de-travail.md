# 106 — Meshs découpé par type de travail (lot MESHS-3)

Demande de greg (2026-12-18) : dans l'atelier Meshs, un bouton pour choisir ce que montre le volet
gauche (bibliothèque ou éléments), une partie à part pour les outils de chaque type de travail
(assemblage, modélisation, apparence, UV, textures, optimisation, réglage des mouvements), un mot plus
clair que « Configuration », et l'atelier sur toute la hauteur de la page.

## Ce qui change

1. **Volet gauche à onglets** : « Bibliothèque », « Éléments », « Outils ». Un seul à la fois, sur toute
   la hauteur du volet (avant : bibliothèque et arborescence empilées, chacune à l'étroit).
2. **Onglet « Outils »** : les outils du mode choisi dans la barre des modes, tous visibles, un groupe
   par ligne, avec le nom du mode et une phrase sur ce qu'on y fait. Ils étaient dans la barre au-dessus
   de la vue, où la moitié finissait repliée dans « ⋯ ». La barre au-dessus de la vue ne garde que les
   réglages de la vue (affichage, Cadrer, Rayons X, Isoler, Ortho, Grille, pivot).
3. **Onglet choisi par mode** : Assemblage ouvre la Bibliothèque (ce qu'on ajoute), les autres modes
   ouvrent leurs Outils. Un onglet choisi à la main est gardé pour ce mode pendant la visite.
4. **« Configuration » devient deux modes** :
   - **Mouvement** (touche 7, id interne `configure` inchangé) : pièces mobiles, pivots, liaisons,
     clips, « Essayer ». C'est le réglage qui fait bouger les assemblages ; l'atelier Animer les anime.
   - **En jeu** (touche 8, id `game`) : rôle en jeu, solide, axe de levier, étiquettes, statut,
     boîtes de collision, Enregistrer / Publier. On y choisit des éléments entiers, comme en Assemblage.
   - **Faces protégées** (indices jamais retirés par une optimisation) passent dans **Optimisation**,
     là où elles comptent.
5. **Bibliothèque en sous-onglets** (greg, 18 h 59) : **Objets** (formes, panneaux, kit, pièces de
   « Mes créations », modèles importés), **Assemblages** (assemblages fixes de « Mes créations »),
   **Animés** (portes, trappes et bras articulé du kit, mécanismes de « Mes créations »). Le type d'un
   asset enregistré vient de son contenu (`assetKind`) ; les puces de source (Tout, Formes, Kit…)
   restent et ne montrent que les sources utiles à l'onglet ; la recherche reste dans l'onglet.
6. **Pleine hauteur** : la page n'a plus de marge sous l'atelier quand Meshs est ouvert.

## Ce qui ne change pas

- Aucun champ de document : l'id `configure` reste, rien à migrer.
- Raccourcis : 1 à 6 inchangés, 7 = Mouvement, 8 = En jeu.

## Questions de retour (1160+)

Aucune posée : choix tranchés (Mouvement + En jeu plutôt qu'un seul nom pour tout ; onglet par mode
gardé pendant la visite, pas d'un jour à l'autre). À revoir si greg préfère un autre découpage.
