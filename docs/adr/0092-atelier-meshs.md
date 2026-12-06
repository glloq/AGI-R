# ADR 0092 — Atelier « Meshs » : géométrie éditable, assets publiés comme modèles importés, renderer prêté

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel) pour les lots M01–M05 et M11 ; M06, M07, M09, M10 partiels ; M08 non commencé. Non qualifié sur matériel. Détail : [docs/49](../49-atelier-meshs.md).

## Contexte

Les objets d'une salle viennent du kit procédural ou de GLB importés depuis Blender (docs/37). Créer ou retoucher un objet impose de quitter le Studio. La demande : un atelier du Studio qui produise des assets low-poly — primitives, assemblage, modélisation, peinture, UV, optimisation, configuration — et les rende réutilisables dans les salles et le Player. Les contraintes du dépôt s'appliquent : anciens PC d'abord, 20 FPS normal et 30 FPS au plus partout, un seul runtime partagé, three.js direct, aucune dépendance lourde, données versionnées et validées, aucun indice retiré par une optimisation.

## Décision

1. **Une page du Studio**, comme Animer, Automatiser et Terminaux : bouton « Meshs » dans le groupe des ateliers, module `apps/mesh-editor/` chargé à la demande, un seul atelier ouvert, mis de côté pendant « Tester ».
2. **Géométrie éditable dans une couche pure `src/geometry/`**, sans dépendance : polygones indexés à identifiants de face stables, triangulation déterministe (diagonale la plus courte, *ear clipping*), opérations immuables, compilation par matériau, diagnostics. La couche est permise à `content`, `rendering` et `apps` (`import-graph.mjs`).
3. **Un document d'asset séparé de la salle** : `agi-r-mesh-asset` v1 (`content/mesh-asset.ts`, zod, migration explicite), avec nœuds, groupes, copies liées, références à d'autres assets (cycles refusés), matériaux, configuration, faces protégées, révisions. Stocké dans IndexedDB `agi-r-assets` v4, magasin `mesh-assets` (v5 ajoute les brouillons de secours, ADR 0101).
4. **Publier = produire un modèle importé.** L'asset est compilé en GLB, un appel de dessin par matériau. Le GLB passe par `analyseModel`, le contrôle de tout modèle importé, puis il est stocké dans `models`. Les salles, les paquets, le catalogue et le Player n'ont aucun chemin nouveau. La salle ne référence jamais le document éditable.
5. **La source voyage avec le modèle** : le document complet est écrit dans les *extras* du nœud racine (`agirMeshAsset`, à côté du manifeste `agirModel`). La réouverture est exacte, l'export pour Blender est sans perte, et un paquet de salle reste autonome sans changer de format.
6. **Le renderer de la salle est prêté**, jamais doublé : `session.edit.lend()` suspend la boucle de la session et donne son renderer et son canvas. L'atelier y dessine à la demande : 20 FPS au repos, 30 FPS pendant un geste, aucune image sans changement. `release()` rend la salle intacte.
7. **Commandes pures et historique générique** (`core/history.ts`) : documents immuables à partage structurel, coalescence par clé de geste, limite de pas et budget mémoire estimé, recalé sur le tas mesuré.
8. **Le Player n'atteint jamais le code d'édition**, ni par import statique ni par import dynamique : c'est une règle de `import-graph.mjs --check`, exécutée par les tests.
9. **Ce qui n'est pas fait est affiché comme tel** (Textures « lot M08 », rôle articulé publié en décor fixe) et listé dans la matrice de docs/49 § 21.

## Options écartées

- **Second `WebGLRenderer` / second canvas** pour la vue de l'atelier : double mémoire GPU et risque de perte de contexte sur les vieux PC ; le renderer partagé existe déjà (`renderer-pool.ts`).
- **Éditer des `BufferGeometry`** directement : pas d'identité de face, triangulation figée, impossible de garder des protections ou des couleurs par face à travers les opérations.
- **Bibliothèque de géométrie externe** (half-edge, CSG) : poids et API pour des besoins couverts en ~1 600 lignes testées ; les booléens (seul vrai besoin non couvert) sont reportés.
- **Nouveau type d'entité « asset » dans les salles** : nouveau chemin moteur, migration des salles, code d'édition proche du Player ; le modèle importé couvre déjà rôle, collisions, catalogue et paquets.
- **Mettre à jour le modèle publié en place** (même identifiant) : l'identifiant des modèles est l'empreinte des octets (docs/37) ; le changer casserait cette règle et les paquets ; une nouvelle publication crée un nouveau modèle, les salles gardent l'ancien.
- **Historique persistant dans IndexedDB** : coût d'écriture à chaque geste pour un besoin non démontré ; les révisions enregistrées et la version précédente couvrent la reprise.

## Conséquences

- Fichiers modifiés hors de l'atelier : `session.ts` (+36 lignes, prêt), `asset-db.ts` (v4, magasin ajouté), `studio-shell.ts`, `lab-editing.ts`, `lab.ts` (câblage), `sandbox-editor.ts` (garde des raccourcis), `icons.ts`, `style.css` (titre de l'en-tête raccourci sous 1 100 px pour garder une ligne avec cinq ateliers), `import-graph.mjs`. Aucune migration de salle ; format des paquets inchangé.
- Taille du build : `play` inchangé ; `session` +0,36 kB, `lab-editing` +0,81 kB, `lab` +0,51 kB ; l'atelier (`mesh-editor` 95,88 kB, 32,58 kB gzip, plus 32 kB de modules partagés et 7,2 kB de CSS) n'est chargé qu'à son ouverture.
- Mesures (Node, docs/49 § 19) : compilation d'un asset de 132 à 560 triangles en 2,4 à 3,0 ms, réouverture 0,7 à 1,3 ms, commande d'édition 1,9 ms sur 512 faces. Non qualifié sur matériel.
- Prochain ADR libre : 0093 (puis 0094).
