# AssetsIdees — objets rétro

Lot de modèles GLB indépendants pour **import manuel** dans le Lab. Aucun ajout aux niveaux, au catalogue embarqué ni au runtime. Aucun téléchargement supplémentaire pour les salles existantes.

## Modèles validés par l'auteur

| Fichier | Triangles | Taille nominale (Y) | Usage pressenti |
|---|---:|---:|---|
| validated/guitare.glb | 440 | 0,78 m | décor / interface rythmique |
| validated/capsule-z.glb | 652 | 0,16 m | objet de stockage |
| validated/diabolo.glb | 596 | 0,15 m | décor / objet mécanique |
| validated/3310.glb | 340 | 0,113 m | téléphone / terminal |

Guitare, diabolo et téléphone : mêmes triangles, positions et couleurs que la V2 validée ; nouvel export indexé. Capsule : adaptation de la référence fournie par l'auteur (vert, argent, anneau noir, bouton blanc, logo Z noir courbe en géométrie).

Tous : GLB 2.0 autonome, axe Y haut, Z avant, origine au sol et centre XZ, unités en mètres, couleurs par sommets, aucun fichier de texture, 1 maillage/1 matériau utilisé par modèle. Pas de collision exportée : la définir dans « En jeu » suivant l'usage, la taille et la pose. Import via Catalogue → Textures et modèles importés → Importer un modèle 3D. Voir docs/37-modeles-importes.md et docs/116-assets-3d-prets-pour-le-jeu.md.

## En attente de validation

La galerie autonome preview.html rassemble les quatre modèles validés et trois prototypes exportables individuellement :
- Combi VHS (364 triangles) : base plate, écran vierge. Le nœud `screen` possède des UV 0–1 et un matériau isolé. Pour l'image dynamique AGI-R, affecter une texture au matériau écran et mettre sa couleur de base au blanc. L'importeur ne crée pas un écran actif automatiquement.
- Masque ancien (758 triangles) : interprétation du masque en bois vert, ouvertures des yeux et bouche, renfort métallique central. À revoir visuellement.
- Fusible (508 triangles) : ennemi chenillé, à valider. Voir [fusible.md](fusible.md).

Les GLB des trois prototypes ne sont pas inclus dans validated/. Ils sont générés à la demande dans la galerie. Aucun modèle rejeté (chat, mascotte électrique, grenouille, éponge, major, trieur) n'est livré.

## Vérification

Géométrie de 3 modèles strictement identique à V2, 7 exports inspectés (entêtes, offsets et tailles de buffers, indices, normales finies unitaires, UV écran, pivots, nombre de triangles), rendus CPU sous 3 angles contrôlés. Galerie testée au niveau des fonctions JS et transitions de sa simulation ; navigateur complet non disponible dans l'environnement. Aucun benchmark sur PC modeste ni intégration Lab réalisée.
