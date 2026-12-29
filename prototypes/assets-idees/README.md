# AssetsIdees — objets rétro

Lot de modèles GLB indépendants pour **import manuel** dans le Lab. Aucun ajout aux niveaux, au catalogue embarqué ni au runtime. Aucun téléchargement supplémentaire pour les salles existantes.

## Modèles validés par l'auteur

| Fichier | Triangles | Taille nominale (Y) | Usage pressenti |
|---|---:|---:|---|
| validated/guitare.glb | 440 | 0,78 m | décor / interface rythmique |
| validated/capsule-z.glb | 652 | 0,16 m | objet de stockage |
| validated/diabolo.glb | 596 | 0,15 m | décor / objet mécanique |
| validated/3310.glb | 340 | 0,113 m | téléphone / terminal |
| validated/tv-vhs.glb | 364 | 0,41 m | écran dynamique / magnétoscope |
| validated/masque-ancien.glb | 585 | 0,23 m | objet de collection |

Guitare, diabolo et téléphone : mêmes triangles, positions et couleurs que la V2 validée ; nouvel export indexé. Capsule validée : adaptation de la référence fournie par l'auteur (vert, argent, anneau noir, bouton blanc, logo Z noir courbe en géométrie).

TV validée : export V3 inchangé. Base plate, écran vierge. Le nœud screen possède des UV 0–1 et un matériau isolé ; pour l'image dynamique AGI-R, affecter une texture au matériau écran et mettre sa couleur de base au blanc. L'importeur ne crée pas un écran actif automatiquement.

Masque : forme V5 acceptée sous réserve de la jonction métal/bois. V6 découpe les triangles du bois sous le profil de la plaque, puis déplace leur surface de 4,47 mm (épaisseur) avec bords revenant dans le bois. V7 affine les joues et le menton, en gardant cette méthode de jonction. Aucun jour au niveau du nez lors des vérifications géométriques. Texture procédurale PNG indexée 64 × 64 px de 2 240 octets incorporée, deux maillages.

Tous : GLB 2.0 autonome, axe Y haut, Z avant, origine au sol et centre XZ, unités en mètres, couleurs par sommets. Aucun fichier de texture externe. 1 maillage/1 matériau utilisé par modèle sauf TV et masque (2 maillages/2 matériaux). Pas de collision exportée : la définir dans « En jeu » suivant l'usage, la taille et la pose. Import via Catalogue → Textures et modèles importés → Importer un modèle 3D. Voir docs/37-modeles-importes.md et docs/116-assets-3d-prets-pour-le-jeu.md.

## En attente de validation

La galerie autonome preview.html affiche Fusible uniquement, avec un bouton séparé de vérification du masque affiné.
- Fusible (580 triangles) : grosse tête cubique disproportionnée (environ deux fois la largeur du châssis central), cou court, oreilles agrandies et placées sur les flancs. Axes horizontaux X sur les tempes (bascule avant/arrière en YZ), tête sur pivot Y, nez carré et trois pivots hiérarchisés. Pilotage manuel et démo d'alerte. Voir [fusible.md](fusible.md).

Le GLB de Fusible reste exportable à la demande dans la galerie, en attente d'acceptation. Aucun modèle rejeté n'est livré.

## Vérification

Deux GLB prototypes vérifiés (entêtes, offsets et tailles de buffers, indices, normales finies unitaires, UV du bois, PNG embarqué 64 × 64 et hiérarchie des pivots), rendus CPU sous quatre angles dont pose articulée. Les cinq GLB précédemment validés restent inchangés ; le masque affiné remplace la V6. Les transitions du prototype et les trois contrôles manuels ont été testés en JS. Navigateur complet et Lab non testés, aucun benchmark sur PC modeste.
