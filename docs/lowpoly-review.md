# Revue low-poly du kit

Base ede5101, 97 assets natifs. Candidate : triangles entièrement recouverts par une autre primitive convexe du même Mesher supprimés, surfaces de même orientation coplanaires préservées. Indexation exacte des attributs Float32 sur les géométries du kit ; BatchBuffer parcourt les indices. Neuf simplifications ciblées de détails décoratifs (pas de changement du registre, des collisions, des mécanismes ou de la palette). Le comparateur autonome `docs/lowpoly-review.html` exécute les mêmes constructeurs et le même algorithme, sans serveur ; projections Canvas, rotation synchronisée, filaire, filtres, notes, export/import JSON.

Mesures aux dimensions de référence (mêmes axes que le précédent inventaire) : 11144 → 8955 (topologie seule) → 8475 triangles (design candidat) ; 1203552 → 635238 octets de buffers par modèles isolés (hypothèse couleurs présentes et indices 16 bits). Le batching statique développe les indices, donc ce n'est pas une mesure de la mémoire GPU en salle. Gabarits et compte de triangles vérifiés sur les tailles de référence et les cinq tailles de stress du test existant.

## Modèles à revoir visuellement
- ai-console : Les 12 perforations de haut-parleur deviennent des marquages plats. Écran, couronne, caméra, lecteur et voyant inchangés.
- server-rack : Les huit voyants décoratifs deviennent des surfaces colorées. Les huit tiroirs restent en relief.
- filing-cabinet : Poignées plates sur les quatre tiroirs, sans modifier la taille du classeur.
- computer-tower : Six aérations transformées en marquages plats, même façade, voyant préservé.
- monitor : Fenêtre et trois lignes de texte deviennent des surfaces dans le même écran lumineux. Épaisseur légèrement uniformisée.
- vending-machine : Les 12 produits gardent leur position et couleur mais sont plats dans la vitrine. Les étagères et commandes restent volumétriques.
- bookcase : Les 24 livres gardent leur nombre, leur espacement apparent et leurs couleurs. Chaque rangée devient un volume partagé avec tranches et dessus colorés. Les fentes ne sont plus creuses.
- conveyor : Les huit bandes jaunes deviennent des marquages sur le tapis, au lieu de barres en relief. La hauteur maximale est conservée.
- optical-table : Cinq traits du plan de travail deviennent des surfaces de marquage. Gabarit et pieds conservés.

Pas de modification des GLB ou des robots. Les cylindres et silhouettes existants (déjà low poly) sont préservés. Les tests de gameplay, ombres et performances nécessaires avant fusion. Les notes de validation sont stockées localement, exportables en JSON.
