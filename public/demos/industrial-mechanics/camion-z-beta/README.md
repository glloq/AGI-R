# Camion Z — référence bêta et fixture Mesh Lab

## Validation du 10 décembre 2026
L'utilisateur valide l'usage de ce mesh et son découpage en pièces mobiles pour une **bêta**. La géométrie n'est pas considérée comme optimisée ni qualifiée pour la production. La cabine à visière issue du travail de l'utilisateur, les six roues, les pivots de direction avant et le plateau nu sont conservés. Le moteur, le catalogue de production et main ne sont pas modifiés.

## Fichiers
- `camion_Z_articule.glb` : GLB bêta exact, non optimisé davantage.
- `camion_Z_visualiseur.html` : démonstrateur autonome Canvas 3D, avec géométrie intégrée, comparaison original/modifié, palettes, braquage, rotation des roues et vues. Ce n'est pas un chargeur GLB générique.
- `validation.json` : statut, métriques mesurées directement dans le GLB, empreinte et contraintes à préserver.
Le GLB original utilisateur reste conservé dans la conversation, pas dans ce dossier.

## Référence avant optimisation
| Mesure | GLB bêta |
|---|---:|
| Triangles | 744 |
| Octets | 55 544 |
| Matériaux | 9 |
| Textures | 0 |
| Nœuds | 16 |
| Meshes | 12 |
| Primitives de mesh | 21 |
| Clips intégrés | 0 |

Les primitives ne sont pas un comptage mesuré de draw calls. Le visualiseur a précédemment été testé en Canvas ; WebGL, physique et performances dans le jeu restent à qualifier.

## Cas de test pour le futur Mesh Lab
Garder ce fichier inchangé et produire les résultats d'optimisation dans des fichiers séparés. Tester les opérations isolément puis combinées :
1. Mutualisation des roues de géométrie réellement identique (avant/arrière, vérifier symétrie, orientation et matériaux), sans fusionner leurs nœuds animables.
2. Fusion des parties fixes compatibles par matériau, en conservant les surfaces fonctionnelles et les possibilités d'édition.
3. Déduplication de matériaux compatibles, sans perdre les canaux émissifs CRT/phares.
4. Weld des sommets par pièce, suppression de faces dégénérées ou réellement inutiles, dissolution coplanaire et décimation contrôlée ; préserver normales, arêtes visuelles et attributs.
5. Quantification/compression à tester séparément des modifications géométriques.

Pour chaque essai : enregistrer triangles, sommets, octets GLB, nombre de meshes/primitives/matériaux, temps de chargement, draw calls et mémoire mesurés dans le moteur (mêmes conditions). Comparer visuellement sous plusieurs angles et contrôler les pivots, la hiérarchie, les transformations, le sol, le point de montage, l'écran et les expressions. Tester le braquage et la rotation des six roues. Toute perte fonctionnelle doit bloquer la qualification ; ne pas confondre réduction du fichier avec gain de performances.

Aucune optimisation de cette nouvelle campagne n'a été exécutée à ce stade. Ne pas remplacer la référence bêta par un résultat candidat sans validation utilisateur.
