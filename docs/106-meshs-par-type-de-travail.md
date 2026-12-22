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
   réglages de la vue (ordre et contenu : docs/53 § 5.5, revus le 2026-12-22).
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

## MESHS-4 : préparer les assemblages animés (greg, 2026-12-18 19 h 14)

- **Séparer (P)** en Modélisation : les faces choisies (ou celles que ferment les points, les arêtes
  choisis) deviennent un élément ; P ouvre aussitôt la pièce seule dans un onglet (« Rendre à
  l'assemblage » la remet). Boutons « Séparer » et « Séparer › onglet » dans Outils. Tout choisir est
  refusé (l'élément est déjà seul).
- **Point de référence (pivot)** : l'outil « Pivot » de la vue sert aussi en Assemblage et en
  Modélisation (Maj + G ; G reste Déplacer, sauf en Mouvement). Outils : « Pivot » + côté de la
  boîte + « Placer » en Assemblage, « Pivot ici » (centre de la sélection) en Modélisation.
- **Sélection au cercle (C)** en Modélisation et Apparence : un cercle suit le pointeur, glisser
  ajoute ce qu'il couvre (Maj ou Ctrl : retire), la molette règle son rayon (Ctrl + molette : zoom),
  Échap revient à Sélection. Seul ce qui est vu est pris (comme le rectangle, Rayons X pour tout).
  La coupe en boucle passe sur **Ctrl + R** (et son bouton), C étant pris par le cercle.

## MESHS-5 : copier, coller, dupliquer (greg, 2026-12-19 1 h 41)

Les deux usages à la fois, sans conflit de touches :

- **Maj + D** (comme Blender) : copie sur place. En Modélisation avec des points, arêtes ou faces
  choisis, les faces qu'ils ferment sont copiées dans le même mesh ; ailleurs, les éléments choisis.
  La copie, choisie, **suit la souris** dans le plan face à la vue (pas de 1 cm, Ctrl : libre) ; un
  clic la pose, Entrée aussi ; Échap ou clic droit la laisse à sa place (Ctrl + Z la retire). Copie
  et déplacement ne font qu'une étape d'« Annuler ».
- **Ctrl + C / Ctrl + V** : un presse-papiers commun à tous les onglets de Meshs. Les faces sont
  gardées en coordonnées du monde avec leurs matériaux ; collées dans le mesh en cours de
  modélisation (sinon dans un nouvel élément), à la même place, puis elles suivent la souris comme
  Maj + D. Des éléments copiés en Assemblage sont collés comme nouveaux éléments (copie liée →
  géométrie propre ; un matériau identique est réutilisé, sinon ajouté).
- Ctrl + D (copie indépendante décalée) et Alt + D (copie liée) restent.
- Boutons dans Outils (Modélisation) : « Dupliquer », « Copier », « Coller ».
- Code : `src/content/mesh-clipboard.ts` (pur, testé), `model.duplicateHere/copy/paste`,
  `viewport.grab`.

## MESHS-8 : une barre par type de travail (greg, 2026-12-22)

- La barre au-dessus de la vue commence par les outils du travail en cours ; détail : docs/53 § 5.5.
- **UV** n'est plus un mode : une option repliée d'Apparence. **Textures**, qui n'avait rien à offrir, disparaît.
- « En jeu » devient **Collisions** (id `game` inchangé) : gardé pour régler le mesh de collision. Déplacer, Tourner et
  Échelle agissent sur la boîte choisie ; « Boîtes seules » cache le modèle. Rôle, solidité et publication y restent.
- Touches : 1 Assemblage, 2 Modélisation, 3 Apparence, 4 Optimisation, 5 Mouvement, 6 Collisions.
- À faire plus tard, proprement : la gestion des UV (coutures, dépliage).
