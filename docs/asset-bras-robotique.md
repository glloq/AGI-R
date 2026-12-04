# Bras robotique — prototype d'asset AGI-R

Statut : **intégré au runtime** (2026-12-04, [ADR 0065](adr/0065-modeles-fournis.md)) comme modèle fourni `mdl-0791f799eb73d81c` ; testé en rendu logiciel, non qualifié matériel.

- Modèle : [GLB](../public/robot/agi-r-bras.glb), 83 096 octets, 1 468 triangles, 3 matériaux, aucune texture.
- [Page autonome de validation](../public/demos/agi-r-bras-validation.html) : vues, rotation, zoom, articulation, pince, animation, filaire et export. Rendu de secours CPU. Le bouton de validation est local.
- Style : jaune industriel, blanc cassé, gris anthracite, chanfreins simples, aucune rayure.
- Hiérarchie : base > pivot_base > pivot_epaule > pivot_coude > pivot_poignet > pince_gauche / pince_droite.
- Provenance : géométrie générée localement ; Forma n'a pas pu être exécuté (accès réseau bloqué). Ne pas présenter cet asset comme un résultat Forma.
- Les deux fichiers sont identiques aux fichiers du prototype approuvé. Le test Chromium du prototype avec fallback a été rapporté lors de sa création ; pas de nouvelle qualification navigateur, FPS ou CI dans ce lot.

## Intégration (2026-12-04)

**Compatibilité avec le système d’animation du moteur — vérifiée** :

| Point | Prototype | Moteur (docs/37, `ModelRig`) | Verdict |
|---|---|---|---|
| Hiérarchie de pivots | nœuds `pivot_*` imbriqués, origine au pivot | pièce `turn` = rotation du nœud autour de son axe local, après sa rotation de repos ; hiérarchie conservée | compatible tel quel |
| Axes | base en y, épaule/coude/poignet/doigts en z | axe local x, y ou z par pièce | compatible (déclarés dans le manifeste ; l’importeur propose x par défaut) |
| Pince | `pince_gauche` / `pince_droite` | deux pièces `turn` | compatible (non détectées par les noms : déclarées) |
| Animation | boucle sinusoïdale `requestAnimationFrame` de la page de démo, pas de clip glTF | pièces pilotées par les entrées et le temps de la simulation | **non reprise** : remplacée par quatre poses choisies par un nombre |
| Primitives | `pivot_epaule` à trois matériaux → `pivot_epaule_1..3` | l’importeur les proposait comme pièces | **corrigé** dans l’importeur |
| Budget | 1 468 triangles, 14 maillages, 3 matériaux, 0 texture | docs/37 § 2 | dans le budget |

**Échelle** : 2,48 × 2,03 × 1,06 m au repos dans le fichier ; ×0,45 dans la cellule (91 cm de haut, R-01 : 38 cm).

**Poses** (`ROBOT_ARM_POSES`, degrés ajoutés au repos : base, épaule, coude, poignet, doigt gauche, doigt droit) : 1 Repos (0, 0, 0, 0, 0, 0) ; 2 Inspection (45, 15, 20, 10, 0, 0) ; 3 Bouton (90, −30, 20, 30, −10, 10) ; 4 Haut (90, 25, 35, 20, 0, 0). Articulations en 1,2 s, doigts en 0,5 s.

**Prefab `robot-arm-cell`** : bras, grille de barreaux de 1,2 m sur trois côtés (le mur au fond), bouton bleu au mur que la pince touche en pose 3 (voyant), pupitre et sélecteur à quatre poses hors de la cellule, comparateur « égal à 3 » en coulisses (`pressed`) à relier à une porte.

**Scène du Lab « Cellule robotisée »** (`bras-robotique`, `robot-arm-lab.ts`) : la porte du réduit n’a plus de bouton extérieur ; seul le bras sur « Bouton » la tient ouverte.

**Tests** (`tests/robot-arm.test.ts`) : empreinte du GLB = identifiant ; analyse sans erreur, bornes et pièces conformes ; pas de primitive proposée comme pièce ; la pince touche le bouton en pose 3 ; le bras reste dans sa grille dans les quatre poses ; la porte ne s’ouvre que sur « Bouton » et R-01 atteint la plaque.

**Limites** : collision = boîte au repos (le bras dessiné ne pousse rien) ; pas de points de prise ni de saisie d’objet ; pas de mesure sur matériel ancien.

## Intégration — consignes d’origine

Importer le GLB hors du moteur via une chaîne de production d'assets ; conserver les pivots, tester échelle et axes, associer colliders simples, limites articulaires et points de prise, puis enregistrer le modèle dans le registre partagé Studio/Lab/Player. La logique mécanique doit être indépendante du rendu. Pas de dépendance Forma côté joueur. Vérifier draw calls, mémoire, lisibilité et performance 20 FPS nominal / 30 FPS plafond. La page autonome n'est pas le runtime et n'est pas une qualification du contrat de performance.

## Idées d'assets complémentaires à valider

Budgets indicatifs en triangles pour LOD0, non mesurés. Vérifier les modèles déjà présents avant création.

| Asset | Budget | Usage |
|---|---:|---|
| Plateau rotatif motorisé | 120–250 | Aligner des objets, des symboles ou des miroirs |
| Rail linéaire et chariot | 150–350 | Déplacer un objet, une lentille ou un capteur |
| Aiguillage de convoyeur | 200–450 | Trier des objets par forme, poids ou couleur |
| Vérin télescopique | 100–250 | Actionner une trappe, déplacer un obstacle |
| Module de préhension magnétique | 100–220 | Manipuler des pièces métalliques |
| Module ventouse | 120–250 | Manipuler des pièces planes |
| Support optique orientable | 100–220 | Positionner miroir, filtre ou lentille |
| Distributeur de disquettes | 200–450 | Récompenses, séquences, inventaire |
| Coffret de brassage modulaire | 200–450 | Connecter des circuits, signaux ou commandes |
| Balance à plateau | 180–350 | Comparer masses ou détecter combinaison |
| Écluse mécanique à deux portes | 300–600 | Interverrouillage et séquençage |
| Banc de test industriel | 250–500 | Combiner équipements dans le Studio |

Priorité proposée : plateau rotatif, rail, vérin et modules de préhension ; pièces réutilisables dans plusieurs énigmes. Les budgets et nouvelles mécaniques restent des propositions, pas des fonctionnalités implémentées.
