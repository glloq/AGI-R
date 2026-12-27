# 53 — Atelier « Meshs » : audit, architecture et suivi

Date : 2026-12-06. Branche `claude/friendly-turing-fypf7f`. ADR [0107](adr/0107-atelier-meshs.md).

**État : M01–M05 et M11 implémentés et testés ; M06, M07, M09, M10 partiels (M10 : pièces mobiles, pivots, clips et boîtes de collision implémentés ; ancres non) ; M08 non commencé ; M12 mesuré sous Node et en rendu logiciel, non qualifié sur matériel.** Le détail par fonction est dans la matrice du § 21. Un outil n'y est déclaré « implémenté » que s'il modifie, enregistre, compile ou configure réellement l'asset et qu'un test le vérifie.

L'atelier Meshs sert à produire, dans le navigateur, les objets 3D low-poly des salles. On part d'une primitive, d'un élément du kit ou d'un modèle importé. On l'assemble, on le modèle, on le peint, on le projette en UV, on le vérifie contre son budget et on le configure. On l'enregistre dans « Mes créations », puis on le publie au catalogue comme modèle importé, utilisable dans toute salle et dans le Player. L'atelier ne crée ni nouvelle application, ni second moteur, ni second contexte WebGL.

---

## 1. Ce que demandait la spécification, ce qui a été retenu

| Demande | Retenu |
| --- | --- |
| Nouvel atelier dans le sélecteur du Studio, pas une nouvelle application | Bouton « Meshs » dans le groupe « Ateliers » (`studio-shell.ts`), page chargée à la demande (`apps/mesh-editor/`). |
| Pas de second moteur 3D ni de second contexte WebGL ; état de la salle préservé | La vue **emprunte** le renderer et le canvas de la session (`session.edit.lend()`), qui est suspendue puis rendue intacte (§ 11). |
| Documents séparés Salle / Asset / Texture | Asset = document `agi-r-mesh-asset` v1 dans son propre magasin IndexedDB (`mesh-assets`) ; la salle ne référence que le **modèle publié** (`model:mdl-…`). Texture : magasin existant, inchangé (lot M08). |
| Représentation éditable, pas seulement `BufferGeometry` ; triangulation déterministe | `src/geometry/` : polygones indexés à identifiants de face stables, triangulation déterministe, compilation vers des tampons (§ 7). |
| GLB comme échange avec Blender, pas d'import `.blend` | Export de l'arborescence et réimport ; la source éditable voyage dans les *extras* (§ 12). Squelettes et morph targets refusés à l'édition. |
| Annuler / rétablir transactionnel, coalescence, limite mémoire, IndexedDB, pas de gros binaires en localStorage | `core/history.ts` (§ 9) ; rien dans localStorage. |
| Rendu économe : une boucle, rendu à la demande, plafonds FPS | Dessin seulement sur changement : 20 FPS au repos, 30 FPS pendant un geste, **0 image au repos** (mesuré, § 19). |
| Budgets par famille, protection des énigmes | Conseils de budget par famille (jamais un blocage, sauf la limite moteur) ; faces protégées que nulle opération ne retire (§ 13–14). |
| Compilation déterministe, versionnée | Mêmes octets pour la même source (testé) ; révisions numérotées ; la publication garde la révision publiée (§ 16). |
| Séparation éditeur / Player vérifiée par le graphe d'imports | Règle dans `tools/engine-audit/import-graph.mjs --check` (§ 18). |
| Export autonome du projet | Le GLB publié embarque la source ; les paquets de salle (`room-bundle` v2) emportent déjà les GLB des modèles (§ 17). |
| Lots M01–M12, scénarios A–G, documentation, matrice d'état | §§ 20–21. Les scénarios sont **adaptés** (définis ci-dessous) : leur liste détaillée n'est pas dans le dépôt. |

---

## 2. Audit du dépôt (avant l'atelier)

Mesuré sur `ae9e9e7` (main), par lecture du code et `npm run audit:imports` : 409 modules, ~90 800 lignes de TypeScript dans `src/`, couches `core ← content ← runtime ← rendering ← apps` contrôlées par `tests/architecture.test.ts`.

### 2.1 Cartographie utile à l'atelier

| Domaine | Modules | Rôle pour Meshs |
| --- | --- | --- |
| Studio / Lab | `apps/studio-shell.ts`, `apps/lab.ts`, `apps/lab-editing.ts` | Coque à quatre ateliers (Construire, Animer, Automatiser, Terminaux), chargés à la demande, un seul ouvert, masqués pendant « Tester ». Patron repris tel quel. |
| Rendu | `rendering/renderer-pool.ts`, `rendering/view.ts`, `apps/session.ts` | **Un seul** `WebGLRenderer` pour la visite ; boucle de session qui dort au repos (`suspend`/`run`/`wake`). |
| Modèles importés | `content/model-manifest.ts`, `rendering/imported-model.ts`, `loading/model-store.ts`, `content/model-pieces.ts`, `apps/studio-models.ts`, `apps/model-dialog.ts` | GLB + manifeste validé (`agirModel` dans les *extras*), identifiant = SHA-256 des octets, catalogue « Mes modèles », Player. **C'est la sortie de l'atelier.** |
| Échanges | `rendering/glb-core.ts`, `content/glb-json.ts`, `rendering/model-export.ts` | Validation GLB, lecture/écriture du chunk JSON, export pour Blender. |
| Kit | `rendering/kit/build.ts`, `mesher.ts`, `content/asset-kit.ts` | Générateur procédural des éléments du kit (corps + voyant) : source éditable « Kit AGI-R ». |
| Stockage | `loading/asset-db.ts` (IndexedDB `agi-r-assets` v3 : `kit-packs`, `textures`, `models`) | Ajout d'un magasin `mesh-assets` (v4). |
| Paquets | `content/room-bundle.ts` (v2) | Emporte déjà les GLB des modèles utilisés : rien à changer. |

### 2.2 Réutilisable tel quel

Le pipeline des modèles importés (validation, manifeste, catalogue, Player, paquets) ; `GLTFExporter`/`GLTFLoader` de three ; le renderer partagé ; les aides DOM de `terminal-editor/dom.ts` ; le patron d'atelier (bouton à `aria-pressed`, dock, `MutationObserver` sur « Tester ») ; le générateur du kit.

### 2.3 Manquant (créé)

Une géométrie éditable (polygones, faces stables, opérations, triangulation, diagnostics) ; un document d'asset versionné avec nœuds, liens, références, matériaux ; un historique générique ; une vue d'édition (sélection de faces/sommets, recouvrements) ; la publication d'un asset en modèle ; une API de prêt du renderer.

### 2.4 Dépendances

Aucune ajoutée : `three` 0.187 (déjà là, exportateur et chargeur GLTF compris) et `zod` 4. Pas de bibliothèque de géométrie : les opérations nécessaires tiennent dans ~1 600 lignes testées (`src/geometry/`).

### 2.5 Modules surdimensionnés (constat, non modifiés)

`rendering/kit/assets.ts` (2 690 lignes), `runtime/world.ts` (2 542), `rendering/view.ts` (1 690), `content/room.ts` (1 613), `apps/sandbox-editor.ts` (1 442), `apps/session.ts` (1 429). L'atelier n'y ajoute que 36 lignes (`session.ts`, prêt du renderer) et 2 lignes (`sandbox-editor.ts`, raccourcis). L'atelier ajoute 23 modules (~5 400 lignes) ; le plus gros, `apps/mesh-editor/model.ts` (795 lignes), regroupe les commandes des sept modes sans DOM ni WebGL ; tous les autres font moins de 430 lignes.

### 2.6 Risques identifiés et réponses

| Risque | Réponse |
| --- | --- |
| Second contexte WebGL (mémoire GPU, perte de contexte sur vieux PC) | Prêt du renderer existant ; le canvas est déplacé dans la vue de l'atelier puis rendu (§ 11). |
| Boucle de rendu concurrente | La session est suspendue pendant le prêt (`run`/`wake` ignorés) ; l'atelier dessine par minuterie, jamais par `requestAnimationFrame` continu. |
| Raccourcis de la salle actifs sous l'atelier (Suppr effacerait un objet de la salle) | Garde `[data-atelier-keys]` dans `sandbox-editor.ts` ; la sélection de la salle est vidée à l'ouverture. |
| Mémoire de l'historique (copies de meshes) | Documents immuables à partage structurel ; budget de 32 Mio estimé et recalé sur le tas mesuré (§ 9, § 19). |
| Stockage (IndexedDB plein, gros binaires) | Limites : 128 assets, 20 000 sommets/faces par asset ; rien dans localStorage ; une révision précédente gardée. |
| Le Player charge du code d'édition | Règle d'imports statiques **et** dynamiques (§ 18). |
| Indice d'énigme effacé par une optimisation | Faces protégées refusées par toute opération qui les supprimerait (§ 14). |

---

## 3. Décisions structurantes

Résumées ici, argumentées dans l'ADR 0107 :

1. **Publier dans le pipeline des modèles importés**, sans nouveau chemin d'exécution : un asset publié est un GLB validé par `analyseModel`, stocké comme modèle. Le moteur, les salles, les paquets et le Player ne changent pas.
2. **Source éditable embarquée** dans le GLB (`agirMeshAsset` dans les *extras* du nœud racine) : aller-retour exact, paquets de salle autonomes.
3. **Prêt du renderer** au lieu d'un second contexte.
4. **Géométrie éditable pure** (`src/geometry/`, aucune dépendance) dans une couche à part, autorisée pour `content`, `rendering` et `apps`.
5. **Documents immuables** et commandes pures : l'historique garde des références, pas des copies profondes.

---

## 4. Architecture

```mermaid
flowchart LR
  subgraph geometry["geometry/ (pur)"]
    mesh[mesh.ts] --- tri[triangulate.ts] --- prim[primitives.ts] --- ops[operations.ts] --- comp[compile.ts] --- diag[diagnostics.ts] --- uv[uv.ts] --- soup[soup.ts] --- mat[matrix.ts]
  end
  subgraph content["content/"]
    asset[mesh-asset.ts<br/>schéma v1, résolution, résumé] --- edit[mesh-asset-edit.ts<br/>commandes pures]
  end
  core[core/history.ts]
  subgraph loading["loading/"]
    store[mesh-asset-store.ts] --- db[(IndexedDB agi-r-assets v4<br/>mesh-assets · models)]
  end
  subgraph rendering["rendering/mesh-asset/"]
    three[three-asset.ts] --- glb[glb.ts<br/>compile, Blender, réimport] --- vp[viewport-scene.ts] --- kit[kit-source.ts]
  end
  subgraph apps["apps/mesh-editor/ (chargé à la demande)"]
    model[model.ts<br/>état + commandes, sans DOM] --- view[viewport.ts] --- lib[library.ts] --- insp[inspector.ts] --- pers[persistence.ts] --- idx[index.ts]
  end
  geometry --> content --> rendering --> apps
  core --> apps
  loading --> apps
  pers -- publier --> models[(models)] --> catalogue[Catalogue « Mes modèles »] --> salle[Salle / paquet / Player]
```

**Flux.** Une commande de l'interface appelle `MeshEditorModel` ; celui-ci applique une commande pure (`mesh-asset-edit` / `geometry/operations`), valide le document (zod), l'inscrit dans l'historique et notifie la vue, l'arborescence et l'inspecteur. Le dessin n'a lieu qu'à ce moment. « Enregistrer » écrit une révision dans `mesh-assets`. « Publier » compile, vérifie par l'importeur et écrit un modèle dans `models` ; le Lab rafraîchit alors le catalogue et charge le modèle pour la salle (`modelPublished`).

**Contrats.**

| Contrat | Où |
| --- | --- |
| Document d'asset `agi-r-mesh-asset` v1 | `content/mesh-asset.ts` (`meshAssetSchema`, `migrateMeshAsset`) |
| Sortie : modèle importé (GLB + manifeste v1) | `content/model-manifest.ts` (inchangé) |
| Source dans le GLB | *extras* du premier nœud racine : `agirModel` (manifeste), `agirVersion`, `agirMeshAsset` (document JSON) |
| Prêt du renderer | `session.edit.lend()` → `{ renderer, canvas, release() }` ; `session.edit.lent` ; `canvas.dataset.lent` |
| Atelier ↔ Lab | `mountMeshEditor({ host, editor, session, published })` → `{ on, setOn, toggle, model, dispose }` |

---

## 5. Interface

Disposition (captures : `docs/assets/meshs/`) : en-tête (nom · révision · « • » si modifié ; Nouveau, Enregistrer, Publier, Importer GLB, Exporter GLB, ↶, ↷, Fermer), **barre des modes (32 px)**, trois colonnes, **barre d'état (24 px)**. Utilisable dès **1024 × 600** (testé : aucun débordement, vue ≥ 45 % de la largeur, colonnes ≥ 160 et ≥ 200 px).

### 5.1 Bibliothèque (gauche, haut)

Recherche ; sections repliables : **Primitives** (13 : cube, plan, cylindre, cône, tronc de cône, prisme, pyramide, sphère, icosphère, tube, anneau, tore, polygone), **Profilés** (U, L, T, I, H, tube carré, rampe), **Pièces mécaniques** (roue dentée, roue, bouton, poulie, axe), **Kit AGI-R** (copie éditable d'un élément du kit, voyant en matériau lumineux), **Mes créations** (Ouvrir, Insérer comme référence, ⋯ : copie indépendante, version précédente, supprimer), **Modèles importés** (copie éditable d'un modèle du catalogue), **Matériaux industriels** (15 teintes). Un clic sur une primitive ouvre ses paramètres sous sa section (les éléments au-dessus ne bougent pas), « Ajouter » la pose au sol ; un double-clic l'ajoute telle quelle.

### 5.2 Arborescence (gauche, bas)

Nœuds avec profondeur, type (◆ mesh, ⛓ copie liée, ⧉ référence, ▸ groupe), nombre de faces, visibilité, verrou. Clic : choisir ; Maj/Ctrl : ajouter. Le parent se change dans l'inspecteur (liste des groupes, cycles refusés).

### 5.3 Inspecteur (droite)

Toujours : **Asset** (nom, famille, taille, triangles, conseil de budget). Puis selon le mode : élément (nom, parent, position/rotation/échelle numériques, lien, référence, faces protégées) ; sélection (nombre, centre, déplacer de, échelle ×, rotations de 90°) ; matériaux (nom, couleur, rugosité, métal, lumineux, affecter, choisir ses faces, supprimer si inutilisé) ; UV ; diagnostic ; configuration et publications.

### 5.4 Vue (centre) — les outils des salles

Canvas de la salle prêté, scène propre (grille, lumières), surimpressions : boîtes de sélection, arêtes, faces choisies (orange), faces protégées (cyan), sommets. Souris : gauche dans le vide = tourner ; Maj + gauche = rectangle ; droit/milieu = déplacer la vue ; molette = zoom ; clic = choisir ; glisser un élément choisi = le déplacer au sol (Alt : verticalement ; pas de 1 cm, Ctrl : libre) ; en Modélisation, glisser une face choisie = la pousser/tirer le long de sa normale (pas de 5 mm). **En Modélisation, le bouton gauche ne bouge jamais la vue** (greg, 2026-12-22 ; clic molette = tourner, clic droit = glisser la vue, outil « Vue » à part) : glisser un point le déplace dans le plan de l'écran (pas de 1 cm, Ctrl : libre), une face la pousse, une arête la fait glisser ; Alt, l'outil « Déplacer » ou une direction illisible à l'écran (face vue de front) : elles suivent aussi le pointeur. Ce qui n'est pas encore choisi l'est par le même geste. Glisser dans le vide = rectangle de sélection.

Les outils de vue sont **ceux de l'éditeur de salle, partagés et non recopiés** (ADR 0108) :

- **Cube de navigation, zoom et hauteur** (bas à droite) : `mountCameraBar` (`apps/editor-camera-bar.ts`), le widget des salles rendu générique par un « port » de caméra orbitale. Faces : Dessus, Face, Droite, Arrière, Gauche et **Dessous** (cliquable ici) ; glisser le cube tourne autour ; le zoom couvre l'asset (de 0,3 à 12 fois son rayon), la hauteur va du sol à 1,2 fois le haut de l'asset.
- **Où sont les outils** (greg, 2026-12-22) : la colonne à droite de la vue ne garde que **Vue** (H, ne fait que naviguer), **Sélection** (V), **Déplacer** (G), **Tourner** (R) et **Échelle** (S). Les trois derniers servent en Assemblage, Modélisation et Collisions (là, sur les boîtes choisies). Les outils propres à un travail sont au **début de la barre du haut** (§ 5.5), les réglages plus rares dans le volet « Outils ». « Garder les proportions » apparaît avec l'outil Échelle.
- **Gizmo** : `rendering/transform-gizmo.ts`, extrait de la vue des salles qui l'utilise aussi ; tests de poignée de `runtime/editor-pick.ts`. Flèches par pas de 1 cm, anneaux par pas de 15°, poignées d'échelle par pas de 5 % (Ctrl : libre ; Maj ou « Garder les proportions » : uniforme). Il agit **dans le monde** : sur les éléments (Assemblage) ou sur les faces / sommets choisis (Modélisation), autour du centre de la sélection ; un glisser = une étape d'historique.
- **Pivot de la caméra** (`rendering/editor-pivot.ts`) montré pendant qu'elle bouge, réglage commun avec les salles.
- **Isoler** (/) : seuls les éléments choisis (et ce qu'ils contiennent) sont dessinés, jusqu'à ce qu'on le coupe ; la vue seulement, l'asset ne change pas. **Rayons X** (Alt + Z) : surfaces transparentes ; un rectangle prend alors aussi les faces et points cachés.

### 5.4 bis Cacher des faces (2026-12-07)

En Modélisation et en Peinture, **Cacher** (Maj + H) retire de la vue les faces choisies de l'élément actif. Si ce sont des points ou des arêtes qui sont choisis, ce sont les faces qu'ils ferment. On atteint ainsi ce qu'elles couvrent : l'intérieur d'une boîte percée par un booléen, une face prise entre deux pièces. **Tout montrer (N)** (Alt + H) les rend.

- **La vue seulement** : l'asset ne change pas, rien n'entre dans l'historique, et rien n'est gardé au rechargement. Le modèle tient une table élément → faces cachées (`hiddenFaces`). Une annulation ne rend pas une face cachée visible.
- Une face cachée n'est **ni dessinée, ni choisie** :
  - la vue compile le mesh sans elle (`shownMesh`, dans `geometry/mesh.ts`) ; le clic et le rectangle ne la trouvent donc pas ;
  - ses arêtes et ses propres points ne sont pas dessinés ;
  - « Tout », « Inverser », « Agrandir », « Lié » et « Même couleur » choisissent parmi les faces montrées, et « Remplir » ne peint que la région montrée.
- Une face cachée qu'une commande supprime ne compte plus. Une nouvelle face, créée par une commande, est montrée. L'hôte de la vue porte `data-mesh-hidden-faces` (le nombre de faces cachées de l'élément actif).
- **Limites** : une commande sur des points choisis déplace aussi les faces cachées qui les partagent (une face cachée reste dans le mesh) ; « Remplir » (« Élément » compris) laisse les faces cachées telles qu'elles sont.
- **Tests** :
  - `tests/mesh-editor-hide.test.ts` (4) : rien d'écrit ; « Tout », « Inverser » et « Lié » sans les faces cachées ; Tout montrer ; faces fermées par des points ; refus  ; face supprimée, puis annulée ; « Remplir » sans les faces cachées.
  - Navigateur : `meshs-hide.spec.ts`.

### 5.5 Barre du haut de la vue (contextuelle)

`apps/mesh-editor/topbar.ts`, au style de la barre des salles (`.editor-topbar`). Elle montre **les outils du mode et de ce qui est choisi** : rien de choisi → une indication de quoi choisir ; un élément → dupliquer, supprimer, au sol, miroir… ; deux et plus → grouper, fusionner, aligner ; un groupe → dégrouper ; des faces → extruder, inset, supprimer, séparer… ; des arêtes → boucle, anneau, coupe en boucle, subdiviser, dissoudre, supprimer ; des sommets → supprimer, aplatir, souder, relier (deux sommets). Ces outils sont dans le volet « Outils » ; la barre au-dessus de la vue est décrite ci-dessous. Une indication ne se replie jamais (dans « ⋯ » elle ne dirait rien) : elle se rétrécit, avec des points de suspension, jusqu'à 9 em. **Trop étroite pour la fenêtre**, elle replie dans « ⋯ » les outils occasionnels (priorité 3), puis fréquents (2), puis principaux (1), le premier outil du mode jamais ; une seconde passe remet ceux qui tiennent dans la place libérée. La barre ne se reconstruit que si le mode, le type de sélection ou la largeur changent (jamais à chaque mouvement d'un glisser).

**La barre de la vue, par type de travail** (greg, 2026-12-22). Calée à gauche, en icônes. Son début change avec le mode :

| Mode | Début de la barre |
| --- | --- |
| Assemblage | Dupliquer, Grouper / Dégrouper, Au sol, Supprimer |
| Modélisation | Point / Arête / Face (Tab), Sélection au cercle, Couteau, Coupe en boucle |
| Apparence | Point / Face / Élément, Sélection au cercle, Pinceau, Remplir, Pipette ; « UV (option) » ouverte : Arête / Face |
| Optimisation | Point / Face, Protéger, Libérer, Nettoyer |
| Mouvement | Tourne, Glisse, Pivot, Repos |
| Collisions | Boîte autour de la sélection, Boîtes seules, Supprimer la boîte |

La suite est la même partout, dans cet ordre : **vue orthographique** (l'icône montre la projection en cours), **repère de la caméra**, **grille**, **cadrer** (F), **Rayons X** (Alt + Z), puis l'**affichage** : **Jeu** (couleurs et matières), **Filaire** (arêtes de tous les éléments, assets référencés compris), **Damier UV** (orange : l'élément n'a pas d'UV, les carreaux ne montrent que son échelle) et **Normales** (une face à l'envers disparaît). « Isoler » (/) vient en dernier. Les affichages « Plat » et « Couleurs » n'existent plus.

---

## 6. Modes et raccourcis

| Mode (touche) | Outils |
| --- | --- |
| Assemblage (1) | Union, Différence, Intersection et « Garder l'outil » avec deux meshes choisis (§ 7.3 septies) ; Dupliquer (Ctrl+D), Copie liée (Alt+D), Supprimer (Suppr), Grouper (Ctrl+G), Dégrouper, Fusionner, Au sol, Origine, Aligner X/Y/Z, Miroir X (copie liée), Répéter (n, pas), Cercle, Appliquer la transformation, flèches : déplacer de 1 cm (Maj : 10 cm) |
| Modélisation (2) | Point / Arête / Face (Tab), Tout (A), Lié (L), Inverser la sélection (Ctrl + I), Agrandir / Réduire d'un rang ; Couteau (K, palette de la vue) ; arêtes : clic près d'une arête (éclairée sous le pointeur), Alt + clic sa boucle, Ctrl + Alt + clic son anneau, Coupe en boucle (Ctrl + R) et sa Position (%), Biseau (largeur, segments, Ctrl + B), Subdiviser (n coupes), Dissoudre, Supprimer ; points : Relier deux points (J), Biseau des coins (largeur, Ctrl + B) ; Extruder (E, distance), Inset (I, retrait), Supprimer, Retourner (les normales), Boucher, Séparer, Souder (distance), Miroir X, Aplatir Y, Lisse / Plat ; inspecteur : déplacer, échelle, rotation de la sélection |
| Apparence (3) | Pinceau (B : clic ou trait = une étape), Remplir (K : faces de même couleur reliées), Pipette (I : puis retour à l'outil d'avant) ; Point / Face / Élément ; pastilles du niveau, signaux réservés, palette industrielle ; « Palette du niveau » seulement ; couleur libre ; Peindre la sélection (P), Même couleur, Tout ; matériaux dans l'inspecteur |
| Apparence › UV (option) | Volet replié dans « Outils » (docs/181) : Déplier, Couper et Recoller les arêtes choisies (coutures en rouge), fenêtre « Dépliage » ; projections boîte, plane X/Y/Z, cylindrique (densité) ; Retirer. L'ouvrir montre le damier et choisit des arêtes, le fermer rend l'affichage Jeu et le pinceau. |
| Optimisation (4) | Faces hors palette du niveau et « Ramener à la palette », Nettoyer (soudure, faces dégénérées, sommets isolés, orientation), Souder, Partager les matériaux, Simplifier (part gardée, écart permis, § 7.3 octies) ; diagnostic complet ; faces protégées |
| Mouvement (5) | Pièces mobiles, pivots, liaisons, clips, Essayer (§ 7.6) |
| Collisions (6) | Boîtes de collision d'abord (§ 7.7) : ajouter, déplacer et étirer dans la vue, supprimer (Suppr) ; puis rôle en jeu, solide, axe, étiquettes, statut, Enregistrer, Publier |

Communs : Ctrl+Z / Ctrl+Y (ou Ctrl+Maj+Z), Ctrl+S, F (cadrer), Échap (vider la sélection) ; Modélisation et Peinture : Maj + H cache les faces choisies, Alt + H les montre (§ 5.4 bis) ; outils de la vue : H (Vue), V (Sélection), G (Déplacer), R (Tourner), S (Échelle). Les raccourcis de la salle se taisent tant que l'atelier est ouvert.

---

## 7. Représentation éditable et opérations

### 7.1 Modèle de données

`EditableMesh = { positions: number[] (x,y,z), faces: MeshFace[], nextFace }` ; `MeshFace = { id, verts (≥ 3, sens trigonométrique vu de l'extérieur), material, color?, corners? (couleur par coin), uvs?, smooth? }`. Les **identifiants de face sont stables** : extrusion, inset, peinture, protection les gardent ; seules les faces nouvelles reçoivent `nextFace++`. Un nœud d'asset porte un mesh, ou `link` (copie liée : il partage le mesh d'un autre nœud), ou `asset` (référence à un autre asset de « Mes créations », révision optionnelle).

### 7.2 Triangulation déterministe

Triangle tel quel ; quadrilatère convexe coupé selon la **plus courte diagonale** (égalité à 10⁻⁹ près : diagonale 0–2) ; n-gone : *ear clipping* dans son plan (normale de Newell), repli en éventail. Même entrée → mêmes triangles, testé.

### 7.3 Opérations (`geometry/operations.ts`)

Transformations de sommets (translation, échelle, rotation autour d'un pivot, aplatissement), pousser le long des normales, **extrusion de région** (faces latérales seulement sur le bord de la région), **inset** (en mètres, ≤ 95 %), suppression de faces / sommets, inversion, **soudure par distance** (grille, déterministe), retrait des faces dégénérées et sommets isolés, **miroir** soudé, séparation, duplication, jointure, application d'une matrice (inversion d'orientation si déterminant < 0), faces connexes, **bouchage de trous**, peinture par face et par sommet, matériau, lissage, sélection par couleur ou matériau, **orientation cohérente**. Les primitives volumiques sont fermées et orientées vers l'extérieur (testé pour chacune).

### 7.3 bis bis Symétrie X en Modélisation (`mirrorFollow`, 2026-12-06)

Un bouton **Symétrie X** de la barre en Modélisation (`data-mesh-model-mirror`, réglage de l'atelier, hors document). En marche, chaque changement de **positions seules** — déplacer, tourner, mettre à l'échelle (gizmo, champs de l'inspecteur, boutons ↻ 90°), pousser / tirer, aplatir, glisser des arêtes — déplace aussi l'**image de chaque point bougé de l'autre côté du plan X = 0 de l'élément** (son propre repère, comme dans les modeleurs usuels) : l'image prend la place miroir de la nouvelle place du point, ce qui revient à lui appliquer la transformation miroir (M·T·M, exact pour toute transformation affine).

Règles (`mirrorFollow` dans `geometry/operations.ts`, fonction pure) :
- deux points à moins de 0,1 mm sont le même point (grille de cellules, 27 voisines lues) ;
- un point dont l'image a aussi bougé (tout choisi, des deux côtés) n'emmène rien : tourner le cube entier reste exact ;
- un point **sur le plan** reste sur le plan (X remis à 0) quand un point au moins a suivi : un changement d'un seul côté garde symétrique un mesh symétrique ; un changement des deux côtés est laissé tel quel ;
- `mirrorFollow` ne touche pas la topologie : les commandes qui la changent passent par l'image de la sélection (ci-dessous) ;
- même étape d'historique que le geste ; un pas hors glisser dit combien de points ont suivi, ou qu'il n'y avait rien à suivre ;
- coût mesuré (Node, icosphère de 1 280 faces, 40 points déplacés, 60 pas) : 0,74 ms médian, 2,3 ms au 95ᵉ centile par pas de glisser.

**Commandes qui changent la topologie** (2026-12-06) : avec Symétrie X, **Extruder, Inset, Retourner, Supprimer** (faces, arêtes, points), **Biseau** (arêtes et points), **Subdiviser** et **Dissoudre** prennent aussi l'image de ce qui est choisi (`mirrorImages` : un point dont la place miroir porte un point, une face dont le centre miroir est celui d'une face d'autant de coins, une arête dont les deux bouts ont des images reliées par une arête ; ce qui est sur le plan est sa propre image). Une seule étape ; le message ajoute « image comprise … (Symétrie X : n de plus) ». Le choix qui en résulte (arêtes d'un biseau, morceaux d'une subdivision, points d'un coin coupé) ne garde que le **côté de l'auteur** (signe du X moyen de ce qu'il avait choisi) : le déplacement suivant reste en miroir au lieu d'emmener les deux côtés dans le même sens. Coupe en boucle, couteau et relier deux points ne sont pas reproduits.

**Symétriser et Image** (2026-12-06) : deux boutons en Modélisation pour garder la symétrie utilisable.
- **Symétriser** (`symmetrize`) : les points d'un côté du plan X = 0 prennent la place miroir exacte du point le plus proche de l'autre côté, s'il est à moins de **1 cm** ; ceux à moins de **1 mm** du plan y vont ; les autres restent et sont comptés. Le côté des points choisis mène (+X sans choix, ou choix des deux côtés). Une étape ; refusé sans rien écrire si le mesh est déjà symétrique ou si aucun point n'a d'image à 1 cm. Sert à réparer un mesh rendu dissymétrique par une retouche d'un seul côté, après quoi Symétrie X retrouve les images.
- **Image** (`selectMirror`) : ajoute au choix l'image de ce qui est choisi (points, arêtes ou faces, selon le mode) ; « rien de plus » si tout a déjà son image choisie ou n'en a pas.

### 7.3 bis Arêtes (`geometry/edges.ts`)

Une arête est la paire non orientée de deux sommets (`edgeKey`), comme dans l'adjacence. Conversions faces ↔ arêtes ↔ sommets (le choix suit quand on change de type) ; **boucle** (à chaque sommet où se rejoignent quatre quads, l'arête « en face », sans face commune avec la précédente ; arrêt à un pôle, un bord ou au départ) ; **anneau** (l'arête opposée de chaque quad traversé) ; **subdivision** (un sommet par arête inséré dans *toutes* les faces qui l'utilisent : le mesh reste fermé ; couleurs par coin et UV interpolées ; n coupes = n + 1 parts égales) ; **coupe en boucle** (subdivision de l'anneau puis coupe de chaque quad traversé en deux quads ; **position** 5 à 95 %, comptée du même côté tout le long de l'anneau : dans un quad traversé, un coin et le coin voisin d'en face sont du même côté, quel que soit l'ordre des indices ; « Position » juste après une coupe la refait à la nouvelle place depuis le document d'avant, en une seule étape d'annulation ; après une autre commande, le réglage vaut pour la coupe suivante) ; **dissolution** (deux faces de même matériau et d'orientation cohérente deviennent un polygone, deux couleurs gardées par coin ; les extrémités restées alignées sur une arête droite sont retirées, la forme ne change pas) ; **relier deux sommets** d'une face (coupe au couteau entre deux coins). Testé : mesh fermé après chaque opération, coupe puis dissolution rendent le cylindre d'origine (mêmes contours, mêmes sommets).

**Biseau** (`geometry/bevel.ts`, un segment ou arrondi) : chaque arête choisie devient une bande plate ; la largeur se mesure **le long des arêtes des faces**, comme dans les modeleurs usuels. Autour de chaque sommet touché, chaque coin de face bouge :

- entre deux arêtes biseautées, il rentre le long des deux ;
- à côté d'une seule, il glisse le long de son autre arête ;
- sinon, il est coupé par les deux points de ses arêtes.

Les points posés sur une arête sont partagés par ses deux faces. Où il reste un trou autour du sommet (trois arêtes biseautées se joignent, ou une arête biseautée en croise d'autres), une **face de coin** le referme : un triangle à chaque coin d'un cube biseauté partout.

- **Orientation de la face de coin** : décidée par la seule topologie, en parcourant les faces autour du sommet. La moyenne des normales voisines, essayée d'abord, retournait la face sur un coin très tordu ; le test aléatoire l'a trouvé et le cas est gardé en test.
- **Ce qui est gardé** : les faces gardent leur id. Bandes et faces de coin sont nouvelles, avec le matériau et la couleur d'une voisine. Couleurs par coin et UV des faces coupées sont interpolées le long des arêtes.
- **Refusé, avec un message** :
  - une arête de bord ;
  - un sommet où se joignent deux nappes ;
  - des faces dos à dos (plaque sans épaisseur : les deux côtés couperaient les mêmes points) ;
  - des normales incohérentes ;
  - une largeur où deux points glissant sur une même arête se croiseraient (le message donne la largeur permise).
- **Arrondi** (« Segments », 2 à 8) :
  - chaque bout de bande est un arc d'un côté à l'autre, courbe quadratique dont le point de contrôle est le sommet coupé ; la bande compte autant de quads que de segments ;
  - les points de l'arc sont partagés avec la face voisine du bout de bande, insérés dans son contour. Ils restent dans son plan : les deux bouts sont sur ses arêtes au sommet ;
  - une face de coin qui reçoit des arcs devient un éventail de triangles autour d'un point tiré vers le sommet (centre d'une surface quadratique : un tiers de la moyenne des coins, deux tiers du sommet). Toutes les faces restent planes ;
  - un segment donne le chanfrein plat, identique (testé).
  - Chasse aléatoire : 495 biseaux sur cube, cylindre, tube, cône, prisme, engrenage, sphères et tore, chacun comparé au biseau plat des mêmes arêtes. Jamais moins fermé, jamais plus de faces dégénérées, retournées ou de sommets en double. Sur l'engrenage seulement, les bandes déjà vrillées à un segment (faces voisines très proches) le restent, sur chacun de leurs quads.
**Glisser** (`slideEdges`) : les points des arêtes choisies glissent le long des arêtes qui les quittent d'un côté de la ligne choisie, d'une part de chacune (−95 à 95 % : le signe choisit le côté). Ni la forme ni les faces ne changent : seuls ces points bougent.
- Les arêtes choisies forment des lignes ou des boucles ; un point où trois s'en joignent est refusé.
- Chaque ligne est parcourue dans un sens : une face qui parcourt une de ses arêtes dans ce sens est du côté positif, l'autre du côté négatif. Où les faces d'un côté nomment deux arêtes différentes (un coin), le point va vers leur milieu. Un côté sans face (un bord) laisse le point.
- **Dans l'atelier** : curseur « Glisser » du mode Arête (dans « ⋯ » si la barre est étroite). Tant qu'il bouge, le glissement est refait depuis la forme du début du geste : une seule étape. Relâché, il revient à 0, et le glissement suivant part de la forme obtenue.
- **Dans la vue** (2026-12-06) : en mode Arête avec l'outil Sélection, **glisser une arête choisie** fait glisser toutes les arêtes choisies, comme pousser une face choisie la pousse.
  - Au début du geste, l'atelier calcule où va le milieu des points déplacés pour un glissement de +50 %, et le projette à l'écran. Le mouvement du pointeur le long de cette direction donne la part, quelle que soit la vue.
  - Pas de 1 % (Ctrl : libre), de −95 à 95 % ; une étape d'historique pour tout le geste.
  - Un mouvement trop petit à l'écran (moins de 4 pixels pour +50 %, arêtes vues de bout), des arêtes qui se croisent ou rien qui ne bouge : l'arête suit le pointeur (depuis 2026-12-22 ; avant, la vue tournait).
  - Un clic sans glisser choisit l'arête.

- **Dans l'atelier** : mode Arête, champs de largeur et de segments, « Biseau », ou Ctrl + B. Une étape d'historique (« Biseau arrondi » s'il y a plusieurs segments) ; les arêtes des nouvelles faces deviennent la sélection.

**Biseau des points** (`bevelVertices`, 2026-12-06) : en mode **Point**, « Biseau » ou Ctrl + B **coupe les coins choisis**.
- Sur chaque arête qui part du point, un nouveau point le remplace dans les faces autour : une face qui passait par p → v → n passe par p → (v→p) → (v→n) → n.
- Une **face de coupe** referme le trou, tournée vers l'extérieur comme ses voisines. Un solide fermé le reste. Sur un cube, un triangle à chaque coin ; à la pointe d'un cône de 8 côtés, un octogone.
- **Coupe plane** : un point dont toutes les arêtes descendent (vues le long de sa normale, moyenne de ses faces) est coupé par un plan perpendiculaire à cette normale. La face de coupe est donc **plane** quelle que soit la direction des arêtes. La profondeur est choisie pour que la distance moyenne le long des arêtes soit la largeur (exacte sur un cube et sur la pointe d'un cône).
- Un point en selle ou en creux (l'intérieur d'un tube, d'un tore) est coupé à la largeur le long de chaque arête. Sa face de coupe peut alors être gauche, dessinée en triangles.
- Un point au milieu d'une arête (deux faces autour) n'a pas de face de coupe : ses deux faces se referment l'une sur l'autre.
- Couleurs par coin et UV glissent avec les coins. La face de coupe prend le matériau et la couleur d'une face voisine, et les couleurs des coins voisins quand elles existent.
- **Refusé, avec le message** : un point au bord (le trou ne se refermerait pas), un point qui joint deux nappes, une largeur trop grande (la largeur permise est donnée ; deux coins coupés partagent leur arête).
- Une étape d'historique ; les points de la coupe deviennent la sélection. Les segments ne s'appliquent qu'aux arêtes : le biseau des points reste plat.
- **Chasse aléatoire** (non gardée) : 1 500 biseaux de 1 à 4 points sur les 20 primitives, avec 4 largeurs. Aucune exception hors refus, jamais ouvert, jamais de face mal formée.
  - Le volume ne baisse pas seulement aux coins creux des profilés (L, U, T, I), où couper un coin ajoute de la matière.
  - Avant la coupe plane, 499 faces de coupe étaient gauches (jusqu'à 2,7 cm sur un tube). Après : 12, seulement sur les formes creuses (tore, tube, tube carré, poulie).

**Agrandir, Réduire, Inverser** (`growSelection`, `invertSelection`, 2026-12-06), en Modélisation et en Peinture, sur ce que choisit le mode :
- **Points** : Agrandir ajoute les points à une arête ; Réduire garde ceux dont tous les voisins sont choisis.
- **Arêtes** : Agrandir ajoute toutes les arêtes qui touchent une arête choisie ; Réduire garde celles dont les deux bouts ne touchent que des arêtes choisies.
- **Faces** : Agrandir ajoute les faces qui partagent un coin (diagonales comprises) ; Réduire garde celles qui ne partagent aucun coin avec une face non choisie.
- **Inverser** (Ctrl + I) : ce qui n'est pas choisi ; en Assemblage, les autres éléments du haut de l'arborescence. Le bouton d'avant, « Inverser » les normales, s'appelle désormais **Retourner**.
- Choisir n'est pas éditer : aucune étape d'historique.

### 7.3 ter Couteau (`knifeCut`, 2026-12-06)

En Modélisation, l'outil **Couteau** (palette de la vue, touche K) coupe le mesh choisi le long d'un **trait tracé dans la vue**.
- Le trait et l'œil donnent un **plan**, calculé dans l'espace propre du mesh : la coupe tombe sous le trait, quelle que soit la vue (perspective ou de face).
- **Seulement entre les deux bouts du trait** : une face est coupée si les deux bouts de sa coupe tombent entre eux (2 pixels de marge). Une face traversée à moitié n'est pas coupée : sa coupe finirait en son milieu. **Alt** au relâcher : le trait prolongé, de part en part.
- **Seulement ce qui est vu**, comme le rectangle de sélection ; avec « Rayons X », tout ce qui est sous le trait, devant et derrière.
- En mode **Face** avec des faces choisies : celles-là seulement.
- **Aimant** (2026-12-06) : chaque bout du trait se pose sur le **sommet** ou le **milieu d'arête** vu le plus proche, à 10 pixels au plus (un sommet l'emporte à égalité). Un cercle jaune (sommet) ou bleu (milieu) le montre, au survol déjà. **Ctrl** : bouts libres. Un trait d'un coin à l'autre coupe donc exactement par les coins (aucun point ajouté), et un trait depuis un milieu coupe l'arête en deux parts égales. **Sur toute l'arête** (2026-12-07) : sans sommet ni milieu à 10 pixels, le bout se pose sur le point le plus proche d'une arête vue, à 6 pixels au plus (cercle violet, `data-mesh-knife-snap="edge"`). Cette portée plus courte fait qu'en venant vers un coin le long de ses arêtes, on trouve encore le coin (10 / √2 > 6). Les faces cachées (§ 5.4 bis) ne comptent pas pour l'aimant.
- Dans chaque face, les points où son contour traverse le plan sont rangés le long de la coupe et pris deux par deux : une face creuse (un U) traversée quatre fois reçoit deux coupes, jamais une coupe qui sortirait de la face. Un coin posé sur le plan sert tel quel.
- Une arête traversée reçoit un point dans **toutes** ses faces : le mesh reste fermé. Une voisine non coupée (cachée, hors du trait, non choisie) garde ce point : un cube coupé de face devient deux quads devant, et deux pentagones dessus et dessous.
- **Laissées** : une face dans le plan ou qui le touche d'un coin ; une face dont une arête est dans le plan ; une face traversée un nombre impair de fois (gauche) ; deux faces qui partagent les deux bouts d'une coupe (plaque double face, pli : la première est coupée, l'autre garde les points, sinon l'arête aurait quatre faces).
- Couleurs par coin et UV interpolées aux nouveaux points. Une étape d'historique ; les nouvelles arêtes deviennent la sélection (leurs points en mode Point, les faces coupées et leurs morceaux en mode Face). Un trait qui ne traverse aucune face d'un bord à l'autre est refusé avec un message, sans rien changer.
- **Ligne brisée** (`knifePath`, 2026-12-06) : au lieu de glisser, des **clics** posent les points d'une ligne, aimantés comme les bouts d'un trait. Le segment suivant suit le pointeur.
  - **Entrée**, ou un **double-clic** sur le dernier point, coupe le long de chaque segment, l'un après l'autre, en **une étape** d'historique.
  - Un segment qui ne traverse aucune face est passé, et le message compte les traits utiles (« en 2 trait(s) sur 3 »). Si aucun ne traverse rien, la coupe est refusée et rien n'est écrit.
  - En mode Face, la coupe se limite aux faces choisies et aux morceaux qu'en tirent les segments précédents.
  - Une arête faite par un segment et coupée par un suivant reste choisie par ses morceaux.
  - **Échap** abandonne la ligne. La vue qui bouge (molette, rotation, glisser, cube) l'abandonne aussi, car ses points sont posés sur l'écran ; le message le dit.
  - Un glisser reste le trait droit, coupé aussitôt.
- **Angle contraint** (2026-12-06) : **Maj** tenue pendant le tracé (une fois le glisser commencé, Maj à l'appui restant le rectangle de sélection) ramène le trait sur la direction la plus proche **par pas de 15°** à l'écran, sa longueur le long de cette direction gardée ; sans aimant. Dans une ligne brisée commencée, **Maj + clic** pose le point suivant de même, et le segment suit la contrainte au survol. L'angle tenu est noté sur la vue (`data-mesh-knife-angle`, en degrés, 0 vers la droite, 90 vers le haut).
- **Trouvé par les suites au hasard** : un pli laissé par d'autres commandes (deux faces qui partagent deux arêtes) devenait non manifold, l'arête de coupe ayant quatre faces. D'où la dernière règle ; 300 suites de 200 commandes de plus, non gardées, n'ont plus rien trouvé.

### 7.3 quater Coupe en boucle dans la vue (`loopCutThrough`, 2026-12-06)

En Modélisation, l'outil **Coupe en boucle** (palette de la vue, touche C ; Ctrl + R quand aucune arête n'est choisie) fait la coupe en boucle (§ 7.3) sans choisir d'arête d'abord ni régler un pourcentage à l'aveugle.
- **Survol** : l'arête du mesh choisi la plus proche du pointeur (dans la face sous lui) donne l'**anneau** ; la boucle qu'un clic ferait est tracée en jaune à travers chaque quad de l'anneau, au milieu. Rien n'est coupé tant qu'on ne clique pas. Un autre mesh que celui choisi, le vide ou un anneau sans quad (triangles seuls) : rien n'est tracé, le clic choisit comme avec « Sélection ».
- **Clic** : la boucle au milieu. **Glisser** le long de l'arête : la boucle suit le pointeur (orange), par pas de 5 % (Ctrl : 1 %), entre 5 et 95 % ; relâcher coupe là. **Échap** pendant le glisser : rien n'est coupé.
- Une étape d'historique. La part devient le réglage « Position » de la barre du haut, et « Position » juste après déplace encore la coupe dans la même étape (comme après Ctrl + R). La part se compte depuis le même bout tout le long de l'anneau (`edgeRingSides`).
- **Plusieurs boucles** (`loopCuts`, 2026-12-06) : la **molette** au-dessus d'une boucle survolée en change le nombre, de 1 à 16 (`LOOP_CUT_MOST`). L'aperçu les montre toutes, et un clic les coupe régulièrement espacées : n boucles coupent chaque quad en n + 1. Le nombre est aussi le champ « Coupes de la boucle » de la barre du haut, en mode Arête. Changé juste après une coupe, il la refait dans la même étape, comme « Position ». Les boucles sont coupées depuis le bout opposé, chacune dans la part qui reste, si bien que toutes traversent les mêmes quads.
- **Écart et position de plusieurs boucles** (`loopCutShares`, 2026-12-06) :
  - Le champ **« Écart »** (5 à 100 %) dit sur quelle part de l'arête les boucles se répartissent, régulièrement. 100 % : n + 1 parts égales, comme avant ; 50 % : les boucles serrées dans la moitié du milieu.
  - **« Position »** est le centre du groupe. Dans la vue, c'est l'endroit survolé ou glissé : l'aperçu suit. Un groupe qui dépasserait un bout revient à 2 % de ce bout, ses écarts gardés.
  - Changés juste après une coupe, les deux la refont dans la même étape. « Écart » est grisé pour une boucle seule.
  - Correction trouvée par les tests : les coupes successives d'un groupe serré se faisaient au‑delà de 99 % de la part restante, et la borne de 1 % d'une coupe seule les déplaçait. Elles se font désormais à la place exacte ; 16 boucles sur 5 % de l'arête sont testées.
- La nouvelle boucle devient la sélection : ses arêtes en mode Arête, ses points en mode Point, les faces de part et d'autre en mode Face.
- Un anneau sans quad est refusé avec un message et rien n'est écrit. Avant ce lot, Ctrl + R sur une arête sans quad autour ajoutait un point inutile sur l'arête : c'est désormais un refus.
- **Coût** : l'anneau et ses quads ne sont recalculés que quand l'arête survolée change. Mesure Node, 200 arêtes au hasard : sphère de 768 faces 0,64 ms (médiane), 1,3 ms (p95), 3,4 ms (max) ; tore de 512 faces 0,45 ms (médiane), 0,76 ms (p95). Le tracé est un chemin SVG au-dessus de la vue : aucune image 3D de plus pendant le glisser.
- **Seulement ce qui est vu** (2026-12-06) : la boucle n'est tracée qu'à travers les quads vus, comme le couteau et le rectangle. Un quad est vu si son centre est la première chose touchée le long de son rayon ; avec « Rayons X », tous le sont. Un quad tourné à l'opposé de l'œil n'est pas vu, sans lancer de rayon. La réponse est gardée **par face**, pour une position de caméra, un document, les Rayons X et une taille de vue : les anneaux survolés ensuite la réutilisent. Le nombre de quads vus est noté sur la vue (`data-mesh-loop-seen`). La coupe, elle, traverse tout l'anneau. Coût mesuré dans Chromium en rendu logiciel, survols alternant les anneaux : sphère 32 × 24 (1 472 triangles), 120 survols : 1,2 ms (médiane), 4,1 ms (p95), 19,6 ms (max, premier survol d'un anneau neuf), contre 1,1 · 2,0 · 7,2 ms sans ce calcul ; sphère de 100 triangles : 0,4 ms (médiane), 4,2 ms (max).

![Coupe en boucle glissée à 55 % sur un cylindre (1366 × 768)](assets/meshs/meshs-1366x768-coupe-en-boucle.png)

### 7.3 quinquies Coupe en boucle et Symétrie X (`mirroredLoopCuts`, 2026-12-06)

Avec « Symétrie X » allumée en Modélisation, la coupe en boucle (Ctrl + R, bouton, clic dans la vue, « Position », « Nombre », « Écart ») est faite **et** son image de l'autre côté de X = 0 de l'élément, dans la même étape d'annulation. L'image d'une place p comptée depuis un bout de l'arête est la place p comptée depuis l'image de ce bout. Quatre cas, que le message nomme :

| Cas | Exemple | Ce qui est coupé |
|---|---|---|
| L'image de l'arête est dans **un autre anneau** | une arête de x = 0 à 0,5 | les deux anneaux, aux places miroir (deux fois plus de boucles) |
| L'anneau est **sa propre image**, pas la coupe | une arête qui traverse X = 0 | les places et leurs miroirs dans le même anneau : 30 % donne 30 % et 70 % ; 16 places au plus, sinon d'un seul côté |
| La coupe est **sa propre image** | au milieu d'une arête qui traverse X = 0 ; un anneau parallèle au plan | rien de plus |
| **Pas d'image** | mesh dissymétrique ; image croisée par la première coupe | un seul côté, et le message le dit |

**« Relier » (J)** suit la même règle : les images des deux points choisis sont reliées aussi, dans la même étape, et choisies avec eux. Rien de plus si l'arête est sa propre image (deux points sur le plan, ou chacun l'image de l'autre). Si l'image ne peut pas être reliée (points sans image, ou image coupée par la première arête, comme les deux diagonales d'un même quad), un seul côté est fait et le message le dit. Test : `mesh-editor-edges.test.ts` « Relier en Symétrie X ».

**Couteau** (K) : chaque segment du trait est refait de l'autre côté, après les segments tracés, dans la même étape. Son plan est réfléchi, et la partie du trait gardée aussi : un trait qui n'atteint que le dessus garde son image au dessus. En mode Face, les images des faces choisies sont coupées aussi. Un trait qui est sa propre image (le plan X = 0, ou un plan parallèle à X) n'ajoute rien, et le message le dit. Test : `mesh-editor-edges.test.ts` « Couteau en Symétrie X ».

**Aperçu du couteau** (2026-12-06) : pendant le tracé (trait glissé ou ligne brisée), la coupe de l'autre côté est dessinée en pointillés cyan, là où elle se fera (`data-mesh-knife-mirror` : nombre d'arêtes). Elle suit les règles de la coupe elle‑même : mêmes plans et parties gardées (`mirroredCuts`, partagé avec la coupe), mêmes faces (`knifeFaces`), mêmes paires de points (`knifeSegments`, extrait de `knifeCut` sans toucher au mesh). Mesuré sous Node, grille de 10 000 quads, 120 arêtes : `knifeSegments` 7 ms en médiane (28 ms au plus) par mouvement du pointeur. Il faut y ajouter, dans la vue, le test de visibilité de chaque point gardé (non mesuré). Tests : `tests/mesh-knife-segments.test.ts` (les arêtes de `knifeCut`, `keep` et `faces` suivis, mesh inchangé) ; navigateur, `meshs-edges.spec.ts` « Symétrie X — le trait du couteau montre aussi sa coupe… » : une arête d'aperçu à gauche pour un trait à droite, 2 arêtes coupées, rien sans Symétrie X.

**Aperçu** : dans la vue (outil C), l'anneau survolé et l'image sont dessinés là où la coupe les fera, avec la même règle de faces vues (`data-mesh-loop-mirror` : `own`, `ring`, `other`, `none`). Le côté de l'image se calcule une fois par arête survolée (`loopCutMirror`) : les images des deux bouts par un passage numérique sur les points, puis l'arête qui les joint. Mesuré sous Node sur une grille de 10 000 quads : 4,4 ms en médiane (10 ms au plus), contre 9 ms pour l'anneau lui-même ; la première version passait par `mirrorImages` (tout le mesh haché) : 16,3 ms.

Tests : `tests/mesh-mirror-loop-cut.test.ts` (5 : les quatre cas, un cube coupé selon X, Y et Z toujours symétrique et fermé) ; le test de chaos de l'atelier allume et éteint Symétrie X entre ses coupes (invariants : mesh fermé, valide) ; navigateur, `meshs-edges.spec.ts` « Symétrie X — la coupe en boucle… » : l'arête du haut d'un cube coupée à 30 % donne 16 triangles de plus (deux boucles), 8 sans Symétrie X ; dans la vue, l'aperçu au milieu est sa propre image, glissé hors du milieu il montre deux boucles, et le relâcher coupe les deux.

### 7.3 sexies Plan de la symétrie : X, Y ou Z (2026-12-06)

À côté du bouton **Symétrie** de la barre, en Modélisation comme en Peinture, une liste **X / Y / Z** (`data-mesh-mirror-axis`) choisit le plan : **X = 0** (gauche et droite, par défaut), **Y = 0** (haut et bas), **Z = 0** (avant et arrière). Le choix est commun aux deux modes, réglage de l'atelier, hors document. Le bouton porte le nom du plan (« Symétrie Z »), et les messages aussi (« de l'autre côté de Z = 0 »).

- Tout ce que fait la Symétrie X se fait sur le plan choisi, avec les mêmes règles et les mêmes fonctions : points qui suivent (`mirrorFollow`), image du choix pour les commandes qui changent la forme (`mirrorImages`), côté de l'auteur gardé, **Symétriser** (« +Z vers l'autre côté »), **Image**, coupe en boucle et son aperçu (`mirroredLoopCuts`, `loopCutMirror`), couteau et son aperçu (`mirroredCuts`), relier deux points, pinceau et remplissage.
- Ces fonctions prennent l'axe en dernier paramètre, X par défaut : aucun appel existant ne change (`reflect(p, axis)` donne l'image d'un point, sans −0).
- Comme en X, le plan est celui de l'**élément** en Modélisation et celui de l'**asset** en Peinture. Une primitive est posée au sol : son plan Y = 0 d'élément la coupe en son milieu, mais le plan Y = 0 de l'asset est le sol ; en Peinture, Y ne trouve donc d'image que pour un objet qui descend sous le sol.
- **Mesure** (Node, icosphère de 1 280 faces, 40 points déplacés, 60 pas) : `mirrorFollow` 0,57 ms médian en X, 0,72 en Y, 0,73 en Z, au plus 2,2 ms au 95ᵉ centile ; même coût qu'avant (0,74 ms).
- **Tests** : `tests/mesh-symmetry-axes.test.ts` (10 : `reflect`, points qui suivent en Y et Z, images en Z, Symétriser en Y, coupe en boucle en Z fermée, couteau en Y ; atelier : déplacer en Y, extruder en Z, Symétriser en Z et Image en Y, pinceau en Z) ; la chasse de `mesh-editor-chaos.test.ts` change aussi de plan au hasard ; e2e `meshs-symmetry.spec.ts` (choisir Z, extruder la face avant, 28 triangles, profondeur 0,50 m, le plan gardé en Peinture).

### 7.3 septies Booléens (`geometry/boolean.ts`, 2026-12-07)

En **Assemblage**, deux meshes choisis (le second avec Maj ou Ctrl) font apparaître dans la barre **Union**, **Différence** et **Intersection**, ainsi que le bouton **Garder l'outil**. L'élément **actif**, choisi en dernier, est celui qui change. L'autre est l'**outil** : il est retiré après l'opération, ou laissé en place avec « Garder l'outil » pour couper ailleurs. Chaque opération est **une étape** d'historique.

- **Méthode** : l'arbre BSP classique (csg.js, réécrit). Les faces sont coupées par les plans de l'autre solide, puis celles qui sont dedans ou dehors sont gardées.
  - L'outil est d'abord ramené dans l'espace de l'élément actif (`booleanNodes`).
  - Une face non plane ou non convexe entre sous forme de triangles.
  - Une face dont la boîte ne rencontre pas celle de l'autre solide est classée tout de suite, sans être coupée.
  - Quand tous les morceaux d'une face coupée sont gardés, la face d'origine revient entière (`clip`). Une face loin de l'autre solide garde donc sa forme et son identifiant, et le résultat n'est pas émietté : l'union de deux sphères de 1 152 faces donne 2 951 faces, contre 8 271 sans ce recollage (mesuré).
  - Chaque opération ne construit que les deux arbres dont elle a besoin. Le parcours est une boucle, pas une récursion : l'arbre d'un solide convexe est une chaîne aussi longue que ses faces.
- **Reconstruction** : les points à moins de 0,01 mm sont soudés (recherche par distance dans les cellules voisines). Les jonctions en T sont réparées : un point posé sur l'arête d'une face voisine est inséré dans cette arête.
  - Couleur de coin : celle du bout le plus proche, jamais un mélange, pour rester dans la palette.
  - UV : interpolées le long de la coupe.
  - Matériau, couleur et lissage : ceux de la face d'origine.
  - Identifiants : une face de l'élément actif qui sort entière garde le sien ; les autres faces reçoivent de nouveaux identifiants.
- **Refus expliqués, rien d'écrit** :
  - il ne faut pas exactement deux meshes (un seul, ou trois) ;
  - un élément est une référence d'asset, verrouillé, une boîte de collision, ou a des faces protégées (un booléen pourrait couper un indice) ;
  - un mesh n'est pas fermé (« Boucher » ou « Nettoyer » d'abord) ;
  - l'actif est sous l'outil dans l'arborescence ;
  - plus de 4 000 faces à deux, ou plus de 60 000 polygones dans un arbre ;
  - l'intersection est vide, ou il ne reste rien ;
  - le **résultat ne serait pas fermé**. C'est le cas quand deux morceaux ne se touchent que par une arête, par exemple un cylindre tangent aux côtés d'une boîte, ou avec des faces gauches et des points presque confondus. La vérification se fait sur le résultat, avant écriture.
- Une copie liée de l'élément actif perd son lien, comme avec « Fusionner ».
- **Mesures** (Node, médiane sur 9 essais) :
  | Opération | Faces en entrée | Temps médian | Faces en sortie |
  | --- | --- | --- | --- |
  | Boîte moins cylindre de 48 côtés | — | 2,9 ms | — |
  | Icosphère moins cylindre de 48 côtés | 1 280 | 160 à 190 ms | 1 553 |
  | Sphère de révolution moins cylindre | 1 920 | 130 ms | — |
  | Union de deux sphères qui se chevauchent | 1 152 + 1 152 | 290 ms | 2 951 |
  | Union de deux sphères qui se chevauchent | 1 920 + 1 920 | 514 ms | 4 497 |

  Avant la construction limitée aux deux arbres utiles et le recollage, ces deux unions prenaient 755 ms et 1 385 ms. C'est une opération d'auteur, ponctuelle : elle n'entre dans aucune image.
- **Tests** :
  - `tests/mesh-boolean.test.ts` (8) : volumes exacts ; trou traversant ; faces au même plan ; cylindre et sphère ; refus ; coins et UV ; 40 cas au hasard où A∪B + A∩B = A + B et A−B + A∩B = A, tous fermés ; un solide convexe de 1 920 faces et une union sans émiettement.
  - `tests/mesh-editor-boolean.test.ts` (5) : dans l'atelier, une étape, l'outil gardé ou retiré, les refus, et un résultat ouvert refusé.
  - `tests/mesh-editor-chaos.test.ts` : nouvelle commande « boolean » ; l'asset reste fermé après chaque commande.
  - Navigateur, `meshs-boolean.spec.ts`.

### 7.3 octies Simplifier (`geometry/decimate.ts`, 2026-12-07)

En **Optimisation**, avec un mesh choisi, la barre propose **Simplifier**, avec deux listes :
- la part des triangles à garder : 75, 50, 25 ou 10 %, au plus ;
- l'**écart permis** avec la forme : 0,2, 1, 3 ou 8 % de la diagonale de l'élément.

La simplification s'arrête à la part demandée, ou avant si l'écart serait dépassé. Une simplification = une étape.

- **Méthode** : on fusionne des arêtes, la moins coûteuse d'abord, selon l'erreur quadrique de Garland et Heckbert (carré moyen des distances aux plans des triangles des deux sommets : une moyenne et non une somme, pour que l'écart permis se lise en distance). Un sommet rejoint un de ses voisins, **à la place de ce voisin**. Il n'y a jamais de nouvelle position : un objet low-poly garde ses coins.
- **Ce qui ne bouge jamais** :
  - les sommets des **faces protégées** : ces faces sortent identiques, avec le même id ;
  - les sommets d'une arête partagée par trois faces ;
  - les sommets où se rencontrent deux couleurs, matériaux ou lissages : les régions de la palette et leurs contours restent ;
  - les sommets dont les couleurs de coin diffèrent d'une face à l'autre.
- **Bord ouvert** : il se simplifie le long de lui-même. Un sommet de bord ne glisse que vers un voisin de bord, tenu à sa ligne par un plan qui passe par l'arête, perpendiculaire à son triangle. Un sol quadrillé à plat de 8 × 8 quads passe de 128 à 2 triangles, avec la même aire et ses quatre coins (le compte des bords suit les fusions : une fusion le long d'un bord en fait un nouveau).
- **Refus d'une fusion** :
  - si elle retournerait un triangle (normale tournée de plus de 78°) ;
  - si elle nouerait la surface (condition de lien) ;
  - si elle doublerait un triangle (cas du tétraèdre).

  Un mesh fermé reste donc fermé. L'atelier le vérifie quand même, et refuse sinon.
- **Faces** : une face qu'aucune fusion n'a touchée sort entière (un quad reste un quad, avec le même id). Les autres sortent en triangles, le premier gardant l'id de la face. Une couleur de coin suit son sommet. Les UV d'une face dont un coin a bougé sont retirées et comptées dans le message (« UV à refaire »).
- **Refus** :
  - plus de 20 000 faces ;
  - « Rien à simplifier sans s'écarter de plus de … % » : rien n'est écrit.
- **Mesures** (Node, médiane sur 7) :
  - icosphère de 1 280 triangles ramenée à 640 : 30 ms ;
  - sol de 64 × 64 quads (8 192 triangles) ramené à 2 : 206 ms. Avant que chaque sommet ne garde que ses triangles vivants, il prenait 361 ms pour s'arrêter à 48.
- **Tests** :
  - `tests/mesh-decimate.test.ts` (6) : moitié d'une icosphère, fermée, sans nouveau point, volume à 3 % près ; écart trop serré ; cube intact ; sol à plat ; faces protégées identiques ; contour de couleur gardé ; couleurs de coin et UV ; refus au-delà de 20 000 faces ; 30 formes au hasard, toutes fermées ; dans l'atelier, une étape, annulation, « Rien à simplifier », faces protégées, réglages bornés.
  - Chasse `mesh-editor-chaos.test.ts` : nouvelle commande « simplify », qui doit garder le mesh fermé.
  - Navigateur : `meshs-simplify.spec.ts`.

### 7.4 Diagnostics (`geometry/diagnostics.ts`)

Sommets, arêtes, faces, triangles, sommets envoyés au GPU, matériaux, **bords ouverts, arêtes non manifold, normales incohérentes, faces dégénérées, non planes (> 1 mm), sommets isolés, en double**, fermé, octets GPU estimés. Tout est **calculé** ; seuls les appels de dessin de la vue sont **mesurés** (`renderer.info`).

### 7.5 Palette du niveau et outils de peinture (`content/mesh-palette.ts`)

Un niveau se lit comme un lieu quand ses objets partagent quelques couleurs. La palette est **calculée depuis la salle en cours d'édition** à l'ouverture de l'atelier (rien n'est stocké dans l'asset) :

- **Couleurs du niveau** : couleurs des entités et teintes de surface (faces comprises), les plus utilisées d'abord, nuances proches réunies (distance « redmean » < 30 sur 765), **12 au plus** ;
- **Signaux** : les quatre couleurs du langage lumineux (R-01, Validé, Manipulable, Défaut), **réservées aux témoins**. Elles ne sont jamais des couleurs du niveau ; les choisir est permis, avec un avertissement : un corps de cette couleur se lirait comme un signal ;
- **Palette industrielle** de l'atelier (acier, jaune sécurité…).

« **Palette du niveau** » seulement : la couleur libre disparaît, une couleur prise ailleurs (pipette) est ramenée à la plus proche. En Optimisation, le nombre de **faces hors palette** (signaux comptés dedans) et « **Ramener à la palette** » : chaque couleur de face et de coin prend la plus proche, une étape d'historique ; les couleurs de signal restent.

**Remplacer** (`replaceColor`, 2026-12-06) : en Peinture, une face (ou un point) choisie donne la couleur à remplacer, le pinceau la nouvelle ; « Remplacer » change cette couleur **partout dans l'asset** — couleurs de face (celle du matériau comptée pour une face sans couleur propre) et couleurs de coin — en une étape d'historique. Les éléments verrouillés restent, et le message les compte. Une face déjà de la couleur du pinceau : refusé, rien n'est écrit. C'est la façon de repasser un objet d'une palette à l'autre sans repeindre face par face.

**Symétrie X** (2026-12-06) : un bouton de la barre en Peinture. Le pinceau et « Remplir » peignent aussi l'**image de l'autre côté du plan X = 0 de l'asset**, sur le même élément ou sur un autre : peindre le bras gauche de R‑01 peint le droit.
- Une face a pour image la face dont le centre est le symétrique du sien, dans l'espace de l'asset, à 0,1 mm près. Un point a pour image le point symétrique. En mode Élément, l'image est l'élément qui porte l'image d'une de ses faces.
- Les centres et les points de tous les éléments sont rangés par cases de 0,1 mm. L'index est recalculé quand le document change, pas à chaque touche du pinceau.
- Une face sur le plan est sa propre image : elle n'est peinte qu'une fois. Un élément verrouillé de l'autre côté reste tel quel, et le trait peint quand même ce côté.
- Une seule étape d'historique pour les deux côtés.

Outils : **Pinceau** — la face, le point (couleurs par coin, fondues sur les faces) ou tout l'élément sous le pointeur, selon Point / Face / Élément ; un trait = une étape d'historique ; repasser sur ce qui a déjà la couleur ne crée rien. **Rayon** (barre du haut, 0 à 1 m, 2026-12-06) : avec un rayon, une touche peint aussi toutes les faces dont le centre, ou tous les points, de l'élément touché sont à moins du rayon du point touché. La distance se mesure dans l'espace de l'asset : un élément étiré garde un pinceau rond. 0 : la face ou le point sous le pointeur seulement. Sans effet en « Élément », qui peint tout. **Remplir** — les faces de même couleur reliées par une arête à celle cliquée (`colorRegion` ; une face à couleurs par coin arrête le remplissage). **Pipette** — la couleur de la face, ou du coin en mode Point, puis retour à l'outil d'avant.

### 7.5 bis Palette fixée du niveau (salle v52, 2026-12-07)

La palette calculée suit ce que la salle utilise déjà : utile pour commencer, mais elle bouge à chaque objet peint. Un niveau aux **couleurs limitées** demande une palette **choisie par l'auteur** et gardée avec la salle.

- **Salle v52** : `palette` (facultatif), de 1 à **16** couleurs `#rrggbb`, sans double (casse ignorée). Migration v51 → v52 à l'identique. Absente : la palette est calculée (§ 7.5). Présentation seulement, la simulation ne la lit jamais.
- **Palette fixée** (`levelPalette`) : ces couleurs dans l'ordre de l'auteur, chacune avec les usages de sa nuance dans la salle (pastille « palette fixée · n usage(s) ») ; une couleur de signal n'y entre jamais, même écrite à la main. Elle est **stricte** : « Palette du niveau » seulement n'accepte plus qu'elle (la palette industrielle quitte la barre), et Optimisation compte comme « hors palette » toute autre couleur.
- **Peinture, barre du haut** : palette calculée : « **Fixer la palette** » (ses couleurs deviennent celles de la salle), « **+ Couleur** » (la fixe avec la couleur du pinceau en plus) ; palette fixée : « **+ Couleur** », « **− Couleur** » (la couleur du pinceau ou sa nuance), « **Libérer** » (elle suit de nouveau la salle ; retirer la dernière couleur fait de même). Ces boutons passent dans « ⋯ » avant la couleur libre.
- **Refus expliqués**, rien d'écrit : couleur de signal (réservée aux témoins), nuance déjà dans la palette (distance < 30), palette pleine (16), salle absente, couleur absente de la palette, palette non fixée.
- **Écriture** : l'atelier ne touche pas la salle lui-même ; son hôte (`writeRoomPalette`) passe par `commit` de l'éditeur de salle, validé par le schéma, **une étape de l'historique de la salle** (annulable une fois l'atelier fermé). Si la couleur du pinceau sort d'une palette stricte, elle est ramenée à la plus proche, et le message le dit.
- **Tests** : `tests/mesh-level-palette.test.ts` (4 : schéma et migration, bornes, doubles, non‑couleurs ; palette fixée ordonnée, usages, sans signal, stricte ; fixer / ajouter / retirer et leurs refus, la dernière couleur libère ; l'atelier écrit la salle, refus de l'hôte, couleur ramenée) ; la chasse `mesh-editor-chaos.test.ts` fixe, agrandit, réduit et libère la palette au hasard, chaque palette écrite valide ; e2e `meshs-paint.spec.ts` « palette fixée du niveau » (fixer, ajouter #123456, signal refusé, gardée en fermant puis rouvrant l'atelier, stricte sans palette industrielle, retirer la couleur du pinceau ramenée, libérer).
- **Limite** : la palette se règle dans Meshs seulement (Construire la propose, § 7.5 ter, sans la régler ; § 7.5 quater la fait tenir partout).

### 7.5 ter La palette du niveau dans Construire (2026-12-07)

Sous la **couleur** d'un objet et sous la **couleur du matériau** (teinte), l'inspecteur de Construire montre les couleurs du niveau : la palette fixée (marquée « fixée ») ou, à défaut, les couleurs les plus utilisées de la salle (§ 7.5). Un clic écrit la couleur dans le champ et l'applique comme le sélecteur lui-même (événement `change`) : une étape de l'historique de la salle, annulable par Ctrl + Z. La pastille de la couleur du champ est enfoncée.

- **Module** : `apps/palette-swatches.ts`, sans logique propre : la palette vient de `levelPalette`, recalculée seulement quand la salle change (pas à chaque sélection).
- **Rien n'est imposé** : le sélecteur libre reste ; la palette guide, elle ne bride pas Construire (une salle se règle aussi par ses matériaux et ses objets de kit).
- **Tests** : e2e `level-palette.spec.ts` (caisse de la salle « materials » : rangée « couleurs les plus utilisées », un clic colore, Ctrl + Z la rend ; une couleur ajoutée dans Meshs, la rangée devient « fixée » et la propose).

### 7.5 quater Palette fixée tenue partout : hors palette, « Tout ramener », Animer et Réagir (2026-12-07)

Une palette fixée (§ 7.5 bis) n'était tenue que dans Meshs. Elle l'est désormais partout où une **couleur de surface** s'écrit dans la salle :

- corps et teintes des objets (teinte générale et teintes de face) ;
- finitions du plan (sol, plafond, murs) ;
- clés « Couleur » (`material.color`) et comportements de couleur d'Animer ;
- mouvements « Changer la couleur » de Réagir (actions imbriquées comprises) et mouvements enregistrés.

Les couleurs de lumière, les lampes et les zones ne sont pas des surfaces : elles restent libres. Une couleur de signal (langage lumineux) n'est jamais « hors palette ».

- **Module pur** `content/palette-check.ts` :
  - `recolorSurfaces` parcourt toutes ces couleurs une seule fois ; il rend la même salle quand rien ne change.
  - `offPalette` liste les couleurs hors palette, chacune avec la couleur de la palette la plus proche. Une couleur répétée dans une même place n'est listée qu'une fois.
  - `snapToPalette` les ramène.
  - Sans palette fixée, rien n'est hors palette.
- **Indices protégés** (ADR 0122) : la couleur d'un objet à mécanisme peut être un indice (« le bouton rouge »). Cela vaut pour l'objet lui-même, pour une piste qui le vise et pour une action ou un mouvement joué sur lui. Une telle couleur est signalée avec la mention « à régler à la main » et n'est **jamais** réécrite automatiquement.
- **Vérification** (réglages du niveau) : un avertissement par place hors palette (objet, pièce du plan, animation, réaction, mouvement), au plus 8, puis une ligne qui compte le reste. Chaque avertissement propose « Sélectionner » et, s'il y a quelque chose à réécrire, **« Tout ramener à la palette »**. Cette action tient en une étape d'historique, et le message dit combien de couleurs ont été ramenées et combien ont été laissées sur des objets à mécanisme.
- **Sous les champs** : la rangée de pastilles de Construire (§ 7.5 ter) affiche **« hors palette »** quand la couleur du champ est hors de la palette fixée. La même rangée s'ajoute sous chaque couleur de surface d'Animer (inspecteur de la sélection, clés, paramètres de comportement) et de Réagir (« Changer la couleur ») ; un clic écrit la couleur comme le sélecteur lui-même. Les champs de couleur de lumière n'en ont pas.
- **Plan d'étage** (2026-12-07) : la même rangée sous les teintes du sol, du plafond et des murs de la pièce choisie (« Plus… », qui reste ouvert quand une pastille teinte la pièce). La teinte est gardée par « Appliquer », comme toute modification du plan.
- **Branchement** : `apps/palette-fields.ts` observe les éléments ajoutés à l'atelier (`MutationObserver`, liste d'enfants seulement : un texte qui change ne déclenche rien). Il pose une rangée sous chaque `input[type=color][data-surface-color]`. La palette n'est recalculée que si la salle change. Les ateliers marquent seulement leurs champs.
- **Mesures** :
  - Chromium, inspecteur d'Animer : 0,1 ms par passage, et 1 seul passage pendant 1,5 s de lecture puis l'arrêt ; aucun travail par image.
  - Node : `levelIssues`, palette comprise, prend 0,8 ms (médiane) pour 200 objets et 5 ms pour 1 500 objets. Il ne tourne qu'au dessin des réglages du niveau.
  - Non mesuré sur un vieux PC.
- **Tests** : `tests/palette-check.test.ts` (6, dont 200 salles au hasard) et e2e `level-palette.spec.ts` (4).

### 7.6 Pièces mobiles et pivots (`content/mesh-asset-parts.ts`, lot M10)

Un asset articulé se fait dans l'atelier : en **Configuration**, « **Rendre … mobile** » fait de l'élément actif (un mesh ou un groupe) une **pièce mobile** de l'asset (`config.parts`, document v2, migration v1 → v2 sans perte : `parts: []`). Une pièce a les réglages exacts d'une pièce de modèle importé (P3, `model-manifest.ts`) : **tourne** ou **glisse**, sur l'axe X, Y ou Z **de l'élément**, d'une course (degrés, ou mètres ≤ 10), commandée par l'**entrée** de la salle (fermé/ouvert) ou par une **valeur** 0–1, en une durée. **24 pièces au plus** (la limite des modèles importés ; 8 avant CLERK-3), une par nœud ; supprimer le nœud retire sa pièce. Ce qui est sous une pièce bouge avec elle (une poignée sur une porte) ; une pièce peut porter une autre pièce.

**Crans** (document v4, migration v3 → v4 sans perte, 2026-12-06) : une pièce commandée par une **valeur** reçoit des crans, comme une pièce de modèle importé (`positions`, `content/positions.ts`) — la part de la course, en %, pour le nombre reçu 1, 2, 3… (un levier à trois crans, un tiroir en quatre temps). L'auteur les tape (« 0 25 100 », virgule décimale acceptée) ; une suite régulière est gardée comme départ + pas, une autre comme table ; 32 crans au plus ; vide : 1 au repos, 2 à fond. Un bouton par cran les essaie dans la vue. Publiés tels quels dans le manifeste : `partTarget` du moteur des salles les suit.

**Pivot** = l'origine de l'élément. « **Placer** » la met au centre ou sur un côté de la boîte de l'élément (gauche pour une charnière de porte, dessous pour un levier), « **Sur la sélection** » au centre des faces, arêtes ou points choisis en Modélisation. `setPivot` déplace l'origine **sans rien déplacer à l'écran** : la géométrie propre et les enfants compensent ; une copie liée devient un mesh à part (elle ne partage plus le décalage), un élément verrouillé ou une référence d'asset sont refusés. Une étape d'historique. **Au gizmo** (2026-12-06) : l'outil de vue « **Pivot** » (Configuration, touche G) pose les flèches du gizmo sur l'origine de l'élément actif ; les glisser déplace le pivot le long des axes du monde, par pas de 1 cm (Ctrl : libre), et l'élément ne bouge pas (`movePivot` → `setPivot`, vecteur ramené dans l'espace de l'élément, rotation et échelle comprises). Un glisser = une étape d'historique. L'inspecteur donne la position du pivot (« Pivot (m) »). Refusé, avec le message : plusieurs éléments choisis, un élément verrouillé, une référence d'asset.

**Essayer** : un curseur par pièce montre la pose dans la vue (`posedMatrices` : rotation de repos × rotation de la course, ou position + axe tourné × course — exactement ce que fait `ModelRig` dans les salles). Rien n'est écrit : ni document ni historique ; la pose s'efface en quittant Configuration. Les pivots sont marqués dans la vue (point et axe orange « Manipulable », blanc pour l'élément actif). Pour une pièce commandée par l'**entrée**, « **Ouvrir** » / « **Fermer** » (2026-12-06) joue la pose jusqu'à l'autre bout **dans la durée de la pièce**, selon la courbe du rig des salles (`eased`), 20 poses par seconde au plus. C'est une vue seulement, comme le curseur ; elle s'arrête en quittant Configuration ou au toucher du curseur.

**Publication** : le GLB a un corps fixe (les meshes sans pièce, fusionnés par matériau) et un nœud `PIVOT_<id>` par pièce, placé et orienté comme le nœud de la pièce, imbriqué comme les pièces, avec ses meshes fusionnés par matériau ; le manifeste passe au rôle « Modèle articulé » et liste les pièces (`node: PIVOT_<id>`). Coût : **un appel de dessin par matériau et par pièce** — compté dans le résumé (« Publié : appels de dessin ») et dans le message de publication. Posé dans une salle, le modèle reçoit le mécanisme « articulé » : le rig des modèles importés trouve les pièces, l'entrée et les valeurs les commandent, et l'atelier **Animer** les propose dans la piste « Pièce articulée » (liste des pièces et clips du modèle chargé, au lieu d'un nom tapé ; une pièce absente du modèle est signalée).

Parité vérifiée : la porte publiée, posée par `ModelRig` à 0, 0,5 et 1 de sa course, occupe la boîte calculée par l'atelier (écart < 0,1 mm, `mesh-asset-parts.test.ts`).

### 7.6 bis Clips d'animation (documents v5 et v6, 2026-12-06)

Un **clip** enchaîne plusieurs pièces dans le temps : la porte s'ouvre, puis le tiroir sort ; un bras se lève pendant que la pince se ferme. En Configuration, « **Nouveau clip** » prend toutes les pièces libres (une pièce n'appartient qu'à **un** clip) avec deux clés : repos à 0 s, course entière à 1 s (`config.clips`, document v5, migration v4 → v5 sans perte : `clips: []`).

- **Clés** (2 à 16) : un instant (0 s pour la première, puis croissant, 30 s au plus — la limite des clips de modèle importé) et, pour chaque pièce du clip, la **part de sa course** (0–1, un curseur par pièce). Entre deux clés, la part suit l'**arrivée** de la clé (ci-dessous). « Ajouter une clé » la pose à l'instant montré (entre deux clés) ou une seconde après la dernière, avec la pose que le clip montrait là ; elle arrive comme la clé suivante (au bout : douce). L'instant d'une clé reste entre ses voisines (centième de seconde) ; la première reste à 0 s ; deux clés au moins.
- **Arrivée** (document v6, 2026-12-06, [ADR 0115](adr/0115-arrivee-des-cles-de-clips.md)) : comme les clés des gestes de R‑01, chaque clé sauf la première dit comment le clip l'atteint depuis la précédente.
  - **Douce** (« Nouveau clip » et les clés ajoutées au bout) : lente au départ et à l'arrivée (`smoothstep`), dessinée par **8 morceaux droits**.
  - **Régulière** : droite (ce que jouait la v5 ; écrite par l'absence du champ, la migration v5 → v6 ne change rien).
  - **Sèche** : la pose précédente est tenue jusqu'à **10 ms** avant la clé (la moitié de l'écart si les clés sont plus proches), puis saute.
  - Une seule fonction (`clipPoints`) donne les points de cassure du clip : l'atelier les suit (`clipShares`), le GLB les écrit en `LINEAR`, le rig des salles les rejoue. Ce que l'auteur voit est donc ce que la salle joue, au point près, sans approximation entre deux mondes.
- **Pièces** : une case par pièce ajoute (au repos dans chaque clé) ou retire sa colonne ; la dernière pièce ne part pas (retirer le clip). Retirer une pièce, ou supprimer son élément, la retire de son clip ; un clip sans pièce disparaît (`keepClipParts`).
- **Commande** : comme un clip de modèle importé — **Entrée** (joué en avant tant qu'elle est active, en arrière sinon), **Valeur** (va à la part du clip que donne le nombre, avec des **crans** comme une pièce) ou **Boucle** (se répète tant que l'entrée est active, s'arrête où il en est).
- **Essayer** : un curseur d'instant et « **Jouer** » (de 0 à la fin, à la vitesse du clip, 20 poses par seconde au plus) posent les pièces dans la vue. Rien n'est écrit. Régler une part montre la pose de sa clé ; un glisser de curseur est une étape d'historique.
- **Publication** : une animation GLB par clip, nommée par l'identifiant du clip, une piste par pièce sur son nœud `PIVOT_<id>` (`rendering/mesh-asset/asset-clips.ts`). Les poses sont celles du rig des salles (rotation de repos × rotation de la course ; position de repos + axe tourné × course). Un tour entre deux clés est découpé en pas de **90° au plus** : l'interpolation des quaternions prend toujours le chemin le plus court, un pas de plus de 180° tournerait dans l'autre sens (vérifié : à 200° la parité casse, à 170° elle tient). Le manifeste liste le clip (`name` = identifiant) et **retire ses pièces des pièces** : un seul pilote par nœud. Dans une salle, `ModelRig` joue le clip par l'`AnimationMixer`. L'atelier **Animer** le propose dans « Pièce articulée » (liste des pièces et clips du modèle).
- **Parité vérifiée** (`mesh-asset-clips.test.ts`) : une armoire (porte de 270°, tiroir qui glisse) posée par `ModelRig` à 7 instants occupe les boîtes calculées par l'atelier (< 0,1 mm) ; 25 clips tirés au hasard (courses de −1000° à 1000°, glissements, axes, éléments tournés au hasard, 2 à 6 clés, arrivées douces, régulières et sèches tirées au hasard) concordent à 1 mm près en 8 instants chacun au moins, plus 6 ms avant et à l'instant de chaque clé sèche.
- **Export pour Blender** (2026-12-06) : chaque clip y devient aussi une animation, sur le nœud propre de chaque pièce. Les pistes trouvent le nœud par son `uuid`, parce que deux éléments peuvent porter le même nom. Les poses sont celles de l'atelier (vérifié à 5 instants, < 0,1 mm, avec deux éléments du même nom). Le fichier revient à l'identique par la source embarquée.
- **Frise du clip** (§ 7.6 ter, 2026-12-06) : les clés posées à leur instant, sous les cases des pièces.

### 7.6 ter Frise des clés d'un clip (2026-12-06)

Comme la frise des gestes de R‑01 (docs/36), chaque clip a une frise au-dessus de ses clés. Elle couvre 1,25 fois la durée du clip (1 s au moins, 30 s au plus), graduée par dixièmes.
- **Clés** : un losange à l'instant de chaque clé. La forme dit l'arrivée : arrondi pour douce, carré orangé pour sèche, losange pour régulière. La première clé, plus sombre, reste à 0 s.
- **Glisser une clé** change son instant, par pas de 0,05 s (Ctrl : centièmes). L'instant reste entre les deux clés voisines. Il est écrit au relâcher : une étape d'historique, « Régler une clé du clip ». Un clic sans glisser montre la pose de la clé.
- **Clic ou glisser sur la frise** : la tête de lecture montre le clip à cet instant, comme le curseur « Essayer ». Rien n'est écrit.
- **Double-clic** : une clé à cet instant, avec la pose que le clip y montre. Après la dernière clé, le clip s'allonge jusqu'à ce point.
- Les champs des clés restent en dessous, pour qui n'utilise pas de pointeur. « Jouer » déplace aussi la tête de lecture.
- **Au clavier** (2026-12-06) : la frise et chaque clé sont des curseurs (`role="slider"`) atteints par Tab. Sur la frise, les flèches changent l'instant montré (0,05 s ; Maj 0,25 s ; Ctrl 0,01 s), Début et Fin vont aux bouts, Entrée pose une clé à l'instant montré. Sur une clé, les flèches la déplacent du même pas (la première reste à 0 s, le message le dit), Entrée ou Espace la montre, Suppr la retire. Le focus reste sur la clé après chaque changement ; une clé retirée le donne à celle d'avant.
- **Raccourcis de l'atelier et focus** : quand un contrôle de l'atelier a le focus (bouton, clé de frise, élément avec `tabindex`), Tab, Entrée, Espace, les flèches, Suppr, Début et Fin lui reviennent. Auparavant, Tab changeait Point / Arête / Face même depuis un bouton, ce qui empêchait de parcourir l'atelier au clavier ; Suppr sur un contrôle aurait supprimé la sélection. Dans la vue, ces touches gardent leur rôle ; Ctrl + Z et les autres raccourcis à modificateur marchent partout.

- **Courbes du clip** (2026-12-07) : sous la frise, à la même échelle, un graphe montre la part de la course de chaque pièce au fil du temps (0 en bas, 100 % en haut), telle que le clip la joue (`clipPoints`, les points mêmes du GLB) ; une couleur par pièce, rappelée dans la légende. Chaque clé est un point sur la courbe de chaque pièce. Le glisser vers le haut ou le bas règle la part de cette pièce dans la clé, par pas de 5 % (Ctrl : 0,5 %), entre 0 et 100 % ; la pièce suit dans la vue et la courbe aussi, la valeur est écrite au relâcher (« Régler une clé du clip », une étape). Échap pendant le glisser rend la valeur. Au clavier : ↑ ↓ d'un pas (refus dit au bout de la course), ← → passent à la clé voisine, le focus reste sur la courbe ; Ctrl + Z marche depuis le point. Un clic ou un glisser sur le graphe montre le clip à cet instant, sans rien écrire. Le graphe est le composant partagé `apps/curve-graph.ts`, le même que les courbes des gestes (docs/36) et des pistes d'Animer (docs/39 § 10.5).

### 7.6 quater Poser une pièce à la main (`posePart`, 2026-12-06)

En Configuration, avec l'outil **Sélection**, on **attrape une pièce mobile dans la vue** et on la glisse : la porte s'ouvre sous la main. C'est le pendant de la pose de R‑01 dans Animer.
- **Glissement** : la pièce suit le pointeur le long de son axe vu à l'écran. Le pointeur va du départ à la fin de la course. Une pièce dont l'axe est vu de bout se règle à l'horizontale, 200 pixels pour toute la course.
- **Rotation** : un pixel par degré vers la droite, avec au moins 60 pixels pour toute la course.
- La part va **par pas de 1 %** (Ctrl : libre), entre 0 et 100 %.
- **Pièce hors clip** : elle est seulement essayée. Le curseur « Essayer » suit, et rien n'est écrit.
- **Pièce d'un clip** : la pose s'écrit dans la clé à l'**instant que le clip montre** (frise, « Essayer », « Voir »).
  - Sans clé à cet instant, **une clé y est ajoutée**, avec la pose que le clip montre. Elle arrive comme le tronçon qu'elle coupe. Au-delà de la fin, le clip s'allonge, avec une arrivée douce.
  - Un glisser compte pour **une étape** d'historique, « Poser une pièce ».
  - Si le clip n'a encore montré aucun instant, la pose est refusée et le message dit quoi faire. C'est aussi le cas après un « Essayer » sur une de ses pièces ou après être sorti de Configuration.
  - Au-delà de 16 clés, une clé existante se pose toujours, mais aucune n'est ajoutée.
- Un clic sans glisser choisit l'élément, comme avant. Pour tourner la vue : le vide, le clic droit ou l'outil Vue.

- Non fait : pas de courbe libre (poignées de tangente) ; une clé ajoutée au milieu d'une arrivée douce redessine la courbe à partir d'elle. Une animation retouchée dans Blender n'est pas relue : la source embarquée fait foi.

### 7.7 Boîtes de collision (`content/mesh-asset-colliders.ts`, lot M10)

Sans boîte à lui, un objet publié se heurte par la boîte qui l'entoure : le robot ne passe pas sous une table faite dans l'atelier. Un **mesh** de l'asset peut devenir une **boîte de collision** (`collider: true`, document v3, migration v2 → v3 sans perte, [ADR 0113](adr/0113-boites-de-collision-des-assets.md)).

- **Pas dessinée, pas comptée** : ni en jeu, ni dans les triangles, ni dans la boîte du modèle (`flattenAsset` la laisse de côté). Dans l'atelier, elle est dessinée en transparence cyan avec ses arêtes, marquée ▢ « collision » dans l'arborescence. Un clic choisit d'abord ce qui est dessiné derrière elle ; elle se choisit là où il n'y a rien d'autre, dans l'arborescence ou dans la liste du panneau.
- **Publiée** dans le manifeste (`colliders`), en fractions de la boîte du modèle, comme les boîtes `COL_` d'un modèle importé : posé dans une salle, le décor reçoit ces boîtes et le robot heurte **elles, à la place de** la boîte entière (il passe sous la table, bute sur un pied ; vérifié dans `World`).
- **Règle du moteur** : boîtes alignées sur les axes. Une boîte tournée compte pour la boîte droite qui l'entoure, et l'atelier le dit. Ce qui dépasse l'objet dessiné est coupé à sa boîte (signalé). Une boîte plate est laissée de côté (signalée). Au plus **12** (la limite des modèles importés).
- **Seulement sur un décor fixe et solide** (docs/37 § 4). Sur un objet à pièces mobiles, non solide ou d'un autre rôle, les boîtes restent dans l'asset mais ne sont pas publiées, et le panneau en donne la raison.
- **Atelier** :
  - en Configuration, « Collisions (n/12) », avec « **Boîte autour de la sélection** » (ou de l'asset) : un cube à la taille de ce qui est dessiné dans la sélection, au moins 1 cm par côté, choisi pour être déplacé, mis à l'échelle ou modelé ;
  - dans le panneau de l'élément, la case « Boîte de collision ».
  - Chaque action fait une étape d'historique.
- **Refusé, avec un message** :
  - une boîte sur un groupe ou sur une référence à un autre asset ;
  - une pièce mobile ;
  - la fusion d'une boîte avec ce qui est dessiné.
- **Ce qui ne bouge pas** : l'origine de l'asset (« Origine ») se place sous ce qui est dessiné, pas sous une boîte qui dépasse.
- **Blender** : l'export nomme la boîte `COL_<nom>`, avec `agirRole: collider` dans les extras. Un fichier relu sans source embarquée (après une édition dans Blender) refait des boîtes de collision de ses nœuds `COL_`.

---

### 7.8 Réglages gardés d'une visite à l'autre (`KeptPrefs`, 2026-12-06)

Les quantités de la barre du haut sont gardées par le navigateur (`localStorage`, clé `agi-r-meshs-prefs`, version 1) et retrouvées à la visite suivante : distance d'extrusion, retrait de l'inset, soudure, copies et pas de la répétition, densité UV, coupes de la subdivision, largeur et segments du biseau, rayon du pinceau, position, nombre et écart de la coupe en boucle. « Palette du niveau seulement » l'est aussi. Le module `src/apps/kept-prefs.ts` sert aussi Animer (clé `agi-r-animer-prefs`, docs/36 § 12.7) : une clé par atelier, les réglages ne se mêlent pas.

- Une valeur est gardée telle que le champ la montre, après sa propre correction (bornes, arrondi). Relue, elle est ramenée dans les bornes du champ.
- Lecture prudente : un enregistrement illisible, d'une autre version ou étranger est ignoré ; une valeur qui n'est ni un nombre fini ni un booléen est écartée seule ; 64 réglages au plus.
- Stockage refusé (navigation privée, quota) : le réglage vaut pour la visite.
- **Jamais gardés** : le document (le brouillon de secours s'en charge, § 15 bis) et les modes qui changent ce que fait une modification sans se voir. Symétrie X et Rayons X repartent éteints à chaque visite.

## 8. Assemblage, liens et références

- **Copie indépendante** (défaut) ; **copie liée** : elle suit la géométrie de l'original ; la modifier la rend indépendante (copy-on-write, message à l'auteur) ; supprimer l'original donne sa géométrie aux copies (jamais de perte silencieuse).
- **Référence** à un asset de « Mes créations » : elle suit ses révisions ; cycles refusés à l'enregistrement (`dependencyCycle`) ; supprimer un asset référencé est refusé en nommant ceux qui le référencent.
- Grouper / dégrouper / changer de parent gardent la place dans le monde ; fusion géométrique (couleurs, matériaux, protections gardés ; intersections non reconstruites) ; répétitions linéaire et circulaire (copies liées) ; copie miroir (échelle négative, faces gardées vers l'extérieur) ; poser au sol ; origine au centre de la base (comme le jeu pose un modèle).

## 9. Historique

`core/history.ts` (générique, testé) : une étape par commande ; **coalescence** des commandes de même clé dans une fenêtre de 800 ms (un glisser, une saisie numérique répétée) et `seal()` en fin de geste ; 120 étapes au plus ; **budget de 32 Mio** estimé (≈ 150 octets par face, recalé sur le tas mesuré : 10,8 Mio estimés pour 10,5 Mio mesurés) ; `amend()` pour la révision écrite par un enregistrement (pas d'étape). L'historique est en mémoire ; il est remis à zéro à l'ouverture d'un autre asset. **Partage structurel réel** : la validation d'une commande vérifie le document contre le schéma **sans le recopier** ; un nœud ou un mesh non modifié garde son identité (test « une commande garde l'identité… »). Avant ce correctif, la copie renvoyée par le schéma faisait reconstruire toute la géométrie de la vue et recompiler ses matériaux à chaque geste. Un document refusé par le schéma n'entre jamais dans l'historique. **Validation incrémentale** (`checkMeshAsset`) : mêmes règles que `meshAssetSchema`, mais un mesh, une face ou un tableau de positions déjà trouvé valide n'est pas revérifié (ils ne sont jamais modifiés en place : l'identité suffit, comme pour le retrait des −0). Une touche de pinceau ne revérifie que les faces peintes, et les règles qui lient le mesh (sommets existants, identifiants, coins, UV) et l'asset (matériaux, liens, parents, pièces). Sur un refus, le schéma complet s'exécute et signale le problème au même endroit, avec le même message (test de parité `tests/mesh-asset-check.test.ts`). Les frontières (lecture d'un fichier, stockage, GLB) gardent le schéma complet.

## 10. Calculé et mesuré

| Valeur | Nature |
| --- | --- |
| Triangles, taille, matériaux, budget, diagnostics, octets GPU | calculés depuis les données |
| Appels de dessin et triangles de la vue, images dessinées (`data-mesh-calls`, `data-mesh-frames`) | mesurés (`renderer.info`) |
| Appels de dessin du modèle publié | mesurés à la compilation (un groupe par matériau utilisé) |

## 11. Rendu et ressources

- **Aucun second contexte WebGL.** `session.edit.lend()` suspend la boucle de la salle, renvoie le renderer et son canvas ; l'atelier déplace le canvas dans sa vue et y dessine sa propre scène. `release()` remet taille, ratio et cible de rendu, force un redessin de la salle et relance sa boucle ; le canvas retourne à sa place. Pendant le prêt, la session ignore `run`, `wake` et ses entrées pointeur.
- Si la salle est reconstruite pendant le prêt (nouvelle session), l'atelier emprunte la nouvelle.
- **Dessin à la demande** : une image seulement après un changement, au plus tôt 50 ms après la précédente au repos (20 FPS), 33 ms pendant un geste (30 FPS). **0 image au repos** (test navigateur : compteur inchangé pendant 700 ms).
- Ratio de pixels 1 dans la vue (docs/03) ; géométrie reconstruite par nœud seulement quand son mesh change (les meshes sont immuables) ; ressources de la scène libérées à la fermeture.

## 12. Échanges GLB et Blender

- **Exporter GLB** : un nœud par élément (noms, transformations), la source complète dans les *extras* (propriétés personnalisées dans Blender), libellés gardés (`agirLabel`).
- **Importer GLB** : si le fichier porte une source Meshs, elle est reprise exactement (en **copie**, nouvel identifiant) ; sinon les meshes sont soudés et retransformés en quads, couleurs et matériaux repris, place conservée (transformation monde décomposée). **Refusés** : squelettes (`SkinnedMesh`) et morph targets — leur topologie ne peut pas changer sans casser poids ou formes : ils restent des modèles importés. **Signalés** : textures (non reprises, lot M08 ; leurs UV le sont), animations ignorées.
- Pas d'import `.blend`.

## 13. Budgets par famille

| Famille | Triangles indicatifs |
| --- | --- |
| Petit décor | 12–80 |
| Bouton ou interrupteur | 20–100 |
| Objet ramassable | 30–150 |
| Mobilier | 50–300 |
| Porte ou armoire | 100–500 |
| Terminal | 150–600 |
| Machine | 300–1 200 |
| Machine articulée | 500–2 000 |
| Robot complexe | 1 500–4 000 |

Au-dessus de la cible : avertissement (« possible, mais à justifier ») ; au-delà de la limite moteur des modèles (8 000 triangles) : publication refusée. Un asset publié coûte **un appel de dessin par matériau utilisé**.

## 14. Protection des énigmes

Une face peut être **protégée** (Configuration ou inspecteur) : toute modification de mesh qui la ferait disparaître est refusée avec un message (suppression de faces ou de sommets, nettoyage, miroir…) ; la fusion et la séparation remappent les protections. Il n'existe ni LOD ni décimation automatique qui pourrait retirer un indice. Les faces protégées sont dessinées en cyan.

## 15. Stockage, versions, cycle de vie

- IndexedDB `agi-r-assets` **v5**, magasins `mesh-assets` et `mesh-drafts` (§ 15 bis ; migration additive : les magasins existants sont gardés). Chaque enregistrement est validé à la lecture (un enregistrement abîmé est ignoré, jamais à moitié lu). Au plus 128 assets.
- **Identifiant stable** `ast-` + 16 hex (aléatoire) ; **révision** +1 à chaque enregistrement ; la révision précédente est gardée (« Version précédente »).
- Document versionné (`version: 6` depuis l'arrivée des clés de clips ; v1 → v2 ajoute `config.parts: []`, v2 → v3 les boîtes de collision, v3 → v4 les crans, v4 → v5 `config.clips: []`, v5 → v6 l'arrivée `ease`, absente = régulière) avec migration explicite (lecture du magasin et source embarquée d'un GLB comprises) (`migrateMeshAsset`) : un format ou une version inconnus sont refusés avec un message.
- Ouvrir un modèle importé ou un GLB crée une **copie** (nouvel identifiant) : l'original ne change jamais par surprise.
- Supprimer un asset : confirmation ; refus s'il est référencé ; ses modèles publiés restent au catalogue (les salles qui les utilisent continuent de fonctionner).

### 15 bis. Brouillon de secours (2026-12-06)

Le travail non enregistré survit à un rechargement, un onglet fermé ou un plantage :

- Tant que le document diffère de sa révision enregistrée et contient au moins un élément, il est écrit dans le magasin `mesh-drafts` (une entrée par asset) **1,5 s après la dernière modification** : une écriture par pause, jamais une par mouvement du pointeur. Il est aussi écrit tout de suite quand la page est cachée ou fermée, quand l'atelier se ferme, et avant de passer à un autre asset.
- **Enregistrer** ou **Publier** efface le brouillon, de même qu'une annulation qui revient à la révision enregistrée. Abandonner les modifications à la demande (« Les abandonner ? » : oui) l'efface aussi. Un document vidé de ses éléments n'est pas écrit : le brouillon précédent reste.
- À la première ouverture de l'atelier, les brouillons trouvés sont proposés au‑dessus de la vue : « « Nom » · n élément(s) · non enregistré, à HH:MM », avec **Reprendre** (rouvre le document tel qu'il était, marqué non enregistré : Ctrl+S le garde) et **Écarter** (efface le brouillon ; la révision enregistrée reste). Un brouillon plus ancien que la révision enregistrée depuis est ignoré.
- Au plus **8 brouillons**, les plus récents ; un brouillon abîmé est ignoré à la lecture (validé et migré comme un asset) et retiré au tri suivant.
- Un brouillon n'est pas validé à l'écriture : il l'est à la lecture.
- **Coût mesuré** (Chromium, rendu logiciel) : 16 sphères 32 × 24, soit 23 552 triangles et un brouillon de 1,4 Mio. La copie dans IndexedDB occupe le fil principal 8,2 ms en médiane (16 ms au pire, 20 essais) ; l'écriture est finie en 13 ms. Un asset dans les budgets de § 13 (quelques centaines de triangles) est cent fois plus petit. Non mesuré sur matériel ancien.
- L'historique d'annulation, lui, n'est pas gardé : un brouillon repris commence un historique neuf.

## 16. Compilation

`compileAssetGlb` : nœuds visibles aplatis (références résolues, profondeur bornée), meshes fusionnés **par matériau** (un groupe = un appel de dessin) — et par pièce mobile, chacune sous son nœud `PIVOT_<id>` (§ 7.6) —, couleurs sRGB → linéaires, normales plates ou lissées (angle 60°), UV si présentes, puis `GLTFExporter`. Le résultat passe **`analyseModel`** (le contrôle de tout modèle importé) avant d'être stocké : un asset que l'importeur refuserait n'est jamais publié. **Déterministe** : mêmes octets pour la même source (testé). Identifiant du modèle = SHA-256 des octets : une nouvelle publication d'un asset modifié crée un nouveau modèle ; les salles qui utilisent l'ancien le gardent. Pas de cache : la compilation coûte 2,4 à 3 ms (mesuré, § 19).

## 17. Export autonome

Le GLB publié contient la source éditable ; le paquet de salle « avec images » (`room-bundle` v2) emporte déjà les GLB des modèles qu'elle utilise. Une salle exportée puis ouverte dans un autre navigateur rejoue les modèles et permet de **reprendre leur édition** (Importer GLB, ou « Modèles importés › copie éditable »).

## 18. Séparation éditeur / Player

`tools/engine-audit/import-graph.mjs --check` (exécuté par `tests/architecture.test.ts`) échoue si :
- le **Player** (`apps/play.ts`) atteint, par imports statiques **ou dynamiques**, `apps/mesh-editor/`, `geometry/`, `content/mesh-asset*`, `rendering/mesh-asset/`, `loading/mesh-asset-store.ts` ou `core/history.ts` ;
- le **Lab** atteint `apps/mesh-editor/` par un import statique (l'atelier se charge à la demande).

Vérifié : la règle pointée sur le Lab (imports dynamiques compris) signale bien l'atelier ; sur le Player, aucune violation.

## 19. Performance (mesures réelles)

**Node 22, machine de développement** (`npm run bench:meshs` → `docs/engine/data/meshs-bench.json`, meilleur de 7). Ces temps comparent des variantes ; ils ne qualifient aucun matériel.

| Mesure | Armoire (A) | Machine (B) |
| --- | --- | --- |
| Nœuds · triangles | 4 · 132 | 16 · 560 |
| Appels de dessin publiés | 2 | 1 |
| GLB publié · source JSON | 18,8 ko · 6,0 ko | 55,8 ko · 15,5 ko |
| Résumé · diagnostic | 0,28 ms · 0,66 ms | 0,40 ms · 0,80 ms |
| Compilation GLB | 2,4 ms | 3,0 ms |
| Réouverture (source embarquée) | 0,7 ms | 1,3 ms |

Primitives : construction ≤ 0,1 ms, compilation ≤ 0,43 ms (roue dentée, 188 triangles). Historique : 120 modifications d'un mesh de 512 faces, 1,9 ms par commande (validation comprise), 10,5 Mio de tas mesurés.

**Navigateur, rendu logiciel SwiftShader** (Playwright) : 0 image au repos ; vue d'un cube : 3 à 5 appels de dessin (asset, grille, surimpressions).

Outils de vue (1024 × 600, SwiftShader, scripts Playwright de mesure, une exécution) :

| Mesure | Valeur |
| --- | --- |
| Orbite à la souris | 28 images/s, écart médian 33,4 ms (plafond 30 FPS tenu) |
| Glisser au gizmo : JavaScript par mouvement (commande, historique, surimpressions) | 2,2 ms médiane, 3,4 ms max |
| 90 mouvements d'un glisser au gizmo, avant → après le correctif de validation sans copie | 10,4 s → 4,6 s (les images ne sont dessinées que si la position change d'un pas) |
| Survol d'une poignée (rayon + 3 tests d'axe) | 0,0125 ms par événement |
| Changement de mode complet (barre avec repli, arborescence, inspecteur) | 9,5 ms médiane, 10,3 ms p95 |
| Repos après un geste | 0 image (une dernière image 600 ms après pour effacer le pivot) |
| Survol en mode Arête (rayon + arête la plus proche à l'écran), 600 mouvements | < 0,1 ms médiane, 0,2 ms p95, 1,1 ms max |
| Trait de pinceau sur une icosphère de 180 triangles (rayon + commande + historique), 3 × 120 mouvements | 0,1 ms médiane, 0,9 ms p95, 2,1 ms max |
| Aimant du couteau au survol, sphère de 1 472 triangles (770 sommets, 1 500 milieux), 1366 × 768, 200 mouvements | 1,0 ms médiane, 2,3 ms p95, 4,7 ms max de JavaScript par mouvement (projection de tous les points, rayon de visibilité du plus proche) ; avec le point le plus proche de chaque arête (2026-12-07) : 1,0 ms médiane, 2,4 ms p95, 6,3 ms max |
| Point de clé d'une courbe de clip glissé (proposition, courbe redessinée, pièce posée), 1 pièce × 2 clés, 1366 × 768, 200 mouvements | 0,2 ms médiane, 0,3 ms p95, 0,6 ms max |
| Animations des clips au pire cas permis (8 clips × 16 clés, tours de 3 600°), médiane de 20, Node : arrivées régulières · douces · sèches | 0,91 · 1,36 · 0,73 ms ; 4 808 · 5 288 · 4 928 échantillons, ≈ 94 · 103 · 96 Kio de GLB |
| Couteau de part en part (plan oblique), 30 fois, Node : cube · icosphère · sphère de 32 × 24 (1 472 triangles) | 0,06 · 0,29 · 0,94 ms médiane (4 · 23 · 72 arêtes ajoutées) ; dans la vue s'ajoutent une projection et un rayon de visibilité par point de coupe |
| Biseau de tous les points (largeur 5 mm), 15 fois, Node : cube · icosphère · sphère de 362 points | 0,44 · 2,60 · 20,3 ms (44 · 476 · 2 972 triangles) |
| Biseau de toutes les arêtes (largeur 1 cm), 30 fois, Node : cube · cylindre de 32 côtés | 1 segment : 0,32 · 1,21 ms (44 · 380 triangles) ; 4 : 0,63 · 2,42 ms (204 · 1 660) ; 8 : 0,43 · 2,48 ms (396 · 3 196 : au-delà du budget de 2 000 d'une famille, signalé par le budget) |
| Touche de pinceau sur un sol de 64 × 64 quads (8 192 triangles, au‑delà du plus grand budget de famille, 2 000), 3 × 120 touches, Node | avant → après la validation incrémentale : sans rayon 17,1 → **1,1 ms** médiane (24,5 → 2,3 ms p95) ; rayon 0,1 m : 19,4 → **2,0 ms** (25,5 → 3,2 ms) ; rayon 0,3 m : 16,0 → **5,1 ms** (25,1 → 8,3 ms). Avant, la validation du mesh entier (≈ 14 ms) faisait tout le coût ; maintenant, c'est la recherche des faces dans le rayon |
| « Essayer » des pièces mobiles, 7 pièces sur 8 sphères (800 triangles), 1366 × 768, curseurs remués 2 s : JavaScript par événement · image dessinée (synchronisation + rendu) | ≤ 0,3 ms · 23,2 ms médiane, 36 ms max — **identique** au même dessin sans pose (23,2 ms médiane, 35,7 ms max) : la pose ne coûte rien de mesurable, l'image coûte le rendu logiciel |

Constat annexe : pendant ces mesures, la génération en tâche de fond des vignettes du catalogue de la salle (`thumbnails`, `toDataURL`) occupe le fil principal plusieurs secondes après l'ouverture du Studio ; elle n'est pas liée à l'atelier.

**Taille du build de production** (avant `ae9e9e7` → après) : `play` 33,18 kB inchangé ; `session` 321,95 → 322,31 kB ; `lab-editing` 224,83 → 225,64 kB ; `lab` 44,06 → 44,57 kB. Chargés seulement à l'ouverture de l'atelier : `mesh-editor` 95,88 kB (32,58 kB gzip) + CSS 7,20 kB, `mesh-asset` 12,05 kB, `operations` 10,32 kB, `soup` 2,10 kB, `mesh-asset-store` 1,54 kB, `kit-source` 0,42 kB.

**Non qualifié sur matériel** : aucune mesure sur un vieux PC ni sur GPU réel ; pas de mesure du temps de rendu par image de la vue Meshs.

## 20. Scénarios de référence (adaptés)

| | Scénario | Preuve |
| --- | --- | --- |
| A | Armoire électrique : corps extrudé, porte en inset peinte et **protégée**, pieds en copies liées, voyant émissif ; compilée, importée, réouverte | `mesh-asset-pipeline.test.ts`, `meshs-bench` |
| B | Machine de 16 nœuds (roue dentée, 12 boulons en cercle liés, poulie, axe) dans son budget | `meshs-bench` |
| C | Élément du kit rendu éditable (12 éléments testés sans triangle perdu) ; voyant en matériau lumineux | `mesh-asset-pipeline.test.ts`, `mesh-editor-model.test.ts` |
| D | GLB d'un autre outil (sans source) : soudé, éditable, fermé, couleurs et places gardées | `mesh-asset-pipeline.test.ts` |
| E | Bouton configuré (famille, rôle « interrupteur », non solide) | `mesh-editor-model.test.ts` |
| F | Indice protégé : suppression refusée | `mesh-asset.test.ts`, `mesh-editor-model.test.ts` |
| G | Parcours complet dans le navigateur : créer, extruder, peindre, enregistrer, publier, revenir à Construire (salle intacte), poser le modèle dans la salle | `tests/e2e/meshs-atelier.spec.ts` |

## 21. Lots M01–M12 et matrice de suivi

États : **implémenté** (fonctionne et testé), **partiel** (une partie implémentée et testée, le reste listé), **proposé** (rien d'implémenté), **non qualifié** (pas mesuré sur matériel).

| Lot | Contenu | État |
| --- | --- | --- |
| M01 | Audit, architecture, plan | implémenté (ce document, ADR 0107) |
| M02 | Géométrie éditable : modèle, triangulation, primitives, compilation, diagnostics | implémenté |
| M03 | Document d'asset, stockage, révisions, historique, liens, références, cycles | implémenté |
| M04 | Atelier : coque, modes, vue prêtée, caméra, sélection objet/face/sommet, rectangle | implémenté |
| M05 | Assemblage | implémenté |
| M06 | Modélisation | partiel |
| M07 | Peinture, matériaux, UV | implémenté (UV : projections, coutures et dépliage, docs/181) |
| M08 | Textures | proposé |
| M09 | Optimisation | partiel |
| M10 | Configuration fonctionnelle (collisions, pivots, ancres, pièces mobiles) | partiel (pièces mobiles, pivots, essai, clips d’animation, publication articulée, Animer, boîtes de collision : implémentés ; ancres : proposées) |
| M11 | Publication, catalogue, réutilisation, export Blender, autonomie | implémenté |
| M12 | Performance, qualification, guide | partiel (mesures Node et SwiftShader, guide ; **non qualifié sur matériel**) |

Détail par fonction :

| Fonction | État | Test |
| --- | --- | --- |
| Primitives paramétrées (25), posées au sol | implémenté | unitaire, navigateur |
| Kit AGI-R éditable ; modèles importés éditables (copie) | implémenté | unitaire |
| Sélection objet / face / sommet, rectangle, tout, connexe, même couleur, par matériau | implémenté | unitaire, navigateur (clic) |
| Sélection d'**arêtes**, boucles et anneaux d'arêtes | implémenté | unitaire, navigateur |
| Déplacer / tourner / échelle numériques ; glisser au sol ; pousser/tirer une face | implémenté | unitaire, navigateur (clic, extrusion) |
| Gizmo de transformation 3D (flèches, anneaux, poignées d'échelle), outils Vue / Sélection / Déplacer / Tourner / Échelle | implémenté (gizmo des salles partagé) | unitaire, navigateur (glisser réel) |
| Cube de navigation, zoom, hauteur, pivot de caméra | implémenté (widget des salles partagé) | navigateur |
| Barre du haut contextuelle (mode + sélection + largeur, repli « ⋯ ») | implémenté | navigateur (1024 × 600) |
| Dupliquer, copie liée, grouper, dégrouper, parent, fusionner, séparer, répéter, miroir, aligner, au sol, origine, appliquer | implémenté | unitaire |
| Extruder, inset, supprimer, inverser, boucher, souder, miroir de géométrie, aplatir, lisse/plat | implémenté | unitaire |
| Subdivision d'arêtes, coupe en boucle, dissolution, relier deux points | implémenté | unitaire, navigateur |
| Biseau d'arêtes (un segment, coins refermés) | implémenté | unitaire, aléatoire, navigateur |
| Biseau arrondi (2 à 8 segments, arcs partagés, coins en éventail) | implémenté | unitaire, aléatoire, navigateur |
| Biseau de sommets (coupe plane, face de coupe) | implémenté | unitaire, aléatoire, navigateur |
| Couteau (trait droit ou ligne brisée, aimant, pas de 15°, Symétrie X avec aperçu de l'image) | implémenté | unitaire, aléatoire, navigateur |
| Booléens (union, différence, intersection ; outil gardé ou retiré ; résultat ouvert refusé) | implémenté | unitaire, aléatoire, chasse, navigateur |
| Peinture par face, par élément, par sommet ; pipette ; palette industrielle | implémenté | unitaire, navigateur |
| Matériaux (couleur, rugosité, métal, lumineux), partage des identiques | implémenté | unitaire |
| UV : projections boîte / plane / cylindrique, damier, faces sans UV | implémenté | unitaire |
| UV : coutures, dépliage, fenêtre 2D « Dépliage » (docs/181) | implémenté | unitaire, navigateur |
| Textures (application, peinture de texture) | proposé (M08) | — |
| Diagnostic complet ; nettoyage ; appels de dessin mesurés | implémenté | unitaire, navigateur |
| Décimation (« Simplifier » : part gardée, écart permis ; faces protégées, bords et contours de couleur intacts) | implémenté | unitaire, aléatoire, chasse, navigateur |
| LOD (niveaux de détail publiés) | proposé (et jamais sur faces protégées) | — |
| Rôle en jeu, solide, axe, famille, étiquettes, statut | implémenté | unitaire |
| Rôle « Modèle articulé » | implémenté (donné par les pièces mobiles) | unitaire, navigateur |
| Pièces mobiles (tourne / glisse, axe, course, entrée ou valeur, durée), 8 au plus, imbriquées | implémenté | unitaire, navigateur |
| Pivot : au centre ou sur un côté de la boîte, sur la sélection, sans déplacer l'élément | implémenté | unitaire, navigateur |
| « Essayer » (pose dans la vue, hors document et historique), pivots et axes dessinés | implémenté | unitaire, navigateur |
| Publication articulée (`PIVOT_<id>`, manifeste), parité avec le rig des salles, piste « Pièce articulée » d'Animer guidée par le manifeste | implémenté | unitaire, navigateur |
| Boîtes de collision de l'asset (décor fixe), `COL_` vers et depuis Blender | implémenté | unitaire (jusqu'au robot dans `World`), aléatoire, navigateur |
| Clips d'animation dans l'asset (v5), arrivées des clés (v6), frise, pose à la main | implémenté | unitaire, navigateur |
| Ancres, boîte de collision d'une pièce mobile | proposé (règle du moteur : une pièce mobile se heurte par la boîte de l'objet) | — |
| Faces protégées | implémenté | unitaire |
| Enregistrer (révisions), version précédente, copie, suppression contrôlée | implémenté | unitaire, navigateur |
| Publier au catalogue (GLB vérifié), réutiliser dans une salle | implémenté | unitaire, navigateur |
| Export / import GLB Blender, source embarquée | implémenté | unitaire |
| Annuler / rétablir, coalescence, budget mémoire | implémenté | unitaire, navigateur |
| Disposition 1024×600 → 1920×1080 | implémenté | navigateur (4 tailles) |
| Séparation Player / éditeur | implémenté | `architecture.test.ts` |
| Robustesse : suites de commandes au hasard (invariants du document, des meshes, de la sélection, annuler / rétablir) | implémenté | unitaire (20 suites de 200 commandes ; chasse de 60 000 commandes ; reprise le 2026-12-07 avec booléens, Simplifier et Cacher : 60 graines × 1 000 commandes, rien trouvé) |
| Qualification sur matériel ancien | non qualifié | — |

## 22. Tests

| Fichier | Contenu |
| --- | --- |
| `tests/mesh-geometry.test.ts` (50) | primitives fermées, orientées, dans leur budget ; triangulation ; opérations ; compilation ; soudure/quads ; UV |
| `tests/mesh-asset.test.ts` (14) | matrices contre three.js ; schéma et migration ; résumé et budget ; commandes ; références et cycles ; copie ; historique |
| `tests/mesh-asset-pipeline.test.ts` (15) | GLB compilé passé à l'importeur ; déterminisme ; export Blender et réimport avec et sans source ; kit éditable |
| `tests/mesh-editor-model.test.ts` (12) | commandes de l'atelier, coalescence, refus, protections, liens, kit, peinture, UV, configuration, mémoire |
| `tests/mesh-edges.test.ts` (16) | boucles placées n'importe où (`loopCutShares` : 100 %, 50 %, une seule, groupe ramené dans l'arête à 2 % de son bout, bornes ; trois jeux de places sur un cylindre dont 16 boucles sur 5 % : fermé, ids uniques, hauteurs exactes ; places confondues, hors de l'arête ou vides refusées) ; plusieurs boucles d'un coup (1, 2, 3, 5 sur un cylindre : quads, fermé, ids uniques, hauteurs régulières ; bande à l'ordre des sommets mélangé ; bornées à 16) ; agrandir / réduire des points (anneau en croix puis losange de 13, retour), des faces (coin, bloc de 4 puis 9, tout gardé), des arêtes d'un cube (5, retour), inverser points, arêtes, faces ; glisser (ligne d'une grille vers l'une puis l'autre colonne, seuls ses points bougent, borné, croisement refusé, boucle d'un cylindre à une seule hauteur, fermé) ; conversions, boucle d'une grille, anneau d'un cylindre, subdivision (fermé, couleurs et UV interpolées), coupe en boucle, coupe placée (même côté sur une bande aux indices alternés, quart de hauteur d'un cylindre, bornée), dissolution (couleurs par coin, coins alignés retirés, coin plié gardé), coupe puis dissolution = cylindre d'origine |
| `tests/mesh-bevel.test.ts` (18) | points : un coin de cube (triangle tourné vers l'extérieur, volume exact), les huit (octogones, largeur permise à la moitié d'une arête), pointe d'un cône (octogone, couleurs glissées), sphères (coupe plane, distance moyenne = largeur, sans face gauche), point au milieu d'une arête (pas de face de coupe), refus ; arrondi : une arête en quatre segments (points sur l'arc, bouts plans à huit coins, fermé), les douze (coins en éventail, plans, tournés vers l'extérieur, rien hors du cube, un segment = le plat), bord d'un cylindre et deux arêtes en coin, couleurs et UV le long de l'arc ; une arête d'un cube (bande de √2 · l, bouts à cinq côtés, aire exacte, fermé), les douze (huit triangles de coin tournés vers l'extérieur), deux arêtes jointes, le bord d'un cylindre ; ids, matériau, couleurs par coin interpolées ; coin très tordu trouvé par le test aléatoire ; refus : bord, largeur nulle ou trop grande, plaque sans épaisseur, deux nappes en un point |
| `tests/mesh-knife.test.ts` (8) | cube de part en part (4 arêtes dans le plan, fermé, volume et aire exacts, ids uniques) ; borné au trait (une arête, les voisines gardent les points) ; coins sur le plan, arête dans le plan laissée ; U traversé quatre fois (deux coupes) ; faces choisies ; couleurs et UV interpolées ; rien à couper, plan sans direction refusé ; 300 plans tirés au hasard sur les 20 primitives, avec ou sans borne (fermé reste fermé, aire et volume gardés, aucune face dégénérée) |
| `tests/mesh-editor-edges.test.ts` (15) | plusieurs boucles (refaites à 3 juste après en une étape, à intervalles égaux ; « Écart » 50 % juste après : même centre, intervalles divisés par deux ; « Position » 95 % : le groupe déplacé et gardé dans l'arête, fermé ; bornées à 16 et 5–100 %, réglées avant Ctrl + R, revenues à une) ; Couteau en ligne brisée (un L sur le couvercle en une étape, l'arête du premier trait choisie par ses morceaux, un trait vide passé et compté, aucun : refusé, faces choisies coupées en quatre) ; Coupe en boucle depuis la vue (une arête et une part, sans choix préalable ; « Position » juste après ; choix en Point / Arête / Face ; bornée 5–95 % ; arête absente et anneau sans quad refusés sans rien écrire) ; Inverser, Agrandir, Réduire (faces, arêtes, refus sans choix, rien dans l'historique, Assemblage) ; Couteau (une étape, arêtes ou points choisis, borné au trait, mode Face : la face choisie et ses deux morceaux, refus sans changement) ; Biseau en mode Point (deux coins coupés, une étape, les six nouveaux points choisis, trop large refusé, annulé) ; Glisser (refait depuis le début du geste, une étape, retour à 0, le geste suivant part de la forme obtenue) ; Point / Arête / Face et conversions, Tout, bascule Maj, anneau, lié ; coupe et dissolution (une étape chacune) ; Position de la coupe (déplacée juste après en une étape, bornée 5–95 %, sans effet après une autre commande) ; subdivision en trois parts égales ; suppression ; relier ; gizmo sur les arêtes |
| `tests/mesh-asset-check.test.ts` (3) | validation incrémentale : un document valide passe sans copie ; 22 règles cassées (face, mesh, asset) refusées avec le message exact du schéma complet, pièces déjà validées réutilisées ; une touche de pinceau ne crée qu'une face neuve |
| `tests/e2e/level-palette.spec.ts` (4) | Construire : rangée de la palette du niveau sous la couleur, un clic colore, Ctrl + Z, palette fixée dans Meshs proposée (§ 7.5 ter) ; « hors palette » sous le champ, « Tout ramener à la palette » dans Vérification (une étape, Ctrl + Z), pastilles sous la couleur d'Animer (pas sous une couleur de lumière), coût mesuré ; Réagir « Changer la couleur » (§ 7.5 quater) ; plan d’étage : pastilles sous les trois finitions, « Plus… » gardé ouvert, teinte gardée par « Appliquer » |
| `tests/palette-check.test.ts` (6) | Palette tenue partout (§ 7.5 quater) : places hors palette, jamais un témoin ni une lumière, mécanismes à la main, avertissements bornés, « Ramener » idempotent et valide, 200 salles au hasard |
| `tests/mesh-level-palette.test.ts` (4) | Palette fixée du niveau (§ 7.5 bis) : schéma v52, palette stricte, fixer / ajouter / retirer / libérer, écriture par l'hôte |
| `tests/mesh-palette.test.ts` (12) | Symétrie X (arrêtée : la face seule ; en marche : son image dans la même étape ; face sur le plan peinte une fois ; points ; autre élément de l'autre côté ; élément verrouillé laissé sans erreur ; Remplir) ; Remplacer (faces, coins, couleur du matériau, trois éléments dont un verrouillé laissé, refus sans choix ou à l'identique, une étape) ; pinceau à rayon (12 faces à 17 cm, 4 sur l'élément étiré deux fois, 11 points à 25 cm, une étape, rayon borné à 0–1 m) ; palette du niveau (ordre, nuances réunies, 12 au plus, signaux à part), Remplir, Ramener à la palette, pinceau face / point / élément (un trait = une étape, sans effet sur la même couleur), pipette sur un coin, palette seulement, hors palette compté puis ramené |
| `tests/mesh-editor-chaos.test.ts` (30) | 20 suites de 200 commandes au hasard (graines fixes), avec les préalables d'un auteur : un mesh choisi, le mode, des faces, arêtes ou points. Après chaque commande : schéma ; meshes bien formés (positions finies, coins dans les sommets et sans répétition, couleurs et UV par coin, ids uniques) et compilés en tampons finis ; un solide fermé le reste par extrusion, incrustation, pousser/tirer, subdivision, coupe en boucle (placée au hasard, parfois déplacée juste après ; depuis la vue sur une arête quelconque, en Point, Arête ou Face), glissement (un à trois crans puis relâché), biseau d'arêtes et de points, couteau (plans au hasard, parfois bornés, parfois sur des faces choisies ; lignes brisées de 2 à 4 traits), inverser / agrandir / réduire la sélection, transformations (avec ou sans symétrie X de la Modélisation), peinture (avec ou sans symétrie X), remplacement de couleur, UV ; boîtes de collision ajoutées et basculées ; clips (créés, clés ajoutées, déplacées, réglées, arrivées changées, retirées, pièces posées à la main à un instant montré ou non, pièces dedans et dehors, commande et crans, aperçu, retirés) ; la sélection ne nomme que ce qui existe, sans doublon ; aucune erreur JavaScript, même rapportée comme un refus. À la fin : annuler jusqu'au début, puis rétablir, retrouve chaque document à l'identique. 8 autres suites finissent par la publication : GLB relu par l'importeur des salles sans erreur, mêmes triangles, mêmes pièces mobiles (sauf celles d'un clip) et mêmes boîtes de collision (dans la boîte du modèle), mêmes clips joués (une animation par clip, de la durée de sa dernière clé), source embarquée identique, export Blender relu à l'identique. Un test vérifie qu'aucun −0 n'entre dans le document |
| `tests/mesh-editor-symmetry.test.ts` (16) | `symmetrize` (point à 4 mm replacé, point à 0,5 mm mis sur le plan, point à 5 cm laissé et compté, −X menant, mesh symétrique rendu tel quel) ; Symétriser dans l'atelier (un point retouché d'un côté réparé, une étape, refus « déjà symétrique ») ; Image (point, face, « rien de plus ») ; `mirrorImages` (face, points, arête et leurs images ; sur le plan, eux-mêmes ; rien sans image) ; extruder la face +X extrude la −X (14 faces, choix gardé à droite, déplacement suivi, deux annulations) ; arrêtée : un côté ; inset, retourner, supprimer avec l'image ; biseau d'une arête et de son image (8 faces, 4 arêtes choisies, toutes à droite), subdivision (10 points, 2 morceaux choisis) ; biseau d'un coin et de son image (3 points choisis à droite). `mirrorFollow` : le point déplacé emmène son image (X inversé, entrée intacte) ; tout tourné : rien changé ; point du plan gardé sur le plan quand un côté seul bouge ; sans image ou topologie changée : laissé tel quel. Atelier : déplacer un point (message, une étape, arrêtée : plus rien ne suit) ; gizmo (quatre pas = une étape, tourner autour du point, échelle depuis l'origine) ; pousser la face +X pousse la −X, tout tourner reste exact (« aucun point à suivre ») ; glisser une arête de cylindre : l'image glisse, une étape |
| `tests/mesh-editor-transform.test.ts` (6) | déplacer / tourner / échelle dans le monde, enfant d'un groupe tourné, faces, verrou, identité conservée |
| `tests/e2e/meshs-view-tools.spec.ts` (6) | cube, zoom, hauteur ; gizmo au glisser réel (une étape d'historique) ; outil « Pivot » en Configuration (le pivot avance, la taille ne change pas, une étape, annulée) ; faces en Modélisation ; barre contextuelle et repli à 1024 × 600 ; Isoler ; Rayons X (le rectangle prend les 8 coins du cube au lieu des seuls visibles) |
| `tests/e2e/meshs-monkey.spec.ts` (1) | robustesse : 120 actions au hasard (graine fixe) — primitives, boutons de la barre, des modes, de l'inspecteur et de l'arborescence, champs, listes, curseurs du panneau (frise d'un clip, ses clés, points de ses courbes : glissés, parfois rendus par Échap, ou réglés au clavier), clics et glissers dans la vue (Maj, Alt, bouton droit), raccourcis — sans aucune erreur JavaScript ; l'atelier refermé est rouvert. Quatre graines de 400 actions, non gardées, n'en ont trouvé aucune |
| `tests/e2e/meshs-edges.spec.ts` (10) | coupe en boucle tracée à travers les quads vus seulement (vue de face : 1 à 3 sur 4, autant de traits que de quads vus ; Rayons X : 4 ; trois boucles : trois traits par quad vu) ; couteau à angle contraint : glisser penché de 4°, Maj tenue : trait vertical (angle 270, x égaux), coupé (16 triangles), annulé ; ligne brisée : Maj + clic pose le second point à niveau (angle 0), Échap ; molette sur la boucle : 3 boucles montrées puis coupées (36 triangles), champ « Coupes » à 3, « Écart » 50 % juste après (« sur 50 % de l'arête », 36 triangles), puis « Coupes » remis à 1 (20 triangles, la coupe refaite ; « Écart » grisé) ; glisser une boucle dans la vue : boucle coupée au milieu d'un cylindre (12 arêtes choisies), glissée de 40 px (part lue, message « Glisser : 12 point(s) »), une étape, un clic choisit une arête ; couteau en ligne brisée : trois clics (ligne tracée, rien coupé), Entrée (« en 2 trait(s) sur 2 », une étape), double-clic sur le dernier point (un trait, 16 triangles), Échap (abandonnée), molette (abandonnée, « la vue a bougé »), un glisser coupe encore aussitôt ; coupe en boucle dans la vue : touche C, boucle tracée au survol à 50 % sans rien couper, clic (20 triangles), annuler, glisser (part par pas de 5 %, reprise dans le message), Échap pendant le glisser (rien coupé), rien sur le vide ; Inverser (bouton puis Ctrl + I), Tout puis Inverser, une face cliquée agrandie à 5 puis réduite à 1, « Retourner », historique inchangé ; couteau aimanté : au survol, milieu de l'arête du haut puis deux coins trouvés ; Ctrl (bouts libres, à quelques pixels dans la face) : rien coupé ; aimanté : la diagonale d'un coin à l'autre, 12 triangles, une arête ; couteau : touche K, trait tracé à la souris (ligne visible pendant le tracé), un cube vu de face coupé devant seulement (16 triangles), annuler, un trait qui finit dans la face refusé, Alt (le trait prolongé), Rayons X (4 arêtes, 20 triangles) ; biseau des points : les 8 coins d'un cube (trop large refusé, 44 triangles, annuler, sélection rendue, Ctrl + B) ; arête éclairée sous le pointeur, clic, Ctrl + Alt + clic (anneau de 12), coupe en boucle (+ 24 triangles), Position 25 % juste après (mêmes triangles, une étape), Glisser 50 % (12 points, curseur revenu à 0, une étape), dissoudre, annuler ; Tab Point → Arête → Face ; pas d'Arête en Peinture ; biseau d'une arête : trop large refusé avec la largeur permise, puis bande et bouts coupés, 4 arêtes choisies, annuler, Ctrl + B ; arrondi en 4 segments (4 faces, plus de triangles), refait par Ctrl + B |
| `tests/mesh-editor-recovery.test.ts` (7) | brouillon de secours : rien pour un document vide, une seule écriture après une suite de 30 déplacements (relue valide, position juste) ; effacé à l'enregistrement et par une annulation revenue à la révision enregistrée ; rien d'écrit si l'enregistrement précède la pause ; changer d'asset écrit d'abord le premier ; Écarter ; document vidé : brouillon gardé ; brouillon trouvé à l'ouverture effacé une fois enregistré ; écriture refusée dite une fois ; écriture immédiate (page cachée) |
| `tests/e2e/meshs-recovery.spec.ts` (1) | deux primitives, rechargement sans enregistrer : brouillon proposé (« 2 élément(s) »), Reprendre (mêmes triangles, « r1 • »), Ctrl+S puis rechargement : rien de proposé ; nouvelle modification, rechargement, Écarter, rechargement : rien ; 10 brouillons plus anciens (dont un abîmé) : l'écriture suivante n'en garde que 8, les plus récents ; aucune erreur JavaScript |
| `tests/mesh-boolean.test.ts` (8), `tests/mesh-editor-boolean.test.ts` (5) | booléens (§ 7.3 septies) : volumes exacts, trou, faces au même plan, 40 cas au hasard fermés, convexe de 1 920 faces, refus ; atelier : une étape, outil gardé ou retiré, résultat ouvert refusé |
| `tests/mesh-editor-hide.test.ts` (4), `tests/e2e/meshs-hide.spec.ts` (1) | Cacher (§ 5.4 bis) : rien d'écrit, « Tout » / « Inverser » / « Lié » sans les faces cachées, Tout montrer ; navigateur : face de droite cachée par Maj + H (12 triangles gardés), plus choisie au clic, « Tout » = 5 faces, « Tout montrer (1) » puis 6 |
| `tests/mesh-decimate.test.ts` (6) | Simplifier (§ 7.3 octies) : icosphère à moitié, fermée, sans nouveau point ; cube intact ; sol à plat (aire, coins) ; faces protégées identiques ; contour de couleur gardé ; couleurs de coin, UV comptées ; 30 formes au hasard fermées ; atelier : une étape, « Rien à simplifier », réglages bornés |
| `tests/e2e/meshs-simplify.spec.ts` (1) | icosphère de 80 triangles, Optimisation, 50 % et écart 8 % : « Simplifier : 80 → », entre 40 et 79 triangles, annulé (80) ; écart 0,2 % : « Rien à simplifier », 80 |
| `tests/e2e/meshs-boolean.spec.ts` (1) | boîte et cylindre décalé (champ X), la boîte choisie en dernier avec Maj : « Différence » (un élément, plus de triangles, « retiré »), annulée (deux éléments, triangles d'avant) ; « Garder l'outil » puis « Intersection » (« gardé », deux éléments) ; pas de booléen avec un seul élément |
| `tests/e2e/meshs-symmetry.spec.ts` (1) | Symétrie X en Modélisation : face droite d'un cube choisie (vue de droite, centre lu), déplacée de 10 cm par l'inspecteur : +10 cm de largeur sans la symétrie, +20 cm avec (« 4 point(s) suivi(s) »), une étape annulée ; touche E : les deux faces extrudées (28 triangles, +10 cm, « image comprise »), annulée ; « Image » (2 faces choisies), « Symétriser » (« déjà symétrique ») |
| `tests/e2e/meshs-paint.spec.ts` (5) | Palette fixée du niveau (v52, § 7.5 bis) ; Symétrie X : face droite peinte (vue de droite), pipette sur la face gauche (vue de gauche) : couleur d'avant sans la symétrie, la nouvelle avec ; Remplacer : cube hors palette, une face choisie, pastille du niveau, 6 faces en une étape, plus rien hors palette ; rayon : un clic peint 1 face, puis les 6 d'un cube de 40 cm avec 1 m (saisie de 5 ramenée à 1), annulé en une étape ; pinceau en main en Peinture, pastilles du niveau et signaux (avertissement), Élément en un clic, 6 faces hors palette ramenées puis annulées, palette seulement, trait de pinceau, pipette (I) puis retour au pinceau |
| `tests/mesh-asset-parts.test.ts` (13) | crans : lecture de ce que tape l'auteur, publiés dans le manifeste, suivis par `partTarget`, réglés et retirés dans l'atelier ; pivot sans déplacement (élément, groupe) ; pivot au gizmo sur un élément tourné et étiré (le pivot suit le vecteur du monde, les sommets ne bougent pas, une étape, refus) ; pièce liée à son nœud, doublons et glissement > 10 m refusés ; pose autour de la charnière ; compilation `PIVOT_` imbriquée et manifeste ; parité avec `ModelRig` ; commandes de l'atelier (rendre mobile, régler, refus du schéma, pivot, essayer hors historique, retirer, annuler), pivot sur la sélection, pas plus de pièces que la limite ; appels de dessin publiés |
| `tests/mesh-asset-colliders.test.ts` (8) | boîte ni dessinée, ni comptée, ni dans la boîte du modèle (une boîte qui dépasse est signalée) ; fractions publiées et relues par l'importeur ; une table publiée et posée : R-01 passe dessous, bute sur un pied, et pas sous la même table sans boîtes ; non publiées sur un objet non solide ou d'un autre rôle ; règles d'édition (groupe, pièce mobile, fusion, 12 au plus, retour au visible) ; origine sous ce qui est dessiné ; aller-retour Blender par `COL_` ; commandes de l'atelier et annulation |
| `tests/mesh-asset-clips.test.ts` (13) | poser à la main (hors clip : essayé seulement ; refus sans instant montré ; sur une clé, un glisser = une étape, la vue suit ; entre deux clés, une clé ajoutée avec la pose montrée ; au-delà de la fin, le clip s'allonge ; « Essayer » et la sortie de Configuration oublient l'instant ; limite de 16 clés) ; arrivées : douce (8 morceaux de smoothstep, valeurs exactes aux morceaux et entre eux), sèche (tenue jusqu'à 10 ms avant, la moitié de l'écart si plus proche), régulière ; migration v5 → v6 à l'identique ; migration v4 → v5 ; export pour Blender (animation sur les nœuds des pièces, aux poses de l'atelier, malgré deux éléments du même nom ; retour à l'identique) ; dix règles du schéma (pièce absente, deux clips, deux fois, départ à 0 s, ordre, une part par pièce, nom pris, une seule clé, 31 s, part > 1) ; parts linéaires et tenues ; pièce retirée de son clip, clip vide retiré ; publication (animation par clip, clip au manifeste, pièces retirées, crans suivis par `clipTarget`, durée) ; parité avec `ModelRig` à 7 instants, dont 108° et 202,5° ; 25 clips tirés au hasard ; commandes de l'atelier (créer avec une arrivée douce, clé au milieu qui arrive comme le tronçon coupé, arrivée sèche gardée quand la clé change, régulière écrite par l'absence, rien sur la première clé, une valeur remise à l'identique n'ajoute pas d'étape, glisser = une étape, instants bornés, aperçu hors historique, pièces dedans/dehors, refus, crans, tout annulé avec un document valide à chaque pas) ; un clip en boucle publié depuis l'atelier joué par le rig |
| `tests/e2e/meshs-colliders.spec.ts` (1) | boîte autour du cube en Configuration (choisie, 12 triangles inchangés, « collision » dans l'arborescence), case de l'élément décochée puis annulée, rôle Interrupteur : boîtes signalées inutilisées, publication avec une boîte |
| `tests/e2e/meshs-parts.spec.ts` (8) | courbes d'un clip : une courbe, deux points (0 et 100 %) ; le point de 1 s glissé de 40 % vers le bas (pièce posée pendant le glisser, 0,6 écrit, « 60 % de sa course », une étape, focus gardé) ; Échap pendant un second glisser (rien changé) ; ↑ à 65 %, ← à la première clé (0 s montré), ↓ refusé à 0 % ; deux Ctrl + Z depuis le point, retour à 100 % ; frise au clavier : flèches et Maj sur la frise (0,2 puis 0,45 s), Fin, Début, rien écrit ; Entrée à 0,5 s (troisième clé) ; dernière clé déplacée de +0,05 puis −0,01 s (focus gardé, « 1,04 s » annoncé), montrée par Entrée, retirée par Suppr (focus sur la clé d'avant, 12 triangles gardés) ; première clé immobile ; Tab passe à la clé suivante ; Ctrl + Z ; poser à la main : pièce hors clip glissée de 45 px (moitié d'un quart de tour, « Essayer » à 0,5, historique inchangé) ; dans un clip, clé de 1 s montrée puis glissée à 0,5 (« Poser une pièce ») ; à 0,25 s sur la frise, une troisième clé ; annuler ; frise d'un clip : deux losanges sur 1,25 s, le premier fixe ; la seconde clé glissée de 0,2 s (1,2 s, une étape) ; la première ne bouge pas ; un clic à 40 % montre 0,6 s (tête visible, pièce posée, historique inchangé) ; double-clic après la fin : troisième clé à 1,35 s ; annuler deux fois ; clip de deux pièces : créé, troisième clé, part réglée au curseur, instant tapé (2,5 s), arrivées (douce pour une clé neuve, aucune sur la première, la dernière rendue sèche, une étape), Essayer et Jouer (en cours, puis à la fin ; historique inchangé), commandé par une valeur à trois crans, publié (« 1 clip(s) », aucune pièce seule), posé dans la salle, rig au départ du clip ; « Ouvrir » en 1,5 s (en cours, puis 1 ; historique inchangé ; 12 images dessinées en rendu logiciel, plafond 48), « Fermer » ; crans tapés avec virgule décimale, un bouton par cran essayé dans la vue, saisie illisible refusée sans rien changer ; rendre une porte mobile, pivot à gauche, course 120°, Essayer (vue posée, historique inchangé, pose effacée hors Configuration), publication (2 appels, pièce nommée), posée dans la salle, piste « Pièce articulée » d'Animer avec la pièce du modèle, rig au repos en jeu |
| `tests/e2e/meshs-atelier.spec.ts` (5) | parcours complet ; disposition en 1024×600, 1280×720, 1366×768, 1920×1080 (captures jointes au rapport) |
| `tests/e2e/studio-header.spec.ts` | en-tête sur une ligne avec cinq ateliers |
| `tests/architecture.test.ts` | couches et règle Player / éditeur |
| `npm run bench:meshs` | § 19 |

## 23. Limites connues

- Couteau : trait droit ou ligne brisée de points posés à l'écran (abandonnée si la vue bouge) ; aimant sur les sommets, les milieux et tout point d'une arête, à l'écran (pas sur une face, ni à une distance donnée en mètres) ; angle contraint par pas de 15° à l'écran (pas dans l'espace du mesh) ; une coupe ne finit jamais au milieu d'une face.
- Arêtes : biseau arrondi en arc quadratique (pas de réglage du profil) ; glissement d'arête par un curseur ou en glissant une arête choisie dans la vue (direction lue au début du geste) ; la coupe en boucle se place au glisser le long d'une arête ou par un pourcentage, jusqu'à 16 boucles en un geste (molette), régulièrement espacées sur une part réglable de l'arête (« Écart »), pas d'espacement libre boucle par boucle ; la boucle s'arrête aux pôles (sommets qui ne joignent pas quatre quads), comme dans les modeleurs usuels.
- Symétrie de la Modélisation : un plan à la fois, X, Y ou Z = 0 de l'élément (§ 7.3 sexies), pas d'un élément à l'autre, pas de plan décalé ni de plusieurs plans ensemble ; la coupe en boucle (aperçu compris), « Relier » et le couteau (aperçu de l'image compris) sont reproduits de l'autre côté (§ 7.3 quinquies) ; un élément sans image (mesh déjà dissymétrique) est fait d'un seul côté, sans avertissement autre que le compte du message.
- Échelle au gizmo d'un élément tourné d'un angle quelconque : le facteur va à l'axe propre le plus proche de l'axe du monde (exact aux quarts de tour, le cas courant).
- Paramètres d'une primitive choisis **avant** l'ajout ; ensuite le mesh est éditable mais n'est plus paramétrique.
- Une référence verrouillée sur une révision lit la révision gardée si elle correspond, sinon la courante (une seule révision précédente est conservée).
- Publier un asset modifié crée un nouveau modèle (identifiant = empreinte) : les salles gardent l'ancien jusqu'à ce qu'on remplace l'objet ; les modèles publiés comptent dans la limite de 32 modèles du navigateur.
- L'historique n'est pas persistant (il vit le temps de la session de l'atelier) ; le travail non enregistré l'est, par le brouillon de secours (§ 15 bis), sans son historique.
- Textures des GLB importés et ancres : non implémentées (lots M08, M10). Boîtes de collision : décor fixe seulement, alignées sur les axes (règle du moteur).
- Pièces mobiles : arrivées des clés de clips au choix entre trois (douce, régulière, sèche), pas de courbe libre ; une animation retouchée dans Blender n'est pas relue (la source embarquée fait foi) ; le pivot se déplace au gizmo en translation seulement (l'orientation de l'axe d'une pièce est celle de l'élément : la tourner, c'est tourner l'élément en Assemblage).
- Palette du niveau : lue à l'ouverture de l'atelier (une salle modifiée pendant que l'atelier est ouvert ne la change qu'à la réouverture) ; pas de dégradé (il sortirait des couleurs du niveau).
- Booléens : arbre BSP sans arithmétique exacte. Un contact par une arête seule (formes tangentes), ou des faces gauches avec des points presque confondus, donnent un résultat non fermé : il est refusé, et il faut décaler un peu l'outil. Le coût croît avec le carré du nombre de faces d'un solide convexe : 0,5 s pour une union de 2 × 1 920 faces sous Node, non mesuré sur un vieux PC. Pas d'aperçu avant de valider (l'annulation y supplée), et pas de booléen sur une sélection de faces.
- Simplifier : sommets gardés à leur place (pas de position optimale, donc un peu moins de réduction qu'un placement libre) ; les sommets des contours de couleur ne bougent pas du tout, si bien qu'un mesh très peint se réduit peu ; pas de niveaux de détail publiés (LOD) ; les UV des faces touchées sont à refaire.
- Mesures sur matériel réel absentes.

## 24. Guide d'utilisation

1. Studio › **Éditer** › atelier **Meshs**. La salle reste telle quelle derrière.
2. Bibliothèque › **Primitives** › « Cube » : régler largeur, hauteur, profondeur › **Ajouter**. (Ou **Kit AGI-R**, **Modèles importés** pour partir d'un objet existant.)
3. **Assemblage** : placer (glisser au sol, champs numériques), dupliquer (Ctrl+D) ou copier lié (Alt+D), grouper (Ctrl+G), aligner, répéter.
4. **Modélisation** : cliquer une face (Tab pour les sommets), **E** extruder, **I** inset, glisser une face choisie pour la pousser ; Suppr, Boucher, Souder, Miroir.
5. **Apparence** : choisir une teinte (palette ou couleur), **P** peindre la sélection ; matériaux dans l'inspecteur (lumineux pour un voyant).
6. **Image ou texte** sur une zone : elle est dépliée toute seule. Pour l'ajuster : Apparence › « UV (option) » (docs/181).
7. **Optimisation** : vérifier « Fermé : oui », zéro bord ouvert, le budget de la famille ; **Nettoyer** si besoin ; **protéger** les faces d'indice.
8. **Mouvement**, pour un objet articulé : choisir l'élément qui bouge › **Tourne** ou **Glisse**, **Pivot** › côté (Gauche pour une charnière) › **Placer**, régler axe et course ; **Essayer** au curseur. **Collisions** : boîtes que le robot heurte, rôle en jeu (décor, objet à saisir, interrupteur, porte, coulisse, levier, manivelle), solide, axe.
9. **Enregistrer** (Ctrl+S) : une révision dans « Mes créations ». **Publier** : le modèle apparaît dans le catalogue › « Mes modèles ».
10. **Fermer** : retour à Construire ; poser le modèle depuis le catalogue. **Exporter GLB** pour le reprendre dans Blender ; **Importer GLB** pour le rapporter.
