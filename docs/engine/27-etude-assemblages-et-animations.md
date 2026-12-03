# 27 — Étude : éditeur de maillages, d'assemblages et d'animations (L13)

Date : 2026-12-03. État : **étude faite, aucun code ajouté par ce lot**. La mission demande d'« étudier l'intégration d'un modal spécialisé dans AGI-R Lab ». Le constat de départ change la question : ce modal **existe déjà**, livré par les lots P3a à P3d ([37 Modèles importés](../37-modeles-importes.md), ADR 0044) pendant ce chantier. L'étude compare donc ce qui est demandé à ce qui est en place, mesure ce qui peut l'être, et dit quoi ajouter, dans quel ordre, et quoi ne pas faire.

## 1. Méthode

- Lecture du code : `src/content/model-manifest.ts`, `model-pieces.ts`, `model-diff.ts`, `src/rendering/imported-model.ts`, `model-preview.ts`, `src/apps/model-dialog.ts`, `studio-models.ts`, `src/loading/model-store.ts`, et de l'éditeur (`sandbox-editor.ts`, `scene-tree.ts`, `content/prefabs.ts`).
- Mesure du coût par image des pièces et des clips (script seul, Node 22, sans rendu) : 32 exemplaires du coffre de test (`tests/fixtures/models/coffre.glb` : 48 triangles, 4 maillages, 2 pièces, 1 clip), 2 000 images, médiane de 7 séries.
- Ce qui dépend d'une carte graphique n'est pas mesuré : **NON QUALIFIÉ**, comme tout le chantier.

## 2. Ce que la mission demande, et où cela en est

| Demande (mission § 16) | État | Où |
|---|---|---|
| Inspecter maillages et matériaux | **Fait** : arbre des nœuds avec rôle détecté et triangles par nœud ; triangles, maillages, texture, os, clips et taille comparés aux budgets | `model-dialog.ts`, `analyseModel` |
| Transformations, pivots | **Fait** pour les pièces : pivot = origine du nœud, axe local, course ; le modèle entier s'ajuste à la boîte de l'entité (échelle par axe, quarts de tour, bascule) | 37 § 2 et § 4 |
| Pièces mobiles, axes de rotation, translations | **Fait** : `turn` et `slide`, axe x/y/z, course en degrés ou en mètres, durée, 8 pièces au plus | `modelPartSchema` |
| Butées | **Fait** par la course : une coulisse reste entre ses deux bouts ; une rotation peut faire des tours si la position le demande | `partTarget` |
| Colliders | **Partiel** : boîtes `COL_` pour un décor fixe (12 au plus). Rien pour un objet à mécanisme ni pour une pièce qui bouge : règle du moteur (boîtes alignées, [10 Mécanismes](../10-mecanismes.md)) | 37 § 10 |
| Assembler des maillages, parent/enfant, groupes | **Fait ailleurs** : dans la salle, lien `parent` entre entités (arbre de scène, l'enfant suit le parent), sélection multiple, assemblages du catalogue (`prefabs.ts`). Dans un modèle, la hiérarchie vient du GLB et n'est pas modifiable | `room.ts` (`parent`), `scene-tree.ts` |
| Proxys d'ombre | **Absent**. Un modèle projette l'ombre de ses maillages (8 000 triangles au plus) | — |
| LOD | **Absent**, par décision : `LOD1_…` est signalé et laissé de côté | 37 § 2 |
| Animation par images clés | **Fait par import** : les actions Blender deviennent des clips (8 de 30 s au plus), lus selon `in`, `value` ou `loop`. Aucune édition de clés dans le navigateur | 37 § 3 |
| Animation procédurale | **Fait** : une pièce va d'une position à l'autre avec un amorti (`eased`), sans clip | `ModelRig` |
| Prévisualisation | **Fait** : aperçu orbital, un curseur d'essai par pièce et par clip, une image par changement | `model-preview.ts` |
| Déclenchement par signal ou mécanisme | **Fait** : mécanisme `articulated`, entrées `in` (oui/non) et `value` (nombre), reliées comme toute entité | schéma v19 |
| Import et export compatibles | **Fait** : GLB 2.0 dans les deux sens, réglages gardés dans les `extras`, réimport non destructif, addon Blender | 37 § 6 à § 8 |
| Préférer les transformations au skinning | **Fait** : pièces rigides en premier ; le skinning passe par les clips, plafonné à 64 os | `MODEL_LIMITS` |
| N'animer que ce qui est actif ou visible | **Fait pour « actif »** : au repos, rien n'est posé ni redessiné. **Pas pour « visible »** : voir § 4.1 | `ModelRig.update`, `view.ts` |
| Coûts estimés et mesurés | **Partiel** : coûts du fichier affichés à l'import. Pas la mémoire des textures du modèle, ni son coût une fois posé dans une salle | § 4.2 |
| Réutiliser sélection, transformation, historique, validation | **Fait** : un modèle posé est une entité comme une autre (gizmo, inspecteur, annuler/rétablir, schéma de salle). Le modèle lui-même n'a qu'un niveau d'annulation | 37 § 7 |
| Ne pas refaire Blender | **Respecté** : le Lab règle des rôles, des axes, des courses et des entrées ; la géométrie, les matériaux et les clés restent dans Blender | ADR 0044 |

Sur dix-huit demandes, treize sont couvertes, trois le sont en partie (colliders, coûts, visibilité) et deux sont absentes (proxys d'ombre, LOD).

## 3. Mesures

### 3.1 Coût par image des pièces et des clips (script)

| État des 32 modèles | Temps par image, les 32 ensemble |
|---|---|
| Au repos | 0,002 ms |
| Clip en boucle qui tourne | 0,008 ms |
| Pièce en mouvement (boucle arrêtée) | 0,009 à 0,010 ms |

À 20 images par seconde, une image dispose de 50 ms : 32 modèles animés en prennent 0,02 %. **Le calcul des poses n'est pas un coût.** Rien n'est à optimiser de ce côté, et aucun « gestionnaire d'animations » ne se justifie.

### 3.2 Ce que coûte vraiment un modèle animé

Le coût est celui des images qu'il fait dessiner :

- un modèle **au repos** ne demande aucune image : la boucle dort ([13 Contrat de l'ordonnanceur](13-contrat-ordonnanceur.md)) ;
- une pièce **en mouvement** demande les images de son trajet (0,4 s par défaut, 10 s au plus), puis plus rien ;
- un clip **en boucle** tient le rendu éveillé à 20 images par seconde tant que son entrée est active ;
- un modèle qui **projette une ombre** fait redessiner les cartes d'ombre à chaque image où sa pose change. Le cas voisin déjà mesuré, la lampe du robot allumée dans une salle sombre, coûte environ 10 % d'images par seconde sous SwiftShader ([26 § 2](26-tri-des-propositions-d-eclairage.md)).

Le coût de rendu d'un modèle importé posé dans une salle (appels de rendu, triangles d'ombre) est **NON MESURÉ** : aucune salle de la campagne ni scène du Lab n'en contient, les modèles vivent dans le navigateur de l'auteur (IndexedDB). Les budgets bornent le pire cas : 24 appels de rendu et 8 000 triangles par modèle, à comparer au plafond de 50 appels du profil Éco ([03 Performance](../03-performance.md)).

## 4. Écarts qui comptent

### 4.1 Un clip en boucle hors du champ tient le rendu éveillé

`ModelRig.update` ne sait pas si le modèle est à l'écran. Un ventilateur qui tourne derrière le robot fait dessiner 20 images par seconde alors que l'image ne change pas. La pose ne dépend que du temps de simulation : sauter les images hors champ ne décalerait rien au retour.

Non corrigé ici, pour deux raisons. Aucun contenu livré n'a de clip en boucle : le gain ne peut pas être mesuré sur une scène réelle. Et le test « hors champ » a un piège : l'ombre ou le reflet d'un modèle hors champ peut être à l'écran. À faire avec la première salle qui pose un clip en boucle, mesuré par `tools/engine-audit/idle-loop.mjs` (images dessinées robot immobile).

### 4.2 Le coût d'un modèle n'est montré qu'à l'import

L'importateur affiche les triangles, les maillages, la taille de texture et les os face aux budgets. Il manque :

- la **mémoire estimée des textures** du modèle (le moteur sait l'estimer : `data-texture-bytes`, onglet Moteur) ;
- le **coût une fois posé** : appels de rendu et triangles de la salle avec et sans le modèle, que l'onglet Moteur du niveau affiche déjà pour la salle entière ([15](15-reglages-moteur-lab.md)).

Les deux réutilisent des mesures existantes ; aucune ne demande de nouvel outil.

### 4.3 Proxys d'ombre

Un modèle de 8 000 triangles est redessiné dans chaque carte d'ombre qui le voit. Un nœud `SHADOW_…` de quelques dizaines de triangles, dessiné dans les cartes d'ombre à la place du modèle, bornerait ce coût. C'est le seul ajout de cette étude qui touche le rendu. Il ne vaut que mesuré sur un modèle lourd : gain attendu sur la passe d'ombre seulement, nul si le modèle ne projette pas d'ombre ou pèse quelques centaines de triangles.

### 4.4 Collision des pièces mobiles

Le couvercle d'un coffre ne bloque pas le robot ; la collision reste la boîte de l'entité. C'est une règle du moteur (boîtes alignées sur les axes, pas de boîtes orientées), pas un manque de l'éditeur. Le contournement actuel fonctionne : relier une porte ou une coulisse du jeu au même signal. La lever demanderait des boîtes orientées dans la simulation, donc un chantier de L10, pas de L13.

### 4.5 LOD

Écarté par décision, et l'étude ne propose pas d'y revenir : des salles fermées de quelques mètres ne montrent presque jamais un objet d'assez loin pour qu'un niveau de détail réduit se voie, et une règle du dépôt interdit qu'un LOD retire un indice.

## 5. Options

| Option | Contenu | Coût | Verdict |
|---|---|---|---|
| A. Ne rien ajouter | L'importateur actuel suffit à poser des objets articulés et animés | nul | Tenable tant qu'aucune salle n'utilise de modèle lourd ou de clip en boucle |
| B. Compléter l'importateur par tranches | § 4.2 (coûts affichés), puis § 4.1 et § 4.3 quand un contenu permet de les mesurer | une tranche courte chacune, dans des fichiers existants | **Recommandé** |
| C. Éditeur de clés et de hiérarchie dans le navigateur | Ligne de temps, courbes, reparentage de nœuds, édition de matériaux | plusieurs semaines, un second format à maintenir à côté du GLB | **Écarté** : c'est refaire Blender, ce que la mission interdit ; l'aller-retour avec Blender (37 § 6 à § 8) couvre le besoin |
| D. Second modal « assemblage » | Composer plusieurs modèles en un objet | moyen | **Écarté** : le lien `parent` et les assemblages du catalogue le font déjà dans la salle, avec l'historique et la validation de l'éditeur |

## 6. Recommandation

Pas de nouveau modal. Garder l'importateur comme seul point d'entrée, et lui ajouter, dans cet ordre :

1. **Coûts affichés** (§ 4.2) : mémoire estimée des textures dans la ligne des budgets ; dans l'onglet Moteur du niveau, la part des modèles importés dans les appels de rendu et les triangles. Critère : les chiffres affichés égalent ceux de `tools/engine-audit/draw-calls.mjs` sur une scène de test contenant un modèle.
2. **Scène de qualification** avec un modèle importé (le coffre de test, livré avec la scène et non lu dans IndexedDB). Elle manque aujourd'hui et bloque toute mesure de rendu des points suivants.
3. **Clip en boucle hors champ** (§ 4.1). Critère : robot immobile, modèle en boucle hors champ, 20 images par seconde dessinées avant, 0 après, image identique au retour dans le champ.
4. **Proxy d'ombre** (§ 4.3). Critère : gain d'au moins 15 % d'images par seconde sur la scène du point 2 avec un modèle proche du budget ; sinon, abandonné et documenté.

Les points 3 et 4 ne se font qu'après le point 2. Aucun ne se déclare réussi sans sa mesure.

## 7. À décider par le concepteur

- Faire le point 1 maintenant, ou attendre la première salle de campagne qui pose un modèle importé.
- Livrer des modèles avec la campagne (aujourd'hui ils n'existent que dans le navigateur de l'auteur et dans les paquets de salle exportés) : sans cela, les points 2 à 4 n'ont pas de contenu à servir.
- Collision des pièces mobiles (§ 4.4) : la garder hors du périmètre, ou ouvrir un chantier de boîtes orientées dans la simulation.

## 8. Limites de l'étude

- Une seule machine, sans carte graphique : les coûts de rendu sont bornés par les budgets, pas mesurés.
- Les deux modèles de test sont minuscules (24 et 48 triangles). Le coût d'un modèle proche des budgets (8 000 triangles, 24 maillages, 64 os) n'a pas été observé.
- Le skinning n'a pas été mesuré : aucun modèle de test n'a d'os.
