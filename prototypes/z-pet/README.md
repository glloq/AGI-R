# Z-PET R7 pour AGI-R Lab

Importer uniquement **ZPET-R7.glb** dans Catalogue → Textures et modèles importés → Modèles importés (Blender). Garder le manifeste articulé du fichier. Glisser Z-PET R7 depuis Mes modèles dans la salle.

Le modèle mesure 30,48 cm de haut au repos. Il est traversable par défaut. Les pieds restent fixes. Le fichier contient 499 triangles, 11 maillages et un matériau à couleurs de sommets.

## Essai dans l’inspecteur

Dans Fonctionnement → Connexions, relier les deux entrées du modèle.

- Activer « in » pour fermer les quatre paupières en 130 ms. Relâcher pour rouvrir.
- Envoyer « value » depuis un sélecteur à trois crans. Le cran 1 replace le modèle au repos. Le cran 2 décale le regard vers la gauche du modèle vu de face et entrouvre le bec. Le cran 3 inverse le regard et ouvre le bec. Oreilles et bascule suivent les mêmes crans.

Les dix pièces portent un identifiant agirPart. Le manifeste agirModel est dans les extras de la racine. Aucune dépendance externe.

## Écoute et réglages

Ouvrir index.html localement pour tester les dix réactions, le regard sur deux axes, les voix et les servos. Cette démo R7 autonome utilise sa copie du maillage. Seuls les mouvements décrits ci-dessus sont câblés par le GLB. Les sons et le séquenceur de la démo restent à raccorder au runtime.
