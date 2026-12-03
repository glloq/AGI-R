# 06 — Audit géométrie et visibilité (§ 7 et § 8)

État au 2026-12-02, branche `claude/eloquent-shannon-py7f6e`. Audit en lecture seule : aucun code modifié.
Les numéros de ligne sont ceux du commit `1a1eee9`.

Sources lues : `src/rendering/kit/{mesher,scene,assets,build,pack}.ts`, `src/rendering/imported-model.ts`,
`src/rendering/contact-shadows.ts`, `src/rendering/surfaces/{geometry,patches}.ts`, `src/content/asset-kit.ts`,
`src/content/model-manifest.ts`, `docs/05-blender.md`, `docs/21-assets-a-prevoir.md`,
`git diff origin/main...origin/lowpoly-mesh-review -- src tests`.

## 0. Méthode et limites des chiffres

| Chiffre | Origine | Statut |
|---|---|---|
| Triangles, sommets, lots, tailles de tampons par scène | Script jetable (Vitest, Node 22) qui rejoue `buildKitAsset`, `surfacePatches` et les clés de `buildStatic` sur les 71 scènes du Lab et les 7 salles de campagne | **Compté sur la géométrie réelle, sans GPU** |
| Appels de rendu du `showcase` : 78 ; triangles : 5 210 | `docs/32` (mesure navigateur existante) | Mesuré, logiciel |
| Appels « dynamiques » par scène | Estimation : 1 appel par maillage créé par `KitLibrary.instantiate` | Estimé, borne haute (ne compte ni le culling ni les objets cachés) |
| Temps GPU, coût du vertex shader, gain réel d'un index | — | **NON MESURÉ** |
| Qualification sur ancien PC | — | **NON MESURÉ** (aucun banc matériel) |

Les tailles de tampons supposent 36 octets par sommet (position, normale, couleur en `Float32`), 44 avec UV.

## 1. Chaîne actuelle

| Étape | Où | Ce qui est fait |
|---|---|---|
| Primitives | `src/rendering/kit/mesher.ts:32` | Hexaèdres, prismes, quads, disques. Triangles **non indexés**, normales plates, couleur par sommet (`mesher.ts:51-55`). |
| Budget par asset | `src/rendering/kit/build.ts:6` | 600 triangles au plus, erreur sinon (`build.ts:13`). |
| Tri statique / dynamique | `src/rendering/kit/scene.ts:24` | Statique = ni mécanisme, ni saisissable, ni angle libre. Tout le reste est dessiné seul. |
| Fusion statique | `src/rendering/kit/scene.ts:289` | Un lot par clé `genre \| rôle d'ombre \| matériau` (`scene.ts:299`, `304`, `314`). |
| Cache des géométries dynamiques | `src/rendering/kit/scene.ts:185` | Clé asset × taille × couleur × axe × pente × indice × quart de tour × bascule. |
| Matériaux | `src/rendering/kit/scene.ts:114-136` | Un matériau par finition (4), un par couleur d'état, un par surface. |
| Ombres de contact | `src/rendering/contact-shadows.ts:179` | Tous les patchs fixes en **un** maillage indexé, un appel. |
| Modèles importés | `src/rendering/imported-model.ts:386` | `clone(true)` par entité : géométries et matériaux partagés, un appel par maillage et par instance. |
| Pack de kit (Blender) | `src/rendering/kit/pack.ts:73` | Même principe : clone par entité, jamais fusionné. |
| Robot | `src/rendering/robot-lowpoly.ts:219`, `src/rendering/robot-visual.ts:95` | Seul usage d'`InstancedMesh` (patins de chenille). |

## 2. Mesures de géométrie (comptage, sans GPU)

### 2.1 Kit procédural

| Indicateur | Valeur |
|---|---|
| Assets du kit | 106 |
| Triangles, tailles de référence, total | 11 944 |
| Moyenne / médiane par asset | 113 / 96 |
| Maximum | `ai-console` 512 (budget 600) |
| Suivants | `bookcase` 384, `lift-platform` 360, `vending-machine` 312, `storage-rack` 300 |
| Assets > 300 / > 150 / < 50 triangles | 4 / 22 / 13 |
| Sommets uniques / sommets émis (position + normale + couleur) | 0,635 |

### 2.2 Scènes les plus lourdes

`Lots` = maillages fusionnés. `Dyn.` = entités dessinées seules. Tampons en Ko (non indexé → indexé 16 bits).

| Scène | Entités | Statiques | Lots | Tri. statiques | Dyn. | Appels dyn. (est.) | Tri. dyn. | Tampons statiques | Tampons dyn. |
|---|---|---|---|---|---|---|---|---|---|
| `showcase` | 87 | 34 | 11 | 1 576 | 53 | 70 | 3 766 | 169 → 121 | 333 → 234 |
| `logique` | 66 | 31 | 3 | 372 | 35 | 58 | 3 466 | 48 → 34 | 163 → 124 |
| `separateur-prisme` | 59 | 26 | 6 | 564 | 33 | 49 | 2 758 | 65 → 47 | 152 → 112 |
| `portes` | 58 | 32 | 4 | 384 | 26 | 41 | 2 410 | 49 → 35 | 122 → 93 |
| `kit` | 57 | 34 | 8 | 3 432 | 23 | 36 | 2 336 | 363 → 249 | 246 → 166 |
| `optique` | 53 | 12 | 3 | 144 | 41 | 60 | 2 850 | 19 → 13 | 287 → 196 |
| `demo` | 44 | 29 | 10 | 2 036 | 15 | 22 | 684 | 219 → 152 | 72 → 50 |
| `hauteurs` | 44 | 27 | 7 | 1 260 | 17 | 28 | 2 090 | 135 → 98 | 191 → 131 |
| `camp:vault` | 30 | 21 | 6 | 1 944 | 9 | 13 | 948 | 206 → 137 | 100 → 70 |
| `camp:relay-hall` | 32 | 23 | 5 | 1 796 | 9 | 13 | 948 | 191 → 131 | 90 → 64 |

Lecture :

- Aucune scène livrée ne dépasse **5 800 triangles** de décor et de mécanismes. Le budget le plus serré est 30 000.
- La géométrie d'une salle pèse **0,1 à 0,6 Mo** de tampons. Les textures du `showcase` sont estimées à 24 Mo (`docs/32`).
- La fusion statique fonctionne : 34 statiques → 11 lots (`showcase`), 32 → 4 (`portes`).
- **Les appels viennent des entités dynamiques** : environ 70 des 78 appels mesurés du `showcase`.
- Le plafond du schéma est 150 entités par salle (`src/content/room.ts:823`). Au pire : 150 × 600 = 90 000 triangles. Aucune salle n'en approche.

### 2.3 Mécanismes immobiles dessinés seuls

`isStatic` exclut toute entité à mécanisme (`scene.ts:24`). Or beaucoup de mécanismes ne bougent jamais : voyants, portes logiques, capteurs, récepteurs, socles, terminaux, consoles.

| Scène | Mécanismes immobiles | Appels de corps fusionnables | Appels de voyant (restent) | Entités réellement mobiles |
|---|---|---|---|---|
| `showcase` | 19 | 18 | 15 | 34 |
| `logique` | 23 | 23 | 19 | 12 |
| `optique` | 19 | 19 | 12 | 22 |
| `portes` | 15 | 15 | 12 | 11 |
| `kit` | 15 | 15 | 11 | 8 |
| `hauteurs` | 11 | 11 | 11 | 6 |

> Mesure du 2026-12-03 ([11 § 10](11-benchmarks.md)) : ce tableau compte toutes les entités, en vue ou non. En jeu, la passe principale de `showcase` va de 23 à 80 appels selon la visée (41 à 44 en moyenne).

« Immobile » = mécanisme sans trait `rotates` (`src/content/mechanism-traits.ts:14`), hors porte, coulisse, ascenseur, bloc, objet, décal, diaphragme, articulé, monté ou saisissable. Comptage statique ; le gain en temps d'image est **NON MESURÉ**.

## 3. § 7 — État de chaque technique

| Technique | État réel | Preuve | Intérêt aux tailles d'AGI-R | Verdict |
|---|---|---|---|---|
| Fusion statique par matériau | **Implémentée** | `kit/scene.ts:289-331` | Fort : c'est elle qui tient le décor à 2–13 appels. | Garder. |
| Clé de lot | Genre × **rôle d'ombre** × matériau | `kit/scene.ts:297-314` | Le rôle d'ombre évite de redessiner les non-projeteurs dans chaque carte d'ombre. | Garder. Ajouter la zone (§ 5). |
| Fusion du corps des mécanismes immobiles | **Absente** | `kit/scene.ts:24` | Fort sur les appels : −18 à −23 appels sur 60–80 (§ 2.3). | **À faire en premier.** |
| Instanciation GPU | **Absente** pour le décor ; présente pour les patins | `robot-lowpoly.ts:219` | Faible : les objets répétés ont des tailles et couleurs différentes, la clé de cache en tient compte (`scene.ts:185`). Les statiques répétés sont déjà fusionnés. | Ne pas généraliser. Cas utile : > 8 mécanismes identiques mobiles. Aucun aujourd'hui. |
| Indexation des sommets | **Absente** (kit) ; présente pour les ombres de contact et les GLB | `mesher.ts:156-165`, `scene.ts:80-89`, `contact-shadows.ts:203` | Mémoire : −28 à −31 % des tampons, soit 0,05 à 0,15 Mo par salle. Temps GPU : **NON MESURÉ** ; à 5 000 triangles, vraisemblablement invisible. | Faible priorité. Reprendre de `lowpoly-mesh-review` si la branche est récupérée (§ 6). |
| Partage des géométries | **Implémenté** (cache par clé) | `kit/scene.ts:118`, `185-209` | 53 entités → 29 géométries (`showcase`). | Garder. |
| Géométrie reconstruite à la fusion | Oui, à chaque `buildStatic` | `kit/scene.ts:310-316` | Hors boucle de jeu. Coût à l'édition (Studio) : **NON MESURÉ**. | Mesurer avant d'optimiser. |
| Suppression des faces cachées | **Absente** sur `main` | — | Triangles internes des assemblages de boîtes. Gain annoncé sur la branche de revue, non reproduit ici. | Voir § 6. |
| LOD géométrique | **Absent** | `model-manifest.ts:136` : `LOD1_`… ignorés et signalés | Nul : salles de 6 à 12 m, objets de 100 triangles, caméra proche. | **Ne pas faire.** Garder le refus explicite des nœuds `LOD`. |
| Proxys d'ombre | **Partiel** : rôle `cast`/`none` par entité | `kit/scene.ts:28` | Le vrai proxy est l'ombre de contact (un appel). Un maillage d'ombre simplifié ne gagnerait rien à 100 triangles par objet. | Ne pas ajouter. |
| Proxys de collision | **Implémentés** et séparés du rendu | Boîte de l'entité, `colliders` (`room.ts:799`), `COL_` (`imported-model.ts:131`, 12 au plus) | Aucune collision ne lit un maillage. | Conforme. |
| Quantification des attributs | **Absente** | `Float32BufferAttribute` partout | Normales plates en `Int8`, couleurs en `Uint8` : −50 % des tampons, soit < 0,3 Mo. Risque : précision des positions sur 12 m. | Ne pas faire tant que la géométrie pèse < 1 Mo. |
| Meshopt / Draco | **Absent** | Aucun import | Le kit est procédural : rien à décompresser. Utile seulement pour des GLB lourds (25 Mo admis, `model-manifest.ts:16`). | À rouvrir si des GLB > 1 Mo entrent dans le bundle. |
| KTX2 / Basis | **Absent** | Aucun import | Concerne les textures, pas la géométrie. Voir l'audit matériaux. | Hors de ce document. |
| Volumes englobants | Sphère par lot et par géométrie | `scene.ts:87`, `mesher.ts:162-163` | Utilisés par le culling de Three.js. | Conforme. |
| Budget d'import | **Implémenté** | `model-manifest.ts:15-32` : 8 000 triangles, 24 maillages, 2 048 px | Un modèle peut coûter 24 appels par instance. | Avertir à partir de 8 maillages. |

### 3.1 Coût réel de l'absence d'index

- Ratio mesuré : 0,635 sommet unique par sommet émis. Les normales plates empêchent de descendre plus bas.
- Un cube : 36 sommets émis, 24 uniques. Gain mémoire maximal : un tiers, moins 2 octets par index.
- `showcase` entier : 502 Ko → 355 Ko. Écart : **0,15 Mo**, soit 0,6 % de l'estimation de textures.
- Le gain en temps de sommet dépend du cache post-transformation du GPU. **NON MESURÉ.**
- Conclusion : l'index ne se justifie pas seul. Il est gratuit s'il arrive avec la suppression des faces cachées.

## 4. § 8 — Visibilité

| Technique | État réel | Preuve | Conséquence |
|---|---|---|---|
| Culling par frustum, objets dynamiques | **Actif** (défaut Three.js) | Aucun `frustumCulled = false` sur les entités | Un mécanisme hors champ ne coûte pas d'appel. |
| Culling par frustum, lots fusionnés | Actif mais **inopérant** | Sphère englobante du lot entier (`scene.ts:87`) | Un lot couvre la salle (12 × 10 m dans `showcase`). La caméra est dedans : jamais écarté. |
| Culling désactivé volontairement | Faisceau, fils, ombres de contact, patins | `view.ts:277`, `view.ts:312`, `contact-shadows.ts:206`, `robot-visual.ts:96` | Justifié : géométrie réécrite ou étendue à toute la salle. |
| Visibilité par pièce ou par étage | **Absente** | — | Tout le niveau est soumis au rendu à chaque image. |
| Masque de pièce | **Lumière seulement** | `src/rendering/room-mask.ts:164`, cellule de 5 cm (`room-mask.ts:18`) | Empêche une lumière de traverser un mur. Ne retire aucun triangle. |
| Portails, PVS | **Absents** | — | — |
| Occlusion (requêtes GPU, Hi-Z) | **Absente** | — | À ne pas faire en WebGL 2 sur ancien PC : latence et coût CPU supérieurs au gain à 80 appels. |
| Couches | `OPTIC_LAYER` pour les optiques | `view.ts:218`, `view.ts:619` | Sert aux projections photo, pas à la visibilité. |
| Visibilité logique | **Active** | `view.ts:461` (`world.visible`) | Objets pris, zones, décals non révélés : non dessinés. |
| Cartes d'ombre | Mise à jour **à la demande** | `view.ts:400-401` | Une lumière propre ne redessine pas ses projeteurs. Le culling des projeteurs par lumière est celui de Three.js. |
| Plans d'étage | Schéma présent, **aucune scène livrée ne s'en sert** | `room.ts:824` ; 0 scène sur 78 | Pas de contenu pour qualifier une visibilité par pièce. |

Point clé : la visibilité par pièce n'a **aucun effet sur le contenu livré**, qui est mono-pièce. Elle devient utile pour les niveaux à plan d'étage créés dans le Studio.

## 5. Proposition : lots statiques par zone et matériau

### 5.1 Principe

- Zone = pièce du plan d'étage. Le découpage existe déjà côté contenu : `planRoomGroups` (`src/content/room-groups.ts:29`).
- Une salle sans plan d'étage = une seule zone. Comportement identique à aujourd'hui.
- Clé de lot : `zone | genre | rôle d'ombre | matériau`. Extension directe de `kit/scene.ts:297-314`.
- Une entité appartient à la zone qui contient son centre. Mur mitoyen, linteau, porte : zone « frontière », toujours visible.
- La table entité → zone est calculée au chargement, dans le contenu (pur, testable sans WebGL).
- Les objets **dynamiques** reçoivent la même étiquette de zone. C'est là qu'est le gain (§ 2.2).

### 5.2 Visibilité par portes

| Règle | Détail |
|---|---|
| Zone du robot | Toujours visible. |
| Zone de la caméra | Toujours visible (la caméra peut sortir de la zone du robot près d'un mur). |
| Zones voisines | Visibles si une ouverture les relie à une zone visible. Profondeur 2 par défaut. |
| Porte fermée | N'occulte que si elle est pleine et couvre l'ouverture. Sinon traitée comme ouverte. Règle prudente. |
| Porte en mouvement | Zone voisine visible dès le premier tick d'ouverture. |
| Mode édition | Visibilité par zone désactivée (Studio, Lab en édition). |

### 5.3 Miroirs, projections, ombres

| Sujet | Risque | Règle |
|---|---|---|
| Miroirs | Aucun reflet planaire n'est rendu (aucun `Reflector`, aucune cible de rendu). Un miroir ne montre donc pas une zone cachée. | Rien à faire aujourd'hui. Si un reflet est ajouté : sa caméra virtuelle rend visibles ses propres zones. |
| Faisceaux laser | Dessinés sans culling (`view.ts:312`). | Inchangé : le faisceau n'appartient à aucune zone. |
| Projections photo | Un spot de projection porte à 7 m (`robot-photo.ts:285`) et projette des ombres. Un projeteur caché ne ferait plus d'ombre sur l'image. | Toute zone coupée par le cône d'une projection active reste visible. Au plus 3 cônes. |
| Ombres des lumières | `mesh.visible = false` retire aussi l'objet des cartes d'ombre. | Une zone reste « visible pour l'ombre » tant qu'une lumière à ombre allumée l'atteint. À recalculer quand la carte est marquée sale (`view.ts:401`). |
| Indices | Un indice ne doit jamais disparaître (AGENTS.md). | Un indice lisible depuis une zone visible force la visibilité de sa zone. Test de lisibilité obligatoire. |
| Logique | La visibilité ne doit rien décider. | Elle vit dans `rendering`. `World` n'en sait rien. Rejeu inchangé. |

### 5.4 Intérêt réel et conditions

| Cas | Gain attendu | Statut |
|---|---|---|
| Scènes livrées (mono-pièce) | Nul | — |
| Niveau à 4 pièces, 150 entités | Jusqu'à 3/4 des appels dynamiques et des projeteurs d'ombre écartés | **NON MESURÉ** |
| Budget 50 appels (profil le plus bas) | Le `showcase` est à 78 : déjà au-dessus. La fusion des corps immobiles (−18) rapporte plus, tout de suite. | Estimé |

Conditions avant d'implémenter :

1. Une scène de qualification à 4 pièces et portes, ajoutée au Lab.
2. Une mesure avant/après des appels et du temps d'image, sur matériel réel.
3. Un test : aucun indice masqué, ombres identiques image par image sur la scène de référence.

## 6. Branche `lowpoly-mesh-review`

| Point | Constat |
|---|---|
| Position | 2 commits en avance, 138 en retard sur `main`. |
| Fichiers moteur touchés | `kit/assets.ts` (80 lignes), `kit/build.ts` (8), `kit/mesher.ts` (118), `kit/scene.ts` (10), `tests/kit-optimization.test.ts` (62). |
| Apport 1 | `Mesher.removeHiddenFaces()` : retire les triangles entièrement couverts par un autre solide convexe du même matériau. |
| Apport 2 | `Mesher.geometry(withColor, indexed)` : index par égalité exacte position + normale + couleur. |
| Apport 3 | `simplifyDetails` : neuf simplifications de détail dans `assets.ts`. |
| Apport 4 | `BatchBuffer.append` lit les géométries indexées. Les lots fusionnés restent non indexés. |
| Qualité | Algorithme prudent : rejette les primitives non convexes, garde les faces coplanaires, ne compare jamais corps et voyant. Testé. |
| Risque 1 | `removeHiddenFaces` est quadratique en primitives et alloue par triangle (`slice`). S'exécute à chaque construction, donc à chaque `buildStatic`. Coût d'édition **NON MESURÉ**. |
| Risque 2 | 138 commits de retard : `assets.ts` a changé (1 460 lignes aujourd'hui). Conflits probables sur les 80 lignes. |
| Risque 3 | `simplifyDetails` change l'aspect. Demande une revue visuelle des 106 assets, dont les indices. |

Verdict : **récupérable en partie.**

- À reprendre par réécriture ciblée (pas de fusion de branche) : `removeHiddenFaces`, l'option `indexed`, le test.
- À mettre en cache : résultat par clé d'asset, pour ne payer la suppression qu'une fois.
- À laisser de côté pour l'instant : `simplifyDetails`, tant qu'aucune revue visuelle n'est faite.
- Gain à mesurer après reprise : triangles retirés par asset et par scène. **NON MESURÉ ici.**

## 7. Recommandations classées

| # | Action | Où | Gain attendu | Risque | Mesure exigée |
|---|---|---|---|---|---|
| 1 | ~~Fusionner le **corps** des mécanismes immobiles dans les lots statiques ; ne garder dynamique que le voyant~~ **Essayé le 2026-12-03, mesuré, non gardé** ([11 § 10](11-benchmarks.md)) | `kit/scene.ts:24`, `kit/scene.ts:289`, `view.ts:929` | Mesuré : pic −14 à −25 % d'appels, moyenne −8 à −16 % ; aucun gain de temps | Moyen : sélection, édition, pack de kit | Faite : appels avant/après sur 6 scènes, temps sur 4 |
| 2 | Étiqueter chaque entité par zone et masquer les zones non reliées | `kit/scene.ts:297`, `content/room-groups.ts:29`, `view.ts:461` | Nul en mono-pièce ; fort sur plans d'étage | Élevé : ombres, projections, indices | Scène 4 pièces + test de lisibilité |
| 3 | Reprendre `removeHiddenFaces` et l'index, avec cache par asset | `kit/mesher.ts:156`, `kit/build.ts:8` | Triangles : NON MESURÉ ; tampons −30 % | Faible | Triangles par asset, temps de `buildStatic` |
| 4 | Avertir à l'import au-delà de 8 maillages par modèle | `imported-model.ts:155` | Évite 24 appels par instance | Nul | — |
| 5 | Mesurer `buildStatic` en édition (reconstruction complète à chaque retrait) | `view.ts:785-789` | Fluidité du Studio | Nul | Temps sur `kit` et `showcase` |
| 6 | Ne pas faire : LOD, instanciation du décor, quantification, Meshopt, occlusion GPU | — | — | — | Rouvrir si une salle dépasse 30 000 triangles ou 1 Mo de tampons |

## 8. Ce qui reste non mesuré

- Temps GPU par appel et par triangle sur ancien PC.
- Effet de l'index sur le temps de sommet.
- Coût de `buildStatic` et de `removeHiddenFaces` à l'édition.
- Gain d'une visibilité par zone : aucune scène multi-pièces n'existe.
- Appels réels des scènes autres que `showcase` (ici estimés).
