# Plan d’étage et niveaux — audit et conception

Date : 2026-12-01. Statut : audit fait, conception proposée ([ADR 0021](adr/0021-niveaux-et-ouvertures.md)), lots PL-1 à PL-8 à réaliser dans l’ordre. Référence actuelle : [ADR 0019](adr/0019-plan-d-etage.md).

Objectif : créer et modifier simplement des salles faites de pièces de toutes tailles et formes, sur plusieurs niveaux, avec des portes et des ouvertures de différents types. Tout se fait dans une seule fenêtre « Plan », ouverte par un bouton de l’en-tête. L’arborescence de la salle reflète ce découpage : niveau, pièce, contenu.

## 1. Audit de l’existant

### Ce qui existe (vérifié dans le code)

| Partie | Fichier | État |
|---|---|---|
| Modèle | `content/room.ts` (`floorPlanSchema`, version 1) | Un seul niveau. Hauteur et épaisseur de mur communes. Pièces rectangulaires (x, z, largeur, profondeur de 1 à 100 m) avec trois finitions (sol, plafond, murs côté pièce). Portes = point sur un mur, avec largeur et hauteur. 32 pièces et 64 portes au plus |
| Génération | `content/floor-plan.ts` (pure, 11 tests) | Murs partagés, ouverture et linteau, finition par face selon la pièce regardée, jonctions L/T/+ sans recouvrement, validation en mots, 110 éléments de structure au plus. Ids stables : `plan-floor-<pièce>`, `plan-ceiling-<pièce>`, `plan-wall-<n>`, `plan-lintel-<porte>` |
| Verrou | `structureChange` + `sandbox-editor.ts` | La structure ne se déplace, ne se redimensionne ni ne se supprime en 3D. Son apparence reste réglable |
| Fenêtre 2D | `apps/floor-plan-dialog.ts` | Outils Pièce, Porte, Choisir ; déplacer une pièce ; grille de 10 cm à 1 m ; champs numériques ; finitions par listes ; deux modèles ; liste des problèmes ; Créer ou Appliquer |
| Accès | En-tête « Plan », « Nouvelle scène → Plan d’étage… », panneau de la salle | Le bouton d’en-tête est livré avec cet audit |
| Arborescence | `content/hierarchy.ts`, `apps/scene-tree.ts` | Liste plate des entités racines, avec liaisons parent/enfant (« Lier par contact » rattache un objet au sol qui le porte). « Lumière globale », un œil par objet et « Masquer les plafonds » |
| Ancien outil 2D | `apps/studio.ts`, `studio-plan.ts` (`?page=atelier`) | Vue de dessus des entités, glisser, inspecteur et JSON. Ne connaît pas le plan d’étage |
| Moteur | `runtime/world.ts`, `terrain.ts`, `elevators.ts` | Une salle = un document = un monde simulé et dessiné en entier. Hauteurs gérées : plateformes, rampes, escaliers, ascenseurs, chutes (« Puits des niveaux », mezzanine à 1,2 m) |
| Campagne | `content/connection-campaign.json`, `runtime/journey.ts` | Des salles séparées, reliées par des sorties (`exit`) et des routes (salle, sortie, salle d’arrivée, point d’arrivée) |

### Limites et risques relevés

1. **Un seul niveau** : pas d’altitude par pièce, de trémie ni d’escalier ou d’ascenseur générés.
2. **Formes** : seulement des rectangles. Une pièce en L se fait avec deux pièces séparées par un mur.
3. **Ouvertures** : un seul type, l’ouverture avec linteau. Pas de porte mécanique, de sortie, d’arche pleine hauteur, de passage bas, de baie avec allège ni de fenêtre.
4. **Murs** : épaisseur commune, finition par pièce et non par côté de mur, pas de mur bas ni de garde-corps.
5. **Fenêtre 2D** : pas de zoom ni de déplacement de la vue, pas de poignées pour redimensionner, pas de déplacement d’un mur partagé, pas de cotes, pas d’annulation, pas de raccourcis, et un problème listé ne sélectionne pas l’élément fautif.
6. **Arborescence** : les murs, sols et plafonds sont des racines à plat. Une pièce n’existe pas comme nœud.
7. **Parent disparu** (corrigé avec cet audit) : supprimer une pièce dont le sol portait des objets faisait échouer « Appliquer », car le schéma refuse un parent absent. Les objets concernés sont maintenant libérés (test).
8. **Budget** : 250 entités par salle (150 avant EX-6), dont 110 de structure au plus. Plusieurs niveaux dans un document se partagent ce budget.
9. **Collisions alignées sur les axes** (AABB) : un mur en biais ne collisionne pas juste. Tant que les boîtes orientées (S6) n’existent pas, toutes les formes restent orthogonales.
10. **Ancien outil 2D en double** : à retirer une fois ses usages portés (voir PL-8).

## 2. Besoins

### Pièces
- Taille de 1 à 100 m de côté.
- Forme orthogonale quelconque : L, T, U, en couronne. Une pièce est une **union de rectangles** ; entre deux rectangles d’une même pièce, aucun mur.
- Nom, type facultatif (bureau, couloir, technique…) pour les modèles et l’arborescence.
- Finitions : sol, plafond et murs par défaut, avec une **surcharge par côté** (nord, sud, est, ouest) pour un mur d’accent.
- Hauteur sous plafond propre à la pièce, au plus la hauteur du niveau. Option « sans plafond » (atrium, double hauteur).
- Opérations : diviser une pièce par un trait, fusionner deux pièces voisines, dupliquer une pièce.

### Ouvertures entre pièces (et vers l’extérieur)

| Type | Rendu | Mécanisme | Usage |
|---|---|---|---|
| Passage | Ouverture et linteau | Aucun | Existe |
| Porte | Ouverture, linteau et vantail | `door` (monte) ou `slider` (coulisse), id stable, liaisons conservées | Énigmes : interrupteur, terminal, plaque |
| Sortie | Ouverture et vantail | `exit` + route de campagne | Passage vers une autre salle ou un autre bâtiment |
| Arche | Ouverture jusqu’au plafond, sans linteau | Aucun | Grandes communications |
| Passage bas | Ouverture basse (le robot de 38 cm passe tête baissée) | Aucun | Conduits, trappes de service |
| Baie | Allège et linteau, ouverture vitrée plus tard (pas encore de verre dans le moteur) | Aucun | Vue entre pièces, indices visibles mais inaccessibles |

Réglages d’une ouverture : position le long du mur (glissée, avec cotes aux angles), largeur, hauteur, hauteur d’allège, et pour une porte : ouverte au départ, verrouillée, sens.

### Niveaux et liaisons verticales
- Niveaux numérotés (−1, 0, +1…) avec altitude et hauteur ; chaque pièce appartient à un niveau.
- Dalle entre niveaux : sol du niveau du dessus et plafond du dessous. Elle est percée d’une **trémie** là où passe une liaison.
- Liaisons verticales générées (pièces du kit existantes) :
  - escalier : un ou plusieurs volées, palier ;
  - rampe ;
  - ascenseur : plateforme, gaine, boutons aux niveaux ;
  - trappe, avec ou sans échelle.
- Deux façons de bâtir plusieurs étages :
  - **dans un seul document** (simulé et dessiné ensemble, budget de 150 entités) : petits bâtiments de 2 à 3 niveaux ;
  - **en documents séparés**, un par niveau, reliés par des sorties et des routes (chargement entre les deux) : grands bâtiments, anciens PC.

### Murs
- Épaisseur par mur (surcharge).
- Types : plein, bas (cloison basse de hauteur réglable), garde-corps (bord de mezzanine), vitré (plus tard, avec le verre).
- Finition de la face extérieure.

## 3. Modèle de données v2 (proposé)

Migration explicite de v1 vers v2 : un niveau 0 reprend `height`, chaque rectangle devient une `part` de sa pièce, et chaque porte devient une ouverture `passage`.

```text
floorPlan v2
  wall: épaisseur par défaut
  levels: [{ id, label, elevation, height }]
  rooms: [{ id, label, level, kind?, parts: [{ x, z, width, depth }],
            floor, ceiling, walls, sides?: { north?, south?, east?, west? },
            ceilingHeight?, ceiling: false? }]
  openings: [{ id, level, x, z, kind: passage | door | sliding | exit | arch | crawl | bay,
               width, height, sill?, open?, locked?, route? }]
  walls?: [{ level, axis, line, from, to, thickness?, kind: full | low | rail | glass, height? }]
  vertical: [{ id, kind: stairs | ramp | elevator | hatch, from: niveau, to: niveau,
               x, z, width, depth, direction }]
```

Règles :
- Ids stables : les pièces, ouvertures et liaisons gardent leur id quand on les déplace.
- Les entités générées portent `structure` plus `planRoom`, `planLevel` et `planItem`. L’arborescence et l’éditeur 3D n’ont donc pas à deviner à quoi appartient un élément.
- Les mécanismes générés (porte, sortie, ascenseur) sont rattachés à leur ouverture. Leurs réglages et leurs liaisons de signaux sont **conservés** à chaque reconstruction, par id (`plan-door-<ouverture>`).
- La surcharge de mur est repérée par sa géométrie (niveau, axe, ligne, étendue). Une surcharge qui ne correspond plus à aucun mur est signalée, pas perdue en silence.

## 4. Génération (évolutions de `floor-plan.ts`)

- **Pièces composées** : `roomAt` renvoie la pièce de n’importe quel rectangle. Un tronçon qui a la même pièce des deux côtés ne porte pas de mur (la règle actuelle `before !== after` le permet déjà).
- **Niveaux** : chaque niveau est généré à son altitude. La dalle d’un niveau est découpée en rectangles autour des trémies (soustraction de rectangles, pure et testée).
- **Ouvertures typées** : linteau ou non, allège, vantail mécanique.
- **Liaisons verticales** : pièces du kit existantes (`stairs`, rampe, plateforme `elevator`), avec contrôle de pente, de place et de tête (règles de `terrain.ts`).
- **Conservation des réglages** : fusion par id des mécanismes générés, et libération des objets dont le support disparaît (fait).
- **Budget** : décompte par niveau et au total. Au-delà, le plan propose de séparer le bâtiment en documents (PL-8).

## 5. Fenêtre « Plan » : outils et capacités

Étude détaillée des outils (navigation, sélection, outils, cotes, historique, architecture et lots PL-2a à PL-2d) : [docs/24](24-outils-plan-2d.md).

Ouverte par le bouton **Plan** de l’en-tête : en création si rien n’est édité, en modification sinon. Elle occupe presque tout l’écran.

| Zone | Contenu |
|---|---|
| Barre d’outils (gauche) | Choisir/Déplacer (V), Pièce (R), Ajouter à la pièce (Maj+R), Diviser (S), Ouverture (O) avec sa palette de types, Mur (W), Liaison verticale (L), Mesurer (M) |
| Barre des niveaux (haut) | Onglets −1, 0, +1… ; ajouter, dupliquer, supprimer ; altitude et hauteur ; niveau du dessous en filigrane |
| Plan (centre) | Grille, aimantation aux bords des pièces et à la grille, guides d’alignement, poignées de redimensionnement sur les bords et les coins, cotes au survol et pendant le glisser, zoom à la molette, déplacement de la vue (espace + glisser, clic droit), « Tout voir » |
| Inspecteur (droite) | Ce qui est sélectionné : pièce (nom, type, finitions en vignettes, côtés, hauteur, sans plafond), mur (épaisseur, type, finition par côté), ouverture (type, largeur, hauteur, allège, porte), niveau, liaison verticale |
| Pied | Problèmes en clair, un clic sélectionne l’élément fautif ; budget de structure par niveau ; Annuler / Rétablir ; Créer la salle, Appliquer, Fermer |

Capacités clés :
- **Glisser un mur partagé** : les deux pièces se redimensionnent ensemble et les ouvertures restent sur leur mur.
- **Glisser une ouverture** le long de son mur, avec cotes aux deux angles. Le contrôle du dégagement d’angle s’affiche en direct.
- **Modèles** : pièce simple, étage de bureau, générateur « couloir + N pièces de chaque côté », duplication d’un niveau.
- **Clavier** : tous les outils ont un raccourci ; flèches pour décaler, Suppr, Ctrl+Z/Y, Échap.
- **Convertir** une salle fermée existante (sol, plafond, quatre murs standard) en plan d’une pièce.
- **Accessibilité** : chaque élément est aussi listé et réglable sans la souris (liste des pièces et des ouvertures dans l’inspecteur).

## 6. Arborescence du niveau

L’arborescence est construite par une fonction pure à partir de `floorPlan` et des champs `plan*` :

```text
Lumière globale
Plan d’étage
  Niveau 0
    Couloir            ← nœud de pièce (sol) : choisir le sélectionne en 3D ; « Modifier dans le plan »
      Plafond
      Murs (côté pièce)
      Ouvertures       ← portes et passages de la pièce
      objets posés     ← contenu rattaché au sol par « Lier par contact »
    Bureau 1
      …
    Murs partagés      ← un mur entre deux pièces n’appartient à aucune des deux
  Niveau +1
    …
Objets hors plan        ← contenu sans support dans le plan
```

- L’œil d’un niveau masque tout le niveau dans l’éditeur. « Niveau actif » masque les niveaux supérieurs pour travailler dedans.
- Un objet déposé dans une pièce se rattache au sol de la pièce : il la suit si on déplace la pièce dans le plan (règle à appliquer à la reconstruction).

## 7. Contraintes moteur et performance

- Murs orthogonaux tant que les collisions orientées (S6) ne sont pas livrées.
- 150 entités par document : 110 de structure au plus, réparties entre les niveaux. Le dessin fusionne par matériau, donc le coût suit le nombre de matériaux et la surface à l’écran, pas le nombre d’entités. Mesure actuelle de l’étage de bureau : 13,4 images/s en rendu logiciel, 19 appels de rendu.
- Niveaux non actifs masqués dans l’éditeur. En jeu, la caméra reste dans la boîte de la salle (`roomInterior`) : à revoir pour plusieurs niveaux (boîte du niveau où se trouve le robot).
- Budget de lumières par profil (ADR 0016) : les lumières restent ajoutées par l’auteur. Une lumière par pièce n’est pas générée automatiquement.
- Un indice ne dépend jamais d’une ouverture générée sans test de lisibilité (règle AGENTS).

## 8. Lots

| Lot | Contenu | Critères de fin |
|---|---|---|
| PL-1 | Bouton **Plan** dans l’en-tête (livré). Modèle v2 et migration v1 → v2. Champs `plan*` sur les entités. Arborescence Plan → Niveau → Pièce | Migration testée sur des plans v1 ; l’arborescence montre pièces et murs partagés ; e2e d’ouverture depuis l’en-tête |
| PL-2 | 🟡 Livré : glisser d’un mur (pièces voisines et ouvertures suivent), position du mur au centimètre, pièce déplacée avec ses ouvertures, ouverture glissée le long de son mur, thèmes de pièce. Reste à faire : fenêtre plein écran, zoom, déplacement de la vue, poignées, aimantation et guides, cotes, Annuler/Rétablir, raccourcis, problème → sélection | Tests purs des opérations (redimensionner, déplacer un mur partagé, aimanter) ; e2e au clavier et à la souris |
| PL-3 | 🟡 Livré : pièces composées (L, T, U, toute forme à murs droits) au stylo (polygone, agrandir, entailler), diviser et fusionner quelle que soit la forme. Reste à faire : dupliquer, finitions par côté et par mur, hauteur par pièce, sans plafond | Génération sans mur interne ni recouvrement ; tests de formes |
| PL-4 | 🟡 Livré : passage, porte, porte coulissante, arche, passage bas, avec réglages et liaisons conservés. Reste à faire : sortie avec route, baie | Liaisons de signaux conservées après reconstruction ; robot qui passe ; e2e porte reliée à un interrupteur |
| PL-5 | Niveaux : barre des niveaux, altitude, filigrane, niveau actif dans l’éditeur 3D, budget par niveau, caméra de jeu par niveau | Deux niveaux générés sans recouvrement ; mesure de performance |
| PL-6 | Liaisons verticales : escalier, rampe, ascenseur, trappe ; trémies ; contrôles de pente et de tête | Le robot monte et descend au clavier (e2e) ; validation des trémies |
| PL-7 | Murs : épaisseur par mur, murs bas, garde-corps ; vitré quand le verre existe | Tests de génération ; lisibilité inchangée |
| PL-8 | Bâtiments en plusieurs documents (un niveau par salle, sorties et routes générées) ; retrait de l’ancien outil 2D (`?page=atelier`) | Campagne jouable de bout en bout ; plus de double outil |

Ordre recommandé : PL-1 et PL-2 d’abord (base et confort d’édition), puis PL-4 (portes de jeu), PL-3, PL-5, PL-6, PL-7, PL-8.

## 9. Choix par défaut proposés

- Hauteur de niveau : 2,6 m. Dalle : 15 cm. Porte : 0,9 × 2,1 m. Passage bas : 0,6 × 0,55 m.
- Une pièce nouvellement tracée reprend les finitions de la pièce sélectionnée.
- Plusieurs niveaux restent dans un seul document tant que le budget le permet. Au-delà, le plan propose « séparer en salles reliées ».
