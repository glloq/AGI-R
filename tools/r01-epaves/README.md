# AGI-R — Épaves R01, V2

15 carcasses statiques et 5 pièces isolées dérivées du modèle d'origine d'AGI-R.
Le lot V1 (01–10) est conservé sans modification. Les nouveaux modèles sont numérotés 11–20.

- [Aperçu V1](apercu.png) (conservé).
- [Planche des nouvelles variations](apercu-v2.png).
- [Visualiseur 3D de toute la banque](preview.html) : ouvrir le fichier localement dans un navigateur.
- [Manifeste technique complet](manifest.json).

## Variations V2

- **Sur le dos** — Carcasse complètement retournée, dessous et train de roulement découverts. Avant-bras arraché. (3272 triangles).
- **Déchenillé** — Bande de chenille sortie et posée au sol, galets manquants, faisceau de motorisation apparent. (3282 triangles).
- **Calciné** — Après un incendie : peinture noircie, capot déformé, visière brisée, carte et train gauche endommagés. (4026 triangles).
- **Corrodé** — Corrosion importante avec peinture piquée et oxydation des flancs ; capot de bras, batterie et galets désolidarisés. (4346 triangles).
- **Sectionné en deux** — Deux moitiés de R01 séparées, cassure traversante, structure et nappes de câbles visibles entre les sections. (3888 triangles).
- **Levage bloqué** — Le R01 est resté en position de levage asymétrique : mât incliné, visière cassée et vérins apparents. (3528 triangles).
- **Démonté en atelier** — Grand capot d’origine ouvert, électronique visible, batterie débranchée et pièces préparées pour le démontage. (3977 triangles).
- **Flanc défoncé** — Carter latéral enfoncé, bras et chenille déformés, ouverture béante et composants internes visibles. (3849 triangles).
- **Face avant écrasée** — Nez du châssis arraché, tête rentrée de travers, bras pliés au sol, deux trains de roulement atteints. (3289 triangles).
- **Amas de rebut** — Tas de plusieurs R01 démontés ; deux caisses, deux optiques, train de roulement, bras et plaques entremêlés. (4885 triangles).

## Intégration dans le Lab

Catalogue > Textures et modèles importés… > Modèles importés (Blender) > Importer un modèle 3D… ; sélectionner le GLB puis l'usage Décor fixe. Ajouter au catalogue et poser depuis Mes modèles. Garder les dimensions originales (1 unité = 1 m).

Les GLB sont autonomes, statiques, sans émission, animation, texture ni squelette ; un maillage, un matériau, une primitive par modèle. Y vertical, avant -Z, origine centrée horizontalement et base Y=0. Positions/normales quantifiées (KHR_mesh_quantization). Les colliders et LOD additionnels ne sont pas inclus ; utiliser quelques boîtes simples autour des parties volumineuses, sans bloquer tous les espaces vides des débris. Le catalogue natif du Lab et le jeu n'ont pas été modifiés.

## Stockage et intégration future

Les assets sont maintenus dans `tools/r01-epaves/` et ne sont chargés qu'après import manuel. Aucune modification du jeu, de Complexe ni du Lab ; l'enregistrement natif dans le catalogue reste une étape séparée. Suivre [la procédure des modèles fournis](../../docs/37-modeles-importes.md#modèles-fournis-avec-le-jeu-adr-0065).

## Vérifications

Les dix GLB V2 ont été importés avec succès dans Blender 4.3.2 ; nombre de triangles, dimensions et position de la base vérifiés. Les 20 GLB sont sous le plafond documenté de 8 000 triangles par modèle. Le visualiseur 3D autonome V2 contient les 20 modèles plus le R01 original ; rendu limité à 20 FPS et uniquement lorsque l'image change. Contrôle syntaxique JavaScript effectué et chargement des 21 entrées vérifié dans un environnement DOM simulé. Pas de test dans le Lab, de vérification navigateur réel ni de mesure des FPS sur PC modeste.
