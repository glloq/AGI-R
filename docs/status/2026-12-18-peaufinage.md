# Peaufinage du 18/12 (nuit) : tests instables de main, ateliers du jour

## Tests de main
- lab-barre-et-fenetres (rouge à chaque CI de main) : la CI de main récupère un seul commit, la version n'a pas de numéro (« AGI-R 342c210 ») ; le test accepte les trois formes de build-stamp.ts.
- room-cycles : tampons, VAO et programmes varient d'un aller-retour à l'autre même mesurés dans « noir » ; trois allers-retours mesurés, textures/cibles/shaders exacts, marge de bruit sur le reste (une fuite de Complexe, ~300 tampons par aller-retour, la dépasse).
- meshs-atelier : arbre de Complexe attendu 30 s (partie d'édition chargée à la demande).

## Interface
- Outil Pièces : la liste des pièces sépare le nom et la taille (« Quai     6 × 6 m »).
- Sons › Matières : lignes compactes pour les bruits de R-01 et du système (nom, choix, bouton d'écoute à icône).
- Point d'ambiance choisi dans Construire : l'inspecteur montre « Ambiance sonore » (son, volume, portée) au lieu des réglages d'annonce d'un haut-parleur ; pas de « Config Mesh » ni « Ouvrir dans Meshs » (rien n'est dessiné). `isAmbiencePoint` (pieces.ts).
