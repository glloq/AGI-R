# 37 — Modèles importés de Blender (lots P3a à P3d)

Date : 2026-12-02. Contrats en vigueur que ce document précise sans les remplacer : [05 Pipeline Blender](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/05-blender.md), [03 Performance](03-performance.md), [10 Mécanismes](10-mecanismes.md), [35 Signaux en crans et nombres](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/35-signaux-crans-et-nombres.md). Décision : [ADR 0044](adr/0044-modeles-importes.md).

Un auteur fabrique un objet dans Blender, l’importe dans AGI-R Lab et le pose dans ses salles comme un élément du catalogue. Le modèle ne change **que ce qui est dessiné** : la collision, l’interaction et les signaux restent dans le JSON de la salle. Un modèle absent, refusé ou en cours de chargement laisse la salle jouable, dessinée avec le kit.

## 1. Où y accéder

| Action | Où |
|---|---|
| Importer un GLB | Catalogue › **Textures et modèles importés…** (fenêtre Ressources) › « Modèles importés (Blender) » › **Importer un modèle 3D…** |
| Poser un modèle | Catalogue › famille **Mes modèles** (glisser dans la vue, ou cliquer) |
| Régler, remplacer, revenir en arrière, exporter pour Blender, retirer | Ressources › Modèles importés : boutons de la ligne du modèle |
| Relier ses entrées | Inspecteur › Fonctionnement › Connexions (entrées « in » oui/non et « value » nombre d’un modèle articulé) |
| Partager une salle avec ses modèles | Exporter › « Exporter le niveau » (un seul fichier `.agir` binaire avec ses modèles, ADR 0100 ; anciens paquets JSON v2 toujours lus ; les modèles fournis avec le jeu n’y sont pas copiés) |
| Préparer dans Blender | Addon `tools/blender/agir_addon.py` (panneau « AGI-R » de la barre latérale N) |

## 2. Contrat du fichier

- GLB 2.0 autonome (aucune URI externe), 25 Mio au plus. 1 unité = 1 m, axe Y vers le haut après l’export glTF de Blender (ne pas réappliquer la conversion).
- Budgets (`MODEL_LIMITS`, `src/content/model-manifest.ts`) : 8 000 triangles, 24 maillages ou matériaux (appels de rendu), textures de 2 048 px, 64 os, 8 clips de 30 s au plus, 24 pièces mobiles (8 avant CLERK-3), 12 boîtes de collision, côtés de 1 cm à 10 m. Au plus 32 modèles dans le navigateur.
- Conventions de noms, ou propriétés personnalisées (extras glTF) `agirRole` qui priment :

| Nom ou `agirRole` | Effet |
|---|---|
| (aucun préfixe) / `mesh` | Géométrie dessinée |
| `COL_…` / `collider` | Boîte de collision (fraction de la boîte du modèle), retirée du visuel. Pour un décor fixe seulement (règle du moteur) |
| `PIVOT_…` / `pivot` | Pièce qui tourne autour de l’**origine** du nœud (placer l’origine sur la charnière). `agirAxis` (x, y, z, axes glTF) et `agirTravel` (degrés) facultatifs |
| `SLIDE_…` / `slide` | Pièce qui glisse le long d’un axe local. `agirTravel` en mètres |
| `INT_`, `SOCKET_`, `ANCHOR_`, `LOD1_…` | Non pris en charge : signalés et laissés de côté (jamais dessinés par erreur) |

## 3. Les trois niveaux

**Objet simple (P3a).** L’**usage** choisi dans l’importateur donne un mécanisme du moteur dont le modèle entier est le visuel :

| Usage | Entité créée |
|---|---|
| Décor fixe | Sans mécanisme, solide au choix, `colliders` issus des `COL_` |
| Objet à saisir | `item` (jamais solide) |
| Interrupteur | `switch` : le modèle s’illumine quand il est actif (indice garanti dans tous les profils) |
| Porte qui monte | `door`, course = 95 % de sa hauteur |
| Coulisse | `slider`, course = sa largeur, 50 % par cran |
| Levier, manivelle | `lever` (3 crans), `crank` (8 crans), autour du centre de la boîte |

**Objet articulé (P3b).** Usage « Modèle articulé » : mécanisme `articulated` (schéma v19) à deux entrées, **`in`** (oui/non) et **`value`** (nombre). Chaque pièce mobile déclare son mouvement (tourne ou glisse), son axe local, sa course, son entrée et sa durée :
- entrée `in` : la pièce va à sa course complète tant que l’entrée est active, en `seconds` ;
- entrée `value` : le cran reçu donne une part de la course (`positions`, 0 % puis 100 % par cran par défaut ; une coulisse reste entre ses deux bouts, une rotation peut faire des tours).

**Mouvements complexes (P3c).** Chaque clip du GLB (action Blender) se lit selon l’une de ces règles :
- `in` : joue en avant tant que l’entrée est active, revient sinon, à sa vitesse ;
- `value` : va à la part du clip que donne le cran reçu ;
- `loop` : boucle tant que l’entrée est active et s’arrête où il est.

## 4. Règles d’exécution

- **Simulation ≠ rendu.** Le mécanisme `articulated` n’a aucun effet logique : sa collision reste la boîte de l’entité, le monde ne lit jamais la pose. Les pièces et clips ne dépendent que des entrées et du **temps de simulation** (`world.seconds`) : un rejeu dessine les mêmes poses (au rendu près pour la phase d’une boucle).
- **Pas de rendu en plus.** Une pièce en mouvement demande la trame suivante au rythme normal (20 FPS, plafond 30) ; au repos, rien n’est redessiné. L’aperçu de l’importateur dessine une trame par changement.
- **Priorité des visuels** : GLB de salle (par `agirId`) > modèle importé > pack de kit > kit procédural. Un marquage est toujours dessiné par le moteur.
- **Indices.** Un modèle utilisé comme interrupteur reçoit le terme émissif des indicateurs (`agirIndicator` ou tous ses maillages), comme un GLB de salle.
- Le modèle est ajusté à la boîte de l’entité (échelle par axe, centre sur le centre, quarts de tour et bascule). Redimensionner l’objet garde ses proportions seulement si l’auteur les garde.

## 5. L’importateur

Le modal présente à gauche :
- l’aperçu (glisser pour tourner, molette pour le zoom), avec la boîte verte que le modèle remplira ;
- les budgets mesurés et les erreurs, qui bloquent l’enregistrement ;
- les avertissements et l’arbre des nœuds avec leur rôle détecté.

À droite :
- le nom, l’usage, la collision et l’axe (levier, manivelle) ;
- les pièces mobiles, chacune avec ses réglages et un **curseur d’essai**, et « Ajouter une pièce » pour tout nœud visible ;
- les clips, avec leur mode de lecture et un curseur d’essai.

« Ajouter au catalogue » enregistre les octets d’origine, le manifeste validé (`modelManifestSchema`) et une vignette de 96 px dans IndexedDB (`agi-r-assets` v3, magasin `models`). L’identifiant est `mdl-` suivi des 16 premiers chiffres hexadécimaux du SHA-256 du premier import.

## 6. Aller-retour avec Blender

« Exporter GLB » réécrit seulement le bloc JSON du GLB (`content/glb-json.ts`), le bloc binaire est copié tel quel :
- le premier nœud racine porte tout le manifeste (`agirModel`, chaîne JSON) ;
- chaque pièce porte `agirPart` (identifiant stable), `agirRole`, `agirAxis` et `agirTravel`.

Blender les garde comme propriétés personnalisées. Il faut les réexporter avec « Propriétés personnalisées » cochées ; l’addon le fait. Un GLB qui revient avec ses réglages les retrouve, même importé comme nouveau modèle.

## 7. Réimport non destructif (P3d)

« Remplacer… » lit la nouvelle version et montre ce qui change par rapport à la version enregistrée (`content/model-diff.ts`, pur et testé) :
- **pièces** retrouvées par leur `agirPart`, puis par leur nom. Une pièce renommée dans Blender est suivie ; une nouvelle `PIVOT_`/`SLIDE_` est ajoutée ;
- **clips** retrouvés par leur nom ;
- **taille** : l’écart est affiché. Les objets posés gardent leur boîte et leur collision, et leur visuel s’y ajuste ;
- **références cassées** (pièce ou clip introuvable) : **le remplacement est bloqué** jusqu’à ce que chacune suive un autre nœud ou clip, ou soit retirée.

Les salles, liaisons, identifiants, réglages des objets posés et réglages de l’auteur (usage, axes, courses, entrées) ne changent jamais. Une version précédente est gardée : « Version précédente » la remet (un niveau d’annulation, la version remplacée est abandonnée).

## 8. Addon Blender

`tools/blender/agir_addon.py` (Blender 4.2 et plus ; vérifié avec le module `bpy` 5.3). Il ajoute le panneau « AGI-R » à la barre latérale de la vue 3D :
- **rôle de l’objet actif** : il écrit le préfixe et les propriétés, plus l’axe et la course pour un pivot ou une glissière ;
- **« Vérifier pour AGI-R »** : mêmes budgets que l’importateur, signale les nœuds laissés de côté ;
- **« Exporter pour AGI-R »** : vérifie, puis exporte en GLB avec les propriétés et les animations, et refuse un modèle hors budget.

L’addon n’est qu’une aide : le jeu revalide tout à l’import et n’exécute rien du fichier.

## 9. Vérification

- `tests/imported-models.test.ts` : manifeste et budgets, rôles des nœuds, lissage, bloc JSON du GLB, analyse des fixtures Blender `tests/fixtures/models/{borne,coffre}.glb` (générées par `tools/blender/make_model_fixtures.py`), rig déterministe, ajustement à la boîte, chaque usage → entité valide, schéma v19, export avec extras relu, diff et fusion, chargement avec modèles absents ou refusés. Avec `AGI_R_BLENDER` : addon dans Blender réel, et aller-retour d’un modèle réglé dont la charnière est renommée.
- `tests/room-bundle.test.ts` : paquet v2.
- `tests/e2e/imported-models.spec.ts` :
  - P3a : import, catalogue, pose, inspecteur, jeu, export pour Blender, fichier refusé ;
  - P3b/P3c : coffre piloté par un interrupteur en jeu, couvercle et clip en boucle ;
  - P3d : remplacement avec références cassées résolues, objet posé inchangé, retour à la version précédente.

### Modèles fournis avec le jeu (ADR 0065)

Des GLB du dépôt (`public/`) sont déclarés dans `src/content/bundled-models.ts` avec leur manifeste ; ils se chargent comme les modèles de l’auteur et se posent par leurs prefabs (« Mes modèles » ne liste que ceux de l’auteur). Premier : le bras robotique (`mdl-0791f799eb73d81c`, six articulations, quatre poses choisies par un nombre), dans le prefab `robot-arm-cell` et la scène du Lab « Cellule robotisée ».

Un maillage à plusieurs matériaux arrive en un groupe de primitives `<nœud>_<n>` : l’importeur les compte comme la géométrie du nœud, pas comme des pièces mobiles.

## 10. Limites

- Pas de proxy de collision qui suit une pièce mobile, et pas de boîtes `COL_` sur un objet à mécanisme : c’est une règle du moteur (AABB, pas d’OBB).
- `INT_`, `SOCKET_`, `ANCHOR_` et les LOD ne sont pas pris en charge : on relie un interrupteur ou un socle du jeu.
- La couleur de l’inspecteur ne teinte pas un modèle importé ; ses matériaux se retouchent dans Blender.
- Les matériaux procéduraux de Blender ne passent pas : il faut faire un bake des textures.
- Un seul niveau d’annulation par modèle.
- Pas de mesure sur matériel ancien.
