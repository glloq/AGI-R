# Audit de l'éclairage, des ombres, des reflets et des voyants

Date : 2026-12-02. Base : `0ff6c45` (branche `claude/charming-newton-2mugbb`). Références : [contrat de performance](03-performance.md), [audit du chargement](32-audit-chargement.md) (§ 5, mesures de rendu), ADR [0005](adr/0005-eclairage-piece-fermee.md), [0009](adr/0009-lumiere-economique.md), [0016](adr/0016-ombres-par-creneaux.md), [0018](adr/0018-soleils-d-ambiance-en-sonde.md), [0022](adr/0022-lampes-limitees-a-leur-piece.md), [0024](adr/0024-lumieres-du-plan-qui-suivent-le-robot.md), [0037](adr/0037-chargement-selon-les-besoins-du-niveau.md), [moteur optique](27-moteur-optique-faisabilite.md).

**Objet.** Faire l'état des lieux complet de tout ce qui produit ou simule de la lumière dans le jeu (ambiance, soleil, lampes, lampe du robot, projecteur, ombres fixes et dynamiques, ombres de contact, état sans lumière, voyants et écrans, reflets et finitions, maillages vus par les cartes d'ombre), puis évaluer son coût de calcul et sa cohérence de game design, et proposer des astuces très économes à appliquer partout de la même façon. **Aucune correction n'est appliquée ici.**

## 1. Méthode et limites

- Lecture du code de rendu et de logique (fichiers cités par chemin), des ADR et de l'audit du chargement.
- Tests unitaires d'éclairage relancés sur la base : `npx vitest run` sur `contact-shadows`, `fill-light`, `lighting`, `room-mask`, `shadow-plan`, `single-lamp`, `mask-scenes` : **7 fichiers, 34 tests, tous passent**.
- **Aucune mesure nouvelle.** Les chiffres de coût viennent des mesures déjà publiées (docs/32 § 5, ADR 0009, 0016, 0018, 0022), toutes en rendu logiciel (SwiftShader). Elles donnent des **rapports** entre variantes, pas un coût sur matériel. Les gains marqués « estimé » sont des hypothèses à mesurer (B02, B04, B06 sur HD 4400 / HD 520). Rien ici n'est qualifié matériel.

## 2. Synthèse

**Le socle est sain et déjà économe.** Lumières créées une fois et commutées par intensité (pas de recompilation en jeu), budgets par profil attribués par une fonction pure testée (`planLights`), cartes d'ombre rendues à la demande et invalidées lumière par lumière, ambiance orientée en sonde d'harmoniques sphériques, ombres de contact fusionnées en un appel, lampes cantonnées à leur pièce par une texture d'un octet, rendu à la demande quand l'image ne change pas, logique de lumière purement géométrique (capteurs, révélations), indice d'ombre garanti dans tous les profils.

**Ce qui coûte ou dessert le jeu aujourd'hui :**

1. **Le filtrage des ombres** reste celui de Three r187 : 5 lectures par pixel et par lumière à ombre. C'est le premier poste mesuré, et la correction M1 de docs/32 (+38 %) n'est pas appliquée.
2. **Une lumière éteinte coûte autant qu'une allumée.** Elle garde son calcul complet par pixel (intensité 0) pour éviter une recompilation. Inversement, une lampe hors budget n'émet rien : son luminaire brille dans une pièce sombre. Il n'existe aucune lumière de secours peinte.
3. **La logique et l'image divergent aux bords.** Pénombre des spots, décroissance avec la distance, murs des salles sans plan : un capteur peut être actif sans paraître éclairé, et l'inverse.
4. **Le noir n'a pas de plancher de lisibilité.** Une commande inactive n'est pas émissive : dans « Une seule lampe » (ambiance 0,06), l'interrupteur de départ se devine à peine. Rien ne formalise les veilleuses ni les témoins.
5. **Les modèles importés projettent leur maillage complet.** Ils peuvent compter jusqu'à 8 000 triangles, rendus 6 fois pour une lampe ponctuelle, sans proxy d'ombre ni contrôle de fermeture du maillage.
6. **Le budget réel dépasse le tableau de docs/03.** Les spots du projecteur photo (jusqu'à 3, avec ombre et image) s'ajoutent hors budget, dans tous les profils.
7. **Les reflets ne vivent qu'en profil Fluidité** et touchent alors chaque pixel de chaque matériau. Ailleurs, le métal est assombri artificiellement (métallicité × 0,4). Les miroirs n'ont pas l'air de miroirs.

**Astuces prioritaires** (§ 6, lots au § 8) :
- ombres à une lecture matérielle ;
- alignement mesuré entre la logique et l'image, avec un test de parité ;
- veilleuses sur les commandes et langage lumineux commun ;
- « flaques de lumière » peintes pour les lampes sans créneau ;
- calques et proxys d'ombre ;
- reflet spéculaire analytique sans texture ;
- ombre-indice par projection planaire ;
- lumière cuite par pièce avec sonde, à terme.

## 3. État des lieux de l'existant

### 3.1 Chaîne de rendu

| Élément | Réglage actuel | Où |
|---|---|---|
| Contexte | WebGL 2, sans anticrénelage | `src/rendering/renderer-pool.ts:45` |
| Ombres | `shadowMap.enabled`, `autoUpdate = false`, type par défaut (PCF de Three r187 : 5 lectures `sampler2DShadow` par pixel et par lumière) | `src/rendering/view.ts:243` |
| Tone mapping | `NeutralToneMapping`, exposition 1 | `view.ts:246` |
| Cadence | rendu seulement si la signature de l'image change ; mode « idle » sinon | `src/apps/session.ts:613` |
| Échelle interne | 0,65 en éco, 1 ailleurs | `session.ts:1024` |
| Profils de lumière | éco : 2 lumières dynamiques, 1 ombre, 512² ; normal : 3, 2, 1 024² ; Fluidité : 6, 3, 1 024² | `src/content/light-budget.ts:10` |

### 3.2 Lumière d'ambiance

- **Hémisphère** ciel/sol (`HemisphereLight`) : intensité `lighting.ambient` (0 à 4, défaut 2), couleur et sol réglables. Dans l'éditeur, la « lumière de travail » l'élève à au moins 1,6 (`view.ts:875`).
- **Soleils d'ambiance** (`lighting.fill`) : trois soleils à 120°, convertis en harmoniques sphériques d'ordre 2 dans une `LightProbe` toujours présente (`src/rendering/fill-light.ts`). Pas d'ombre, pas de spéculaire, pas de recompilation. Le négatif de l'ordre 2 est relevé à zéro.
- **Préréglages** :
  - 5 styles de salle (`src/content/room-styles.ts`), d'« Atelier industriel » (ambiance 1,4) à « Veille de nuit » (0,35, soleil bleuté de 0,5) ;
  - salles du plan d'étage : ambiance `ambience.level` (0,9), soleils d'ambiance à 0,35, pas de soleil (`src/content/floor-plan.ts:420`).
- Ni les capteurs ni les révélations ne voient l'ambiance : c'est conforme à la règle « jamais d'indice par l'ambiance ».

### 3.3 Lumière principale (« soleil », `key`)

- `DirectionalLight` orientable (azimut, élévation), intensité et couleur en données de salle.
- Son cadre d'ombre est ajusté à la salle (`fitShadow`, `view.ts:801`) : plus de texels utiles qu'une boîte fixe.
- Elle n'a une carte d'ombre que si un créneau reste libre, **et jamais en éco** (ADR 0037).
- Taille de carte : 1 024², ou 512 par `setShadowQuality`.

### 3.4 Lampes de salle (mécanisme `light`)

- **Types et styles** : ponctuelle ou spot, 6 styles de luminaire. La puissance humaine est convertie en candelas (× 9 ponctuelle, × 16 spot), avec une décroissance de 1,2 et `distance = range` (`src/rendering/room-lights.ts`).
- **Commutation** : une `Light` Three.js par lampe, créée une fois. Allumer ou éteindre ne change que l'intensité.
- **Budget** (`planLights`, ADR 0016) :
  - un spot à ombre (« spot d'indice ») est toujours allumé et ombré, dans tous les profils ;
  - les autres lampes se partagent les lumières dynamiques restantes, dans l'ordre du document ;
  - les créneaux d'ombre vont ensuite aux lampes qui en demandent, puis au soleil, puis à la lampe du robot ;
  - une lampe hors budget garde seulement son luminaire lumineux.
- **Suivi du robot** (`followPlan`, ADR 0024) : les créneaux sont redistribués dans chaque groupe (type × ombre) quand le robot change de pièce ou se déplace de 50 cm. Les comptes ne changent pas, donc aucune recompilation.
- **Lumières générées par le plan** (`src/content/floor-plan.ts:373`) : environ une pour 9 m², au plus 6 par rectangle, `castShadow: false`. Seule la première de chaque pièce demande une ombre, si `ambience.shadows`.
- **Masque de pièce** (ADR 0022, `src/rendering/room-mask.ts`) : salles à plan seulement. Une texture d'un octet par case de 5 cm. La contribution d'une lampe d'une autre pièce est **annulée après calcul**.

### 3.5 Lampe du robot

- `SpotLight` cyan pâle (`0xe0faff`) : intensité 6, portée 4 m, demi-angle 30° (`ROBOT_LAMP`), pénombre 0,6, carte 512² (`view.ts:112`, `view.ts:301`).
- Même émetteur que la logique (`robotLampEmitter`).
- Sa carte n'est redessinée que si le robot éclairé a bougé, tourné ou levé la tête. Elle n'a pas d'ombre en éco.
- Allumer la lampe change `visible`, donc le nombre de lumières. Les programmes correspondants sont préchauffés en arrière-plan (`warmShaders`, `view.ts:1218`).
- R-01 est exclu de toutes les cartes (`noCachedShadow`). Il ne projette **jamais** d'ombre réelle.

### 3.6 Projecteur photo

- 1 à 3 `SpotLight` (direct et images dans les miroirs). Chacun porte la photo en image projetée (`light.map`) et une ombre 512² ou 1 024² selon la qualité (`src/rendering/robot-photo.ts:285`).
- Les pièces optiques sont sur `OPTIC_LAYER`, avec un découpage par plan de miroir (`projection-clip.ts`).
- **Hors `LIGHT_BUDGET`** : le plafond est celui de docs/27 (3 projections, identique dans tous les profils).
- Mesuré dans la vitrine : 12 → 7–8 img/s projecteur allumé (docs/32 § 5).

### 3.7 Ombres

| Famille | Mise en œuvre | Statut |
|---|---|---|
| **Ombres fixes** | Pas de précalcul (ni lightmap ni AO cuite, demandés par docs/03 § Rendu). Les cartes des lumières fixes sont mises en cache et redessinées seulement sur invalidation : un objet ombrant bouge, une lumière change, le profil change. M4 est appliqué. | Implémenté, testé |
| **Ombres dynamiques** | Carte de la lampe du robot (sur mouvement), cartes du projecteur (sur mouvement), échange des créneaux du plan (`followPlan`) | Implémenté, testé |
| **Ombres de contact** | Pour chaque objet posé : un carré à dégradé (texture 64² partagée), fusionné en un maillage, un appel. Bande d'occlusion au pied des murs. Un carré par objet mobile (blocs, portes, ascenseurs). Robot : un carré sous le châssis et une ombre étirée à l'opposé du soleil ou de la lampe allumée la plus proche (`src/rendering/contact-shadows.ts`). **Depuis le 2026-12-04 ([ADR 0076](adr/0076-ombres-de-contact-a-l-empreinte.md))** : ombre calculée par pixel sur l'empreinte réelle (pieds, base ronde, angle), sans texture, pour tout objet posé qui reste en place. | Implémenté, testé (+1 % de coût mesuré) |
| **Ombres-indices** | Spot d'indice (un par salle) et silhouettes `shadow-glyph` tournées par signal. Validation par angle, jamais par pixel. | Implémenté, testé |
| **Réglages de biais** | Spot −0,0005 / 0,02 ; ponctuelle −0,002 / 0,03 ; robot −0,0008 / 0,02 ; soleil normalBias 0,025 | En dur dans le rendu |

### 3.8 État sans lumière (noir)

**Le noir est possible.** Une salle peut avoir `ambient` 0, pas de soleil, pas de soleils d'ambiance. Aucun plancher de lisibilité n'existe.

**Ce qui reste visible dans le noir :**
- les témoins **actifs** (matériau émissif à 0,65) ;
- les marquages d'indice (émissif 0,45 de leur propre image, `src/rendering/surfaces/decal.ts:27`) ;
- les écrans de console (`MeshBasicMaterial` non tone-mappé) ;
- la jauge de batterie ;
- les yeux de R-01 (émissif 1,2, constant) ;
- les luminaires des lampes allumées.

**Ce qui disparaît :**
- les commandes **inactives** (matériau « dim » à 40 % de la couleur, ou « base » non émissif, `src/rendering/kit/scene.ts:212`) ;
- tout le décor.

**Garde-fou existant :** `level-checks` avertit seulement si la lampe du robot est désactivée, l'ambiance sous 0,4 et aucune lampe allumée (`src/content/level-checks.ts:79`).

### 3.9 Voyants, LEDs, lumières d'information

- **Quels mécanismes ont un témoin** : les mécanismes `showsState` (une vingtaine, `src/content/mechanism-traits.ts`) ont une partie « lumière » du kit. Elle est séparée en maillage propre, et son matériau bascule entre « dim » et « active » (émissif de la couleur de l'entité). Sans partie lumière, l'objet entier sert de témoin.
- **Modèles importés** : copies de matériaux par entité, dont l'émissif suit le signal (`glbIndicator`).
- **Écrans de console** : `CanvasTexture` repeinte seulement quand la vue change. Clignement de 0,15 s toutes les 4 s (`src/runtime/console-screen.ts:10`).
- **Pas encore là** : aucune notion de veilleuse, de halo, de clignotement de LED ni de lumière émise par un témoin. Chaque témoin est un maillage, donc un appel de rendu. La couleur est celle choisie par l'auteur, sans convention commune.

### 3.10 Matériaux et reflets

- Tout est en `MeshStandardMaterial` :
  - kit : couleurs par sommet et 4 finitions (peinture, métal, brillant, mat) ;
  - surfaces procédurales : rugosité et métal par défaut (`src/content/surface-materials.ts`) ;
  - textures importées : 0,8 / 0,05 ;
  - marquages : 0,9.
- **Carte d'environnement** : `RoomEnvironment` passé par PMREM une fois. Elle est appliquée à **toute la scène** (`scene.environment`), en profil Fluidité seulement (`view.ts:892`). Hors Fluidité, la métallicité des finitions est multipliée par 0,4 (`kit/scene.ts:142`). Le commentaire parle du profil économique, mais cela vaut aussi en normal.
- **Pas de reflet plan ni de `CubeCamera`** : un miroir est une plaque teintée. Son rôle optique passe par la logique et le spot du projecteur.
- Mesure (ADR 0009) : sans reflets, 5,9 → 12,9 img/s dans « Mémoire, séquences et capteurs ».

### 3.11 Maillages vus par les ombres

- **Kit** : primitives convexes fermées, normales plates, triangles non indexés (`src/rendering/kit/mesher.ts`). Ce sont de bons ombreurs : les faces arrière servent à la profondeur, ce qui évite l'acné.
- **Lots statiques** : fusionnés par matériau **et** par rôle d'ombre (`buildStatic`, `kit/scene.ts:286`). Une passe d'ombre coûte donc peu d'appels.
- **Qui projette une ombre** :
  - par défaut, `castsShadow = castShadow ?? solid` ;
  - ne projettent pas : plafonds (migration), lumières du plan, marquages, séparateur optique ;
  - les autres pièces optiques sont sur leur calque.
- **Modèles importés** : chaque nœud reçoit `castShadow = castsShadow(entity)` (`view.ts:727`, `view.ts:952`). Il n'y a ni proxy d'ombre, ni LOD (`LOD1_` est ignoré, docs/37), ni contrôle des maillages ouverts. Budget : 8 000 triangles.
- **Robot** : le corps porte `castShadow`, mais `noCachedShadow` remet tout à faux.

### 3.12 Outils, tests et mesures

- **Studio** :
  - panneau « Éclairage » qui montre, profil par profil, qui projette une ombre ;
  - arborescence « Lumière globale » ;
  - calque de débogage « Lumières » (cônes, portées, rayons des soleils) ;
  - modes de lumière d'édition (travail, tout allumé, départ).
- **Diagnostics** : attributs `data-shadow-lights`, `data-lights-culled`, `data-fill-light`, `data-room-mask`, `data-contact-shadows`.
- **Tests** :
  - unitaires : les 7 fichiers ci-dessus ;
  - e2e « lampes et murs » (`tests/e2e/fixtures/lampe-et-mur.json`) ;
  - luminance de « Une seule lampe » (ADR 0016).
- **Banc** : B02 « Lumières et ombres » défini sur « Hauteurs » (`src/core/benchmark-scenarios.ts:23`). **Non qualifié matériel.**

## 4. Complexité de calcul

### 4.1 Coût par poste

| Poste | Par pixel | Passes / appels | Variantes de shaders | Mesure existante (rendu logiciel) |
|---|---|---|---|---|
| Hémisphère | 1 terme | — | — | — |
| Sonde SH (soleils d'ambiance) | 9 multiplications-additions | — | aucune (toujours présente) | +2 à 5 % ; deux fois moins que 3 directionnelles (ADR 0018) |
| Lumière dynamique sans ombre | BRDF GGX complète **sur tout pixel éclairé, même éteinte (intensité 0) ou hors portée** : Three ne saute aucune lumière | — | une par changement du nombre de lumières | −9 % pour 2 ponctuelles (docs/32) |
| Ombre de spot ou de soleil | +5 lectures PCF par pixel | 1 passe de profondeur à l'invalidation | une par nombre d'ombres | soleil ombré = 37 % de l'image |
| Ombre ponctuelle | +lectures PCF de la carte cubique | **6 passes** à l'invalidation | idem | non isolée |
| Projecteur (×1 à 3) | BRDF + image projetée + PCF + découpage miroir | 1 passe par spot qui bouge | une par nombre de spots (7 jeux préchauffés) | 12 → 7–8 img/s ; avec lampe, 5,7 |
| Masque de pièce | 1 lecture de texture + 1 comparaison par lampe | — | une seule fois, à l'ouverture | non isolée (ADR 0022) |
| Reflets d'environnement | 2 lectures PMREM et spéculaire IBL sur **tous** les matériaux standard | 1 génération | ±env | ×2 img/s sans (ADR 0009) |
| Tone mapping neutre | quelques opérations | — | — | 4 % |
| Ombres de contact | surcharge transparente locale | 1 appel, plus 1 par objet mobile | — | 1 % |
| Émissif (témoins, marquages) | 1 addition | 1 appel par témoin | — | ~0 |
| Écran de console | 1 lecture | 1 appel | — | envoi de texture au changement seulement |
| Échelle interne 0,65 | ×0,42 pixels | — | — | +50 % ou plus |

### 4.2 Lois d'échelle

- **Coût par image** ≈ pixels × (1 + lumières du budget, allumées ou non) × (1 + 5 lectures × ombres reçues), plus les reflets éventuels. Le poste dominant est donc le **produit** nombre de lumières × filtrage, sur une résolution donnée.
- **Coût d'une invalidation d'ombre** ≈ Σ sur les lumières invalidées des (ombreurs dans le champ × triangles × 1 ou 6). Il paraît rare, mais c'est un pic pendant le mouvement du projecteur ou de la lampe du robot.
- **Coût de compilation** ≈ matériaux × combinaisons (ponctuelles, spots, ombres, images projetées, environnement, masque). C'est déjà le premier poste de démarrage (docs/32 : 58 → 114 programmes avec l'optique).

### 4.3 Budget réel par profil

Tableau en comptant le projecteur, qui est hors budget.

| Profil | Lumières dynamiques | Cartes d'ombre | Pire cas réaliste |
|---|---:|---:|---|
| Éco | 2 + 3 projections | 1 (auteur) + 3 projections | spot d'indice + lampe du robot + 3 projections : 5 lumières, 4 cartes 512² |
| Normal | 3 + 3 | 2 + 3 | 6 lumières, 5 cartes, dont peut-être une ponctuelle (6 passes) |
| Fluidité | 6 + 3 | 3 + 3 | 9 lumières, 6 cartes, plus reflets sur tous les pixels |

Le tableau de docs/03 ne montre pas ce cumul. Le profil « Fluidité » est le **plus lourd** (9 img/s contre 13 en normal, docs/32 M6), alors que son nom promet l'inverse.

### 4.4 Ordre des postes aujourd'hui (mesures relatives)

1. Filtrage PCF.
2. Résolution interne.
3. Ombre du soleil (hors éco).
4. Projecteur allumé.
5. Reflets (Fluidité).
6. Lumières dynamiques supplémentaires.

Le reste (tone mapping, contact, émissif, sonde, masque) pèse moins de 5 %. **Le JavaScript ne pèse que 3 % de l'image** (docs/32 § 5.2) : toutes les astuces utiles portent sur les pixels, les passes et les variantes de shaders.

## 5. Harmonie : logique, lisibilité et game design

| # | Constat | Effet pour le joueur | Gravité |
|---|---|---|---|
| H1 | **Pénombre** : la logique utilise un cône net (`illuminates`). L'image passe à pleine lumière seulement dans `angle × (1 − pénombre)` : 12° sur les 30° de la lampe du robot, 65 % de l’angle pour les spots de salle (pénombre 0,35). | Un capteur au bord du cône est actif sans paraître éclairé. **Corrigé le 2026-12-03** ([docs/engine/23](engine/23-parite-lumiere-logique-image.md)). | Moyenne |
| H2 | **Portée** : la logique éclaire jusqu'à `range`. Three atténue par `(1 − (d/range)⁴)²` : 35 % à 0,8 × range, 12 % à 0,9 × range. | Même effet en bout de portée. **Corrigé le 2026-12-03** (même lot). | Moyenne |
| H3 | **Murs sans plan** : dans une salle écrite à la main, la lumière traverse les murs à l'image (pas de masque), mais pas dans la logique (occlusion). | Une pièce voisine éclairée « à travers » le mur ; un capteur derrière le mur reste éteint. | Faible à moyenne |
| H4 | **Lampes hors budget** : luminaire brillant, aucune lumière émise. La logique la voit allumée (capteurs). | En éco, une salle à trois lampes semble éteinte aux deux tiers ; un capteur réagit à une lampe « qui n'éclaire rien ». **Corrigé le 2026-12-03** : les lampes sans créneau éclairent au sommet, 8 à la fois ([docs/engine/22](engine/22-lampes-fixes-au-sommet.md)) ; il ne reste que les salles de plus de 8 lampes sans ombre. | Moyenne |
| H5 | **Soleil et capteurs** : le soleil éclaire un capteur à l'image, mais la logique ne le compte pas. | Un capteur en plein soleil reste éteint. Les ADR le documentent, mais rien ne le montre au joueur. | Faible |
| H6 | **Noir sans repère** : les commandes inactives ne sont pas émissives. | Dans le noir, on ne trouve pas l'interrupteur qui rallume. | **Forte** pour le game design **Corrigé le 2026-12-03** ([docs/engine/24](engine/24-langage-lumineux.md)) : veilleuse des commandes en salle sombre. |
| H7 | **Langage lumineux non formalisé** : la couleur des témoins est celle de l'entité ; l'état se lit à l'intensité seulement ; aucun clignotement, aucune forme. | Pas de grammaire lisible d'un niveau à l'autre. Le daltonisme est couvert par la luminance seule. | Moyenne **Corrigé en partie le 2026-12-03** : un motif (clignotement des états temporaires) et quatre couleurs proposées ; pas de formes. |
| H8 | **Ombre du robot factice** : un carré étiré qui ne s'aligne pas sur les vraies ombres voisines ; aucune ombre sous sa propre lampe. | Incohérence visible à côté d'une lampe ombrée. | Faible |
| H9 | **Ombres de contact symétriques** sous une lampe latérale à ombre. | Une « double ombre » discrète. | Faible. Laissé (A7 écartée, [docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)). |
| H10 | **Apparence selon le profil** : le nombre de lampes allumées et les reflets changent avec le profil (métal assombri hors Fluidité). | Deux joueurs ne voient pas la même ambiance. Seuls les indices sont garantis. | Acceptée (règle), à encadrer. **Réduit le 2026-12-03** : en « Qualité », l'environnement n'éclaire plus les faces mates ([docs/engine/25](engine/25-reflets-cibles.md)) ; luminance moyenne de sept scènes à 1,06–1,64 fois celle de « Normal », au lieu de 1,13–3,22 fois ; puis 0,95–1,31 fois sans la lumière diffuse de l'environnement ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md) § 4). |
| H11 | **Miroirs mats** : aucune réflexion visuelle. | L'objet ne se lit pas comme un miroir avant d'y projeter. | Moyenne (affordance). **Corrigé le 2026-12-03** : reflet peint sur le verre, dans tous les profils ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md) § 5). |

## 6. Astuces proposées

Toutes respectent les règles du dépôt :
- aucun pixel dans la logique ;
- aucun indice retiré en éco ;
- pas de recompilation pendant le jeu ;
- comptes de lumières constants par groupe ;
- pas de dépendance nouvelle.

Gain **mesuré** = déjà chiffré en rendu logiciel. **Estimé** = à mesurer.

### A. Ombres

| ID | Astuce | Gain | Risque, coût d'intégration |
|---|---|---|---|
| **A1** | **PCF à une lecture matérielle** : patch de `getShadow`, comme on patche déjà les spots. Un `sampler2DShadow` filtré linéairement donne un PCF 2 × 2 gratuit. | **Mesuré +38 %** sans projection, +18 % avec (docs/32 M1) | Bords un peu plus durs. Test de lisibilité des ombres-indices requis. Faible. |
| **A2** | **Ombre-indice planaire analytique** : le maillage de la silhouette, aplati par une matrice de projection sur le plan récepteur désigné (mur ou sol), dessiné en sombre translucide et découpé au rectangle du récepteur. | Estimé : une carte et ses 5 lectures par pixel en moins. Netteté **identique dans tous les profils**, même géométrie que la logique. | Un seul plan récepteur, pas d'auto-ombrage. Réservé aux indices et à l'ombre du robot au sol (remplace H8). Moyen. **Écartée le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : borne haute +2 à +3 % (aucune ombre de lampe de salle), une seule salle livrée a une ombre-indice. |
| **A3** | **Plafonnier ombré = spot large vers le bas** à l'image (≈ 70°), la logique restant omnidirectionnelle (elle ne voit que le dessous de toute façon). | Estimé : 1 passe au lieu de 6 à chaque invalidation | Texels étirés en bord de cône, à mesurer. Faible. **Écartée le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : gain limité aux invalidations ; contredit la parité logique / image (ADR 0057). |
| **A4** | **Calques d'ombre** (`shadow.camera.layers`, déjà utilisé pour `OPTIC_LAYER`) : exclure des cartes des lampes le sol du rez-de-chaussée (il n’occulte rien au-dessus ; les planchers d’étage restent), les objets de moins de 10 à 15 cm (l'ombre de contact suffit) et, dans les salles à plan, les murs (le masque de pièce fait déjà le travail). Le soleil garde tout. | Estimé : moins de triangles et de remplissage par passe, surtout en ponctuelle | Vérifier qu'aucun petit objet n'est un indice d'ombre (drapeau explicite `castShadow: true` prioritaire). Faible. **Écartée le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : borne haute −3 à +1 % (cartes jamais redessinées, lampe du robot allumée). |
| **A5** | **Ombres amorties en mouvement** (M5) : projecteur et lampe du robot redessinés en carte de demi-taille, ou une image sur deux, tant que la tête bouge ; pleine taille à l'arrêt. | Estimé, pendant les rotations | Purement visuel. Faible. **Écartée le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : même borne que A4. |
| **A6** | **Proxy d'ombre des modèles importés** : nœuds `SHADOW_` (convention Blender, docs/05), sinon les boîtes `COL_`. Le maillage visible ne projette plus. Les maillages ouverts reçoivent `shadowSide: DoubleSide` ou un avertissement de l'importateur. | Estimé : de 8 000 à moins de 300 triangles par passe, ×6 en ponctuelle | Nouvelle règle d'import, migration non nécessaire. Faible. **Écartée le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : aucune salle livrée n'a de modèle importé ; import déjà limité à 8 000 triangles ; même borne que A4. |
| **A7** | **Ombres de contact orientées** : au chargement, étirer les carrés des objets statiques à l'opposé de la lampe allumée la plus proche (comme pour le robot). Recalcul à la commutation d'une lampe seulement. | Estimé : coût nul en régime, des ombres « directionnelles » pour les lampes sans créneau | Corrige H9. Faible. **Écartée le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : aucun gain de cadence ; une ombre de contact étirée se lirait comme une ombre portée. |

### B. Lumières

| ID | Astuce | Gain | Risque, coût d'intégration |
|---|---|---|---|
| **B1** | **Flaques de lumière peintes** : pour toute lampe sans créneau dynamique (hors budget, lumières du plan), un disque additif au sol (ellipse pour un spot) et une bande sur les murs proches, fusionnés en un appel. L'opacité suit l'état on/off. | Estimé : une salle éco garde l'allure d'une salle éclairée pour le prix des ombres de contact (1 %) | Corrige H4. Couleur de la lampe, intensité bornée. Faible. **Sans objet depuis le 2026-12-03** : une lampe sans créneau éclaire réellement sol, murs et objets, au sommet (ADR 0056). |
| **B2** | **Alignement de la logique et de l'image** : dériver l'angle Three de l'angle logique pour que le bord logique tombe au milieu de la pénombre (`angle_three = angle_logique / (1 − pénombre / 2)`). Faire de même pour la portée (portée visuelle = portée / 0,8). Ajouter un **test de parité d'éclairage** (sur le modèle de `optics-parity`) : sur des points échantillonnés, état logique contre atténuation Three au-dessus d'un seuil. | Aucun coût de rendu | Corrige H1 et H2. Changement visuel léger des salles existantes : contraste à revérifier. Faible. **Fait le 2026-12-03** ([ADR 0057](adr/0057-parite-lumiere-logique-image.md)) : angle visuel calculé pour laisser exactement la moitié de la lumière au bord logique (la formule ci-contre en laissait 54 à 66 %), portée visuelle = portée / 0,8, test `tests/light-parity.test.ts`. |
| **B3** | **Saut des lumières inutiles dans le shader** : dans le patch du masque, tester la pièce **avant** la BRDF, et ajouter un test de portée (`d > range` → suivant). Les branches sont cohérentes par pièce. | Estimé : élevé dans les salles à plan à plusieurs lampes | Dépend du texte de `lights_fragment_begin`, déjà verrouillé par un test. À mesurer sur HD 4400 (branchement dynamique). Moyen. |
| **B4** | **Masque de pièce pour les salles écrites à la main** : générer une grille depuis les murs solides quand il n'y a pas de plan, ou proposer « convertir en plan ». | Aucun coût supplémentaire (le masque existe) | Corrige H3. Moyen. **Non fait (2026-12-03, D31 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md))** : recensement des sept salles livrées sans plan qui ont des lampes — une seule (`demo-office`, alcôve derrière une porte) a des lampes de part et d'autre d'une cloison. |
| **B5** | **Lumière cuite par pièce** : pour les lumières statiques (plan, ou lampes « fixes » déclarées), calculer au chargement l'éclairement diffus par sommet des lots statiques. Les grandes faces sont subdivisées en mailles d'environ 0,5 m ; l'occlusion vient du lancer de rayons logique existant. Le résultat va dans un attribut `bakedLight`, multiplié par un facteur on/off par pièce (tableau d'uniformes, sans recompilation). | Estimé : les plafonniers du plan sortent du budget dynamique, donc ni BRDF ni ombre par pixel. Répond à « ombres fixes » de docs/03 sans outil externe. | Plus de triangles sur les murs, coût CPU au chargement : à mesurer. Gros lot. |
| **B6** | **Sonde par pièce** : quand le robot change de pièce (moment déjà calculé par `followPlan`), ajouter à la `LightProbe` existante les harmoniques des lumières cuites de cette pièce. Les objets mobiles et R-01 reçoivent alors une lumière cohérente. | Coût nul par pixel (la sonde est déjà là) | Complément de B5. Faible. |

### C. Ambiance et noir

| ID | Astuce | Gain | Risque |
|---|---|---|---|
| **C1** | **Veilleuses** : tout ce qui se manipule (`interactive`, commandes `showsState`) reçoit, à l'état inactif, un émissif minimal (0,1 à 0,15) de sa couleur. Les indices cachés (`reveal`) restent cachés. Règle de game design : *dans le noir, on voit ce qu'on peut toucher, pas ce qu'on doit trouver*. | Coût nul (paramètre de matériau existant) | Corrige H6. Faible. **Fait le 2026-12-03** ([docs/engine/24](engine/24-langage-lumineux.md), [ADR 0060](adr/0060-langage-lumineux-et-salle-noire.md)) : salles sombres seulement ; commandes qui ont un témoin dans le kit (interrupteur, terminal, serrure, socle, boutons, projecteur à disquette). Luminance du témoin éteint 0,011 → 0,277 en « Normal ». |
| **C2** | **Plancher de noir** : ambiance minimale bleutée (≈ 0,03) recommandée, et une règle `level-checks` « salle sombre : commande sans veilleuse » ou « salle sombre sans lampe allumée ni lampe du robot ». | Coût nul | Guide auteur. Faible. **Fait le 2026-12-03** ([docs/engine/24](engine/24-langage-lumineux.md), [ADR 0060](adr/0060-langage-lumineux-et-salle-noire.md)) : deux avertissements de `level-checks` (plancher 0,03, jamais imposé) ; en plus, les reflets par défaut d'une salle sombre suivent l'ambiance (« Qualité » : 0,135 → 0,037). |
| **C3** | **Ambiance unique en SH** : convertir l'hémisphère en coefficients SH (bandes 0 et 1) dans la même sonde. Un seul terme d'ambiance, prêt pour les sondes par pièce (B6). | Négligeable, simplification | Faible. **Sans objet (2026-12-03)** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : préparait B6, sans objet. |
| **C4** | **La lampe du robot comme lumière de survie** : dans une salle sombre sans spot d'indice, sa carte d'ombre est prioritaire, même en éco. Le coût reste borné : 512², redessinée au mouvement, ou ombre planaire au sol par A2. | Coût d'une carte 512² au mouvement | Conforme à la règle (aucun retrait). À trancher. |

### D. Voyants, LEDs, lumières d'information

| ID | Astuce | Gain | Risque |
|---|---|---|---|
| **D1** | **Témoins non tone-mappés** (`toneMapped: false`) à l'état actif : couleur saturée garantie sous le tone mapping neutre, comme les écrans. | Coût nul | Faible. **Écarté sur mesure le 2026-12-03** : le témoin allumé a déjà la saturation de sa couleur (0,590 pour 0,600) ; gain de 5 % de luminance au plus. |
| **D2** | **Langage lumineux commun** (données, pas code) : fixe = état stable ; clignotement lent = attend une action ; clignotement rapide = erreur ; et des couleurs réservées. Cyan = R-01 (lampe `e0faff`, yeux `7fe8ff`), vert = validé (`5df08f`, déjà sur la batterie), ambre = manipulable, rouge = défaut. Le Studio propose ces jetons sans les imposer. | Coût nul | Corrige H7, aide le daltonisme (motif plus couleur). Faible. **Fait en partie le 2026-12-03** ([docs/engine/24](engine/24-langage-lumineux.md)) : fixe / clignotement des états temporaires, couleurs proposées dans l'onglet Ambiance. Non faits : clignotement rapide d'erreur (aucun état d'erreur dans le monde), couleurs réglables par niveau (la couleur de l'entité est prioritaire). |
| **D3** | **Clignotements quantifiés et synchronisés** : une horloge commune (1 ou 2 Hz) pour toutes les LEDs et faces de console. Tous les témoins basculent dans la même image, la signature de rendu ne change qu'aux fronts : au plus 2 à 4 rendus par seconde pour les seuls clignotements, et le mode idle est préservé. | Évite des rendus désynchronisés | Option « animations réduites » respectée (fixe). Faible. **Fait le 2026-12-03** ([docs/engine/24](engine/24-langage-lumineux.md), [ADR 0060](adr/0060-langage-lumineux-et-salle-noire.md)) : horloge commune à 1 Hz lue dans le temps de simulation ; fronts mesurés toutes les 500 ms ; deux images par seconde au plus, seulement pendant qu'un délai court. |
| **D4** | **Halo factice** : un quad additif face caméra par témoin actif, instancié (un appel pour tous). Taille bornée à l'écran. Décoratif, désactivable ; le témoin reste lisible sans lui. | Lisibilité à distance sans bloom (le post-traitement est exclu) | Surcharge locale minime. Faible. **Écarté le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : décoratif, transparence en plus ; les jumelles répondent à la lecture à distance. |
| **D5** | **Témoins instanciés** : une `InstancedMesh` par géométrie de témoin du kit, couleur et émissif par instance. Plus de bascule de matériau. | Estimé : de N appels à 1 par type de témoin | Refonte modérée de `kit/scene.ts`. Moyen. **Écarté le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : même mécanisme que la fusion des corps (D26), mesurée sans gain. |
| **D6** | **Lumière d'info sans lumière** : un écran ou une LED qui « éclaire » son bureau reçoit une petite flaque peinte (B1) de sa couleur, jamais une `Light`. | Coût nul en budget | Faible. **Sans objet (2026-12-03)** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : dépendait de B1. |

### E. Matériaux et reflets

| ID | Astuce | Gain | Risque |
|---|---|---|---|
| **E1** | **Reflet spéculaire analytique** (tous profils) : dans le shader des finitions métal et brillant, un dégradé ciel/sol (couleurs de l'hémisphère) pondéré par un Fresnel de Schlick. Aucune texture lue. Remplace le bricolage « métallicité × 0,4 ». | Estimé : quelques opérations sur les seuls pixels métal ou brillant | Rend l'apparence plus homogène entre profils (H10). Faible. **Écarté le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : le reflet sur ces pixels coûte jusqu'à 18 % en « Normal » quand il lit une texture ; l'écart entre profils est réduit autrement (reflet sans lumière diffuse). |
| **E2** | **Environnement ciblé** : en Qualité, `envMap` posée seulement sur les matériaux métal et brillant, au lieu de `scene.environment` qui fait payer murs et sols. PMREM de petite taille. | Estimé : le coût des reflets limité à leur part d'écran ; peut ouvrir des reflets en normal après mesure | Faible. **Fait le 2026-12-03** : règle sur la rugosité et la métallicité (≤ 0,45 ou ≥ 0,4), environnement inchangé (pas de PMREM réduit), mesuré +34 à +72 % en « Qualité » ; reflets en « Normal » mesurés ensuite à −17 % sur trois scènes sur cinq, écartés ; lumière diffuse de l'environnement retirée ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md) § 4). |
| **E3** | **Miroirs « vus »** : une capture cubique 32 à 64² par miroir (ou une seule par salle), faite au chargement et sur invalidation, jamais par image. Seuls les pixels du miroir la lisent. Repli éco : E1 avec un Fresnel fort. | Une passe à l'invalidation, coût par pixel limité au miroir | La logique optique est inchangée. Corrige H11. Moyen. **Remplacé le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md) § 5) : reflet peint sur le verre (4 triangles, tous profils) ; pas de capture. |
| **E4** | **Lambert pour les surfaces très mates** (rugosité ≥ 0,95 : moquette, tissu, plâtre) | Mesuré +1 % en rendu logiciel, inconnu sur GPU | **À mesurer avant toute décision** (docs/32). Faible. **Écarté le 2026-12-03** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : +1 %, sous le seuil. |
| **E5** | **Renommer « Fluidité » en « Qualité »** (M6) et corriger le commentaire de `setReflective` (normal aussi). | — | Faible. |

### F. Maillages adaptés aux ombres (contrat auteur et moteur)

1. **Fermés et épais** :
   - un ombreur est un volume fermé, d'au moins 2 cm d'épaisseur (au-dessus des biais du § 3.7) ;
   - pas de plan seul ni de doubles faces coplanaires ;
   - le kit respecte déjà cette règle ; les modèles importés sont contrôlés à l'import (A6).
2. **Proxy plutôt que détail** : au plus 300 triangles pour un proxy d'ombre, et des formes simples (boîtes, prismes). La silhouette compte, pas le détail.
3. **Rôle explicite** :
   - l'inspecteur montre « projette une ombre : oui / non / proxy » ;
   - un objet marqué indice d'ombre n'est jamais exclu par A4.
4. **Mesure dans le Studio** : triangles et appels de chaque passe d'ombre (`renderer.info` pendant la passe), lumière par lumière, dans le calque de débogage « Lumières ».

## 7. Grille d'usage harmonisée

Une seule technique par besoin, partout.

| Besoin de jeu | Technique | Coût | Profils |
|---|---|---|---|
| Ombre-indice | Spot d'indice avec carte (aujourd'hui), puis A2 planaire quand le récepteur est un plan | 1 carte, ou les triangles du gabarit | Tous, garanti |
| Ambiance d'une pièce | Hémisphère et sonde SH (C3) ; lumière cuite (B5) pour les plafonniers | ~0 par pixel | Tous |
| Lampe commutée par une énigme | Lumière dynamique du budget, plus flaque peinte (B1) si elle perd son créneau | 1 BRDF par pixel | Tous (repli B1) |
| Plafonniers générés par le plan | B5 et B6 ; en attendant, `followPlan` et B1 | ~0 | Tous |
| Lampe du robot | Spot dynamique, ombre si créneau (C4 dans le noir) | 1 BRDF (+ carte 512²) | Tous |
| Projecteur photo | Inchangé (3 spots au plus) ; A5 en mouvement | élevé, borné | Tous |
| Objets posés | Ombres de contact, orientées par A7 | 1 appel | Tous |
| Ombre du robot | Carré de contact ; A2 au sol sous une lampe | 1 à 2 appels | Tous |
| Témoins et LEDs | Émissif, veilleuse C1, D1 à D3 ; D4 et D5 si mesuré | ~0 | Tous (D4 décoratif) |
| Écrans | `MeshBasic`, `CanvasTexture` repeinte au changement (existant) | 1 appel | Tous |
| Métal, brillant | E1 partout ; E2 en Qualité | quelques opérations | Tous / Qualité |
| Miroirs | E3 (capture rare), sinon E1 | pixels du miroir | Tous |
| Noir | Plancher C2, veilleuses C1, lampe du robot | ~0 | Tous |

## 8. Lots proposés, dans l'ordre

Chaque lot :
- ajoute une scène reproductible ;
- passe `typecheck`, `lint`, `test`, `build` et l'e2e de lisibilité ;
- mesure B02 (et B04 si le projecteur est touché) en rendu logiciel, en notant « non qualifié matériel » tant que HD 4400 / HD 520 n'ont pas tourné.

| Lot | Contenu | Pourquoi d'abord |
|---|---|---|
| **LO-1** | A1 (PCF une lecture) et test de lisibilité des ombres-indices en éco, normal et Qualité | Gain mesuré le plus fort, faible risque |
| **LO-2** | B2 (alignement logique/image) et test de parité d'éclairage ; E5 | Cohérence de jeu, coût de rendu nul. **Fait** (E5 le 2026-12-02, B2 le 2026-12-03 : [docs/engine/23](engine/23-parite-lumiere-logique-image.md)) |
| **LO-3** | C1, C2, C4, D1, D2, D3 : veilleuses, plancher de noir, ombre de la lampe du robot dans le noir, témoins non tone-mappés, langage lumineux réglable dans le modal du niveau, clignotement synchronisé, règles `level-checks`, total du budget affiché (projecteur compris) | Game design du noir et des témoins, coût nul **Fait le 2026-12-03** ([docs/engine/24](engine/24-langage-lumineux.md)) : C1, C2, D2 en partie, D3 ; C4 fait auparavant (ADR 0046) ; D1 écarté sur mesure. |
| **LO-4** | B1 (flaques peintes) et A7 (contact orienté) | Fin de la « salle éteinte » en éco pour le prix d'un appel. **Clos le 2026-12-03** : B1 sans objet (ADR 0056), A7 écartée ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)). |
| **LO-5** | A4 (calques d'ombre), A6 (proxys `SHADOW_`), règles F | Moins de travail par passe, contrat d'import. **Clos le 2026-12-03, écarté sur mesure** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)) : passes d'ombre sans effet mesurable en rendu logiciel. |
| **LO-6** | E1 (spéculaire analytique), E2 (environnement ciblé), E3 (miroirs) | Matériaux homogènes entre profils. **E2 fait le 2026-12-03** ([ADR 0061](adr/0061-reflets-cibles.md), [docs/engine/25](engine/25-reflets-cibles.md)) : « Qualité » +34 à +72 % d'images par seconde en rendu logiciel. E1 écarté, E3 remplacé par un reflet peint ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)). |
| **LO-7** | A2 (ombre planaire : indice et robot) | Indice net partout, une carte en moins. **Clos le 2026-12-03, écarté sur mesure** ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md)). |
| **LO-8** | B5 et B6 (lumière cuite par pièce et sonde), lumières fixes déduites par le moteur (ADR 0045) | Plus gros gain structurel pour les salles à plan, plus gros lot. **Fait le 2026-12-03 sous une autre forme** ([ADR 0056](adr/0056-lampes-fixes-au-sommet.md), [docs/engine/22](engine/22-lampes-fixes-au-sommet.md)) : lampes sans ombre calculées au sommet à chaque image, 8 à la fois, sans donnée cuite ni sonde ; toutes les lampes éclairent dans tous les profils ; cadence inchangée en rendu logiciel, économie par pixel non mesurée sur matériel |
| **LO-9** | A3, A5, B3, B4, D4, D5, E4, selon mesures | Gains à confirmer sur GPU réel. **Clos le 2026-12-03** : tous mesurés ou instruits, aucun gardé ([docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md), ADR 0049, D31) ; à réévaluer seulement si la qualification matérielle contredit ces mesures. |

## 9. Décisions du concepteur (2026-12-02)

Consignées dans l'[ADR 0045](adr/0045-budget-lumiere-complet-et-lumieres-fixes.md) et dans le tableau de [docs/03](03-performance.md).

1. **Budget** : les spots du projecteur **sont comptés** dans le total par profil, avec des créneaux réservés (plafond de docs/27 inchangé). Ils ne prennent pas ceux des lampes de salle.
2. **C4 accepté** : dans une salle sombre (pas de soleil, ambiance sous 0,4), la lampe du robot projette une ombre dans tous les profils, éco compris. Cela donne un créneau de plus, décidé au chargement.
3. **Langage lumineux (D2)** : proposé par défaut, réglable par niveau dans le modal « Réglages du niveau » (onglet Ambiance, section « Langage lumineux » : couleurs, motifs de clignotement, intensité des veilleuses).
4. **Lumières fixes (B5)** : pas de champ pour l'auteur. Le moteur déduit le rendu des paramètres de la lumière. Spot d'indice, lampe à `shadows` et lampe portée par un objet mobile restent dynamiques. Toute autre lampe, commutée ou non, devient fixe : lumière cuite et sonde par pièce, commutation par un facteur allumé/éteint.

**Lots mis à jour** :
- LO-3 comprend C4, les réglages du modal et le champ facultatif du schéma ;
- LO-7 se limite à A2 ;
- LO-8 applique la classification de la décision 4. Fait le 2026-12-03 : la classification est appliquée par `planLights` ; la lumière n'est pas cuite mais calculée au sommet (ADR 0056), et B6 n'a plus d'objet (les objets mobiles sont éclairés par les mêmes lampes).
