# Suivi d’avancement — moteur, Sandbox et étapes suivantes

Mis à jour le 2026-12-01 : AGI-R Lab refondu (en-tête, panneaux sur les bords, arborescence par pièces, ambiance à trois soleils), plan d’étage en deux modes Stylo et Main, CI en six shards. Ce document résume où en sont le moteur et AGI-R Lab et ce qu’il reste à faire, dans l’ordre recommandé. Le détail des preuves, des mesures et des limites est dans [STATUS](STATUS.md). Les critères d’acceptation des lots sont dans la [roadmap](08-roadmap.md) et dans la [spécification Sandbox](15-sandbox-objectives.md).

**Légende.** ✅ fait et testé (unitaire et e2e) · 🟡 partiel · ⬜ à faire · 🔬 qualification matérielle à faire (rien n’est qualifié sur anciens PC tant qu’aucune mesure n’existe).

## 1. Moteur (lots P0–P9)

| Lot | État | Ce qui existe | Ce qui manque |
|---|---|---|---|
| P0 Socle | ✅ | TypeScript strict, Vite, horloge fixe 30 Hz, rendu 20/30 FPS, bus, schémas validés et migrés (v1 → v2 → v3 → v4) | — |
| P1 Rendu | 🟡 🔬 | WebGL 2, kit low poly à matériau unique, fusion statique par matériau, R‑01 fusionné par pièce, rendu à la demande au repos, ombres sur invalidation, budgets de lumières par profil, matériaux de surface procéduraux, textures importées, marquages | Mesures GPU (B01/B02), résolution des surfaces par profil |
| P2 Robot et collisions | ✅ 🔬 | R‑01 low poly par défaut (< 600 triangles), chenilles, tête orientable et abaissable, lampe, photo, zoom, pince ; rampes, marches de 7 cm, chute, passages bas ; caméra 3e personne proche, lissée, qui regarde aussi le plafond et choisit la vue dégagée la moins coûteuse près des murs ; boîtes de collision composées (passer sous une table) | Empilement des objets portés, collisions orientées (OBB) |
| P3 Blender | 🟡 | Export et import GLB de salle avec `agirId`, `agirAsset` et `agirIndicator` ; packs de kit et de textures éditables dans Blender ; **modèles importés** (catalogue « Mes modèles », pièces `PIVOT_`/`SLIDE_` et clips pilotés par signal, collisions `COL_`, réimport non destructif avec mapping et annulation, addon Blender, [docs/37](37-modeles-importes.md)) ; allers-retours réels testés avec Blender 5.3 | Collision des pièces mobiles, ancres et sockets (`INT_`, `SOCKET_`, `ANCHOR_`), LOD, mesure sur matériel ancien |
| P4 Mécanismes | ✅ | 41 types de mécanismes (dont le marquage peint et la console AGI-R), disquettes avec ports typés, table de traits exhaustive, ascenseurs (bouton, cycle, auto), lampes commandables, capteurs de lumière | Règles d’actions générales |
| P5 Optique | 🟡 🔬 | Rayons, miroirs, filtres, photo projetée par un vrai projecteur (focale fixe, débordement, ombre), secrets visuels par images (photo de A projetée sur B, partage et moiré, calage géométrique), ombres-indices par spot garanties dans tous les profils | B04 |
| P6 Salles et sauvegarde | ✅ | Campagne de 7 salles, sauvegarde v2 avec instantanés complets, essais de batterie, reprise, objets transportés entre salles, carnet du robot | Playtest humain |
| P7 AGI-R Lab (Studio) | 🟡 | Interface unique : en-tête Charger/Exporter/Nouvelle scène/Plan/Éditer/Éclairage, catalogue par familles et arborescence par pièces à gauche, inspecteur adapté à la sélection à droite, outils et cube de vue. 12 salles de présentation chargées à la demande, rejeu vérifiable, édition dans la vue 3D, matériaux par face (rugosité, émission), textures et marquages, salle exportée avec ses images en un fichier. Plan d’étage : pièces, murs, ouvertures typées, thèmes, Stylo et Main, structure verrouillée en 3D | Cotes et sélection multiple du plan (PL-2c, PL-2d), niveaux (PL-5), qualification matérielle (E7) |
| P8 Benchmarks et Pages | 🟡 🔬 | CI, Pages, B07, scénarios B01–B06 avec export, endurance de 50 changements de salle (e2e, textures et canvas stables) | Mesures B01–B06 sur matériel réel |
| P9 Contenu | 🟡 | Campagne « Complexe R‑01 » terminée au clavier en e2e ; salle de démo à taille humaine (bureau 2,50 m, porte, planche, table) | Playtests humains, difficulté, nouvelles salles utilisant rampes, lumières et batterie |
| BOOT-V5 Démarrage | ✅ 🔬 | Logo V5 au premier démarrage, carte compacte ensuite, fond limité au démarrage, code TypeScript testé, catalogue versionné de 25 transmissions | Temps de boot mesuré, B07 sur matériel cible |
| LS Réglages de niveau | 🟡 | LS-1 à LS-3 : schéma v12, panneau « Niveau », 8 capacités `start` / `disk` / `off`, installation par disquette, scène « Modules du robot » | LS-4 diagnostics auteur, LS-6 ressources, LS-7 presets |
| GP Ghost Protocol | ✅ | GP-1 à GP-3 : schéma v13, résultat `ghost`, Studio, scène « Archives fictives », archive statique jamais chargée | Export d'archives depuis le Studio (facultatif) |

## 2. Sandbox (lots SB)

| Lot | État | Livré | Reste |
|---|---|---|---|
| SB‑01 Socle Lab/session | ✅ | Catalogue léger chargé à la demande, pause, pas d’un tick, actions typées au tick, instantané et restauration, jeton contre les chargements obsolètes | Extraire caméra et entrées de `session.ts` (HUD et photo extraits) |
| SB‑02 Éditeur commun | 🟡 | AGI-R Lab : phases S1 et S4 livrées, S2 et S3 en grande partie (réglages par type, alignement, fichiers, plan d’étage dans le Lab) | Référentiel local et pivots (S2), retrait de l’ancien plan 2D (S3, PL-8), composants (S5), OBB (S6) : [guide du Studio](20-agir-studio.md) |
| SB‑03 Matériaux et textures | 🟡 | 10 matériaux procéduraux par face à taille réelle, textures importées, pack GLB, marquages et indices | Décalage du motif, résolution par profil |
| SB‑04 Photo et projecteur | 🟡 | Photo avec exposition automatique, vrai projecteur (multi-faces, ombres), secrets visuels par images et calage sur écran | Calage d’écrans au sol ou au plafond |
| SB‑05 Préhension | 🟡 | Pince, miroir mobile, pose contrôlée | Ancres de prise, objets plus variés |
| SB‑06 Lumière et ombres | ✅ | Ambiance, soleil optionnel, 6 styles de lampe, spots, budgets, ombre-indice garantie, capteurs, créneaux d’ombre par profil (lampes ponctuelles, lampe du robot, ADR 0016), panneau « Éclairage » du Studio, salle « Une seule lampe » | Débogage des cartes d’ombre, éclairage précalculé |
| SB‑07 Physique étendue | 🟡 | Terrain cinématique, gravité du robot, petit saut (ADR 0017), chenilles suspendues qui suivent le sol (dévers, bosses, pentes), ascenseurs, escaliers, blocs poussés qui franchissent un rebord de 7 cm, tombent, s’empilent (poids de la pile sur les plaques) et montent en ascenseur ; poussée au contact en roulant, jusqu’au contact d’un obstacle, avec ce qui est posé dessus, et pas de E de 2 à 10 cm (ADR 0086) | OBB, empilement des objets portés |
| SB‑08 Diagnostics et rejeu | ✅ | Rejeu versionné, export JSON, vérification dans la page, couches de débogage (collisions, lumières, zones) | — |
| SB‑09 Persistance et échanges | ✅ | Schéma v4, migrations, brouillon Studio, pack de kit actif, base locale de textures et pack de textures, salle + images en un fichier validé (`agi-r-room-bundle` v1) | — |
| SB‑10 Benchmark et gate | 🟡 🔬 | B07, B01–B06 (protocole complet et essai court), critères du profil normal, endurance, budgets de lumières | Mesures B01–B06 sur matériel |
| AN Atelier d’animation | ✅ 🔬 | Mode « Animer » du Studio : comportements prêts à l’emploi, timeline multipiste, capture de poses, contrôleurs reliés aux signaux, convoyeur fonctionnel, séquences avec attentes, cinématiques (caméras virtuelles, R‑01 par ses vraies capacités), aperçu non destructif, import/export ; sept scènes ANIM‑01 à ANIM‑07 ([docs/39](39-atelier-animation.md), [guide](40-guide-animations.md)) | Rotation et échelle sans effet sur les collisions, pas de remplacement de texture par clé, mesure sur matériel ancien |

## 3. Étapes suivantes : Sandbox entièrement éditable et personnalisable

Objectif : construire, habiller et tester une pièce entière dans la Sandbox, sans passer par le JSON, avec des textures pour les murs, le sol et le plafond. Ces textures servent de style ou portent des indices (symboles, codes, marquages au sol). Chaque étape est une tranche jouable et testée, dans l’ordre.

### E1 — Mode Édition dans la Sandbox (SB‑02) — ✅ livré
- Fait : bouton « Éditer »/« Jouer », simulation en pause, vue sans fusion statique, sélection au clic par rayon sur les boîtes de collision, contour de sélection, glisser sur le plan horizontal avec grille (25, 10, 5 cm ou libre), une commande annulable par glisser, flèches, `R` quart de tour, `Suppr`, `Échap`, `Ctrl+Z`/`Ctrl+Y`. Inspecteur : nom, position, taille, couleur, surface, marquage, signaux, dupliquer, supprimer, centrer la vue. Palette commune avec le Studio. « Jouer » relance depuis le document édité ; « Ouvrir dans Studio » exporte le document en cours d’édition.
- Preuves : e2e « édite la salle dans la vue 3D » (sélection, glisser aligné, quart de tour, trois éléments, liaison annulée puis rétablie, jeu puis retour sans perte) ; tests unitaires du rayon, du plan, de la grille et de la palette ; aller-retour édition puis jeu identique sur les 29 scènes.
- Écarts : le déplacement vertical passe par le champ Y, pas par la souris ; prefabs et arbre de scène restent dans le Studio ; en édition, un changement de lampe reconstruit la vue.

### E2 — Rotation versionnée (schéma v4) — ✅ livré
- Fait : `yaw` par quarts de tour, migration v2/v3 → v4 sans perte, collisions exactes (largeur et profondeur permutées), directions monde tournées (pentes, faces, courses, axes, visées, marquages). Bouton « Tourner ¼ » dans le Studio et la Sandbox.
- Rotation libre : livrée pour le décor, le mobilier et les blocs (angle quelconque, collisions en tranches, [ADR 0023](adr/0023-rotation-libre-par-tranches.md)). Les mécanismes gardent les quarts de tour tant que les OBB ne sont pas testées.

### E3 — Matériaux de surface procéduraux (SB‑03) — ✅ livré, mesures à faire
- Fait : béton, métal brossé, tôle à pastilles, carrelage, bois, peinture écaillée, caillebotis, panneaux industriels, briques, bandes de sécurité. Champ `surface` avec `material`, `tint`, `scale` et remplacements par face. UV en mètres, motif continu d’un mur à l’autre. Un matériau par identifiant et des lots statiques groupés par matériau. Scène « Matériaux et marquages » : 34 appels de rendu en jeu, mesurés en rendu logiciel.
- Écarts : textures générées à 256 px dans tous les profils (pas 512/1 024) ; `offset`, `rotation`, `roughness` et `metalness` non exposés ; pas de capture comparée avec tolérance ni de budget de matériaux affiché.

### E4 — Textures importées et pack de textures — ✅ livré
- Fait : import PNG, JPEG ou WebP dans le Studio, type reconnu par les octets, 8 Mio et 2 048 px au plus, 64 textures, identifiant `tex-` + empreinte SHA-256. Les textures sont stockées dans IndexedDB et revalidées à chaque lecture. Secours visible si la texture manque. Elles sont utilisables par les surfaces et les marquages, dans le Studio, la Sandbox et le Player. Pack GLB exporté, retouché dans Blender (script `tools/blender/texture_roundtrip.py`) et réimporté avec les mêmes identifiants.
- Écarts : import depuis la Sandbox (elle utilise les textures déjà importées) ; mipmaps toujours actives, y compris pour les indices.

### E5 — Décalques et indices peints — ✅ livré, lisibilité pixel à mesurer
- Fait : mécanisme `decal` (texte, 10 symboles ou texture importée) sur n’importe quel côté de sa boîte. L’option `clue` n’est jamais fusionnée ni remplaçable par un modèle, et une légère émission la garde lisible. Révélation `always`, `robot-lamp` ou `light`, calculée par le monde à chaque tick, rejouable et câblable. Dans la scène « Matériaux et marquages », le code peint au plafond ouvre le terminal, une flèche au sol n’apparaît que sous le plafonnier et un œil seulement sous la lampe du robot. L’e2e vérifie ces révélations en profil économique.
- Contraste sur capture : mesuré pour l’œil, la flèche au sol et le code au plafond (e2e « lisibilité mesurée », rapport WCAG ≥ 3:1). L’ombre-indice reste à mesurer.

### E6 — Styles de salle (thèmes) — ✅ livré
- Fait : cinq styles (atelier industriel, laboratoire propre, chaufferie, archives, veille de nuit) appliqués en une commande annulable dans le panneau de la salle du Studio. L’enveloppe est détectée par la géométrie. Mécanismes, marquages et faces à image sont conservés. La logique est identique, vérifiée par rejeu sur les salles de la campagne.
- Écart : la teinte du décor du kit ne change pas.

- Préréglages qui combinent les matériaux du sol, des murs et du plafond, l’éclairage, la teinte du kit et le décor : atelier, laboratoire propre, chaufferie, archives.
- Appliquer un style passe par une seule commande annulable. La couleur des luminaires et l’ambiance sont réglées ensemble.
- **Acceptation** : changer de style sans modifier la logique ni la solution (test de rejeu identique avant et après).

### E7 — Échanges, Blender et qualification
- ✅ Salle et textures importées qu’elle utilise dans un seul fichier versionné, validé avant tout enregistrement, réimporté avec les mêmes identifiants.
- ✅ L’export GLB inclut les UV et les textures des surfaces, textures importées comprises ; le pack de textures est séparé. Aller-retour Blender testé avec une texture modifiée.
- ✅ Mesure de la mémoire des textures (octets estimés, `data-texture-bytes`), budget de moins de 128 Mio vérifié en e2e. Endurance de 50 changements de salle texturée testée en e2e (textures et canvas stables, +1,5 Mo de tas après ramasse-miettes).
- Qualification matérielle B01–B06 sur anciens PC : tant qu’elle n’est pas faite, tout reste **NON QUALIFIÉ**.

## 4. Dettes techniques suivies

- `session.ts` mélange encore entrées, caméra et cycle de vie (568 lignes) ; la ligne d’état, le compteur de mesures (`session-hud.ts`) et la prise de photo (`session-photo.ts`) en sont sortis avec leurs tests. Reste à extraire la caméra et les entrées.
- Les objets portés à la main ne s’empilent pas ; collisions alignées sur les axes (pas d’OBB).
- Les rampes ne bloquent pas les rayons ; la pente est limitée à 0,3 par le schéma.
- Aucun temps GPU ni aucune mémoire vidéo mesurés ; la CI teste les fonctions, pas les performances matérielles.
- Pas de playtest humain de la campagne ni des nouvelles scènes.

## 5. Avant la bêta : ce qui reste, par priorité

La pré-bêta est livrée ([guide](11-beta.md)). Cette section ordonne les « Reste » des tableaux ci-dessus pour atteindre la bêta. Les critères de sortie sont ceux des lots : [roadmap](08-roadmap.md), [spécification Sandbox](15-sandbox-objectives.md), [guide du Studio](20-agir-studio.md). 🧑 demande une personne ou du matériel réel ; le reste se fait dans le dépôt.

**Bloquant**
1. ✅ **Scénarios B01–B06** (P1, P2, P5, P8, SB‑10) : six scénarios déterministes dans Benchmark (graine, trajectoire en ticks, 10 s + 120 s, 3 passes, temps GPU si disponible, critères du profil normal, export JSON et CSV). Mode d’emploi dans le [guide de la pré-bêta](11-beta.md).
2. **Qualification sur anciens PC** 🧑 (P8, SB‑10) : passer B01–B06 sur les machines cibles, puis ajuster les profils par ADR. Rien n’est mesuré sur matériel.
3. 🟡 **Contenu** (P9) : le « Puits des niveaux » est ajouté entre la chambre forte et le cœur. Il comporte un escalier, une mezzanine et un lest poussé dans le vide sur une plaque qui ouvre la sortie. Reste à faire : une salle qui combine ascenseurs, lumières et marquages, batterie et secrets visuels, et une énigme composée sur plusieurs salles autre que le code de la chambre forte.
4. 🟡 **Lisibilité des indices mesurée** (P5, E5) : la photo du robot capture l’image rendue et indique où se trouve chaque indice. L’e2e calcule le rapport de contraste WCAG entre l’indice et son fond, en économique et en normal :
   - œil révélé par la lampe du robot : 13,6:1 en économique, 13,1:1 en normal ;
   - flèche au sol révélée par le plafonnier : 10,5:1 en économique, 8,9:1 en normal ;
   - code au plafond, tête levée : 5,9:1 en économique, 6,0:1 en normal.

   Seuils : 3:1 au moins, et en économique au moins 80 % du contraste mesuré en normal. Reste à mesurer : l’ombre-indice, qui est une ombre et non un marquage.
5. **Playtests humains** 🧑 (P6, P9), sur la campagne complétée, puis corrections.

**Si la bêta s’ouvre aux créateurs** (SB‑02, phases S2–S6 du guide du Studio)
6. 🟡 **Plan 2D dans le Studio** (S3) : le plan d’étage est livré ([ADR 0019](adr/0019-plan-d-etage.md)), avec le bouton « Plan » dans l’en-tête. On y trace les pièces, les portes et les textures par pièce, en créant une salle ou en reconstruisant celle en cours, et la structure est verrouillée en 3D. L’audit et la conception de la suite sont dans [docs/23](23-plan-etage-et-niveaux.md) ([ADR 0021](adr/0021-niveaux-et-ouvertures.md), proposé) :
   - PL-1 : modèle v2 et arborescence Niveau → Pièce ;
   - PL-2 : confort d’édition 2D ;
   - PL-3 : pièces composées ;
   - PL-4 : ouvertures typées ;
   - PL-5 : niveaux ;
   - PL-6 : escaliers et ascenseurs ;
   - PL-7 : murs ;
   - PL-8 : bâtiments en plusieurs salles et retrait de l’ancien outil 2D.

   Étude des outils d’édition 2D : [docs/24](24-outils-plan-2d.md). L’édition tient en deux modes, **Stylo** (crée : pièce, pièce collée à un mur, cloison, ouverture, selon le geste) et **Main** (modifie : déplacer, poignées, supprimer), avec une barre contextuelle. PL-2 est découpé en quatre lots :
   - ✅ PL-2a : modules, modes, zoom, annuler ;
   - 🟡 PL-2b : gestes du stylo et barre contextuelle livrés ; restent les poignées et l’aimantation aux bords voisins ;
   - ⬜ PL-2c : cotes, guides, problèmes sur le plan ;
   - ⬜ PL-2d : sélection multiple, copier/coller, appliquer un thème.

   PL-3 (formes de pièce) est livré en grande partie : une pièce peut avoir toute forme à murs droits (L, T, U…). Au stylo, on la trace angle par angle, on l’agrandit depuis l’intérieur ou on l’entaille depuis l’extérieur ; la main déplace un seul côté d’un L et fusionne deux pièces voisines de toute forme.

   Murs en biais et verre : en attente du moteur (S6, verre).
7. Règles d’actions générales « quand… alors… » (P4).
7 bis. 🟡 **Inspecteur et apparence** ([docs/25](25-inspecteur-apparence.md)) :
   - ✅ IA-1 : ordre Nom, Apparence, Interactions, Emplacement et taille ;
   - ✅ IA-2 : finitions utilisables ;
   - ✅ IA-5 : placement UV et sa fenêtre ;
   - ✅ IA-3 : panneau d’affichage « Image » ;
   - ✅ IA-4 : huit nouveaux matériaux ;
   - 🟡 IA-6 : portes, sortie, interrupteur, bouton temporisé, objets à collecter, socles, blocs, plaques et saisissables livrés ; restent le texte libre des panneaux, les capteurs et la logique.
8. Référentiel local et pivots (S2) ; composants ajoutables (S5) ; OBB pour tourner librement les mécanismes (S6 ; le décor tourne déjà librement).
9. Éléments manquants du catalogue, à trier pour la bêta : pistons, relais, lentilles, verre, lumière directionnelle par salle, zones et trajectoires libres. Les sons sont livrés : sons synthétisés par type de mécanisme, avec un réglage « Sons » ([ADR 0015](adr/0015-sons-synthetises.md)) ; restent le volume et les ambiances par salle.

**Ensuite**, selon les mesures et les retours : proxys de collision, ancres, pivots et animations depuis Blender (P3) ; empilement des objets portés et ancres de prise (SB‑05, SB‑07) ; résolution des surfaces par profil et décalage du motif (SB‑03) ; reflets hors profil fluide (après #2) ; rayons bloqués par les rampes ; calage d’écrans au sol ou au plafond à vérifier en scène (SB‑04) ; dettes de la section 4.
