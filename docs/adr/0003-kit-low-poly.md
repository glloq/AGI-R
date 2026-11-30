# 0003 — Kit low poly, schéma de salle v2 et fusion statique

## Contexte

Les salles étaient rendues avec une boîte par entité et un matériau par couleur. Le Sandbox complet demande davantage d’assets lisibles sans dépasser les budgets d’appels de rendu des anciens PC, et un aller-retour Blender qui ne casse ni les identifiants ni les indices.

## Décision

**Catalogue de données.** `src/content/asset-kit.ts` liste 34 assets à identifiants stables (mécanismes, optique, structure, décor), avec une taille de référence et les mécanismes compatibles. Il ne dépend pas de Three.js. Le visuel par défaut découle du type de mécanisme ; une entité peut choisir un autre asset compatible avec le champ `model`.

**Géométrie procédurale.** `src/rendering/kit/` construit chaque asset en triangles non indexés, normales plates et couleurs par sommet. Les primitives sont convexes et orientées automatiquement. Chaque visuel reste dans la boîte de l’entité : collisions, interaction, optique et projection photo continuent d’utiliser uniquement les AABB du monde. Le budget est de 600 triangles par asset, vérifié à la construction et par les tests.

**Un matériau pour tout le kit.** Les corps partagent un seul `MeshStandardMaterial` à couleurs de sommet. Les indicateurs fonctionnels (dôme, LED, écran, plaque) sont des maillages séparés dont le matériau d’état passe de « atténué » à « émissif ». Sans partie dédiée, l’objet entier sert d’indicateur, comme avant. Pour un GLB importé, les maillages marqués `agirIndicator` ou, à défaut, tous les maillages reçoivent une copie de matériau dont seul le terme émissif suit le signal : la texture reste visible et l’indice ne disparaît jamais.

**Fusion statique.** Les entités sans mécanisme ni préhension ne bougent jamais. Elles sont fusionnées par matériau et par rôle d’ombre : kit et murs à finition industrielle. Les entités dynamiques gardent un objet par entité. L’export GLB n’utilise jamais ces lots : il produit une racine `agirId` par entité.

**Schéma v2.** `schemaVersion: 2` ajoute `model` et `castShadow`. `migrateRoom` convertit le v1 explicitement : seules les dalles horizontales fines dont le dessous est à 1,80 m ou plus cessent de projeter une ombre, ce qui rend la lumière principale utile dans les salles fermées. Les fichiers v1 restent acceptés ; Studio exporte du v2.

**Pack Blender.** Studio exporte `agi-r-kit-v1.glb` : une racine par asset, à sa taille de référence, avec les extras `agirAsset`, `agirKitVersion`, `agirSize` et `agirAxis` pour les pièces tournantes (axe Z). Le pack modifié dans Blender est validé à l’import : identifiants connus et uniques, géométrie non vide, 4 000 triangles et textures de 2 048 pixels au plus, contenu dans la boîte de référence avec 5 % de tolérance. Le visuel importé est ajusté à la boîte de chaque entité. Une pièce tournante ne remplace le kit que pour l’axe Z ; les autres axes gardent le visuel procédural.

## Conséquences

Les 23 scènes historiques gagnent des visuels low poly sans modification de leurs JSON. Sur les 23 scènes avec le robot léger, le total d’appels mesuré sous SwiftShader passe de 571 à 507. Une scène « Galerie du kit low poly » sert de référence visuelle reproductible.

Le pack ne s’applique qu’à l’essai Studio et à l’export GLB de salle. Le Sandbox et le Player utilisent le kit procédural. Les assets du pack ne sont pas fusionnés. Les rotations visuelles arbitraires restent hors du schéma : seul le projecteur oriente son visuel selon son angle, sans effet sur les collisions.
