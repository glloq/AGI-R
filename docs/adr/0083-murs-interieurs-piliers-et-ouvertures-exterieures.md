# ADR 0083 — Murs intérieurs, formes de pilier et ouvertures sur l'extérieur dans le plan d'étage

Date : 2026-12-05. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v36 (additif, migration identité). Non qualifié sur matériel.

## Contexte

Retours d'usage sur la fenêtre « Plan d'étage » (docs/24) :

1. **Pas de mur intérieur sans nouvelle pièce.** Le seul mur qu'on pouvait ajouter dans une pièce était la cloison d'un mur à l'autre, qui la divise en deux pièces. Un paravent, un recoin, un couloir en chicane ou un labyrinthe obligeaient à créer des pièces artificielles.
2. **Portes vers une pièce qui n'existe pas.** Les démos ont chacune une porte condamnée sur un mur extérieur, mais l'outil « Portes et ouvertures » s'ouvre sur « Passage ». Un clic sur un mur extérieur était refusé (« un passage laisserait sortir le robot ») : il fallait deviner qu'il faut d'abord choisir « Porte ».
3. **Points sur les pièces.** Le plan dessinait les lumières générées au plafond comme des disques pleins. On pouvait les prendre pour des colonnes.
4. **Un seul pilier, carré.**
5. **Passage bas vers l'extérieur refusé**, alors que le kit a une chatière pour robot (`robot-flap`).

## Décision

1. **Murs intérieurs (`floorPlan.partitions`, v36).** Un mur intérieur est un chemin ouvert de 2 à 16 points, dont les côtés suivent X ou Z, tracé dans une seule pièce. La pièce reste une pièce : le mur n'entre pas dans le calcul des murs entre pièces (`planSegments`).
   - **Géométrie** (`partitionBoxes`) : une boîte par côté, de l'épaisseur des murs du plan. À un angle, le côté le long de X couvre l'angle et le côté le long de Z s'arrête à sa face : deux boîtes ne se chevauchent jamais. Un bout posé contre un mur de la pièce s'arrête à la face de ce mur, enfoncé de 5 mm (pas de fente).
   - **Hauteur** : du sol au plafond, comme les autres murs (pas de muret : la règle « aucun mur à mi-hauteur » des salles tient, `tests/presentation.test.ts`). Toutes ses faces prennent la finition des murs de sa pièce.
   - **Validation** (`partitionProblem`) : côté en biais, côté plus court que l'épaisseur d'un mur, côté qui revient sur lui-même, mur qui sort de sa pièce ou longe un de ses murs, bout qui bouche une ouverture. Un pilier qui touche un mur intérieur est refusé.
   - **Suivi** : le mur suit sa pièce quand elle bouge, part avec elle quand elle est supprimée, compte dans le budget de 110 éléments de structure. R-01 ne démarre jamais dans un mur intérieur ni dans un pilier : son départ va au point libre le plus proche.
   - **Geste** : outil **Murs**. Un clic dans une pièce (ou sur un de ses murs), puis un clic par angle ; **Entrée** ou un double-clic valide ; Échap retire le dernier point. Un clic dans le vide commence toujours une pièce de toute forme : c'est le premier côté qui décide. La Main choisit, glisse (par pas de grille) et supprime un mur intérieur ; sa barre donne sa longueur et sa pièce.
   - **Pas d'ouverture dans un mur intérieur** : un passage s'obtient en traçant deux murs.

2. **Ouvertures sur l'extérieur.**
   - Un clic avec « Passage » ou « Arche » sur un mur extérieur pose une **porte condamnée** au lieu d'être refusé. L'aperçu le dit (« Mur extérieur : posée en porte fermée »). Un trou laisserait sortir le robot : la règle de validation ne change pas.
   - Le **passage bas** est accepté sur l'extérieur. Il est fermé par la chatière du kit (`robot-flap`), tournée vers la pièce, solide et sans mécanisme (« Chatière condamnée »). Une pièce ajoutée derrière en refait un passage ouvert, comme pour les portes.

3. **Lumières dessinées seulement avec le volet « Lumière » ouvert**, en petit soleil à rayons. Ailleurs, un disque au sol passerait pour une colonne. Le nombre de lumières reste dans le résumé.

4. **Formes de pilier (`pillar.shape`, v36)** : carré (boîte dans la finition des murs, par défaut), rond, avec base, octogonal, métal en H (`steel-column`), industriel (`pillar`). Trois modèles low poly s'ajoutent au kit (lot 27) : `round-column` (12 pans), `plinth-column` (socle, tore, fût légèrement conique, échine, abaque) et `octagonal-column`. Toutes les formes gardent leur boîte carrée pour les collisions. Le plan 2D dessine chaque forme (disque, octogone, H).

5. **Correction trouvée en route.** Le raccourci clavier de l'éditeur 3D (`sandbox-editor.ts`) répondait à **tout** canvas, donc à celui du plan. Échap ne retirait pas le dernier point d'un tracé. R et I tournaient ou isolaient l'objet choisi en 3D derrière la fenêtre, au lieu de choisir l'outil du plan. Le canvas d'une fenêtre (`<dialog>`) garde désormais ses touches.

## Conséquences

- Schéma v36 : `partitions` (défaut `[]`) et `shape` (facultatif) dans le plan. L'étape v35 → v36 ne change que la version.
- Le moteur ne connaît aucune salle particulière : murs intérieurs, chatières et piliers sont des entités de structure ordinaires (`structure: 'wall' | 'door' | 'pillar'`).
- Limite connue : les lumières traversent les murs intérieurs. Le masque des pièces (ADR 0016) découpe par pièce, et un mur intérieur est dans une seule pièce. Les ombres projetées restent possibles pour une lumière qui en a.
- Scène reproductible : `?scene=plan-interieur` (`src/content/interior-plan-lab.ts`), objectif `switch-l`.
