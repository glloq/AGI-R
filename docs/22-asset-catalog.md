# Catalogue d'audit des assets

Accès : `?page=assets` (ou `#/assets`). Page de développement séparée du jeu, sans modifier la palette existante.

- Les 97 références du kit sont découvertes dans `kitAssetIds`, y compris les modèles non exposés directement dans le catalogue de placement.
- Les variantes de placement, prefabs, modèles de salles, matériaux, œuvres, marquages, visages, images et sons sont distingués des modèles 3D uniques.
- Les vignettes de 96 px utilisent le même `KitLibrary` que le studio. Les robots utilisent leurs modèles respectifs. Les images et expressions sont rendues par leurs générateurs natifs.
- Triangles = indices / 3 ou sommets / 3, additionnés sur les maillages de l'aperçu. Les sommets sont comptés tels que stockés par chaque maillage, pas soudés. Les buffers sont dédupliqués par ArrayBuffer. Ce n'est pas une mesure de la VRAM ni des appels de rendu d'une salle.
- Pour les modèles procéduraux, le budget de 600 triangles est celui du moteur. Pour les prefabs et salles, il ne s'applique pas à l'ensemble. Les vignettes des salles sont des vues ouvertes et leurs métriques concernent cet aperçu, pas une salle complète.
- L'export JSON contient les métadonnées et les miniatures disponibles en data URI. Les mesures manquantes ne sont pas remplacées par des estimations.
- Les textures importées locales apparaissent si IndexedDB est accessible. Les remplacements GLB d'un pack de kit local ne sont pas mesurés ici : catalogue du kit natif.
- Les six types de disquette utilisent une géométrie commune ; leurs capacités et couleurs ne sont pas six modèles indépendants.
