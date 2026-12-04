# Bras robotique — prototype d'asset AGI-R

Statut : design approuvé pour ajout sur branche dédiée ; prototype indépendant, non intégré au runtime.

- Modèle : [GLB](../public/robot/agi-r-bras.glb), 83 096 octets, 1 468 triangles, 3 matériaux, aucune texture.
- [Page autonome de validation](../public/demos/agi-r-bras-validation.html) : vues, rotation, zoom, articulation, pince, animation, filaire et export. Rendu de secours CPU. Le bouton de validation est local.
- Style : jaune industriel, blanc cassé, gris anthracite, chanfreins simples, aucune rayure.
- Hiérarchie : base > pivot_base > pivot_epaule > pivot_coude > pivot_poignet > pince_gauche / pince_droite.
- Provenance : géométrie générée localement ; Forma n'a pas pu être exécuté (accès réseau bloqué). Ne pas présenter cet asset comme un résultat Forma.
- Les deux fichiers sont identiques aux fichiers du prototype approuvé. Le test Chromium du prototype avec fallback a été rapporté lors de sa création ; pas de nouvelle qualification navigateur, FPS ou CI dans ce lot.

## Intégration future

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
