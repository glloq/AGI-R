# Pipeline Blender / GLB

État au 2026-12-02 : GLB de salle, packs de kit et de textures, et **modèles importés** (objets nouveaux, pièces mobiles, clips, collisions `COL_`, réimport non destructif, addon) — voir [docs/36](36-modeles-importes.md) et [ADR 0043](adr/0043-modeles-importes.md). Restent : ancres, sockets, LOD, collision des pièces mobiles.

GLB (glTF 2.0) format runtime, .blend source facultative hors bundle. 1 unité = 1 mètre, runtime Y-up et radians ; Blender Z-up converti par export glTF, ne pas réappliquer la conversion. Préserver hiérarchie, transforms locaux, pivots, UV, matériaux PBR compatibles, textures, alpha, rigging et clips d'animation. Éviter échelles non uniformes sur colliders/rigs, documenter application des transforms. L'import ne doit pas exécuter de scripts.

## Contrat d'asset
Un prefab associe model.glb et prefab.json (schemaVersion, assetId, nodes, components, collision, anchors, animation mappings, budgets). Blender peut transporter des propriétés personnalisées glTF extras (agirId, agirRole, agirVersion) ; ID stable prioritaire sur nom. Convention de secours :
MESH_body (visible), COL_body (proxy invisible), PIVOT_door (parent local), INT_button (volume/point interactif), SOCKET_card, ANCHOR_light, LOD0_body/LOD1_body, BONE_* si nécessaire. Métadonnées, pas de déduction fragile pour logique complexe. Les colliders utilisent objets dédiés exportés mais invisibles au Player ; rôle visible en Studio.

## Import
Sélection fichier local, validate GLB, taille, type de textures, IDs uniques, hiérarchie, bounds, matériaux, animations, budget, références de nœuds. GLBLoader Three.js via adaptateur ; support .gltf et ressources associées après MVP. Blob URLs libérées, limites raisonnables (proposition 25 Mo par import et 4096² par texture par défaut, override explicite Studio). Pas de requêtes externes non consenties. Rapport erreurs/avertissements ; prévisualisation ; créer prefab ou remplacer un asset.

## Export
Exporter sélection ou prefab vers GLB via GLTFExporter, fournir sidecar JSON (ou ZIP projet), conserver identifiants extras, colliders, pivots, anchors et animations. Exporter la hiérarchie source non fusionnée, y compris proxies désactivés explicitement ; ne pas exporter rendu runtime optimisé/état transitoire sauf mode distinct. Les shaders GLSL, lightmaps particulières et contraintes de jeu sont dans sidecar/manifest. Blender materials procéduraux/nodes spécifiques ne roundtrip pas : bake textures, avertissement explicite. Pas de promesse de réexport .blend natif depuis le navigateur.

## Réimportation non destructive
Match par agirId, mapping explicite si absent/renommé, nouveau nœud = nouvel ID ; référence cassée => rapport et blocage de l'application jusqu'à résolution ou annulation. Ne jamais écraser règles, liens, composants, IDs de salle, inventaire ou overrides d'instance lors d'un remplacement. Vérifier migrations et changements d'échelle. Prévisualiser diff, commit transactionnel, undo. Assets versionnés, source et dérivés séparés.

## Qualification
Fixture Blender : machine avec porte articulée, manivelle, bouton, collider, socket, anchor, LOD, matériau/texture et animation ; robot chenilles, tête orientable et rig simple. Test import → manipulation → export → réimport avec IDs, axes, bounds, transforms, animation, colliders et logique conservés ; test ouverture Blender et retour réel manuel ou automatisé avec Blender headless si disponible. Roundtrip non testé = non qualifié. Addon Blender facultatif plus tard.
