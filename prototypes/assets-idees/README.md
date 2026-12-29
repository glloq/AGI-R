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

Guitare, diabolo et téléphone : mêmes triangles, positions et couleurs que la V2 validée ; nouvel export indexé. Capsule validée : adaptation de la référence fournie par l'auteur (vert, argent, anneau noir, bouton blanc, logo Z noir courbe en géométrie).

TV validée : export V3 inchangé. Base plate, écran vierge. Le nœud screen possède des UV 0–1 et un matériau isolé ; pour l'image dynamique AGI-R, affecter une texture au matériau écran et mettre sa couleur de base au blanc. L'importeur ne crée pas un écran actif automatiquement.

Tous : GLB 2.0 autonome, axe Y haut, Z avant, origine au sol et centre XZ, unités en mètres, couleurs par sommets, aucun fichier de texture. 1 maillage/1 matériau utilisé par modèle sauf TV (2 maillages/2 matériaux). Pas de collision exportée : la définir dans « En jeu » suivant l'usage, la taille et la pose. Import via Catalogue → Textures et modèles importés → Importer un modèle 3D. Voir docs/37-modeles-importes.md et docs/116-assets-3d-prets-pour-le-jeu.md.

## En attente de validation

La galerie autonome preview.html rassemble seulement les deux prototypes à revoir, exportables individuellement :
- Masque ancien (897 triangles) : front large, menton resserré, bois verdâtre veiné, ouvertures ovales, bande d'acier patinée et rivetée. Inspiration visuelle : accessoire du film The Mask, adaptation avec sceau Z.
- Fusible (482 triangles) : chenilles continues type R-01, cou apparent, nez carré, trois pivots Y hiérarchisés, pilotage manuel et démo d'alerte. Voir [fusible.md](fusible.md).

Les GLB des prototypes ne sont pas inclus dans validated/. Ils sont générés à la demande dans la galerie. Aucun modèle rejeté n'est livré.

## Vérification

TV : export de la source V3 conservée. Trois GLB vérifiés (entêtes, offsets et tailles de buffers, indices, normales finies unitaires, UV écran, hiérarchie des pivots), rendus CPU sous quatre angles dont pose articulée. Les transitions du prototype et les trois contrôles manuels ont été testés en JS. Navigateur complet et Lab non testés, aucun benchmark sur PC modeste.
