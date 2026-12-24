# Resource Monitor et budgets de conception

Surveillance, budget et optimisation des ressources d'un niveau dans le Lab ([ADR 0095](adr/0095-resource-monitor-budgets-de-conception.md)). Le moniteur **mesure et conseille** ; il ne modifie jamais le niveau sans un geste de l'auteur, et chaque modification passe par l'éditeur (annuler / rétablir).

**État : implémenté et testé (unitaires, navigateur en rendu logiciel). NON QUALIFIÉ sur matériel.** Les seuils sont des budgets de conception **initiaux, non mesurés** (même statut que les budgets de [docs/03](03-performance.md)).

## 1. Objet

- Pendant la conception, l'auteur voit en permanence le budget consommé par son niveau, sur **quatre familles** : GPU, CPU, Mémoire, Export.
- Il sait **ce qui coûte** (élément, salle, scénario), **pourquoi** (métrique limitante, provenance) et **quoi faire** (recommandations classées, jamais destructives).
- Le pourcentage affiché est celui de la **ressource la plus contrainte** : jamais une moyenne.
- Une valeur **inconnue** n'est jamais affichée comme 0. L'analyse est alors **partielle** (marque `*`).

## 2. Audit : ce qui existait et ce qui est réutilisé

| Existant | Rôle dans le moniteur |
|---|---|
| `compileLevel` (`content/level-manifest.ts`, cache WeakMap) | Profils de lumière (`lighting.profiles[eco|normal|fluid]` : cartes d'ombre pire cas), éléments critiques, profondeur des dépendances, alertes du manifeste. |
| `planLights` / `LIGHT_BUDGET` (`light-budget.ts`) | Règle « lampe sans ombre = éclairage fixe » en Éco / Normal, spot à ombre = indice. |
| `planRoomGroups`, `planSegments`, `roomAt` (`content/floor-plan*`) | Pièces, murs partagés, portes (voisines), salle du robot. |
| `drawPlan` + `PlanOverlay` (`apps/plan/render.ts`) | Carte des salles en lecture seule : une couche `resources` (couleur + pourcentage, salle critique en pointillés). |
| `textureBytes` / `estimateTextureMemory` (`rendering/texture-memory.ts`) | Taille des textures recensées. |
| `animatedEntities` | Entités animées (animations, et exclues du décor fusionné). |
| `staticEntity` (`content/static-entity.ts`) | Règle de fusion du décor statique en jeu (`view.ts`). |
| Diagnostics de session (`Metrics`, `percentile`, compteurs `renderer.info`), événement `diagnostic` (2 Hz) | Mesures d'exécution sans boucle `requestAnimationFrame` supplémentaire. |
| `GpuTimer` | **Non branché** : la requête de temps GPU reste dans la page Benchmark (B01–B06) ; le moniteur l'affiche « indisponible ici ». |
| `gameTerminals`, `textureIdsOf`, `modelIdsOf`, magasins IndexedDB | Taille de l'export joueur et de ses dépendances. |
| `editor.commit` (annuler / rétablir) | Seul chemin d'écriture : profil cible, optimisation appliquée. |

Points d'intégration :
- `src/apps/lab.ts` charge le moniteur par `import()` dynamique (Lab seulement) ;
- `src/rendering/view.ts` expose `censusRoots()` ;
- `src/apps/lab-editing.ts` expose `reveal(id)` ;
- l'onglet Moteur de la fenêtre Niveau ajoute « Budget de conception » ;
- la fenêtre d'export accueille le rapport pré-export.

## 3. Modèle de métrique

`src/content/resources/metrics.ts`, pur (aucun DOM, aucun Three.js). Une métrique porte :
- un identifiant stable (`gpu.triangles`…) ;
- sa **catégorie** et son **unité** (registre `budgets.ts`) ;
- sa **valeur** (`null` = inconnue) ;
- le **budget** du profil choisi ;
- le **chiffre du contrat** docs/03 pour le profil graphique comparé ;
- sa **provenance**, sa **portée** (`scenario` ou `level`), une **note** (raison d'une valeur partielle ou estimée) ;
- ses **contributeurs** triés : id, libellé, famille, part, salles, `shared`, `estimated`.

Provenances :
- `calculated` : dérivée exactement des données du niveau ou du recensement de la scène ;
- `estimated` : un modèle (appels de rendu avant culling, rayons par pas, mémoire pilote, export entre deux mesures) ;
- `measured` : lue sur le moteur en marche (compteurs, intervalles) ou par compression réelle de l'export ;
- `unknown` : non disponible ici. La valeur est `null`, et l'analyse est partielle.

## 4. Profils de conception et budgets

Cinq profils, enregistrés **dans le niveau** : `settings.resources.target`, salle **v47**. La migration v46 → v47 ne change que la version ; un niveau sans profil est en Low Spec.

| Nom affiché (code) | Pour | Profil graphique comparé (docs/03) |
|---|---|---|
| Très vieux PC (Ultra Low) | Contenu minimal | Éco |
| **PC modeste (Low Spec)**, défaut | Référence du projet (Intel HD 520) | Normal |
| PC moyen (Balanced) | Marge modérée | Normal |
| PC récent (Standard) | Machines récentes d'entrée de gamme | Qualité (`fluid`) |
| Libre | Prototypage : statistiques sans pourcentage | Qualité (`fluid`) |

L'interface dit « machine visée » et montre le nom lisible ; le code anglais reste à côté, en petit (`designProfileLabels`, `designProfileCodes`).

Le profil de conception **n'est pas** le profil graphique du joueur (Éco / Normal / Qualité) : il ne change aucun contenu, aucun réglage moteur, aucun manifeste (test unitaire).

> Seuils « PC modeste » recalés le 2026-12-24 (version 3) : voir [docs/180](180-limites-d-un-niveau.md). La table ci-dessous est celle d'origine.

Budgets initiaux (`RESOURCE_BUDGETS_VERSION = 1`, `src/content/resources/budgets.ts`, seul registre) :

| Métrique | Portée | Ultra Low | Low Spec | Balanced | Standard | Contrat docs/03 (Éco / Normal / Qualité) |
|---|---|---:|---:|---:|---:|---|
| Triangles (passe principale) | scénario | 20k | 50k | 80k | 120k | 30k / 75k / 200k |
| Draw calls (passe principale) | scénario | 60 | 100 | 160 | 250 | 50 / 100 / 200 |
| Matériaux distincts | scénario | 20 | 40 | 60 | 80 | — |
| Textures distinctes | scénario | 20 | 40 | 60 | 100 | — |
| Lumières dynamiques | scénario | 2 | 4 | 6 | 8 | 2 / 3 / 6 |
| Lampes en éclairage fixe | scénario | info | info | info | info | 8 (hors budget dynamique) |
| Ombres décoratives | scénario | **0** | 2 | 2 | 3 | — |
| Ombres d'indice | scénario | info | info | info | info | gardées dans tous les profils |
| Cartes d'ombre (pire cas) | niveau | info | info | info | info | 5 / 5 / 6 |
| Cibles de rendu | niveau | 4 | 6 | 8 | 10 | — |
| Triangles résidents | niveau | 60k | 150k | 250k | 400k | — |
| Animations actives | scénario | 15 | 30 | 45 | 60 | — |
| Squelettes / articulés importés | scénario | 1 | 3 | 4 | 6 | — |
| Corps mobiles | scénario | 10 | 25 | 40 | 60 | 5 / 15 / 30 |
| Rayons par pas (estimés) | scénario | 15 | 30 | 50 | 80 | — |
| Mécanismes continus | scénario | 15 | 30 | 50 | 80 | — |
| Liaisons logiques, profondeur de chaîne | niveau | info | info | info | info | — |
| Mémoire GPU estimée | niveau | 48 Mio | 96 Mio | 128 Mio | 192 Mio | — |
| Textures résidentes | niveau | 24 Mio | 48 Mio | 80 Mio | 128 Mio | Normal < 128 Mio |
| Géométrie | niveau | 8 Mio | 16 Mio | 32 Mio | 48 Mio | — |
| Cartes d'ombre (mémoire) | niveau | info | info | info | info | — |
| Poids joueur compressé | niveau | 5 Mo | 10 Mo | 15 Mo | 20 Mo | Normal < 10 Mo (Player complet) |
| Dépendances | niveau | info | info | info | info | — |
| Sources audio | niveau | 4 | 8 | 12 | 16 | — |

« info » : métrique informative, sans budget, qui ne pèse jamais dans le pourcentage. Un budget **0** veut dire « interdit » : rien = 0 %, sinon 100 % par unité au-delà des premiers 100 % (1 → 200 %). Il n'y a jamais de division par zéro.

**Écarts avec docs/03, voulus et visibles :**
- les budgets sont parfois **plus serrés** que le contrat (triangles Low Spec 50k < 75k) : marge pour le robot et le moteur ;
- ils sont parfois **plus larges** :
  - Ultra Low, draw calls 60 > Éco 50 ;
  - Low Spec, corps 25 > Normal 15 ;
  - Low Spec, lumières 4 > Normal 3.

  Dans ce cas l'**alerte de contrat** s'affiche dans **tous** les profils, Libre compris : le budget de conception n'efface jamais docs/03.

Ajuster un seuil : changer `METRICS`, incrémenter `RESOURCE_BUDGETS_VERSION` et documenter la mesure dans un ADR. Jamais le contrat FPS.

## 5. Calcul, états, barre

- Utilisation = valeur / budget × 100 ; `null` si la valeur est inconnue ou s'il n'y a pas de budget.
- **Catégorie = maximum** de ses métriques budgétées, avec la métrique limitante et un marqueur partiel.
- **Global = maximum** des catégories, avec la catégorie limitante.
- États et code couleur ; la couleur n'est jamais le seul signe :

  | État | Utilisation | Couleur | Marque |
  |---|---|---|---|
  | Optimal | < 70 % | vert | ✓ |
  | Vigilance | 70–85 % | jaune | ! |
  | Proche de la limite | 85–100 % | orange | !! |
  | Budget dépassé | > 100 % | rouge, **hachuré** | ▲ |
  | Non évalué | inconnu | gris | ? |
  | Libre | sans budget | bleu | ∞ |

  Chaque état a aussi son libellé, et `*` signale une analyse partielle.
- **Vocabulaire** (`budgets.ts`) : chaque métrique a un **nom simple** (`plain` : « Objets dessinés », « Calculs de visée », « Poids à télécharger »), une **fin de phrase** (`excess` : « trop d’objets à dessiner ») et garde son nom technique (`label` : « Draw calls (passe principale) ») pour la table des détails. Les familles s'affichent Affichage / Calcul / Mémoire / Poids (GPU, CPU, Mémoire, Export dans l'info-bulle). « ≈ » précède toute valeur estimée.
- **Phrases** (`content/resources/verdict.ts`, pur et testé) :
  - `verdictOf` : l'état, puis où et pourquoi. Par exemple « À surveiller : « Couloir » est la salle la plus chargée, trop d’objets à dessiner (≈ 77 objets pour 100 conseillés). » La salle est celle où la métrique limitante est la plus haute ; à égalité, celle où se trouve le plus gros contributeur. Un budget nul se dit « 1 alors qu’aucune n’est permise ». Une analyse partielle le dit ;
  - `elementCost` : le coût d'un objet (§ 9) ;
  - `impactText` : le coût d'un ajout du catalogue (§ 13).
- **Barre permanente** sous l'en-tête du Lab :
  - piste de 5 px dans une ligne de 18 px, remplissage plafonné à 100 % ;
  - à droite : la **machine visée** (« PC modeste »), la marque et le pourcentage, puis l'icône « jauge » qui ouvre la fenêtre ;
  - après une modification du niveau ou du profil, l'**écart** reste affiché 6 s en texte fixe (« +3 depuis 75 % »), sans animation. Ni le passage édition ↔ jeu ni le chargement d'un autre niveau ne le déclenchent ;
  - attributs `data-state` et `data-percent`.
- **Survol** (160 ms ; fermeture 280 ms après la sortie de la ligne). Le résumé s'ouvre aussi au **clic** et au **clavier** (Entrée / Espace) ; Échap le ferme. Il montre :
  - « Budget « PC modeste » » et le pourcentage ;
  - une phrase d'aide : « Ce que ce niveau coûte sur la machine visée. » ;
  - le **verdict** en une phrase ;
  - les quatre jauges ; une jauge sous 35 % est discrète et dit « OK » (le pourcentage reste dans l'info-bulle) ;
  - les trois objets qui pèsent le plus dans la salle du verdict (liens vers Éléments) ;
  - estimation ou mesure, et le bouton « Analyser et optimiser ».

## 6. Analyse statique

`analyzeLevel` (`src/content/resources/analysis.ts`), pure et testable sans navigateur. Ses entrées :
- `room` ;
- `profile` (aperçu ; sinon celui du niveau) ;
- `census` (§ 7) ;
- `exportInfo` (§ 11).

### 6.1 Portées

- **Élément** : la part de chaque entité, dans chaque métrique (onglet Éléments).
- **Salle** : les entités d'une pièce du plan (`planRoomGroups`). Un mur partagé appartient à chaque pièce qu'il borde.
- **Scénario d'une salle** : la salle, ses **voisines par une porte** (`planSegments`) et les ressources globales (robot, lampe du robot). C'est le pire contexte visible depuis cette salle, et c'est lui qui donne le pourcentage de la salle sur la carte.
- **Niveau** : le pire scénario pour chaque métrique de portée `scenario`, plus les métriques de portée `level` (résident, mémoire, export).
- **Niveau sans plan** : une seule « Salle » ; aucune carte n'est générée.

### 6.2 Lumières

Même règle que le planificateur de lumières :
- en Éco / Normal, une lampe **sans ombre** est en éclairage fixe : informative, hors budget dynamique ;
- une lampe **avec ombre** ou toute lampe en Qualité est dynamique ;
- un **spot à ombre** est l'ombre d'indice : informative, jamais à réduire ;
- une **ponctuelle à ombre** est une ombre décorative (six vues par carte).

Global : la lampe du robot (+1 lumière). Si `engine.lampShadow = 'required'` hors salle sombre, elle compte aussi +1 ombre décorative.

### 6.3 CPU

- Animations : entités animées et convoyeurs.
- Squelettes : articulés à modèle importé.
- Corps mobiles : mécanismes `door`, `slider`, `elevator`, `push-block`, `articulated`, plus les objets saisissables.
- Mécanismes continus : capteurs, zones, plaques, minuteries, convoyeurs, projecteurs…
- Liaisons et profondeur de chaîne : celles du manifeste.

### 6.4 Rayons par pas (estimés)

Projecteur 8, capteur d'orientation 1, caméra de surveillance 2, lecteur photo 1, robot 4. C'est un modèle, marqué `estimated`, à recaler par mesure.

### 6.5 Mémoire

Uniquement avec un recensement (§ 7) :
- géométrie et textures **uniques** (une géométrie partagée par vingt instances compte une fois, et ses contributeurs sont marqués « partagée par N ») ;
- cartes d'ombre (pire cas du manifeste × taille de carte) ;
- mémoire GPU estimée = somme des trois.

Les tampons du pilote ne sont pas lisibles en WebGL : la valeur reste une estimation.

### 6.6 Cibles de rendu

- Trois créneaux de projection photo si le niveau en autorise ;
- projecteur photo, console IA, caméras de surveillance.

## 7. Recensement de la scène

`sceneCensus` (`src/rendering/resource-census.ts`) parcourt les racines de la vue réelle (`view.censusRoots()`) :
- une racine par entité, plus des racines globales (robot, décor fusionné) ;
- les objets enfants qui sont la racine d'une autre entité sont sautés ;
- triangles = `min(index ou position, drawRange) / 3` × nombre d'instances ;
- géométries dédupliquées par tampon ;
- textures lues dans les matériaux et uniformes, taille par `textureBytes`.

**Édition et jeu donnent la même estimation.** La vue d'édition dessine chaque objet à part, alors que le jeu fusionne le décor statique par matériau (`view.ts`, règle `staticEntity`, hors entités animées). En édition, ce décor compte donc **un appel par matériau distinct** : contributeur estimé « Décor statique fusionné (n objets, m lots) ». En jeu, le moniteur garde le recensement objet par objet de la dernière vue d'édition du même document. Sans cette vue, il utilise celui du jeu, avec la note « objets fusionnés dans le décor », jamais un 0 silencieux.

Sans recensement (vue en reconstruction, tests) : triangles, appels, matériaux, textures et mémoire sont **inconnus**, et l'analyse est partielle.

## 8. Fenêtre « Analyser et optimiser »

Une fenêtre modale redimensionnable avec trois onglets (motif WAI-ARIA, flèches), redessinée seulement quand elle est ouverte et qu'un rapport arrive. Chaque niveau d'information répond à une question : la barre (« est-ce que ça passe ? »), le survol (« qu'est-ce qui coûte ? »), la fenêtre (« que dois-je faire ? »). Ce qui ne sert pas à décider est replié.

- **Synthèse**, de haut en bas :
  1. **Verdict** : marque, pourcentage et état, la phrase, un bouton « Voir ce qui coûte dans « Couloir » » (Éléments, cette salle, cette ressource) ; « Machine visée : PC modeste (Low Spec) · Changer » déplie le choix du profil (enregistré par l'éditeur ; aperçu seulement sans document édité).
  2. **Quatre jauges**, les discrètes disent « OK ».
  3. **Carte des salles** : `drawPlan` réel en lecture seule, couche `resources`, coloration par famille, **légende** (✓ moins de 70 %, ! 70 à 85 %, !! 85 à 100 %, ▲ dépassé, pointillés : salle la plus chargée). Survol : détail de la salle ; **clic : ce qui coûte dans la salle** (onglet Éléments) ; glisser, molette. Sans plan : une liste.
  4. **À faire** : jusqu'à cinq recommandations actionnables, chacune avec son texte, « Ouvrir » et, si elle s'applique, son **gain annoncé avant d'appliquer** (« Budget : 81 % → 72 % », calculé sans rien modifier par `monitor.tryOptimization`). Les éléments d'énigme ne sont pas « à faire » : ils sont comptés à part, jamais réduits.
  5. **Détails techniques** (replié) : alertes, toutes les valeurs (nom simple, nom technique et méthode en info-bulle, valeur / limite, utilisation, contrat docs/03, source), poids à télécharger, mention NON QUALIFIÉ, coût du moniteur.
- **Éléments** :
  - deux filtres visibles (« Où » : tout le niveau, une salle, robot et moteur ; « Classer par » : les ressources par famille) ; « Plus de filtres » replié (type d'objet, seulement ce qui dépasse) ;
  - une ligne qui situe le total (« Objets dessinés, « Couloir » et ses voisines : ≈ 77 objets pour 100 conseillés ») ;
  - **quatre colonnes** : objet (icône, nom, étiquettes « énigme » et « partagée », conseil en petit), salle, part du budget (valeur, mini-barre, %), « Ouvrir » ;
  - les **dix** plus lourds, puis « Voir tout (N) » ; l'élément demandé (survol, inspecteur) est toujours montré.
- **Mesures** :
  - « Tester les performances » ;
  - le **verdict du test** en grand (« Cadence tenue dans « Couloir » : 20 images/s, le moteur a de la marge » ou « Ralentissement… »), qui distingue la cadence plafonnée d'un ralentissement ;
  - **trois chiffres** : images par seconde, pire intervalle (p95), objets dessinés (mesurés, et l'estimation) ;
  - « Détails des mesures » replié : intervalles p50 / p95 / p99, CPU p95, temps GPU (indisponible ici), triangles, textures, chargement, rendu logiciel, historique court, pire moment, mention de non-qualification.

## 9. Recommandations, navigation, inspecteur

Recommandations sur les **trois premiers contributeurs** des métriques ≥ 70 %. Quatre genres :

| Genre | Sens | Action |
|---|---|---|
| Information | Piste générale de la famille (texture, modèle, convoyeur…) | Aucune |
| Sûr | Réversible et sans effet visible | Aucune optimisation n'est classée « sûre » aujourd'hui |
| À vérifier | Change le rendu ou touche un élément lié à la logique | « Appliquer » seulement pour l'ombre décorative d'une ponctuelle (−1 carte) |
| Interdit | Spot d'indice, élément critique du manifeste (optique, lecteurs, terminaux, sortie…) | Jamais d'action ; texte « aucune réduction sans test de lisibilité » |

- « Appliquer » passe par `applyOptimization`. Elle rend un **nouveau document**, ou refuse (spot, lampe sans ombre). L'éditeur le valide par `commit` : une étape d'annulation. Le résultat avant → après est affiché.
- **Inspecteur** : sous le nom de l'objet choisi, une ligne `[data-resource-cost]` dit son coût. Par exemple « Coût : 50 % du budget de « Bureau 1 » (ombres décoratives). Voir ». C'est sa plus grande part d'un budget de sa salle (ou du niveau), « négligeable » sous 1 %, sans pourcentage en Libre. « Voir » ouvre Éléments sur sa salle, l'objet surligné. Elle suit la sélection et chaque nouveau rapport.
- « Ouvrir » appelle `reveal(id)` :
  - le Lab passe en édition ;
  - un terminal ouvre sa page ;
  - sinon les ateliers sont fermés, l'élément est sélectionné et cadré, l'arborescence affichée.

## 10. Mesures d'exécution

- Le moniteur écoute l'événement `diagnostic` existant (2 Hz pendant le rendu). Il n'a **aucune boucle `requestAnimationFrame`** et ne cause aucun rendu supplémentaire.
- Les échantillons ne sont gardés que pendant un test (mode jeu) et après le premier état jouable : 120 au plus.
- « Tester les performances » ouvre une nouvelle fenêtre de mesure et passe en jeu.
- Ces mesures portent sur **cette machine dans le Lab**. Elles ne qualifient aucun matériel : la qualification reste la page Benchmark (B01–B06, docs/03 « Mesure »).

## 11. Contrôleur et export

`ResourceMonitor` (`src/apps/resource-monitor/monitor.ts`) :
- **Événementiel** : un changement de document (`editor.onChange`), une reconstruction, un changement de profil ou un diagnostic demandent une analyse. Elle a lieu 250 ms après la dernière demande, et seulement si le document, la vue, le profil ou l'export ont changé (identités).
- Recensement mis en cache par document et vue.
- **Export joueur** :
  - mesuré à l'ouverture de la fenêtre d'export et de la fenêtre du moniteur : JSON « pour le jeu », compressé gzip par `CompressionStream` si le navigateur l'a ;
  - textures et modèles importés lus dans IndexedDB ; modèles fournis avec le jeu listés à part ;
  - entre deux mesures : estimation incrémentale (taille JSON × dernier ratio gzip, tailles de dépendances déjà lues) ;
  - jamais 0 pour une dépendance non lue : « taille inconnue ».
- **Rapport pré-export** dans la fenêtre d'export : budget, facteur limitant, salle critique, poids mesuré ou estimé, alertes, mesures disponibles, première recommandation.
- **Confirmation consciente** : un niveau **dépassé** (hors Libre) intercepte le premier clic sur « Exporter pour le jeu » ; le bouton devient « Exporter malgré le dépassement » et un message s'affiche. Le second clic exporte. La fermeture de la fenêtre réarme. Les refus techniques existants de l'export restent inchangés.

## 12. Séparation Lab / Player et coût

- Le code du moniteur (`src/apps/resource-monitor/`, `analysis.ts`, `budgets.ts`, `metrics.ts`, `verdict.ts`, `census.ts`, `resource-census.ts`) est dans des chunks chargés **par le Lab seulement** : `resource-monitor` 58,5 kB (20,7 kB gzip), CSS 9,4 kB (2,5 kB gzip), `budgets` 15,2 kB (5,5 kB gzip).
- Le Player n'importe que `profile.ts` : enum et schéma du réglage `settings.resources`, utilisé par le schéma de salle.
- **Fermeture statique du Player** (chunk `play-*` et ses imports statiques, mesurée sur `dist/`) : **1 701 420 → 1 702 373 octets (+953), 507 370 → 507 763 gzip (+393)**, dont `view.censusOf` (partagé par la vue, appelé par le Lab seulement) et les deux emplacements de balisage. Aucun chunk du moniteur n'en fait partie.
- **Coût du moniteur** : il est affiché dans la Synthèse (dernière analyse, recensement, nombre d'analyses) ; voir les mesures de [STATUS](STATUS.md). Le pas d'analyse est en O(entités + segments du plan × salles). Le recensement parcourt la scène une fois par document et par vue.

## 13. Étendre

- **Nouvelle métrique** :
  1. une ligne dans `METRICS` (identifiant stable, catégorie, unité, portée, budgets, contrat éventuel, méthode) ;
  2. son calcul dans `analysis.ts` (part additive `Share` pour une métrique de scénario, sinon métrique de niveau), avec ses contributeurs ;
  3. un test.
- **Coût d'un ajout (catalogue)** : au repos du pointeur (150 ms) ou au focus clavier sur une entrée, en édition, une bulle flottante à côté de la tuile dit ce que l'ajout au centre de la vue coûterait. Par exemple « Caisse renforcée : +136 tri. · +14 Kio en mémoire · « Couloir » reste à 77 % ». La bulle est en position fixe : elle ne décale rien. Une première version insérée dans la liste décalait les tuiles, le pointeur quittait la tuile et la ligne clignotait en boucle. Le calcul :
  - les entités sont celles qu'un clic ajouterait (`tools.candidate`, prefabs compris) ;
  - leurs objets sont construits par la vue comme en jeu (`view.censusOf`), **jamais ajoutés à la scène ni dessinés**, puis recensés ; les géométries partagées du kit gardent leur identité et ne comptent qu'une fois ;
  - `assetImpact(input, entities, added)` analyse le niveau avant et après, et donne la salle d'arrivée ;
  - `impactText` montre d'abord les triangles, puis le plus gros autre changement, une seule fois par unité.

  Sans objets construits ni jumeau du même modèle : « triangles connus après l'ajout », jamais 0.
- **Nouvelle optimisation** : un type d'`OptimizationAction`, une fonction pure qui rend un document neuf ou refuse, et un test qui vérifie le refus sur un élément d'énigme.

## 14. Tests

- `tests/resource-monitor.test.ts` (16) :
  - profils et défaut, migration v46 → v47 ;
  - le profil ne change ni contenu ni manifeste ;
  - utilisation, budget nul, inconnu ≠ 0 ;
  - maximum et non moyenne ;
  - analyse partielle sans recensement, vingt instances dédupliquées ;
  - voisines par les portes, niveau sans plan ;
  - lumières fixe / décorative / indice, Ultra Low 200 % ;
  - Libre avec alertes du contrat ;
  - export estimé puis mesuré ;
  - vue de jeu annotée, décor statique fusionné par matériau ;
  - refus d'optimisation, impact d'un jumeau.
- `tests/resource-census.test.ts` (1) : géométries et textures partagées, instances, enfants d'une autre entité.
- `tests/resource-verdict.test.ts` (6) :
  - noms simples, profils lisibles, « 1 objet » ;
  - une limite dite une fois ;
  - verdict (état, salle du plus gros contributeur, budget nul, Libre, analyse partielle) ;
  - coût dans l'inspecteur ;
  - impact d'un ajout (triangles d'abord, une fois par unité, « reste à », géométrie inconnue).
- `tests/e2e/resource-monitor.spec.ts` (2) :
  - barre « PC modeste », survol, clavier, verdict en phrase sans mot technique, édition ≈ jeu ;
  - Synthèse (verdict, légende, détails repliés), « Voir ce qui coûte » (dix lignes, quatre colonnes) ;
  - profil « Très vieux PC » enregistré et exporté (`schemaVersion`), écart affiché dans la barre, annulation ;
  - « Ouvrir » sélectionne l'élément, ligne de coût dans l'inspecteur ;
  - bulle d'impact au survol du catalogue ;
  - confirmation à l'export.

## 15. Limites

- **Aucune qualification matérielle** : les seuils sont initiaux, et les mesures du Lab ne qualifient rien (rendu logiciel en CI).
- Appels de rendu estimés **sans élimination hors champ**. Le scénario (salle + voisines) est pessimiste par rapport au compteur mesuré, qui ne voit que le champ de la caméra.
- Temps GPU : page Benchmark seulement.
- Le moniteur ne vit que dans le Lab (page studio / sandbox). Mesh Studio n'existe pas dans ce dépôt ; la page 2D `/atelier` n'a pas de barre.
- L'impact d'un ajout suppose un clic au centre de la vue : déposé ailleurs, il peut tomber dans une autre salle.
- Une seule optimisation applicable (ombre décorative d'une ponctuelle). Aucune n'est « sûre ».
- La taille des modèles fournis avec le jeu n'est pas comptée dans l'export d'un niveau : ils sont dans le Player.
