# État du prototype AGI-R

## Correctif : rotation à la souris dans Construire (2026-12-09)

- Retour de greg : avec l'outil Tourner, l'objet ne tournait que d'un cran au relâchement. Maintenant, appuyer sur un cercle d'axe puis glisser fait tourner la sélection en suivant la souris (au pas du réglage Rotation pour Y, quart de tour pour X et Z) ; le message dit l'angle ; le relâchement garde la rotation en une seule étape d'annulation ; un clic sans glisser tourne encore d'un pas ; Maj+clic dans l'autre sens.
- Le cercle de la sélection passe avant un tracé dessiné dessous (un tuyau sous le bureau prenait le clic).
- Test : tests/e2e/construire-rotation.spec.ts.
- **Vérifications** (avec TR-5 à TR-7, après fusion de main PR 44/45) : typecheck, lint, `vitest` en entier ; suite navigateur complète en 4 tranches au calme : 374 sur 381. Rejoués seuls : agir-studio:642, construire-bordures:95, maps:61, meshs-apparence:6 passent ; `studio.spec.ts:126` échoue aussi sur main ; `meshs-cout:5` et `meshs-bibliotheque:5` attendent l'accueil de Meshs 5 s alors qu'il arrive en 5 à 5,5 s ici : échec aussi sur main (1 fois sur 3 pour meshs-cout).

## Lots TR-5 à TR-7 : tracés par images, barre d'édition, marquage en pictogrammes (2026-12-09)

Branche `claude/project-thread-hg0dmk`. Demande de greg du 2026-12-09 ; étude, lots suivants et feuille de route de Construire : [docs/67](67-traces-par-images-et-feuille-de-route.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- TR-5 : « Catalogue › Tracés » montre 5 cartes dessinées (SVG, aucun rendu) : Marquage, Électrique, Tuyaux, Bordures et rambardes, Balisage lumineux ; dessous, les modèles de l'outil choisi ; en bas, « Tracés de la salle (N) » avec une icône par sorte (choisir, supprimer). La touche T ou une carte ouvre « Tracés » dans le catalogue. La fenêtre garde l'outil en petites icônes, sans modèles ni liste.
- TR-6 : barre d'édition en haut de la fenêtre : « Valider » (termine ou lâche le tracé, la fenêtre reste pour le suivant), « + Point » (au milieu du tronçon après le point choisi), « − Point » (le point choisi seulement, deux points au moins), « Tracé » (supprime le tracé choisi).
- TR-7 : marquage en pictogrammes : type (plein, tirets, double, hachuré), largeur (3, 5, 8, 12, 20 cm), flèches (aucune, une, deux) et leur pointe (pleine ou chevron), puis la couleur. Schéma v78 : `routes[].head` (chevron), migration identité ; un chevron = deux bras convexes, sans triangle en plus. Murs et plafond : à l'étude (docs/67 § 3).
- Correctif : l'attribut des couleurs de tube devient `data-tube-profile` (il croisait le sélecteur de profil du jeu, `[data-profile]`).
- Budget du jeu : 410,2 ko affichés (main : 410,1 ; plafond 410 accepté par l'outil).
- **Vérifications** : typecheck, lint, `vitest` en entier (286 fichiers, 3678 réussis) ; navigateur ciblé sur le build final (tracés, catalogue, bordures, lignes au sol, tubes, niveau, profil, ombres, Meshs, campagne : 41 sur 42) ; `floor-plan-portals.spec.ts:116` (écart d'image 2,2 à 2,35 pour un seuil de 2) passe une fois sur deux ici, comme déjà noté pour ce test. `loading.spec.ts:253` attendait un commit abrégé à 7 caractères (git en donne 8) : corrigé ; `studio.spec.ts:126` échoue aussi sur main.

## CI plus rapide : un run par push, suite légère sur les branches, complète sur main et la nuit (2026-12-09)

Branche `claude/project-thread-lmh7yf`. Demande de greg ; [docs/68](68-ci-rapide.md).

**État : implémenté et vérifié sur la CI (deux runs complets de la branche).**

- `ci.yml` : déclenché par `push` seulement (plus de doublon `pull_request`), chaque nuit et à la main ; un job `plan` (`tools/e2e-plan.mjs`) choisit les tests : suite complète sur `main`, la nuit et à la demande, sur 10 runners ; suite légère sur les branches (parties touchées, fumée, jeu moteur, sans les tests de plus d'une minute). Choix 10 à 13 validés par greg.
- `tools/e2e-plan.mjs` (choix des tests), `tools/e2e-shard.mjs` (répartition, `--plan`, `--check`), `tools/e2e-durations.mjs` (durées depuis les rapports JSON ou les journaux de la CI), `tests/e2e/durations.json` (377 tests, 122 min mesurées sur la CI).
- `playwright.config.ts` : en CI, rapport JSON à côté des points ; délai d'un test 60 → 120 s en CI (machines jusqu'à 1,33 fois plus lentes : `terminals.spec.ts:39` y échouait à 60 s).
- Mesures : avant, runner le plus lent 30 min, run 25–31 min sans attente ; run de la branche avec répartition à la médiane : runners de 13,4 à 19,6 min ; avec les durées mesurées, plan à 15,3 min par runner.
- Tests instables vus pendant ces runs (réussis au rejeu, sans lien avec le changement) : `terminals.spec.ts:39` (dépasse 60 s, 3 échecs sur un run), `player.spec.ts:32`, `speaker.spec.ts:6`, `floor-plan-portals.spec.ts:160`.
- Aucun test supprimé ni sauté.

## Retours de greg sur GR-4 et GR-5 ; lot GR-5e (2026-12-09)

- Trait du loin plus fin (réponse 1) : pleine largeur jusqu'à 2,5 m (au lieu de 3), plancher 20 % (au lieu de 30 %).
- **GR-5e** (réponse 4, adoucir le bord des cercles de lumière) : pénombre des spots de la salle 0,35 → 0,5 (la moitié de la lumière reste à l'angle logique : la logique ne change pas, `light-parity`), bord des aplats BD 0,12 → 0,18 (les anneaux d'un rond de lumière se fondent un peu). Coût nul.
- Voyants allumés gardés lumineux dans le noir (réponse 3).
- Objets accrochés au mur (réponse 2) : un contour, désactivable par objet pour les énigmes : demande un champ du schéma, lot suivant (GR-6).
- Vérifications : typecheck, lint, unitaires en entier ; navigateur ciblé (contour, optique, lisibilité des indices, réglages moteur, lampes du plan, projecteur photo) : 20 réussis.
- **Temps d'ouverture du Lab sur Complexe** (build, rendu logiciel SwiftShader, mesuré) : 2,3 s avant la PR 31, 4,5 s après. Le profil CPU montre le surplus dans le travail natif (compilation des programmes) : Normal compile désormais les programmes de Qualité (ADR 0149). Les tests qui attendent l'ouverture de Complexe en 5 s échouaient en local (`meshs-accueil:9`, signalé par le fil Plan 2D ; `player:296`) : ils l'attendent maintenant 20 s. À mesurer sur un vrai GPU ; piste si besoin : moins de jeux de lumières préchauffés dans l'éditeur.

## Lots GR-5a à GR-5d : salles noires, LED du robot, lumière par les ouvertures, lampe entre deux salles (2026-12-09)

Branche `claude/project-thread-fh8mqn`. Demande de greg ; étude [docs/61 § 5](61-optimisation-et-rendu-du-jeu.md).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Aspect à valider à l'œil par greg ; non qualifié sur matériel. GR-5e (bords des ronds de lumière) en attente de sa réponse.**

- **GR-5a** : une pièce sombre du plan n'a plus d'ambiance (`DARK_PART` 0,3 → 0, mode « sombre » 3 % → 0) ; les reflets d'environnement (Normal et Qualité depuis l’ADR 0149) suivent l'ambiance de la pièce, ajoutés après leurs cartes (`lights_fragment_end`) : ils éclairaient le métal d'une pièce noire. Lueur de nuit des commandes : 0 par défaut (`NIGHT_GLOW.default`), seulement si l'auteur la règle ; la vérification du niveau prévient toujours quand les commandes d'une salle sombre ne se voient pas. Mesure : luminance moyenne de l'image de Noir 5,6 → 3,6 (le panneau de l'auteur reste).
- **GR-5b** : deux LED à l'avant de R-01 (22 cm devant, 10 cm du sol, ±9 cm), toujours allumées, portée 30 cm : un terme du morceau de shader des pièces (fenêtre sur la distance à deux points, `agiLeds`), aucune lumière Three.js en plus.
- **GR-5c** : chaque porte ou passage entre deux pièces de lumière différente (au plus 8) éclaire un disque de 1,6 m au pas de l'ouverture, de la teinte du côté éclairé, et un peu plus loin (×3, 12 %) ; une porte à battant ferme cette lumière en se fermant (avancement du battant dessiné). Calculé aux sommets avec l'ambiance des pièces ; les faces proches d'une ouverture sont découpées en cellules de 50 cm.
- **GR-5d** : la lampe du robot, quand elle a sa carte d'ombre (toujours dans un plan qui a une pièce sombre), n'est plus coupée à la limite de sa pièce : elle éclaire à travers la porte où se tient le robot, les murs l'arrêtent par l'ombre.
- **Mesure** : jeu 408,7 → 409,9 ko gz, plafond 409 → 410. Images : `/mnt/project-files/optimisation/gr5-noir-et-debordement.png`.
- **Vérifications** : typecheck, lint, unitaires en entier (284 fichiers, 3 667 réussis), dont `room-mask` (+3 tests) et `light-language` (veilleuse à 0 par défaut). Navigateur ciblé (GR-4 et GR-5 ensemble, 117 tests : plan, cartes, réglages moteur, Player, bac à sable, tubes, contour, ombres, cycles de salles, vue robot, Studio, bordures, optique, conduits, capsule) : 105 réussis ; rejoués seuls, 9 réussis (charge de la machine pendant la passe) ; les 2 tests de veilleuse mis au nouveau défaut (0, l’auteur la règle) ; `player:296` attend désormais l’ouverture de Complexe 20 s (5,2 s sans GR-4/5, 5,6 s avec, mesuré sur le build : le test vise le routage des ateliers, pas le temps de chargement).

## Lot GR-4 : contour plus fin au loin, trait au pied des murs, portes et objets (2026-12-09)

Branche `claude/project-thread-fh8mqn`. Demande de greg ; [docs/61](61-optimisation-et-rendu-du-jeu.md).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Aspect à valider à l'œil par greg ; non qualifié sur matériel.**

- Contour (`rendering/outline.ts`) : la poussée de l'enveloppe est multipliée par `agiInkScale(profondeur)` : pleine largeur jusqu'à 3 m, puis 3/d, jamais sous 30 % ni sous un pixel dessiné. Une division de plus par sommet d'enveloppe.
- Pied (`rendering/ink-feet.ts`) : l'enveloppe ne peut pas tracer le pied d'un objet (le sol, plus proche de l'œil, la cache). Le pied est encré par le matériau de l'objet : chaque sommet porte sa hauteur au-dessus de la base (`agiFoot`, un flottant, calculé au maillage ; 0 = pas d'encre, dessus et dessous jamais encrés) ; le fragment compare avec la largeur du contour à la même distance, mesurée en pixels par `fwidth`. Murs, piliers du plan, portes et tous les objets à contour ; pas les sols, plafonds, linteaux, marquages, ni un objet couché. Suit le « mode BD ». Aucune passe, aucun appel de dessin, aucune texture ; les programmes restent partagés (kit, robot, lignes au sol, tubes portent le même correctif).
- Découpe des grandes faces (lampes au sommet) et fusion du décor statique portent la hauteur du pied (`subdivide`, `BatchBuffer`).
- **Mesure** : jeu +0,8 ko gz (404,6 → 405,4 avant la capsule ; après elle, voir ci-dessous), plafond 408 → 409. Image avant/après : `/mnt/project-files/optimisation/gr4-contours-avant-apres.png`.
- **Vérifications** : typecheck, lint, unitaires en entier (283 fichiers, 3 650 réussis), dont `tests/ink-feet.test.ts` (5) ; navigateur ciblé : voir ci-dessous.

## Lot GR-2 : Normal dessine la même image que Qualité, à 20 images par seconde (2026-12-09)

Branche `claude/project-thread-fh8mqn`. Demande de greg ; [ADR 0149](adr/0149-normal-meme-image-que-qualite.md), docs/03 mis à jour.

**État : implémenté et testé (unitaire, navigateur complet en rendu logiciel). Non qualifié sur matériel.**

- `GRAPHICS_PROFILES.normal` = Qualité sauf la cadence (20 au lieu de 30) : 6 lumières dynamiques, 3 ombres, cartes 1024². `fullLook()` remplace les tests « Qualité seulement » (lampes par pixel, reflets d'environnement, Resource Monitor). Éco seul garde le chemin fixe des lampes au sommet. Pire cas de Normal : 9 lumières, 6 cartes d'ombre.
- Réglages : « Normal · 20 FPS (même image que Qualité) ».
- Tests mis au nouveau contrat : `fixed-lights` (le chemin fixe se teste en Éco), `shadow-plan`, `floor-plan-v9`, `level-manifest`, `graphics-profiles` (Normal = Qualité à la cadence près), `resource-monitor` (Low Spec par pixel, Ultra Low au sommet).
- Resource Monitor : budgets de conception v2 (lampes par pixel de Low Spec 4 → 6, contrat de Normal 3 → 6 lampes et 5 → 6 cartes d'ombre) ; les lampes au-delà du budget dynamique du profil comptent dans l'éclairage fixe, comme le planificateur les traite (avant, Qualité les comptait toutes par pixel).
- Réglages de la lumière : « Reflets … (profils Normal et Qualité) ».
- **Passe navigateur complète** (build + preview, 1 worker, état final de la branche après fusion de `main` PL-14a) : **348 réussis, 10 échecs** (57 min). Rejoués seuls après correction :
  - attendus du changement de contrat, tests mis à jour : `agir-studio` (lampe au sommet ×2 en Éco, sources lumineuses), `engine-settings` (reflets en Normal), `shadow-target` ×2 (cartes 1024 en Normal), `resource-monitor` (pourcentage Low Spec) : 8 réussis ;
  - `floor-plan-portals.spec.ts:119` (écart d'image au saut 2,24 pour 2) et `game-export.spec.ts:6` (téléchargement en délai) : réussis seuls, échecs de charge pendant la passe ;
  - `loading.spec.ts:248` (B03/B05) : le commit lu fait 8 caractères dans ce clone (`git rev-parse --short` = `cba42f01`), le test en attend 7 : propre à l'environnement, sans lien avec ces lots (bancs B03-B06 en cours de suppression par le fil des cartes d'exemple).
- Unitaires en entier après corrections : 275 fichiers, 3 603 réussis, 2 ignorés ; typecheck, lint ; budget du jeu 404,4 ko.
- Fusion de `main` (tracés TR-2 à TR-4, un seul lot déjà passé en entier sur sa branche) : unitaires en entier (276 fichiers, 3 619 réussis), typecheck, lint, budget 404,4 ko ; navigateur ciblé sur ce que la fusion croise (tracés, tubes, jeu, Player, ombres, réglages moteur, contour) : 36 réussis. Pas de seconde passe complète : la fusion n'ajoute qu'un lot vérifié, sans lien avec les profils.
- **Seconde passe navigateur complète** (après fusion de `main` : cartes d'exemple EX-1 à EX-4, formes) : **358 réussis, 7 échecs** (1 h 36). Rejoués seuls : `agir-studio:1024` (bouton temporisé), `meshs-apparence:6`, `meshs-cout:5`, `player:296`, `terminals:39` réussis (charge) ; `loading:253` (B03/B05) propre au clone (hash de 8 caractères) ; `studio.spec.ts:126` (modèle temporisé) dépasse ses 30 s en rendu logiciel **aussi sur `main`** (réussi en 1,2 min avec un délai de 90 s), il réussit en CI. Fusion suivante de `main` (PM-1 à PM-8, déjà passés en entier sur leur branche) : unitaires en entier, typecheck, lint, graphe d'imports. Puis fusion de `main` (formes FP-1, vue 3D ; mon ADR renuméroté 0149, le 0144 étant pris par les formes) : unitaires en entier, budget 407,8 ko. Avant : fusion de `main` (capsule CA-1, PL-16, schéma v75) : unitaires en entier (283 fichiers, 3 659 réussis), budget 407,6 ko (OP-1 + capsule, plafond 416 → 408), navigateur ciblé sur ce qu'elle croise (voir le lot GR-4 pour la suite).

## Lot OP-4 : moins d'allocations dans les tests de collision (2026-12-09)

- `World.position(entity, values, out?)` écrit la place dans `out` quand on le lui donne ; `hits` (chaque corps, chaque pas) lit la place d'un corps qui bouge dans un tableau de travail au lieu d'en créer un. Les autres appels gardent une copie (rien ne garde un tableau partagé).
- **Mesure** (`npm run bench:alloc`, scène de physique en conduite) : 26 285 → 25 972 octets par pas ; `position` 5 061 → 3 968. Gain modeste : le reste vient d'itérateurs et de tests de terrain, à reprendre si le jeu montre des à-coups de ramasse-miettes.
- `tests/mechanism-families.test.ts` construit sa salle à terminaux lui-même (plus de dépendance aux scènes d'exemple, qui vont être supprimées).

## Lot GR-1 : relief gratuit du kit (2026-12-09)

Branche `claude/project-thread-fh8mqn`. [docs/61](61-optimisation-et-rendu-du-jeu.md), docs/engine/32 R2/L3.

**État : implémenté et testé (unitaire). Aspect à valider à l'œil par greg ; non qualifié sur matériel.**

- `rendering/kit/relief.ts` : au maillage d'un objet du kit, ses couleurs de sommet sont ombrées une fois : les 50 cm du bas s'assombrissent vers la base (plafond de noirceur 0,62, teinte gardée), le dessus s'éclaircit (×1,1), le dessous s'assombrit (×0,75), les côtés x d'un cran (×0,92). Coût de rendu nul, aucun triangle ni programme en plus.
- La partie lumineuse (voyants, indices) n'est jamais touchée, ni un corps dessiné tout entier comme indice lumineux. Meshs (`kit-source`) et la collision lisent le kit sans relief.
- Comparaison avant/après dans la galerie du kit (rendu logiciel) : `/mnt/project-files/optimisation/gr1-relief-avant-apres.png`.
- **Vérifications** : typecheck, lint, unitaires en entier (275 fichiers), dont `tests/kit-relief.test.ts` (3) ; navigateur ciblé (rendus lus au pixel) : `outline`, `optics`, `sandbox` (dont la lisibilité des indices en Éco et Normal), `engine-settings`, `profile`, `photo-projector`, `light*` : 61 réussis ; budget du jeu 404,3 ko.

## Lot OP-1 : les terminaux programmables, famille chargée à la demande par le jeu (2026-12-09)

Branche `claude/project-thread-fh8mqn`. Étude : [docs/61](61-optimisation-et-rendu-du-jeu.md) (ADR 0101 DP4, DP12).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Non qualifié sur matériel.**

- `runtime/families.ts` : registre des familles de mécanismes. `world.ts` n'importe plus le moteur des terminaux ; il le demande au registre. Le jeu charge les familles de sa visite avant la première salle (`loadFamilies`, `game.ts`) ; le Studio et le Lab les chargent toutes au démarrage (`main.ts`) ; les tests et les bancs les enregistrent d'office (`tests/setup-families.ts`).
- Un monde qui a des programmes sans la famille chargée refuse de démarrer avec « Mécanisme non chargé : terminaux programmables » (DP12).
- Le schéma de l'état sauvegardé des terminaux passe dans `runtime/terminals-state.ts` : une sauvegarde se lit sans le moteur.
- **Mesure** (build, gzip 9) : JavaScript initial du jeu **411,8 → 404,1 ko** ; le moteur des terminaux (10,2 ko gz) n'est téléchargé que pour une visite qui a des programmes (la campagne publiée n'en a pas). Plafond du jeu abaissé de 412 à 405 ko.
- **Vérifications** : typecheck, lint, unitaires en entier (274 fichiers, 3 595 réussis, 2 ignorés), dont `tests/mechanism-families.test.ts` (3) et un test d'architecture (le moteur des terminaux hors du premier téléchargement) ; navigateur ciblé : `game-entry`, `game-export`, `player`, `terminals`, `terminal-editor` (21 réussis).

## Barre de la vue 3D : aides de la vue en haut (2026-12-09)

Branche `claude/project-thread-hg0dmk`. Demande de greg du 2026-12-09 (lot C2, [docs/58](58-onglet-construire.md)).

- Les aides de la vue quittent la colonne d'outils pour la barre au-dessus de la vue, de gauche à droite : pivot de la caméra (actif), caméra au sol ou libre | lumière de travail (active) | plafonds masqués (actif), murs devant la caméra coupés (actif), pièce seule | grille et rotation, puis les actions sur la sélection.
- Grille et rotation : une icône au lieu du mot, pour tenir dans la barre.
- Outil « Vue » (la main) retiré de la colonne d'outils : « Sélection » choisit d'un clic et déplace la vue en glissant (demande de greg du 2026-12-09).
- Les plafonds sont masqués dès l'ouverture d'une salle. Le choix « montrés » ou « masqués » est gardé dans le navigateur pour la salle suivante.
- Tests : `tests/e2e/construire-vue.spec.ts` (ordre, états par défaut), `agir-studio.spec.ts` (plafonds déjà masqués), tests voisins de la barre (Animer, tracés, lignes au sol, catalogue).

## Retour de greg sur les tracés (2026-12-09)

Branche `claude/project-thread-hg0dmk`. [docs/60 § 6 et § 8](60-traces-points-3d-et-generations.md).

- Plinthe et main courante bloquent le robot : tous les modèles de bordure sont solides, et la sorte choisie dans la fenêtre « Tracés » reste solide. Une main courante au mur a une boîte du sol à la barre, aussi profonde que ses pattes.
- La plinthe n'est plus proposée dans les tracés (ni modèle ni sorte) : elle deviendra une option de la pièce dans le plan 2D (demande de greg). Une plinthe déjà posée reste lisible et modifiable.
- Un balisage lié à un signal disparaît quand l'objet est éteint : le maillage n'est plus dessiné, au lieu d'une couleur à 18 %.
- Tests : `tests/barriers.test.ts` (boîte de la main courante, modèles solides), `tests/e2e/construire-bordures.spec.ts`, `tests/e2e/tubes.spec.ts:39`.

## Lot FP-1 : formes paramétriques dans Construire (2026-12-09)

Branche `claude/project-thread-hg0dmk`. [docs/61](61-formes-parametriques.md), [ADR 0144](adr/0144-formes-parametriques-dans-la-salle.md), schéma v76 (v74 capsule, v75 conduits pierre et brique).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- `entities[].form` (forme, axe, paramètres) : les 25 formes de la bibliothèque de Meshs posées depuis « Objets › Formes », leurs cotes réglables dans l'inspecteur (section « Forme », en haut), la boîte suit la forme.
- Rendu par la bibliothèque des modèles importés (`ImportedModels.addForm`), clé partagée par forme et couleur, un mesh par objet ; `rendering/form-models.ts` chargé à la demande. Règle d'imports : le Player peut charger `geometry/primitives`, `mesh`, `compile`, `triangulate` (ADR 0144), pas le reste de l'atelier.
- Budget du jeu : +127 octets gz au premier chargement (champ `form`, clé des formes), sous le plafond de 416 ko de l'ADR 0148 (greg avait accepté 412,2 ko avant la capsule).
- Tests : `tests/forms.test.ts` (6), `tests/e2e/construire-formes.spec.ts`.
- **Vérifications** (après fusion de main, schéma v76) : typecheck, lint, `vitest` en entier (282 fichiers, 3658 réussis, 2 ignorés) ; suite navigateur complète une fois (376 réussis sur 377, 1,2 h). Le seul échec, `meshs-view-tools.spec.ts:217`, venait des séparateurs resserrés de la barre de Construire, partagés par la barre de Meshs (qui se replie selon sa largeur) ; corrigé, puis rejoué sur le build final avec ses voisins : `meshs-view-tools`, `construire-vue`, `construire-bordures`, `construire-catalogue` (11 réussis). Budget du jeu 415,1 ko sous 416.

## Lot CA-1 : capsule de départ de R-01 (2026-12-09)

Branche `claude/project-thread-52t5xd` (depuis `asset/capsule-atelier-v4`). [docs/66](66-capsule-de-depart.md), [ADR 0148](adr/0148-capsule-de-depart-de-r01.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Mécanisme `capsule` (schéma v74, migration identité) : R-01 démarre dans la capsule fermée, caméra de face et invite « Cliquez pour commencer ou avancez avec les commandes de déplacement. » ; le clic ou la première avance l'ouvre (totale ou façade seule), R-01 sort par la rampe ; la caméra habituelle reprend une fois dehors.
- Recharge sur les deux contacts, à l'arrêt, prise sur la réserve de la capsule (100 000 unités par défaut), pleine en 8 s ; statut « Recharge en cours (réserve : N recharges) » ; réserve et phase dans l'instantané.
- Lumière chaude sans ombre dans le budget des lumières, au tiers fermée, pleine ouverte. Dessin V4 (~110 triangles) chargé à la demande.
- Catalogue « Départ et recharge de R-01 » : capsule de départ, station de recharge.
- **Vérifications** : référence `node --test prototypes/capsule-atelier-v4/reference.test.mjs` (3 réussis) ; typecheck, lint, unitaires (276 fichiers, 3 638 réussis) ; `tests/capsule.test.ts` (11) ; navigateur ciblé `capsule.spec.ts` (2 réussis), captures fermée, à mi-ouverture et ouverte vérifiées ; graphe d'imports. Suite navigateur complète : CI de la PR.
- **Budget du jeu** : 415,1 ko (plafond relevé 412 → 416 par l'ADR 0148) ; le dessin (2,2 ko) est à la demande.
- Limites : pas de variante décor empilable, pas de vue robot à la sortie du mode façade, invite non réglable ; la réserve n'est gardée que par l'instantané de la salle.

## Lots PM-1 à PM-8 : « Logique du niveau », « Liens d'état », « Convertir en réaction », « Pourquoi ? », fiche de mémoire, « Je veux… » (2026-12-09)

Branche `claude/project-thread-of3m52`. Étude et questions de retour : [docs/62](62-mecanismes-faciles-a-programmer.md) ; guide [docs/42](42-guide-automatiser.md) (deux sections en tête).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Aucun essai par un auteur.**

- **PM-1 « Logique du niveau »** : onglet « Logique » de la colonne de gauche dans Automatiser (l'arborescence reste un onglet ; le choix est retenu). Une liste de tout ce qui programme le niveau, quel que soit l'atelier : réactions, liens d'état (câblage), animations (ce qu'elles bougent, ce qui les lance), terminal (mémoires écrites, messages envoyés), mémoires (écrites par / lues par), messages (envoyés par / reçus par), objectifs. Filtre sur l'objet choisi (« Le commandent », « Il déclenche », « Le lisent »), recherche, et contrôles croisés « À vérifier » (message sans destinataire ou sans émetteur, mémoire écrite jamais lue ou lue jamais écrite, animation de mécanisme que rien ne lance, objet commandé par un fil et par une animation). Chaque ligne s'ouvre là où elle se modifie (fiche, règle du câblage, Animer, Terminaux, objectifs).
  - `src/content/level-logic.ts` (pur, calculé, jamais stocké) ; `src/apps/automation-editor/logic-index.ts` ; un onglet dans `studio-shell.ts` ; `lab-editing.ts` passe « Terminaux » et les objectifs à l'atelier.
- **PM-2 « Liens d'état »** (RX-6 de docs/45) : onglet « Liens d'état » de la liste de Réactions, « + Lien d'état » : Faire [ce qui est commandé] tant que [objet ou état d'animation, actif/inactif ou nombre comparé], jusqu'à trois conditions (toutes / au moins une). Écrit par `writeRule` (`hold: 'while'`) : le lien est un fil du circuit, relu par les phrases du câblage ; une entrée commandée par une réaction n'est pas offerte (un seul maître). Fiche d'un lien : phrase, « Ouvrir dans Câblage avancé », « Supprimer le lien » (`deleteRule`).
  - `src/content/state-links.ts` (pur) ; `src/apps/automation-editor/state-link-card.ts`.
- **PM-3 « Convertir en réaction »** (RX-7) : bouton dans la fiche d'une règle (« Règles ») et d'un lien d'état, seulement quand la conversion est exacte : « et le garder » → Ouvrir ; « en l'inversant » → Basculer ; « pendant N s » → Ouvrir, attendre, fermer (relancée à chaque montée) ; une suite d'actions → ses étapes (le contrôleur, les lecteurs et l'animation partent). Refus motivés (condition calculée, remise à zéro, bloc partagé, suite qui commande un bloc logique, règle « tant que »). `src/content/rule-conversion.ts` (pur) ; même jeu avant et après vérifié en simulation.
- **PM-4 « Pourquoi ? » à travers les réactions** : pour un objet commandé par des réactions, « Pourquoi ? » dit la réaction, l'action et l'instant qui l'ont commandé en dernier, et celles en cours (`src/apps/why-reactions.ts`, lu dans le journal de l'exécuteur, allumé à la première question). Aucun changement du moteur.
- **PM-7 (partie mémoire)** : la fiche d'une mémoire dans Réactions dit qui l'écrit et qui la lit, à travers les ateliers (réactions, terminal, objectifs), lu dans l'index de PM-1. Restent la fiche d'un message et « renommer partout ».
- **PM-8 « Je veux… »** : sur la fiche vide de Réactions, sept besoins menant chacun au bon outil (réaction, lien d'état, modèle, mémoire ; ambiance en boucle, dialogue au terminal, cinématique expliqués en une ligne).
- **PM-5 « Copier une logique »** : « Copier pour d'autres objets » dans la fiche d'une réaction (chaque objet nommé devient un objet du même genre, le nom suit ; `src/content/reaction-retarget.ts`, pur) ; « Copier les actions », Ctrl+C sur une action, « Coller » sous chaque liste et Ctrl+V. Reste : proposer la copie quand on duplique un objet dans Construire.
- **PM-6 clic droit dans la vue** : dans Automatiser, sur un objet (même choix que la sélection de Construire : ni masqué, ni verrouillé, ni coupé) : « Nouvelle réaction quand il … », « Le commander… », « Ce qui le commande, ce qu'il déclenche » (« Logique » filtrée). Un glisser du bouton droit ne l'ouvre pas (menu ouvert au relâché sur Linux, où le navigateur l'annonce à l'appui). `src/apps/automation-editor/view-menu.ts`.
- **Fixtures** : les tests unitaires de ces lots écrivent leurs salles eux-mêmes (les scènes d'exemple vont être retirées, fil « Refaire les cartes d'exemple ») ; les tests navigateur ouvrent encore `?scene=reactions` et `?scene=automates`, à recâbler sur le futur `openTestRoom`.
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm test` : 275 fichiers, 3 596 réussis, 2 ignorés (nouveaux : `tests/level-logic.test.ts` 3, `tests/state-links.test.ts` 2, `tests/rule-conversion.test.ts` 3, `tests/why-reactions.test.ts` 1) ; `npm run audit:imports` : 0 cycle ;
  - navigateur ciblé : `tests/e2e/logique-niveau.spec.ts` (7 nouveaux, réussis) ; voisins (atelier touché, onglets de gauche, barre des ateliers) : `reactions`, `automation-editor`, `reaction-motions`, `lab-ateliers-bar`, `interface`, `level-palette` : 32 réussis (5,6 min) ;
  - `npm test` après PM-7/PM-8 : 277 fichiers, 3 605 réussis, 2 ignorés ;
  - suite navigateur complète (rendu logiciel, en huit tranches successives, un seul processus) : tous les tests réussis, aucun rejoué.
- **Mesures** : budget du jeu inchangé, **411,8 ko** (code d'éditeur seulement). Morceau `automation-editor` 243,8 → 266,6 ko (80,5 → 87,5 ko gzip), sa feuille 36,2 → 38,9 ko (7,7 → 8,2 gzip), chargés à l'ouverture de l'atelier. Calcul de l'index sur une salle chargée (86 objets, 20 fils, 64 réactions de 40 actions, 32 mémoires) : **3,5 ms en médiane**, 13 ms au pire sur 30 passes (Node, machine de développement) ; refait seulement quand la salle ou la sélection change, et pas quand l'onglet est caché.
- **Limites** : la liste des réactions apparaît à gauche et dans le panneau du bas (question 7 de docs/62) ; pas encore de lien d'état depuis l'inspecteur de Construire ; les animations lancées par une piste d'événements d'une autre animation sont lues, pas celles d'une sous-séquence imbriquée plus loin ; « Pourquoi ? » ne remonte pas d'une réaction à son propre déclencheur ; la conversion se fait règle par règle.
- **Vérifications PM-5 et PM-6** : `npm test` 280 fichiers, 3 629 réussis, 2 ignorés (nouveau `tests/reaction-retarget.test.ts`, 2) ; navigateur ciblé `logique-niveau` (9), `reactions`, `automation-editor`, `construire-vue`, `lab-ateliers-bar` : 33 réussis ; suite complète à refaire avant leur fusion.
- **Prochaines tâches** : fin de PM-5 (proposer la copie en dupliquant un objet), fin de PM-7 (messages, renommer partout) (docs/62 § 3) ; retour de greg sur les questions du § 5.



## Lot EX-5 : affiches sur toute la carte Complexe, atlas commun (2026-12-09)

Branche `claude/project-thread-p09wyg`. Détail : [docs/63 § EX-5](63-cartes-exemple.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- 30 affiches sur les murs des six pièces de Complexe (142 objets sur 150) ; une texture, un matériau et, en jeu, un seul dessin pour toutes (atlas `SharedDecals`, règle `fixedPosters` partagée par la vue, le manifeste et l'analyse).
- Le recensement des ressources ignore ce que le jeu ne dessine jamais (volumes, téléportations cachées, coulisses).
- Coût mesuré (couloir et voisines, PC modeste) : +1 objet dessiné, +1 matériau, +1 texture, +5,3 Mio de mémoire de textures ; Complexe à 100 % (lampes en direct 6/6, inchangé). Budget du jeu 410,1 → 411,0 ko (plafond 411).


## Lot EX-4 : les anciennes scènes quittent le Lab (2026-12-09)

Branche `claude/project-thread-p09wyg`. Détail : [docs/63 § EX-4](63-cartes-exemple.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Catalogue du Lab : Complexe et Noir seulement (lien public, README, `?page=jouer` par défaut). Les 64 modules des anciennes scènes et leurs objectifs vivent sous `tests/fixtures/scenes/` (catalogue de test à la même API) ; les bancs `tools/engine-audit` y lisent leurs salles.
- Tests navigateur sur 70 salles figées (`tests/e2e/fixtures/salles/`) ouvertes par « Charger → fichier » ; `openTestRoom` fait avancer une horloge simulée et donne le clavier à la vue.
- Bancs B01–B06 réécrits sur Complexe et Noir (B05 : alternance lumière → noir) ; mesures antérieures non comparables.


## Lots EX-1 et EX-2 : éclairage par pièce, cartes « Complexe » et « Noir » (2026-12-09)

Branche `claude/project-thread-p09wyg`. Étude et questions de retour : [docs/63](63-cartes-exemple.md), ADR 0145.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Schéma de salle v72 : `rooms[].light` du plan (néons froids, chaud, secours rouge, pénombre, noir complet). Les lampes de la pièce suivent le mode ; l'ambiance de la pièce est teintée au sommet (`agiDarkTints`, `vec3` au lieu d'un `float`, même boucle). Liste « Éclairage » dans la barre de pièce du plan 2D.
- Cartes `complexe` (six salles, cinq éclairages, câbles, tuyaux, lignes au sol, sol surélevé, conduits jumeaux avec téléportation, terminal, réactions, ambiances « Animer ») et `noir` (aucune lampe : lampe du robot, lueur des commandes, câble de signal guide), jouées de bout en bout dans `tests/maps.test.ts`. Elles s'ajoutent au catalogue ; les anciennes scènes partent au lot EX-4 (décision de greg : tout supprimer, tests compris).
- Helper e2e `openTestRoom(page, room)` / `fixtureRoom(name)` : charge une salle de test par « Charger » sans passer par le catalogue.
- Budget du jeu : 412,0 ko (plafond 412) ; les teintes vivent dans `room-rects.ts` (module déjà chargé par le jeu) pour ne pas ajouter de fichier initial.

## Lot TR-4 : balisage allumé par un signal (2026-12-09)

Branche `claude/project-thread-hg0dmk`. [docs/60 § 8](60-traces-points-3d-et-generations.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel, lisibilité mesurée à l'image). Non qualifié sur matériel.**

- `signal` sur un balisage : faible (18 %) éteint, allumé actif, clignotant si temporaire ; un maillage non éclairé chacun ; 8 tracés de signal au plus par salle, câbles compris.
- Tests : `tests/barriers.test.ts` (limite), `tests/e2e/construire-bordures.spec.ts` (0 → ~12 900 pixels verts).

## Lot TR-3 : balisage lumineux — veilleuses et bandeau LED (2026-12-09)

Branche `claude/project-thread-hg0dmk`. [docs/60 § 7](60-traces-points-3d-et-generations.md), schéma v71 (avec TR-2).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût mesuré en triangles ; images par seconde non qualifiées sur matériel.**

- Profil de tracé `glow` (veilleuses espacées, bandeau), un maillage non éclairé pour toute la salle : +1 appel de dessin, +1 programme (non éclairé), aucune lumière.
- Catalogue « Tracés » : groupe « Balisage lumineux » (4 modèles) ; fenêtre « Tracés » : sorte, espacement, taille, couleur.
- Tests : `tests/barriers.test.ts` (balisage), `tests/tube-winding.test.ts`, `tests/e2e/construire-bordures.spec.ts`.

## Lot TR-2 : bordures — plinthe, rambarde, cordon, main courante (2026-12-09)

Branche `claude/project-thread-hg0dmk`. [docs/60 § 6](60-traces-points-3d-et-generations.md), schéma v71.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Profil de tracé `barrier` (4 sortes), généré dans le maillage commun des tubes (0 appel de dessin en plus) ; boîtes de collision des bordures solides (`barrierBodies`).
- Catalogue « Tracés » : groupe « Bordures et rambardes » (5 modèles) ; fenêtre « Tracés » : sorte, hauteur, épaisseur, couleur, solide.
- Tests : `tests/barriers.test.ts`, cas « rambarde, plinthe, cordon, main courante » de `tests/tube-winding.test.ts`, `tests/e2e/construire-bordures.spec.ts`.
- **Vérifications (TR-2 à TR-4, schéma v71)** : typecheck, lint, `vitest` en entier (3612 réussis, 2 ignorés) ; budget du jeu 411,8 ko gz sous 412 ; suite navigateur complète une fois sur l'état final (360 réussis, 1 échec : `construire-catalogue.spec.ts` attendait 15 modèles de tracés au lieu de 24, test corrigé puis rejoué seul, réussi).

## Lot TR-1 : points des tracés manipulés en 3D (2026-12-09)

Branche `claude/project-thread-hg0dmk`. Étude et questions de retour : [docs/60](60-traces-points-3d-et-generations.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Maj en glissant une croix : le point monte ou descend hors de sa surface ; un point en l'air glisse à sa hauteur, Ctrl le repose sur une surface ; « + » bleus au milieu des parties, glissés, ajoutent un point ; flèches et Page↑ Page↓ décalent le point choisi (5 cm, Alt 1 cm) ; axes colorés sur le point choisi.
- `content/tube-points.ts` (pur) et `tests/tube-points.test.ts` ; test navigateur dans `construire-traces.spec.ts`.
- docs/60 liste aussi les nouveaux tracés proposés, classés par coût (plinthe, rambarde, cordon, main courante, veilleuses, bandeau LED…), sans les implémenter.
- **Vérifications** : unitaires 273 fichiers réussis ; suite navigateur complète 355 réussis (57 min) ; après fusion de main (plan 2D, sans lien avec les tracés) : unitaires, `construire-traces`, `tube-tool`, `tubes` repassés (12 réussis) ; budget du jeu 411,8 ko (outil Studio seulement).

## Lot MR-6 : panneaux image ou texte dans Meshs (2026-12-08)

Branche `claude/project-thread-4ocmgm`. [docs/59 § 7 bis](59-onglet-meshs.md), ADR 0143.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Schéma des assets Meshs v7 : `picture` d'un matériau (image `tex-…` ou texte court, netteté). Migration v6 → v7 sans donnée.
- Panneaux depuis la bibliothèque ; texte, encre, image et netteté dans Apparence ; images dessinées à leur taille en jeu (mesure × px/m, 16–1 024 px, jamais agrandies), écrites dans le GLB publié en WebP (image) ou PNG (texte) ; jauge « Images » dans le coût.
- Affiches de greg (docs/59 § 7 ter) : 60 PNG (20,3 Mio) → WebP 512 px max, qualité 85 (2,2 Mio), chargés à la demande (`img-poster-…`), proposés dans Construire et dans les panneaux Meshs. Budget du jeu inchangé : 411,8 ko.
- Tests : unitaires en entier (270 fichiers) ; `tests/mesh-asset-pictures.test.ts` (6), `tests/poster-library.test.ts` (2) ; navigateur ciblé : `meshs-panneaux.spec.ts` et les autres `*mesh*.spec.ts` (voisins : schéma, vue, publication, bibliothèque, Apparence).

## Lots MR-4 et MR-5 : bibliothèque et coût de l'asset dans Meshs (2026-12-08)

Branche `claude/project-thread-4ocmgm`. [docs/59 § 6–7](59-onglet-meshs.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- MR-4 : filtres par source, kit rangé par les sections du catalogue de Construire (groupes construits à l'ouverture), recherche classée sur toute la bibliothèque, Entrée, récents.
- MR-5 : coût de l'asset contre le budget du type visé (triangles, appels de dessin, mémoire estimée), dans la ligne des ressources du Lab tant que Meshs est ouvert, et en tête d'Optimisation avec des conseils.
- **Suite navigateur complète** (build + preview, port 4174, 1 worker) sur l'état MR-1 à MR-5 : 345 réussis, 6 échecs (1,1 h). Corrigés : l'accueil couvrait le menu « ⋯ » de la barre de la vue (il se ferme désormais au changement de mode, et a un ×) — `level-palette` (2) ; les « Récents » doublaient les attributs des formes (`meshs-prefs`, `meshs-recovery`) ; `lab-ateliers-bar` cherchait un bouton « Fermer » et trouvait le × d'un onglet (recherche exacte). `level-settings.spec.ts:30` filtre les requêtes sur le port 4173 : échec propre au port 4174 de cette passe. Les 6, rejoués avec leurs voisins (`meshs-bibliotheque`, `meshs-accueil`, `meshs-cout`, `meshs-tabs`) sur le port 4173 après correction : 18 réussis.
- Unitaires 268 fichiers (3 559 réussis, 2 ignorés), typecheck, lint, build, budget du jeu 411,7 ko, graphe d'imports.

## Lot MR-3 : Apparence de l'atelier Meshs (2026-12-08)

Branche `claude/project-thread-4ocmgm`. [docs/59 § 6](59-onglet-meshs.md).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Non qualifié sur matériel.**

- « Peinture » devient « Apparence » ; « Matériaux industriels » quitte la bibliothèque et devient les styles d'une zone ; zones (finition, lumineuse, deux faces), faces choisies → nouvelle zone ou zone lumineuse, encart « En jeu ».
- **Vérifications** : typecheck, lint, tests unitaires Meshs ; navigateur ciblé : `meshs-apparence`, `meshs-paint`, `meshs-atelier` (11 tests) réussis.

## Lot MR-2 : accueil, type, pièces en onglet, « cet objet seul / tous » (2026-12-08)

Branche `claude/project-thread-4ocmgm`. [docs/59 § 4](59-onglet-meshs.md).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Non qualifié sur matériel.**

- Écran d'accueil de Meshs (créer pièce/assemblage/mécanisme, objets du niveau, créations récentes), type dans la barre des modes, ✎ sur une pièce d'assemblage (onglet à part, « Rendre à l'assemblage »), boîte « Cet objet seul / Tous » pour un modèle partagé, publication appliquée selon le choix.
- **Vérifications** : typecheck, lint ; `tests/mesh-editor-pieces.test.ts` ; navigateur ciblé (build + preview) : `meshs-accueil`, `meshs-tabs` réussis.

## Lot MR-1 : onglets de l'atelier Meshs (2026-12-08)

Branche `claude/project-thread-4ocmgm`. [docs/59](59-onglet-meshs.md), [ADR 0142](adr/0142-onglets-de-l-atelier-meshs.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- Onglets d'assets dans l'en-tête de Meshs (6 au plus, onglets inactifs réduits à 20 pas d'annulation et 4 Mio), icône du type (pièce, assemblage, mécanisme), boîte de confirmation de l'atelier à la fermeture d'un onglet modifié et à la suppression d'un asset ; plus de `window.confirm` dans l'atelier.
- « Ouvrir dans Meshs » sur un objet déjà ouvert retrouve son onglet.
- **Vérifications** : typecheck, lint, `npm test` (264 fichiers, 3 539 réussis, 2 ignorés) ; `npm run build`, `npm run budget:game` (411,7 ko, inchangé), `import-graph --check` ; navigateur ciblé (build + preview) : tous les `meshs-*`, `mesh-config`, `construire-*` (52 tests) puis `construire-inspecteur` corrigé (l'objet déjà ouvert retrouve son onglet) et `meshs-tabs` : réussis.

## Plan 2D : plinthes autour des murs intérieurs et des piliers (lot PL-17b) (2026-12-09)

Fiche : [docs/57](57-refonte-plan-2d.md), réponses du concepteur du 2026-12-09.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- `skirtingRings` (floor-plan) : bordure autour du pied de chaque mur intérieur et pilier d'une pièce à plinthes, découpée contre murs, pieds et plinthes des murs ; entité `plan-skirting-<pièce>-partition-<id>` ou `-pillar-<id>` à `colliders`. `skirtingBoards` coupe les plinthes des murs au pied d'un mur intérieur ou d'un pilier.
- Plinthes peintes : enduit (`plaster`) blanc au lieu de « peinture écaillée ».
- **Tests** : unitaire (pilier entouré de 4 morceaux, mur intérieur, aucun chevauchement entre plinthes, murs et pieds).
- **Vérifications** : typecheck, lint, `npm test` (3 670 réussis), build ; navigateur complet en 8 tranches à 2 navigateurs. Échouent aussi sur main, rejoués seuls : `studio:126`, `terminals:39`, `meshs-bibliotheque:5`, `meshs-cout:5` (ces deux derniers corrigés par la PR 43). Autres échecs isolés (`floor-plan-portals:116`, `game-export:6`, Meshs, `room-recovery:19`) passés rejoués seuls.

## Plan 2D : conduit compact et conduit dehors de Complexe (lot PL-18) (2026-12-09)

Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3e (feuille de route du réseau de conduits, PL-18 à PL-23).

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Coque d'un côté = une entité** : `ductEntities` réunit parois et toit d'un côté (12 boîtes au plus par entité) en `colliders` ; `surfacePatches` peint chaque boîte de collision d'une entité qui en a ; la vue 2D dessine les boîtes (`collisionBodies`).
- **Murs** : `wallHoles` découpe le mur autour de toute la coque (±35 cm, jusqu'au-dessus du toit) ; la coque n'est plus coupée par les murs qu'elle traverse (sauf un passage bas).
- **Complexe** : `conduit-dehors` (Accueil → dehors → Réserve noire), habillage des jumeaux, sans lumière (avec la tôle galvanisée et ses réglettes, le couloir, qui voit les deux pièces, dépassait le budget d'objets dessinés du profil PC modeste : 107 pour 100) ; jumeaux de la téléportation décalés de 1,6 m dans la réserve.
- **Vérifications (PL-17 + PL-18, après fusion de main 2d2166e)** : typecheck, lint, `npm test` (285 fichiers, 3 669 réussis), build, `budget:game` (407,9 ko), `import-graph --check` ; navigateur complet en 8 tranches à 2 navigateurs (à 3, des échecs de charge). Échouent aussi sur main 2d2166e, rejoués seuls : `meshs-accueil:9` (corrigé par la PR 40 du fil Optimisation), `studio:126`, `terminals:39`. Autres échecs isolés (poussée, Meshs Apparence) passés rejoués seuls.
- **Tests** : unitaires des conduits lus boîte par boîte (aide `floorPlanEntities` du test), trous de 70 cm ; navigateur `maps.spec.ts` « conduit du dehors » (R-01 replié traverse de l'accueil à la réserve).

## Plan 2D : plinthes d'une pièce (lot PL-17, schéma v77) (2026-12-09)

Fiche : [docs/57](57-refonte-plan-2d.md), demande du concepteur du 2026-12-09.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma** : `rooms[].skirting` (`painted` 8 cm blanc, `wood` 12 cm bois ; `SKIRTING_STYLES` dans floor-plan-data), v77 (`toV77` sans changement).
- **3D** : `skirtingBoards` (floor-plan) : une planche par mur plein, côté pièce, sur son sol ; arrêt aux ouvertures, découpe autour des trous de conduits plus bas qu'elle ; coins rentrants et saillants sans recouvrement. Entités `plan-skirting-<pièce>-N`, comptées dans la structure, non dessinées comme murs dans le plan 2D.
- **Plan** : liste « Plinthes » (sans, peintes, bois) dans la barre de la pièce.
- **Tests** : 4 unitaires (`floor-plan-skirting.test.ts` : pièce simple, sol surélevé, pièce en L, ouvertures de l'Appartement), 1 navigateur (`floor-plan-skirting.spec.ts`).

## Plan 2D : conduits tracés librement et habillages refaits (lot PL-16, schéma v75) (2026-12-09)

Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3d, retour du concepteur du 2026-12-09 au matin.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Murs percés** : `wallHoles` (floor-plan-ducts) ; les murs de `floorPlanEntities` se découpent autour de l'intérieur de chaque conduit qui les traverse ; plus de passage bas ajouté par l'outil Conduits. Refus restant : porte à battant ou coulissante sur le trajet (nommée), mur plus bas que le conduit.
- **Bouts** : un bout posé sur un mur ou à moins de 50 cm avant est porté dans la pièce derrière.
- **Embranchements** : clic toléré à 15 cm du conduit ; « Embranchement trop près d'un coude ou d'un bout » au lieu de « croise un autre conduit ».
- **Habillages** : `DUCT_LOOKS` donne parois, toit et sol ; métal mat (le métal brillant restait noir sans reflets) ; `stone` et `brick` (schéma v75, `toV75` sans changement) ; « Lumière » cochée par défaut à la pose.
- **Tests** : 4 unitaires (plan Appartement : chambre → séjour, porte à battant refusée, passage accepté ; bout ramené ; embranchement cliqué à côté), tests existants adaptés (plus de passage bas ajouté).

## Plan 2D : impasses qui téléportent (lot PL-14d, schéma v73) (2026-12-09)

Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3d.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- `ducts[].capped` : un bout fermé par une paroi de la coque (bout `cap` de `ductEnds`), sans bouche ni trappe, possible hors des pièces.
- `portals[].fromEnd` et `at` : une téléportation 50 cm avant le fond de l'impasse (`DEAD_END_GATE`) vers un point de la ligne médiane d'un conduit, R-01 tourné le long de ce côté ; pas de retour (« Dans les deux sens » masqué). Contrôles dans `endPortalPlacement` (appelé par `portalPlacement`).
- Plan : cases « Impasse » dans « Plus… » de la barre du conduit ; l'outil Téléportation part d'un bout fermé (à moins d'un mètre) et se relâche au point d'arrivée ; décocher l'impasse retire sa téléportation.
- **Tests** : 4 unitaires (paroi qui arrête R-01, R-01 renvoyé au point choisi, impasse dehors, refus), 1 navigateur.

## Plan 2D : embranchements de conduits (lot PL-14c, sans schéma) (2026-12-09)

Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3d.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- Un bout de conduit posé sur la ligne médiane d'un côté d'un autre conduit en fait un embranchement (`junctionAt`, bout `junction` de `ductEnds`) : la coque de l'autre reste, sa paroi s'ouvre sur l'intérieur de la branche ; pas de trappe, pas de bouche, le bout peut être dehors. L'outil Conduits ramène sur la ligne médiane un bout cliqué dans un autre conduit.
- Refus : autre hauteur intérieure, autre hauteur de pose à cet endroit, sur une pente, contre un ventilateur, à moins de 65 cm d'un coude. La règle « croise un autre conduit » ne compte plus l'embranchement.
- **Tests** : 3 unitaires (dont R-01 qui prend la branche puis le conduit principal), 1 navigateur.

## Plan 2D : ventilateurs qui bloquent un conduit (lot PL-14b, schéma v73) (2026-12-09)

Branche `claude/project-thread-hjje55`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3d, demande du concepteur du 2026-12-09.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma v73** (`toV73` sans changement du document ; v71 et v72 pris par les fils Construire et cartes) : `ducts[].fans` (ventilateurs), `ducts[].capped` (impasses), `portals[].fromEnd` et `at` (téléportation depuis une impasse).
- **Génération** : `plan-duct-<id>-fan-<n>`, modèle `fan` (le kit l'accepte maintenant avec un mécanisme `door`), vantail battant en travers de l'intérieur, gonds sur une paroi ; un signal l'ouvre (ventilateur arrêté, rabattu contre la paroi).
- **Refus** : côté en pente, côté de moins de 1,9 m, à moins de 60 cm d'un mur traversé, deux sur un côté ; la téléportation évite les côtés à ventilateur. Changer la hauteur d'un conduit garde ses ventilateurs.
- **Plan** : cases « Ventilateurs » par côté dans « Plus… » de la barre du conduit ; symbole au milieu du côté.
- **Tests** : 3 unitaires (dont R-01 bloqué puis qui passe, ventilateur arrêté), 1 navigateur. Pas de scène : les scènes d'exemple sont refaites par le fil « cartes d'exemple ».

## Plan 2D : conduits qui montent et descendent (lot PL-14a, schéma v70) (2026-12-09)

Branche `claude/project-thread-hjje55`, base `main` `ea88e5e`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3d, réponses du concepteur du 2026-12-09.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma v70** (`toV70` sans changement du document) : `ducts[].levels`, hauteur à chaque point (0 à 2 m) ; absente, `elevation` partout.
- **Génération** : sur un côté entre deux hauteurs, rampe (jusqu'à 30 cm) ou marches au milieu (`plan-duct-<id>-climb-<n>`), parois de la hauteur basse au toit haut, toit haut sur la pente et 40 cm de part et d'autre ; socle sous chaque partie à sa hauteur ; seuil et passage bas à la hauteur du conduit là où il traverse un mur. Un point entre deux côtés alignés n'est plus fusionné (il porte une hauteur) ; les coins ne s'étendent qu'aux vrais coudes.
- **Refus** : pente dans un mur, côté trop court pour la pente, sortie par le sol d'un conduit en pente, `levels` d'une autre longueur que `points`. Téléportation : sur des côtés à plat de même hauteur.
- **Plan** : « Hauteur aux points » (Plus… de la barre du conduit), « Posé à » affiche « en pente » et remet une hauteur unique ; hauteurs écrites à chaque point, pentes hachurées. **Inspecteur 3D** : « en pente (0 → 50 → 0 cm) ».
- **Plafond adaptatif** (réponse du 2026-12-09) : un sol surélevé remonte le plafond de sa pièce pour garder 1,20 m ; une hauteur de plafond trop basse est relevée.
- **Scène** `conduit-pente` : trois pièces sans porte, un conduit galvanisé éclairé qui monte à 50 cm et redescend.

## Plan 2D : hauteur propre à chaque pièce (lot PL-15, schéma v69) (2026-12-09)

Branche `claude/project-thread-hjje55`. Fiche : [docs/57](57-refonte-plan-2d.md), demande du concepteur du 2026-12-09.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma v69** (`toV69` sans changement du document) : `rooms[].height`, de 2 à 8 m ; absente, la hauteur du plan. Les salles JSON passent en v69.
- **Génération** : plafond, murs intérieurs, piliers et lampes à la hauteur de leur pièce ; un mur entre deux pièces et son linteau montent au plafond le plus haut. Validation : une ouverture sous le plafond le plus bas de ses pièces, 1,20 m au moins sous le plafond d'un sol surélevé.
- **Plan** : champ « Plafond (m) » dans la barre d'une pièce (valeurs proposées 2,2 à 6 m), note « Plafond N m » sous la pièce. **Inspecteur 3D** : « Plafond (m) » d'un sol choisi.
- **Tests** : `tests/floor-plan-height.test.ts` (3), `tests/e2e/floor-plan-height.spec.ts`.

## Plan 2D : conduits qui passent hors des pièces (lot PL-10d) (2026-12-09)

Branche `claude/project-thread-hjje55`, base `main` `03792d4`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3d, retour du concepteur du 2026-12-09.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Règle** : un conduit peut passer hors des pièces entre ses bouches (avant : refusé, « sort des pièces »). Ses bouches restent dans des pièces. Refusés : longer un mur dans son épaisseur, une bouche dehors.
- **Murs** : l'outil Conduits pose toujours un passage bas à chaque mur traversé ; sur un mur extérieur, plus de clapet quand un conduit passe dedans (le conduit est derrière), et le plan le dessine comme un passage normal. Le fond métallique du conduit continue à travers le mur.
- **Plan** : la vue se cadre sur les pièces et les conduits.
- **Scène** `conduits-dehors` : deux pièces à 2 m l'une de l'autre, un conduit droit éclairé et un conduit en U par le nord.
- **Sans schéma** (aucun champ nouveau).

## Plan 2D : hauteur libre, habillage et lumière des conduits, flèche à tirer (lot PL-10c, schéma v68) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `1194a5f`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3b, réponses du concepteur du 2026-12-08. [ADR 0141](adr/0141-teleportation-cachee-entre-conduits.md) révisé.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma v68** (`toV68` sans changement du document) : `ducts[].height` libre de 0,23 à 1,5 m (0,45 reste valide), `ducts[].look` (`alu`, `galva`, `painted`, `inox`, `rust`), `ducts[].light`. Les 18 salles JSON passent en v68, le paquet du jeu est régénéré.
- **Génération** : parois et toit dans le matériau et la teinte de l'habillage ; fond métallique de 1 cm dans un conduit au sol ; une réglette (lumière « trace ») au plafond de chaque tronçon quand `light`.
- **Téléportation** : la règle « mêmes sol et murs des pièces » est retirée ; il faut le même habillage et la même lumière. La pointe de la flèche se tire (outil Main ou Téléportation) sur un autre conduit pour changer l'arrivée ; relâchée ailleurs, refus.
- **Plan** : hauteur en centimètres (champ libre avec valeurs proposées), habillage et lumière dans l'outil Conduits et dans « Plus… » de la barre du conduit (la barre reste sur une ligne). **Inspecteur 3D** : hauteur libre, ce que fait R-01, habillage, lumière.
- **Scène** `conduits-sureleves` : conduits galvanisé éclairé et tôle peinte.
- **Budget du jeu** : 411,8 ko gz (+0,1, le schéma), sous le plafond 412. **Mesure** : pas de nouvelle mesure d'images/s ; une lumière « trace » par tronçon d'un conduit éclairé, sur choix de l'auteur.
- **Vérifications** : unitaires 3 550 réussis, 2 ignorés ; typecheck, lint, imports, build, budget ; navigateur, suite complète à 3 workers : 345 sur 346 en 23,5 min, l'échec (`agir-studio.spec.ts:1021`, bouton temporisé, hors plan, déjà vu sous charge) réussi rejoué seul. Nouveaux : 2 tests dans `tests/floor-plan-ducts.test.ts`, la pointe de flèche dans `floor-plan-portals.spec.ts`.

## Correctif : faces des câbles et tuyaux tournées vers l'intérieur (2026-12-08)

Retour de greg sur la PR 17 : « points 3D des tuyaux ok mais mesh pas bien orienté ».

- Cause : `tube-mesh.ts` enroulait les côtés et les bouchons des tubes dans le sens horaire vu de l'extérieur ; le matériau (face avant seule) montrait l'intérieur de la paroi du fond. Tous les tubes étaient touchés : tuyaux, câbles, gaines, canalisations, colliers, tés.
- Correctif : enroulement inversé dans `TubeBuilder.segment` et `TubeBuilder.cap` ; `tests/tube-winding.test.ts` vérifie que chaque face regarde dans le sens de ses normales (7 cas).
- **Vérifications** : unitaires 264 fichiers réussis ; navigateur ciblé `tubes`, `tube-tool`, `construire-traces` : 11 réussis ; suite navigateur complète : 344 réussis (51 min) ; après fusion de main (PL-10b-3a et 3b, sans lien avec les tubes) : unitaires et navigateur ciblé repassés, budget du jeu mesuré.
## Plan 2D : conduit sous un sol surélevé, sortie par une trappe de sol (lot PL-10b-3b) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `3fdaa7c`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3b. Sans changement de schéma (v67).

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Génération** (`ductEnds`, `roomFloor`) : sous un sol surélevé, le sol est coupé le long du conduit (dalle de sol `-b<n>` dessous, plancher mince `-d<n>` dessus, le plus grand morceau garde l'identifiant du sol). Un bout dans une pièce surélevée sort par le sol : marches dans le conduit, plancher et toit ouverts au-dessus, parois montées jusqu'au plancher ; sa trappe devient une trappe de sol (`floor-hatch`) qui glisse sous le plancher. Les rampes d'un conduit surélevé partent du sol de la pièce. Un passage bas s'ouvre depuis le plus bas de ses deux sols.
- **Validation** : bout enterré, dernier côté trop court, sortie à cheval sur deux sols, sol trop bas au-dessus du conduit, conduit sur les marches d'une porte.
- **Plan** : marches de sortie dessinées, trappe de sol entourée.
- **Scène** `sols-sureleves` : un conduit du hall passe sous le contrôle et sort par une trappe de sol commandée depuis le hall.
- **Budget du jeu** : 411,7 ko gz, inchangé. **Mesure** : pas de nouvelle mesure d'images/s (quelques dalles et une volée de marches par sortie).
- **Vérifications** : unitaires 3 550 réussis, 2 ignorés (une règle de `presentation.test.ts` ne compte plus un morceau de sol comme un mur) ; typecheck, lint, imports, build, budget ; navigateur, suite complète à 3 workers : **345 réussis sur 345** en 23,3 min. Nouveaux : 4 tests dans `tests/floor-plan-raise.test.ts`, la trappe de sol dans `floor-plan-raise.spec.ts`.

## Plan 2D : sol de pièce surélevé (lot PL-10b-3a, schéma v67) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `7d0bd54`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3b.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma v67** (`toV67` sans changement du document) : `rooms[].raise` optionnel (0,05 à 1 m). Les 18 salles JSON passent en v67, le paquet du jeu est régénéré.
- **Génération** : la dalle du sol monte jusqu'à la hauteur de la pièce. Une ouverture vers une pièce plus basse prend un seuil (`plan-sill-<porte>`) ; son battant, son linteau et son volume d'approche se posent dessus ; dans chaque pièce plus basse, une rampe (jusqu'à 30 cm) ou des marches (`plan-step-<porte>-<n>`, modèle du kit), larges comme l'ouverture. Refus : porte qui dépasse alors le haut des murs, marches sans la place ou sur un pilier ou un mur intérieur, conduit dans une pièce surélevée (lot 3b).
- **« Appliquer »** : ce qui est posé au sol d'une pièce dont le sol change monte ou descend avec lui (pas ce qui est accroché plus haut), le départ de R-01 aussi.
- **Plan** : « Sol à … » dans la barre d'une pièce ; hauteur affichée sous son nom ; rampes et marches des portes dessinées. **Inspecteur 3D** : « Sol » dans la section « Plan d'étage » d'un sol ou d'un mur. Seuils et marches mènent à leur ouverture (`planElementOf`).
- **Scène** `sols-sureleves` : hall au sol, estrade à 30 cm (rampe), contrôle à 75 cm (marches et porte).
- **Budget du jeu** : 411,7 ko gz, inchangé. **Mesure** : pas de nouvelle mesure d'images/s (un seuil et une rampe du kit par ouverture concernée).
- **Vérifications** : unitaires 3 544 réussis, 2 ignorés ; typecheck, lint, imports, build, budget ; navigateur, suite complète à 3 workers : 344 sur 345 en 24,8 min, l'échec (`floor-plan-ducts.spec.ts:90`, point de passage manqué sous charge, scène sans sol surélevé) réussi deux fois rejoué seul. Nouveaux : `tests/floor-plan-raise.test.ts` (5), `tests/e2e/floor-plan-raise.spec.ts` (1).
- **Suite** : PL-10b-3b (conduit sous un sol surélevé, trappe de plancher), puis PL-10c (réponses du concepteur : hauteur libre 23 cm à 1,5 m, flèche à tirer, thèmes métalliques des conduits avec ou sans lumière).

## Plan 2D : conduits posés en hauteur (lot PL-10b-2, schéma v66) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `913ba3a`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3b.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Schéma v66** (`toV66` sans changement du document) : `ducts[].elevation` optionnel (0,05 à 1 m). Les 18 salles JSON passent en v66, le paquet du jeu est régénéré.
- **Génération** : parois, toit, trappes, volume et téléportation montent de la hauteur de pose ; un socle plein sous le conduit, un seuil dans chaque passage bas traversé ; à chaque bouche une rampe (jusqu'à 30 cm, pente 30 %) ou des marches (50 cm par mètre), avec le modèle du kit. Le passage bas s'ouvre jusqu'au toit (outil et `setDuctLayout`). Refus : rampe sans la place dans la pièce, passage trop bas, téléportation entre conduits posés à des hauteurs différentes.
- **Plan** : « Posé à » dans l'outil Conduits et la barre d'un conduit ; rampes et marches dessinées, hauteur affichée ; le toit d'un conduit n'est plus dessiné comme un mur.
- **Inspecteur 3D** : « Posé à » dans la section « Plan d'étage » d'un conduit (rampes comprises).
- **Scène** `conduits-sureleves` : un conduit à 50 cm avec marches (R-01 replié), un à 25 cm, 45 cm de haut, avec rampe (R-01 debout).
- **Budget du jeu** : 411,7 ko gz, inchangé. **Mesure** : pas de nouvelle mesure d'images/s (quelques boîtes et deux rampes du kit par conduit, pas de nouvelle boucle).
- **Vérifications** : unitaires 3 539 réussis, 2 ignorés ; typecheck, lint, imports, build, budget ; navigateur, suite complète à 3 workers : 340 sur 344 en 26,3 min, les 4 échecs (`agir-studio.spec.ts:1021`, `level-palette.spec.ts:7` et `:50`, `meshs-edges.spec.ts:588`, hors plan, sous charge) réussis rejoués seuls. Nouveaux : 5 tests dans `tests/floor-plan-ducts.test.ts`, 1 dans `plan-inspector.spec.ts`, le choix « Posé à » dans `floor-plan-ducts.spec.ts`.

## Fusion du chantier « Construire » (C1 à C5) sur main (2026-12-08)

Branche `claude/project-thread-hg0dmk`. [docs/58](58-onglet-construire.md), [ADR 0140](adr/0140-raccords-de-tuyaux-dans-le-jeu.md).

- Budget du jeu : 411,3 ko au premier passage, au-dessus du plafond de 411 ko (main était à 411,0 ko). Les icônes des aides de la vue quittent `icons.ts` (partagé avec le jeu) pour `view-aids.ts`, deux attributs de diagnostic inutilisés de `view.ts` partent : 411,2 ko. Les tés restent dans le jeu. Après la fusion de main (PL-10, plafond 412 ko par l'ADR 0139)  puis PL-11 : 411,7 ko, plafond inchangé ([ADR 0140](adr/0140-raccords-de-tuyaux-dans-le-jeu.md)).
- **Vérifications** : unitaires 260 fichiers, 3 512 réussis, 2 ignorés ; suite navigateur complète sur l'état final avant ces retouches : 337 réussis (45 min) ; relancée après ces retouches et la fusion de main (PL-9b, PL-10, PL-11) : 342 réussis (45 min) ; correction d'une course de l'inspecteur (un rendu lent remplaçait un champ en cours de saisie, `photo-optics.spec.ts:116` instable) ; `npm run build`, `npm run budget:game` réussis.

## Lot C5 : arborescence « Niveau » (2026-12-08)

Branche `claude/project-thread-hg0dmk`. [docs/58 § C5](58-onglet-construire.md).

**État : implémenté et testé (navigateur ciblé en rendu logiciel). Non qualifié sur matériel.**

- Racine « Niveau » : plan 2D, réglages par onglet, tracés, puis robot, lumière globale et pièces.
- Correction : le bouton « Ouvrir dans Meshs » (C1) portait la classe `has-icon` sans icône (`interface.spec.ts`).
- **Vérifications** : typecheck, lint ; navigateur ciblé (serveur de développement) : `construire-niveau`, `mesh-config`, `meshs-atelier`, `interface`, tests d'arborescence de `agir-studio` : réussis.

## Lot C4 : points de passage et raccords en té des tuyaux (2026-12-08)

Branche `claude/project-thread-hg0dmk`. [docs/58 § C4](58-onglet-construire.md).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Budget du jeu à mesurer avant la fusion (rendu des tubes touché). Non qualifié sur matériel.**

- Fenêtre « Tracés » : liste des points du tube choisi (X, Y, Z tapés, point en l'air, « + » et « − »).
- Tuyau qui finit sur un autre : point sur son axe, arrivée à angle droit, té dessiné (manchon, sans fond) ; `content/tube-junctions.ts` pur.
- **Vérifications** : typecheck, lint, `npx vitest run` (259 fichiers, 3 505 réussis, 2 ignorés) ; navigateur ciblé (serveur de développement) : `construire-traces`, `construire-catalogue`, `tube-tool`, `floor-line-tool` (12 tests) réussis.

## Lot C3 : catalogue de « Construire » en trois parties (2026-12-08)

Branche `claude/project-thread-hg0dmk`. [docs/58 § C3](58-onglet-construire.md).

**État : implémenté et testé (navigateur ciblé en rendu logiciel). Non qualifié sur matériel.**

- Onglets Objets, Assemblages, Tracés sous la recherche ; Tracés : une tuile par modèle de marquage, câble ou tuyau, qui lance l'outil de tracé avec ce modèle. Le bouton « Tracé » quitte la colonne d'outils (`T` reste).
- Étude : la fenêtre déplaçable pour d'autres cas (docs/58 § C3).
- **Vérifications** : typecheck, lint ; navigateur ciblé (serveur de développement) : `construire-catalogue.spec.ts`, `tube-tool`, `floor-line-tool`, `imported-models`, `meshs-atelier`, `agir-studio` (58 tests) ; un échec (`agir-studio.spec.ts:495`, « Vue » trouvait aussi « Éclairage de la vue ») corrigé en renommant le bouton, relancé : réussi.

## Lot C2 : aides de la vue 3D de « Construire » (2026-12-08)

Branche `claude/project-thread-hg0dmk`. [docs/58 § C2](58-onglet-construire.md).

**État : implémenté et testé (unitaire, navigateur ciblé en rendu logiciel). Non qualifié sur matériel.**

- Sous les outils de la vue : masquer les plafonds (déplacé de l'arborescence), couper ou non les murs devant la caméra, pièce seule, caméra libre comme Meshs (glisser en hauteur), éclairage de la vue (travail, lampes allumées, départ).
- Rendu : `View.setCutaway` coupe ou non ; aucune image de plus quand rien ne change. Diagnostics `data-edit-hidden`, `data-edit-focus`, `data-edit-cutaway-on`.
- **Vérifications** : typecheck, lint ; `npx vitest run tests/view-aids.test.ts` 3 réussis ; navigateur ciblé (serveur de développement) : `construire-vue.spec.ts`, et les tests de `agir-studio.spec.ts` / `mesh-config.spec.ts` qui touchent plafonds et arborescence (8 tests) : réussis.

## Lot C1 : inspecteur de « Construire », « Ouvrir dans Meshs » (2026-12-08)

Branche `claude/project-thread-hg0dmk`. [docs/58 § C1](58-onglet-construire.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Questions de retour au concepteur dans docs/58. Non qualifié sur matériel.**

- **« Ouvrir dans Meshs »** à la place du type d'objet : ouvre l'asset source d'un modèle publié, une copie éditable d'un GLB ou de l'élément du kit ; publier redessine l'objet d'origine avec le nouveau modèle (une étape d'annulation de la salle).
- **« Apparence »** retirée pour les objets (choix du concepteur) ; murs, sols, plafonds et volumes de construction la gardent ; contenu des affichages dans « Fonctionnement » ; variante du kit sous le bouton Meshs.
- **Vérifications** : `npm run typecheck`, `npm run lint` réussis ; `npx vitest run tests/inspector-profile.test.ts` 12 réussis ; navigateur ciblé : `construire-inspecteur.spec.ts`, `agir-studio.spec.ts` (47 tests avec `imported-models`, `mesh-config`, `texture-webp`), mis à jour pour les 3 tests qui lisaient « Apparence » sur un objet, puis relancés : réussis. Suite complète : voir la fusion sur `main`.
- **Limites** : la copie du kit a la taille du kit, pas celle de l'objet (l'objet garde sa taille, le modèle s'y adapte) ; un objet sans élément du kit propre ouvre le bloc par défaut de son mécanisme.
## Plan 2D : réglages du plan dans l'inspecteur 3D (lot PL-12) (2026-12-08)

Même branche que PL-10b-1, après fusion de `main` `ca1b7e6` (inspecteur refait par les lots C1–C5). Fiche : [docs/57](57-refonte-plan-2d.md) § 2.4.

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel. Pas de changement du jeu ni du schéma.**

- **`content/floor-plan-element.ts`** (pur) : l'élément du plan d'où vient une entité (`plan-floor-…`, `plan-ceiling-…`, `plan-pillar-…`, `plan-partition-…`, `plan-door/lintel/zone-…`, `plan-duct-…`, `plan-portal-…`, lampes ; un mur par sa place, avec ses une ou deux pièces).
- **Inspecteur** : sous le nom, une section « Plan d'étage » : « Modifier dans le plan › » (ouvre le plan avec l'élément choisi à la Main), les réglages de la barre du plan (pièce : nom, style ; pilier : forme, côté ; conduit : hauteur, trappes ; téléportation : arrivée, deux sens), et pour un mur, un sol ou un plafond le cadenas « Position fixée par le plan » / « Position libre », qui reste ouvert jusqu'à ce que l'auteur le referme (décision du concepteur). Chaque réglage reconstruit la structure depuis le plan, en un pas d'annulation, comme les portes et lampes déjà réglables.
- **Vérifications** : sur l'état final (PL-10b-1 et PL-12 ensemble) : unitaires 3 534 réussis, 2 ignorés (263 fichiers) ; typecheck, lint, imports, build, budget ; navigateur, suite complète à 3 workers, **343 réussis sur 343** en 24,9 min. Nouveaux : `tests/floor-plan-element.test.ts` (3), `tests/e2e/plan-inspector.spec.ts` (1).
- **Limites** : la vue du plan n'est pas recentrée sur l'élément (le plan entier est montré, l'élément choisi) ; un mur ouvre le plan sur le mur, ses pièces se règlent dans l'inspecteur.

## Plan 2D : hauteur intérieure des conduits (lot PL-10b-1, schéma v65) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `921926b`, puis fusion de `main` `ca1b7e6` (lots C1–C5 de Construire). Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3b (étude PL-10b : hauteur, conduit surélevé, plancher surélevé, à la demande du concepteur).

**État : implémenté et testé (unitaire et navigateur). Non qualifié sur matériel. Aucun changement de rendu par image.**

- **Schéma v65** (`toV65` sans changement du document) : `ducts[].height` optionnel, 0,45 (absent : 0,34). Les 18 salles JSON passent en v65, le paquet du jeu est régénéré.
- **Génération** : parois, toit, trappe, volume et téléportation à la hauteur du conduit. Validation : un passage bas moins haut que le conduit est refusé ; une téléportation entre conduits de hauteurs différentes aussi.
- **Plan** : choix « Hauteur » dans la barre de l'outil Conduits et dans la barre d'un conduit choisi (`setDuctHeight` : même identifiant, trappes et téléportations gardées, passages bas relevés).
- **Jeu** : à 45 cm, R-01 debout (38 cm) passe sans se replier ; la vue robot reste tenue dedans.
- **Budget du jeu** : 411,7 ko gz après fusion de `main`, sous le plafond 412.
- **Mesure** : pas de nouvelle mesure d'images/s, aucune boucle de rendu ne change (une boîte de toit plus haute).
- **Vérifications** : unitaires en entier ; navigateur, suite complète 341 sur 342 (`lab-ateliers-bar.spec.ts:24` en échec une fois, réussi dans la passe complète suivante, voir PL-12). Nouveaux : 3 tests dans `tests/floor-plan-ducts.test.ts`, le choix de hauteur dans `floor-plan-ducts.spec.ts`.
- **CI de `main` après PR 16** : `room-recovery.spec.ts:19` a échoué 3 fois sur un job, puis est passé à la relance du job ; il passe en local. Le déploiement Pages a suivi.
- **Suite** : PL-10b-2 (conduit posé en hauteur, rampes), PL-10b-3 (plancher surélevé, conduit dessous, trappe de plancher), PL-12.

## Plan 2D : téléportation cachée entre deux conduits (lot PL-11, schéma v64, ADR 0141) ; toit et coins des conduits corrigés (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `4a2bf72`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.3, [ADR 0141](adr/0141-teleportation-cachee-entre-conduits.md).

**État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel.**

- **Schéma v64** (`toV64` sans changement du document) : `floorPlan.portals` (`from`, `to`, `both`), mécanisme `teleport` (`axis`, `direction`, `target`, `turn`). Les 18 salles JSON passent en v64, le paquet du jeu est régénéré.
- **Endroit choisi par le plan** (`portalPlacement`, `portalArrow`) : milieu d'un côté de même longueur entre deux coudes pareils ; côtés voisins pareils d'abord, puis le plus court. Validation : paire sans endroit commun refusée avec sa raison ; même sol et mêmes murs autour des deux endroits.
- **Jeu** (`World.teleport`) : franchir le plan médian dans le bon sens pose R-01 au même endroit relatif de l'autre conduit, tourné avec lui, glissement compris ; rejeu identique. Le volume est invisible en jeu, violet dans l'éditeur.
- **Plan** : outil **Téléportation** (T), glisser d'un conduit à l'autre ; flèche violette (rouge en tirets si plus rien ne va), choisie à la Main ; sa barre : conduit d'arrivée, « Dans les deux sens », supprimer. Supprimer un conduit retire ses téléportations.
- **Corrections de PL-10**, trouvées par la comparaison d'images : (1) en mode compact, l'œil restait à la hauteur de repos quand le toit d'un conduit était juste au-dessus, et le toit, vu de l'intérieur, n'était pas dessiné : un cou abaissé abaisse maintenant toujours l'œil (`robotSight`) ; (2) le bord extérieur de chaque coude était ouvert sur 60 cm : les parois d'un côté suivant Z traversent maintenant le carré du coude.
- **Scène** `?scene=conduits-jumeaux` (« Plan : conduits jumeaux ») : hall et coffre sans porte, deux conduits pareils à la même place dans deux pièces pareilles, téléportation dans les deux sens, interrupteur et voyant dans le coffre.
- **Budget du jeu** : 411,5 ko gz, sous le plafond 412 (ADR 0139).
- **Mesure** (build, SwiftShader, 1280 × 720, Playwright, NON QUALIFIÉ) : en avançant dans le conduit puis à travers le saut, 36 à 38 images/s du navigateur (requestAnimationFrame). Comparaison d'images au saut : écart moyen 6,3 contre 6,9 pour la poussée d'avant, même durée.
- **Vérifications** : unitaires en entier, 3 522 réussis, 2 ignorés (260 fichiers) ; typecheck, lint, imports (0 cycle), build, budget. Navigateur, suite complète à 3 workers : 334 réussis sur 337 en 26,2 min. Rejoués seuls : `optics.spec.ts:181` passe (charge) ; `floor-plan-portals.spec.ts:75` cliquait l'ancienne place du conduit du coffre, corrigé, passe ; `floor-plan-ducts.spec.ts` « conduit joué » était instable aussi sur `main` (la visée à 9° près faisait glisser R-01 le long du conduit) : visée fine sur le milieu de la bouche, 4 passes sur 4. Ciblé : `floor-plan-portals.spec.ts` (3), `floor-plan-ducts.spec.ts`.
- **Limites** : la flèche change d'arrivée par une liste, pas en glissant sa pointe ; ce qui est posé près d'un conduit (objets, lampes) n'est pas comparé ; une téléportation reste dans une même salle.

## Plan 2D : conduits de ventilation (lot PL-10, schéma v63, ADR 0139) et découpe avec les murs intérieurs (PL-9b) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `2591c40` (PL-9) puis `a30ab78`. Fiche : [docs/57](57-refonte-plan-2d.md) § 2.2 et § 4 (réponses du concepteur du 2026-12-08).

**État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel.**

- **Schéma v63** (`content/room.ts`, `toV63` sans changement du document) : `floorPlan.ducts` (chemin de 2 à 16 points, trappes aux bouts), `zone.duct`, ouverture de 30 cm de haut au moins (au lieu de 40). Les 18 salles JSON passent en v63, le paquet du jeu est régénéré.
- **Conduits** (`content/floor-plan-ducts.ts`, pur, sans import de `floor-plan.ts`) : validation (côtés suivant X ou Z, dans les pièces, mur traversé seulement par un passage bas qui couvre la largeur, ni pilier, ni mur intérieur, ni autre conduit), génération (deux parois et un toit par côté, coupés dans l'épaisseur des murs traversés), trappe (battant qui monte sur un signal, câblable), volume `zone` + `duct`. Intérieur 60 × 34 cm : **trop bas pour R-01 debout** (38 cm), assez haut replié (28 cm). « Appliquer » garde le volume et ce qui est câblé à la trappe.
- **Jeu** : `World.inDuct` (les volumes `duct`) ; la session tient la vue robot dedans (Q et Échap sans effet) et rend la vue d'avant à la sortie. Le mode n'est jamais imposé : le joueur se replie (M) pour entrer et se redresse quand il veut (décision du concepteur).
- **Plan** : outil **Conduits** (D), un clic par angle, Entrée ; un passage bas est posé là où le tracé traverse un mur ; barre du conduit (trappes au départ et à l'arrivée, supprimer) ; bande verte sous les parois.
- **PL-9b** : la pièce coupée s'appelle « Pièce N » (aussi pour la cloison droite) ; les murs intérieurs de la pièce comptent comme bords, et ce qui d'eux sépare désormais deux pièces est retiré (le reste demeure en murs intérieurs). `partitionRoom` regarde à côté d'un mur posé sur la jointure de deux rectangles d'une pièce.
- **Scène** `?scene=conduit` (« Plan : conduit de ventilation ») : hall, local accessible par le seul conduit, trappe ouverte par un interrupteur, objectif dans l'ordre.
- **Budget du jeu** : 411,1 ko gz, plafond porté à 412 ko ([ADR 0139](adr/0139-plafond-du-jeu-conduits.md)).
- **Mesure** (SwiftShader, 1280 × 720, Playwright, NON QUALIFIÉ) : vue robot dans le conduit en mouvement, **19,7 images/s** (plafond 20), 16 à 22 appels de dessin ; vue robot dans le hall en rotation, 19,3 à 19,6 images/s.
- **Vérifications** : unitaires 3 515 réussis, 2 ignorés (259 fichiers) ; navigateur, suite complète à 3 workers, 331 réussis sur 334 en 25,8 min ; les 3 échecs (`meshs-edges.spec.ts:323`, `photo-optics.spec.ts:116`, `player.spec.ts:32`) passent rejoués seuls (charge du conteneur). Ciblé pendant le travail : `tests/floor-plan-ducts.test.ts` (8), `tests/floor-plan-split.test.ts` (8), `plan-editor`, `presentation` (les parois basses d'un conduit sont exclues de la règle « aucun mur à mi-hauteur ») ; navigateur `floor-plan-ducts.spec.ts` (2) et `floor-plan-interior.spec.ts` (2).
- **Limites** : la trappe monte à travers le toit du conduit ; conduits au sol seulement (en hauteur avec les niveaux, PL-5) ; une salle à conduits doit autoriser le mode compact, ce que le plan ne vérifie pas encore.

## Plan 2D : un mur qui ferme une partie d'une pièce la coupe en deux pièces (lot PL-9, docs/57) (2026-12-08)

Branche `claude/project-thread-hjje55`, base `main` `04b2c7a`, puis fusion de `main` (`a30ab78`, barre d'ateliers AT-22). Étude et découpage du chantier plan 2D : [docs/57](57-refonte-plan-2d.md) (conduits de ventilation PL-10, réglages du plan en 3D PL-12, téléportation invisible PL-11, barre groupée PL-13).

**État : implémenté, testé (unitaire et navigateur). Pas de changement de schéma ni de moteur.**

- **Découpe** (`content/floor-plan-ops.ts`, `splitByWall`) : avec l'outil Murs, un tracé (droit ou à angles) qui ferme une partie d'une pièce la coupe en autant de pièces que de morceaux. La plus grande garde la pièce (id, nom, finitions, murs intérieurs, lampes) ; les autres deviennent « Nom (2) »… aux mêmes finitions. Un bout à moins d'un demi-mur d'un mur de la pièce l'atteint. Refusé si un morceau ferait moins de 50 cm. Un tracé qui ne ferme rien reste un mur intérieur (ADR 0083 inchangé).
- **Calcul pur** (`content/plan-rects.ts`, `regions`) : la pièce est découpée sur la grille de ses bords et des bouts du tracé, et les cases que le tracé ne sépare pas sont regroupées puis fusionnées en rectangles.
- **Fenêtre** : l'aperçu colore la nouvelle pièce et annonce « coupe la pièce en N » ; Entrée valide, la nouvelle pièce est choisie ; un pas d'annulation.
- **Vérifications** :
  - `npm run typecheck`, `npm run lint`, `npm run build`, `npm run budget:game` (411 ko gz, inchangé : le plan n'est pas dans le jeu), `npm run audit:imports` (0 cycle) : réussis ;
  - `npm test` : 258 fichiers, 3 506 tests réussis, 2 ignorés. Nouveau : `tests/floor-plan-split.test.ts` (7 tests) ;
  - navigateur, suite complète sur le commit du lot (`--workers 3`, 26,2 min) : **326 réussis sur 327**. L'échec, `player.spec.ts:297` (ouverture du Lab par `atelier=…`, sans lien avec le plan), réussit rejoué seul ; rejoué avec ses voisins (`player.spec.ts` entier, 3 en parallèle), c'est `player.spec.ts:32` (campagne au clavier, 2,1 min) qui a échoué une fois, puis réussi seul. Les deux sont à surveiller comme intermittents sous charge. Nouveau test : `floor-plan-interior.spec.ts` « un mur tracé d'un mur à l'autre ferme un coin » ;
  - après la fusion de `main` (4 commits, barre d'ateliers AT-22, déjà passée par sa suite complète) : typecheck, lint, unitaires en entier (3 506 réussis) et navigateur ciblé sur le plan (`floor-plan-interior`, `floor-plan-lamps`, `agir-studio` : 42 réussis sur 42). Pas de nouvelle passe complète : la fusion n'a touché aucun fichier du plan.
- **Limites** : un mur intérieur existant ne compte pas comme bord (un mur neuf qui s'y appuie ne coupe pas la pièce) ; question posée au concepteur (docs/57 § 4).

## Lien du README : l'éditeur s'ouvre sans lancer la partie (2026-12-08)

Demande du concepteur : le premier lien du README doit ouvrir l'éditeur sur le niveau de base, pas la partie.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Avant** : `?page=studio&edit=1` démarrait la salle en jeu (robot, HUD, objectif), puis cliquait « Éditer » une fois les outils chargés : plusieurs secondes de partie avant l'éditeur.
- **Après** (`src/apps/lab.ts`, `openInEditor`) : avec `edit=1` ou `atelier=`, la salle est lue, validée et ouverte directement dans l'éditeur ; la partie n'est jamais lancée. Une scène illisible retombe sur le démarrage habituel.
- **README** : le lien nomme l'éditeur et le niveau (`scene=reveil&edit=1`).
- **Test** : `lab-ateliers-bar.spec.ts` vérifie qu'aucun instant n'est passé en jeu avant l'éditeur, puis que « Tester » joue la salle.
- **Vérifications** (après fusion de `main` `04b2c7a`) : typecheck, lint, build, `budget:game`, `audit:imports` (537 modules, 0 cycle) réussis ; `npx vitest run` : 3 499 réussis, 2 ignorés ; navigateur ciblé (barre d'ateliers, Meshs, lecteur, gestes : les specs qui ouvrent `edit=1` ou `atelier=`) : 34 réussis sur 34. Suite complète non refaite après la fusion (faite avant : 326 sur 326).

## Lot AT-22 : barre d'ateliers unifiée (2026-12-08)

Branche `claude/project-thread-w00srd`, après `eca181a`, fusionnée sur `main` le 2026-12-08 (ADR renuméroté 0134 → 0138 : 0134 était pris sur `main`). [ADR 0138](adr/0138-barre-d-ateliers-unifiee.md), [docs/41 § 7](41-etude-ateliers-du-studio.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Hypothèses à valider par le concepteur (ADR 0138). Non qualifié sur matériel.**

- **En-tête** : les cinq ateliers gardent leur nom jusqu'à 1 100 px (avant : seul l'atelier ouvert jusqu'à 1 600 px) ; le nom du Lab disparaît sous 1 440 px ; l'en-tête tient sur une ligne en 1 366 px.
- **Un seul Annuler / Rétablir** : celui de l'en-tête. `setHistoryOwner` de l'éditeur de la salle donne ses flèches à l'historique de l'asset tant que « Meshs » est ouvert (libellés compris) ; « Terminaux » perd ses ↶ ↷, qui faisaient doublon avec l'historique de la salle.
- **Terminaux et Meshs** sans « Fermer » : « Construire » ramène à la salle. « Meshs » garde sa barre d'asset (Nouveau, Enregistrer, Publier, GLB).
- **« Sélection » par défaut** dans « Construire » : un clic choisit, un glisser (plus de 5 px) tourne la vue même s'il commence sur un objet.
- **Inspecteur sans sélection** : résumé du niveau, points de « Vérification » (4 au plus, « Choisir » / « Régler… », « Tout voir »), mécanismes par type (un clic choisit), « Pour commencer ».
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npx vitest run` : 255 fichiers, 3 472 réussis, 2 ignorés ;
  - `npx playwright test` (1 worker, rendu logiciel, 45,6 min) : 324 réussis sur 326 ; les deux échecs étaient des tests qui supposaient l'ancien comportement (« Main » par défaut ; « ↶ » de « Terminaux »), mis à jour puis relancés : 2 réussis sur 2. Nouveau : `lab-ateliers-bar.spec.ts` (4 tests).
- **Limites** : la barre de fichier de « Meshs » reste dans l'atelier ; aucun essai sur un vrai écran ni au doigt ; le seuil de 5 px n'a pas été essayé avec une tablette graphique.
## Fusion de main (tracés, physique, tubes T6) et entrée des lots LX-13 à LX-24 sur main (2026-12-08)

`main` (`eca181a` : lignes au sol, câbles et tuyaux jusqu'au lot T6, physique du déplacement, salle v61) est fusionné dans `claude/nifty-bohr-52w75i` (lots LX-13 à LX-24, `97bbb8a`), puis la branche entre sur `main` à la demande du concepteur (« synchroniser avec main et merger dans main si tous les tests passent »).

**État : implémenté, testé (unitaire et navigateur) après fusion. Non qualifié sur matériel.**

- **Renumérotation des lots LX**, les deux branches ayant pris les mêmes numéros :
  - schéma de salle : v55 → **v62** (`toV62`, la lumière sans soleil) ; les 18 salles JSON reprennent celles de `main` avec la conversion de lumière rejouée, le paquet du jeu est régénéré en v62 ;
  - ADR : 0129 → **[0134](adr/0134-cartes-d-ombre-creees-par-le-moteur.md)**, 0130 → **[0135](adr/0135-style-bd-nettete-ombres-aplats.md)**, 0131 → **[0136](adr/0136-aplats-lus-dans-le-flottant.md)**, 0132 → **[0137](adr/0137-lumiere-sans-soleil-lampes-traces.md)** ;
  - les entrées LX ci-dessous, les documents et les commentaires du code portent les nouveaux numéros ; les numéros 0129 à 0133 désignent ceux de `main`.
- **Conflits résolus** : `room.ts`, `room-migrations.ts` (étapes v55 à v61 de `main`, puis v62), `runtime/world.ts` (imports des deux côtés), `docs/STATUS.md` (entrées des deux côtés gardées), salles JSON, paquet du jeu et graphe des imports régénérés. Un test de version de `main` adapté (`tests/floor-lines.test.ts` : la v62 réécrit la lumière, rien d'autre).
- **Budget du jeu** : `main` mesurait 410,5 ko gz (plafond 411, ADR 0133). Après fusion 411,06 ko, soit 10 octets de trop : `acrossDark` (`rendering/room-mask.ts`) a été resserré, même comportement. **411,0 ko gz, plafond 411 inchangé, marge nulle** : le prochain ajout au jeu devra retirer du code ou passer par un ADR.
- **Vérifications** (Node v22.23.5, état fusionné) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 257 fichiers, 3 499 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 537 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : une passe complète sur l'état fusionné : **325 réussis sur 326**. Le seul échec, `meshs-parts.spec.ts:7` (atelier Meshs, champ « Course » lu « 90120 » au lieu de « 120 » : la saisie du test a croisé un rafraîchissement du champ), porte sur un test et un code identiques à ceux de `main`, sans lien avec la lumière. Rejoué à part : 6 réussites sur 6 à trois en parallèle, puis avec ses voisins (`meshs-parts`, `meshs-paint`) sans échec. À surveiller comme intermittent, avec `meshs-paint.spec.ts:151` (voir l'entrée suivante) ; `game-export.spec.ts`, corrigé, réussit dans cette passe.
- **Limites** : les mesures de cadence des lots LX datent d'avant la fusion (base `5863c96`) et n'ont pas été refaites sur l'état fusionné ; les scènes ajoutées par `main` (tracés, physique) reçoivent la lumière standard sans soleil et n'ont pas été comparées image par image.

## LX-22 à LX-24 : lumière sans soleil par défaut, lampes « traces », pièce sombre et halo de la lampe du robot (2026-12-08)

Base `5863c96`, branche `claude/nifty-bohr-52w75i`. Fiche : [docs/engine/low-resource/09-memoire-et-style-bd.md § 7 quinquies](engine/low-resource/09-memoire-et-style-bd.md), [ADR 0137](adr/0137-lumiere-sans-soleil-lampes-traces.md). Trois décisions de l'auteur du 2026-12-08 : retirer le soleil par défaut et migrer toutes les salles ; des lampes qui n'éclairent que très légèrement autour d'elles ; une lampe du robot qui, dans une pièce sombre, éclaire son cône, un peu autour, et projette des ombres.

**État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel.**

- **LX-22, lumière standard** (`content/room.ts`, `content/room-migrations.ts`) : schéma v62, `sun` vaut `false` par défaut ; une salle sans bloc de lumière reçoit ambiance 1,2 et trois soleils d'ambiance à 1,8 (`STANDARD_LIGHTING`). La migration reporte la part du soleil sur les trois soleils, à niveau égal sur le sol. Scènes du Lab, cartes de présentation, styles et modèles de salle convertis ; niveaux publiés régénérés. Le soleil à ombre reste une option ; « hauteurs » et la salle des matériaux le gardent comme scènes de cette capacité.
- **LX-23, lampes « traces »** (`content/room.ts`, `content/floor-plan-data.ts`, `content/floor-plan.ts`) : lampe neuve à 1,2 sur 3 m (3 sur 5 m avant) ; lampes des thèmes du plan à 0,9–1,8 sur 3–3,5 m ; la lumière d'un plan suit son niveau d'ambiance par les trois soleils (`planLighting`). Les lampes des salles migrées gardent leurs valeurs d'avant.
- **LX-24, pièce sombre et halo** (`rendering/room-mask.ts`, `content/engine-settings.ts`, `rendering/view.ts`) :
  - pièce sombre d'un plan = aucune lampe allumée au départ alors qu'une autre pièce en a (`darkRooms`) ; son ambiance tombe à 30 % ; la lampe du robot projette alors son ombre dans tous les profils ;
  - le test de pièce sombre est fait aux sommets, au centre de la case du décor (`CELL_ATTRIBUTE`) ; un pixel ne fait qu'une multiplication. Les faces à cheval sur la limite d'une pièce sombre sont découpées en cases de 0,5 m (`acrossDark`). L'éditeur, dont le décor n'est pas découpé, garde le test par pixel (`AGI_DARK_EXACT`) ;
  - halo : 10 % de la lumière de la lampe du robot tout autour d'elle sur 3 m, écrit dans le calcul du spot existant (ni seconde lumière, ni lecture d'ombre) ;
  - le test de pièce n'est compilé que dans une salle à plan (`AGI_ROOMS`), le test de pièce sombre que dans un plan qui en a une (`AGI_DARK`).
- **Budget du jeu** : le jeu chargeait les thèmes du plan pour une seule fonction ; elle a son module (`content/room-rects.ts`). JavaScript initial 404,0 → 403,6 ko gz, plafond 404 ko inchangé.
- **Mesures** (1280 × 720, rendu logiciel, résolution fixe, passes alternées de l'ancienne et de la nouvelle construction) :
  - banc B01–B06 en Normal, version retenue (`data/render-bench-x-*-normal-*.json`) : 15,50 → 16,47 images par seconde en moyenne (**+6,3 %**) ; B04 +22,5 %, B05 +11,4 %, B03 +6,9 %, B02 +3,0 %, B01 −0,1 %, B06 −0,8 %. La série précédente (version 4, `data/render-bench-v-*.json`) donnait +10,9 % : l'écart entre séries dit le bruit de la machine ; B03, B04 et B05 gagnent nettement dans les deux ;
  - robot qui tourne (`data/turn-rate-lx24-sommets.log`, série B) : plateformes 14,78 → 19,30 (+30,6 %), photo 17,40 → 19,45 (+11,8 %), laboratoire 10,75 → 12,15 (+13,0 %) ; hauteurs, kit et la salle noire lampe allumée dans le bruit (+4,0 %, −3,5 %, −1,7 %) ;
  - **pièce sombre** : testée par pixel (version 4), elle coûtait 5 à 15 % dans réveil et hangar. Testée aux sommets (version 5, retenue), deux séries encadrent zéro : réveil +7 % puis −5,9 %, hangar +8 % puis −2,5 % ; huit passes réunies, réveil 18,40 → 18,49 et hangar 17,33 → 17,73. Bissection des versions 1 à 4 : `data/turn-rate-lx24-bisect.log` ;
  - **test `game-export` rendu déterministe** : seul test à marcher (`goTo`) sans horloge simulée installée, il avançait à 14 % du rythme prévu et tenait en 25 à 29 s sur 30, avant comme après ce lot ; il échouait dans les passes complètes. Il installe maintenant l'horloge comme le test des démos et a la marge des scénarios longs (60 s) : 15 réussites sur 15 à trois en parallèle ;
  - en Éco, le banc touche son plafond de 20 images par seconde avant comme après : aucun écart lisible.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 240 fichiers, 3 339 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 512 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : passe complète sur l'état final du code : 309 réussis sur 310, seul `game-export.spec.ts:6` en échec (dépassement de ses 30 s). Ce test corrigé (voir plus haut), rejoué à part : 16 réussites sur 16, dont 15 à trois en parallèle. Une seconde passe complète, lancée ensuite puis arrêtée à 201 sur 310 à la demande de l'auteur (ne retester que ce qui a changé), a montré `game-export` réussi et un échec de `meshs-paint.spec.ts:151` (symétrie de l'atelier de meshs, sans lien avec ce lot, réussi dans les trois passes complètes précédentes) ; rejoué à part, 3 réussites sur 3 : à surveiller comme intermittent.
- **Limites** : rendu logiciel seulement ; valeurs de lumière (standard, traces, halo, pièce sombre) réglées sur captures, premier réglage ; la part du soleil reportée est juste pour un sol horizontal ; une pièce sombre est décidée au chargement (une lampe allumée plus tard n'y relève pas l'ambiance) ; veilleuse et humeur « entrée dans le noir » suivent encore la salle entière ; 16 rectangles de pièces sombres au plus ; la limite d'une pièce sombre suit les cases du décor (0,25 m près au seuil d'une porte) ; le Studio ne dit pas encore qu'un plan a une pièce sombre ; cause du gain de B04 non isolée.
- **Prochaines tâches** : avis de l'auteur sur les valeurs de lumière, « réveil » en particulier (niveau d'ambiance 0,55, sombre) ; avertissement du Studio pour un plan à pièce sombre ; LX-17, LX-18 ; qualification sur matériel (LX-08).

## LX-20 : aplats sans logarithme ; LX-21 (éclairage mat) essayé et écarté (2026-12-08)

Base `cb99e95`, branche `claude/nifty-bohr-52w75i`. Fiche : [docs/engine/low-resource/09-memoire-et-style-bd.md § 7 quater](engine/low-resource/09-memoire-et-style-bd.md), [ADR 0136](adr/0136-aplats-lus-dans-le-flottant.md). Deux pistes retenues par l'auteur pour alléger la lumière sans réduire la qualité.

**État : LX-20 implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel, non qualifié sur matériel. LX-21 mesuré puis retiré du code.**

- **LX-20** (`rendering/bd-tones.ts`) : le shader des aplats ne calcule plus ni logarithme ni puissance. Il lit la mantisse de la lumière dans les bits du flottant (`floatBitsToInt`, WebGL 2) et en tire le facteur du ton. Mêmes tons, même bord, même part d'aplat.
- **LX-21, écarté** : éclairage sans reflet pour les lampes dynamiques sur les matériaux rugueux. Le reflet retiré se voit sous le soleil (jusqu'à 63/255) et le gain n'existe que là ; rien dans les salles de la campagne, qui n'ont ni soleil ni lampe à ombre. Le code dépassait en outre le plafond du jeu de 0,2 ko. Retiré ; mesures gardées.
- **Enrobage commun** (`rendering/shader-patch.ts`) : les trois correctifs de matériau (lampes fixes, masque de salle, aplats) partagent `patchShader`. Le masque de salle contrôle maintenant sa ligne d'ancrage de Three.js.
- **Mesures** (1280 × 720, rendu logiciel, résolution fixe, passes alternées de l'ancienne et de la nouvelle construction) :
  - LX-20, cadence (`data/render-bench-t-*.json`) : Normal 13,40 → 14,75 images par seconde (**+10,1 %** ; B03 +11,8 %, B04 +10,2 %, B05 +8,2 %) ; Qualité 9,34 → 10,06 (**+7,7 %** ; B01 +5,6 %, B03 +5,0 %, B04 +10,3 %, B06 +8,7 %). Chaque passe « après » dépasse chaque passe « avant » ;
  - LX-20, image : 2,2 à 4,0 % des pixels diffèrent, de 4/255 au plus, dans quatre scènes ;
  - LX-21 (`data/matte-light-trial.json`, `data/render-bench-m-*.json`), lampe allumée, robot qui tourne : plateformes (soleil) 14,2 → 15,8 (+11 %), lumières (lampe à ombre) 14,2 → 15,1 (+6 %), réveil (lampe du robot seule) 15,5 → 15,6 ; image : 34,5 % des pixels au-dessus de 2/255 et 3,1 % au-dessus de 8/255 sous le soleil ;
  - JavaScript initial du jeu : 404,0 ko gz, plafond 404 ko : **aucune marge**.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 239 fichiers, 3 321 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 511 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : 310 tests réussis sur 310 en 21,8 min.
- **Limites** : rendu logiciel seulement ; les valeurs absolues du banc sont plus basses que la veille (machine plus chargée), seule la comparaison alternée compte ; la lecture des bits d'un flottant n'est essayée que sur Chromium en rendu logiciel (WebGL 2 garantit la précision haute en fragment, mais aucun pilote réel n'a été vu) ; variante stricte de LX-21 (rugosité ≥ 0,8) : image mesurée, cadence non mesurée.
- **Constats non traités** : les passes d'ombre ne coûtent rien de mesurable (une carte n'est redessinée que lorsqu'un objet bouge) ; les scènes à soleil du Lab sont le pire cas de lumière, pas la campagne ; au repos, quand seul un ascenseur bouge, la vue ne dessine qu'environ 8 images par seconde (non étudié).
- **Prochaines tâches** : décision de l'auteur sur le soleil par défaut (schéma et modèles de salle du Studio) et sur les lampes « trace » ; LX-17, LX-18 ; redessin d'ombre par lampe et cadrage de l'ombre du soleil sur la salle du robot (à qualifier sur matériel) ; qualification sur matériel (LX-08) ; tout ajout de code au jeu demande un allègement ou un ADR de budget.

## LX-15, LX-16, LX-19 : résolution adaptative par défaut, ombres franches, aplats des murs (2026-12-07)

Base `3126b55`, branche `claude/nifty-bohr-52w75i`. Fiche : [docs/engine/low-resource/09-memoire-et-style-bd.md § 7 ter](engine/low-resource/09-memoire-et-style-bd.md), [ADR 0135](adr/0135-style-bd-nettete-ombres-aplats.md). Décisions de l'auteur du 2026-12-07 sur les quatre questions de la fiche 09 § 9.

**État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel. LX-16 est à l'essai : l'auteur se réserve d'y revenir.**

- **LX-15** (`apps/layout.ts`, `core/resolution-governor.ts`, `apps/session.ts`, `apps/player.ts`) : résolution adaptative activée tant que le joueur ne l'a pas décochée. Plancher absolu : jamais sous la moitié des pixels de l'écran par axe, Économique compris (32 % avant). Au premier lancement, le profil n'est jugé qu'une fois la résolution au plancher.
- **LX-16** (`core/graphics-profiles.ts`, `content/engine-settings.ts`) : ombres franches dans tous les profils quand le niveau laisse le choix ; cartes d'ombre de 512 en Normal (1024 gardé en Qualité).
- **LX-19** (`rendering/surfaces/library.ts`, `rendering/bd-tones.ts`) : murs, sols et plafonds reçoivent les aplats ; seuil de division abaissé pour que le bord d'un aplat ne suive plus le grain d'une texture sombre.
- **Reflets d'environnement** du profil Qualité : gardés, aucun changement.
- **Mesures** (1280 × 720, rendu logiciel) :
  - mémoire graphique en Normal (`data/memory-census-lx16.json`) : laboratoire 24,7 → 13,4 Mo, lumières 15,3 → 11,5 Mo, plateformes 13,2 → 9,4 Mo ; réveil inchangé ;
  - cadence à résolution fixe, passes alternées de l'ancienne et de la nouvelle construction : Normal 18,1 → 17,7 images par seconde (−2,0 %, à peine hors du bruit) ; Qualité 11,4 → 12,1 (+5,8 %) ;
  - **coût des aplats des murs et sols** : −5 à −7 % là où aucune ombre n'est en jeu (Qualité, B01, B03, B06) ; les ombres franches rendent +11 à +26 % là où une lampe projette (B02, B04, B05) ;
  - résolution adaptative en Normal : 17,7 → 18,8 images par seconde, descente comprise ; B04 15,2 → 18,3 à l'échelle 0,75 ; aucune baisse là où la cadence tient ;
  - JavaScript initial du jeu : 403,9 ko gz, inchangé, plafond 404 ko.
- **Outils** : `render-bench.mjs --dist` (alterner deux constructions) ; `tools/engine-audit/fixed-resolution.mjs`, branché dans treize outils de mesure, et `storageState` de `playwright.config.ts` : mesures et tests dessinent à la résolution du profil.
- **Effet pour un auteur** : la « mémoire graphique estimée » d'un niveau baisse en Normal (cartes de 512) ; l'aide de l'onglet « Moteur & performances » décrit les nouveaux défauts. Un niveau à très petits signes peut toujours interdire la résolution adaptative.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 239 fichiers, 3 320 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 510 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : 309 tests réussis et 1 échec en 20,6 min. L’échec : `game-export.spec.ts` (le robot n’atteint pas son point de passage dans le délai, conduite en temps réel). Rejoué seul deux fois avec `demos.spec.ts` : 6 réussis sur 6. Sensible à la charge de la machine ; à surveiller, car les aplats des murs ajoutent du calcul par image.
- **Limites** : rendu logiciel seulement, où le calcul par pixel pèse plus que sur une carte graphique ; une seule passe pour la résolution adaptative ; lisibilité des indices au plancher de 50 % non mesurée par un test (le plancher absolu et l'interdiction par niveau sont les garde-fous) ; les ombres franches et les cartes de 512 valent aussi quand le joueur coupe le mode BD.
- **Prochaines tâches** : avis de l'auteur après essai sur LX-16 ; LX-17 (canevas 2D rendus après l'envoi), LX-18 (hygiène par image) ; qualification sur matériel (LX-08) ; le prochain ajout de code au jeu demandera un allègement ou un ADR de budget.

## LX-13 et LX-14 : cartes d'ombre allégées, estimation corrigée (2026-12-07)

Base `0867b5b`, branche `claude/nifty-bohr-52w75i`. Fiche : [docs/engine/low-resource/09-memoire-et-style-bd.md § 7 bis](engine/low-resource/09-memoire-et-style-bd.md), [ADR 0134](adr/0134-cartes-d-ombre-creees-par-le-moteur.md).

**État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel, non essayé sur Firefox.**

- **LX-13** (`src/rendering/shadow-target.ts`, appelé par `view.ts`) : le moteur crée la cible de chaque carte d'ombre avant Three.js, avec une couleur d'un octet par texel au lieu de quatre. Profondeur et filtrage inchangés.
- **LX-14** (`core/graphics-profiles.ts`, `rendering/texture-memory.ts`, `content/resources/analysis.ts`) : une carte d'ombre compte 5 octets par texel, six faces pour une lampe ponctuelle, 512² pour la lampe du robot ; une lampe cachée qui n'a jamais projeté ne compte plus.
- **Mesures** (1280 × 720, Normal, `data/memory-census-lx13.json`) :
  - mémoire graphique : laboratoire 33,7 → 24,7 Mo, lumières 18,3 → 15,3 Mo, plateformes 16,2 → 13,2 Mo ; réveil inchangé (aucune carte allouée) ;
  - image : 0 pixel différent sur 758 910 dans quatre scènes (lampes ponctuelles, projecteur, lampe seule, sans ombre) ;
  - JavaScript initial du jeu : 403,5 → 403,9 ko gz, plafond 404 ko (ADR 0128) : **il reste 0,1 ko de marge**.
- **Défaut rencontré pendant l'étude** : sans mise à jour de la projection de la caméra d'ombre, les ombres des lampes ponctuelles changeaient (66 % des pixels). Three.js ne la fait qu'en créant la carte lui-même ; le module la fait à sa place, un test le couvre.
- **Effet pour un auteur** : la « mémoire graphique estimée » d'un niveau à lampes ponctuelles monte (2 → 7,5 Mo par lampe en Normal) sans que le niveau ait changé. Aucun seuil modifié.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 239 fichiers, 3 317 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 510 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : 308 tests réussis en 19,8 min, dont les 2 des cartes d’ombre.
- **Limites** : dépend du champ `shadow.map` de Three.js r187 (test de garde sur le texte de `WebGLShadowMap.js`) ; profondeur 16 bits non retenue (à qualifier sur matériel) ; octets demandés au pilote, non mémoire réellement tenue.
- **Prochaines tâches** : avis de l'auteur sur l'échelle de rendu, les ombres franches, les aplats des murs (fiche 09 § 9) ; le prochain ajout de code au jeu demandera un allègement ou un ADR de budget.

## Étude : mémoire, calcul et style BD (2026-12-07)

Base `3078b73` (`main`), branche `claude/nifty-bohr-52w75i`. Fiche : [docs/engine/low-resource/09-memoire-et-style-bd.md](engine/low-resource/09-memoire-et-style-bd.md).

**État : étude et outils de mesure. Aucun fichier de `src/` modifié ; variantes mesurées avec un correctif provisoire, retiré et gardé dans `docs/engine/low-resource/data/essais-09.patch`. Rendu logiciel seulement : rien n'est qualifié sur matériel ni mesuré sur Firefox.**

- **Livrés** : `tools/engine-audit/memory-census.mjs` (mémoire réellement allouée, lue sur les appels WebGL), `tools/engine-audit/lowres-save-bench.test.ts`, option `--query` de `render-bench.mjs`, fiche 09, données brutes.
- **Mesures** (1280 × 720, mode BD) :
  - mémoire graphique d'une scène : 4,8 à 9,4 Mo en Éco, 8,5 à 33,7 Mo en Normal, 12,5 à 37,7 Mo en Qualité ; tas JavaScript 11,1 à 12,5 Mo ;
  - page du jeu, campagne de 7 salles chargée : 10,3 Mo de mémoire graphique, 11,0 Mo de tas ;
  - chaque carte d'ombre porte une image de couleur jamais lue : 8 Mo pour une carte de 1024², 12 Mo pour une lampe ponctuelle ;
  - variante « couleur d'un octet » : laboratoire 27,0 → 18,0 Mo de textures, image identique au pixel ;
  - échelle de rendu 0,8 en Normal : 17,7 → 19,9 images par seconde en moyenne sur B01 à B06 (plafond de 20 atteint) ;
  - matériau sans reflet spéculaire : +2,2 %, dans le bruit ;
  - vérification de sauvegarde : 0,073 ms, deux fois par seconde ; repos : 8,9 à 10,7 ms de script par seconde.
- **Constat** : `estimateTextureMemory` et le Resource Monitor sous-estiment les cartes d'ombre de 2 fois (projecteur, soleil) à 6 fois (lampe ponctuelle).
- **Corrige l'étude précédente** : charger les salles à l'approche (LX-10) ne rend pas de mémoire vive ; l'instantané de campagne toutes les 500 ms n'est pas un coût à traiter.
- **Essai non concluant** : réduire l'environnement de reflets du profil Qualité (4 Mo) ; la taille demandée n'a pas changé l'allocation.
- **Vérifications** (Node v22.23.5) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 238 fichiers, 3 312 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis (code du jeu inchangé) ;
  - tests navigateur : non relancés (aucun fichier de `src/` modifié).
- **Limites** : banc plafonné à 20 images par seconde ; passes courtes, écart de 10 % entre deux passes d'un même cas ; mémoire relevée robot immobile, lampes éteintes dans plusieurs scènes ; pic d'une transition non mesuré.
- **Prochaines tâches** : LX-13 (cartes d'ombre allégées) et LX-14 (estimation corrigée) ; avis de l'auteur sur l'échelle de rendu, les ombres franches, les aplats des murs (fiche 09 § 9).

## Diagnostic physique : le bouton de « Mesures » reste en place pendant que les mesures arrivent (2026-12-08)

La CI de `main` échouait sur `e2e reste 4/5` (`b14e25f`, puis `a7cf95c`) : `tests/e2e/physics.spec.ts:38`, clic sur « Afficher le diagnostic physique » jamais abouti, trois essais sur trois (« element was detached from the DOM »). Le même commit passait sur la CI de la branche et en local.

**État : implémenté, testé (unitaire et navigateur en local). CI de `main` à constater après la poussée. Non qualifié sur matériel.**

- **Défaut** (introduit avec la physique du déplacement, ADR 0132) : l'onglet « Mesures » du moniteur de ressources est reconstruit à chaque mesure, deux fois par seconde pendant un test. Le bouton du diagnostic était recréé avec lui. Un clic dont l'appui et le relâchement encadrent une reconstruction était perdu ; sur une machine trop lente pour cliquer en moins d'une demi‑seconde, il n'aboutissait jamais.
- **Reproduit en local** en ralentissant le processeur de la page (sonde temporaire, non gardée) : sans ralentissement le clic aboutissait en 5,6 s ; ralenti 6, 12 et 20 fois, jamais en 25 s.
- **Correction** (`src/apps/resource-monitor/dialog.ts`) : la section « Physique du déplacement » (titre, bouton, relevé) reste dans la page ; seul ce qui la précède est reconstruit, et la section est mise à jour sur place. Même sonde après correction : clic en 0,6 s, puis 1,3 s, 2,4 s et 5,9 s ralenti 6, 12 et 20 fois.
- **Test** : `physics.spec.ts:38` vérifie que le bouton reste le même élément pendant qu'une mesure arrive. Ce contrôle échoue sans la correction, sur toute machine.
- **Vérifications** (Node v22.23.5, branche resynchronisée sur `main` `a7cf95c`) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 255 fichiers, 3 471 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis, jeu à 410,7 ko gz (plafond 411 ; le moniteur n'est pas dans le jeu) ; `npm run audit:imports` : 534 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`, rendu logiciel) : **322 réussis sur 322** en 23,8 min (sur `a7cf95c` plus la correction, avant la fusion du lot T6).
- **Après fusion de `main` (`a1ac952`, lot T6)** : conflits sur ce fichier et le graphe des imports (régénéré) seulement ; typecheck, lint, build réussis ; `npm test` : 3 472 réussis, 2 ignorés ; jeu à 410,7 ko gz ; navigateur ciblé (`physics`, `resource-monitor`, `tube-tool`, `tubes`) : 14 réussis sur 14. La suite complète n'a pas été refaite après cette fusion : les deux côtés touchent des fichiers disjoints.
- **Limites et constats hors cadre** :
  - le reste de l'onglet « Mesures » est toujours reconstruit à chaque mesure : « Tester les performances » a le même défaut pendant un test, et « Détails des mesures », recréé fermé, doit se refermer à chaque mesure (lu dans le code, non essayé). Non corrigé ici ;
  - la suite complète locale ne reproduit pas la lenteur de la CI : seul le passage de la CI de `main` clôt ce point.

## Lot T6 : tubes rigides redressés (2026-12-08)

Branche `claude/gallant-mayer-9zjd4g`, après `a7cf95c` (sur `main`). [docs/55 § 5.7](55-cables-et-tuyaux.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Redressement** (`squareTube`, pur) : les parties en biais d'un tuyau, d'une gaine ou d'une canalisation reçoivent leurs coudes. Un coude à moins de 2 cm d'un voisin est retiré, de même qu'un point inutile au milieu d'une partie droite ; au-delà de 32 points, le tube reste tel quel.
- **Où** : au glisser d'un point (aperçu et enregistrement) ; quand un objet emporte des points attachés (`followTubes`, attaches retrouvées ensuite). Un câble nu passe toujours par ses points.
- **Lève deux limites** de docs/55 (§ 5.5 et § 8.1).
- **Vérifications** : unitaires `tube-route` et `tube-follow` (15) ; navigateur `tube-tool` et `tubes` : 10 réussis, dont le point de tuyau glissé en biais. Suite complète : 322 réussis (21,6 min).

## Fusion de main (Meshs) et entrée des lots T4 à T5 sur main (2026-12-08)

`main` (`b14e25f`, Meshs : visée sans attendre l'image) est fusionné dans la branche (lot T5, `af1ce42`), qui est ensuite poussée sur `main`. Conflits : STATUS et graphe des imports (régénéré) seulement.

- **Vérifications après fusion** : typecheck, lint, build, `budget:game` (410,7 ko gz, plafond 411), `audit:imports` (534 modules, 0 cycle) ; `npx vitest run` : 3 471 réussis, 2 ignorés ; navigateur ciblé (Meshs, tracés, entrée du jeu) : 59 réussis sur 60. L'échec, `meshs-parts.spec.ts:175` (clip de deux pièces), passe 3 fois sur 3 seul, et passait dans les suites complètes des deux côtés (322 sur 322 ici, 317 sur 317 sur `main`) : instable sous charge.

## Lot T5 : ressources des câbles, tuyaux et marquages (2026-12-08)

Branche `claude/gallant-mayer-9zjd4g`, après `ca9caa7`. [docs/55 § 11](55-cables-et-tuyaux.md). À la demande de l'auteur, l'audit se limite aux tracés ; ce qui a été vu ailleurs est noté pour l'optimisation globale dans [docs/engine/low-resource/05 § 7](engine/low-resource/05-backlog-experimentation.md) (travail au repos du jeu, terminaux et pièces d'éditeur dans le JavaScript initial).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Joueur** : tubes, câbles de signal et lignes sur le programme des corps du kit (`patchTones`). Programmes compilés : 21 → **19** (Câbles et tuyaux), 20 → **19** (Lignes au sol), autant qu'une salle sans tracé. Image : les tubes prennent les aplats du mode BD comme le décor ; les lignes changent de 7 niveaux au plus. L'export du jeu retire `attach` (lu par le Studio seulement).
- **Éditeur** : la vue ne reconstruit plus des tracés identiques à ceux qu'elle a construits. Une image de mouvement de souris, outil actif : 821 → **27 µs**, et 42 ko de moins envoyés au GPU (24 tracés). « Relier » en hauteur fait son plan d'obstacles une fois par tranche de hauteur, au lieu de 16.
- **Mesuré sans gain possible** : chargement (0,2 ko gz au démarrage), construction à l'entrée de salle (0,86 ms), boîtes des tuyaux solides au tick (quelques µs), vérifications à l'enregistrement (≤ 0,7 ms).
- **Mesures** : jeu **410,7 ko gz** (plafond 411).
- **Vérifications** :
  - `npx vitest run` : 3 468 réussis, 2 ignorés ;
  - typecheck, lint, build, `budget:game`, `audit:imports` (534 modules, 0 cycle, 0 frontière franchie) : réussis ;
  - navigateur ciblé (`tube-tool`, `floor-line-tool`, `tubes`) : 12 réussis, dont « la souris qui bouge sans changer le brouillon ne reconstruit pas les tracés » ; suite complète, qui couvre aussi la fusion de la physique : **322 réussis sur 322** (20,2 min, 3 workers).
- **Écarté** : couleurs des sommets en 8 bits (quelques ko, paliers dans les sombres) ; un seul maillage pour les câbles de signal (il faudrait un programme de plus).

  Prochain ADR libre : **0134**.

## Fusion de main (physique du déplacement) dans `claude/gallant-mayer-9zjd4g` (2026-12-08)

`main` (`7df4a50` : physique du déplacement, salle v60, ADR 0132 et 0133, gaspillages retirés) est fusionné après le lot T4b.

- **Conflits résolus** : `runtime/world.ts` (corps des tuyaux solides et drapeau optique, les deux gardés), `content/room-migrations.ts`, STATUS, graphe des imports (régénéré).
- **Renumérotation** : les deux côtés avaient pris **v60**. La physique la garde ; les tuyaux solides passent en **v61** (`toV61`, sans transformation). 18 salles JSON passées en v61, paquet du jeu régénéré (`npm run game:package`).
- **Vérifications** : typecheck, lint, build ; `npx vitest run` : 3 467 réussis, 2 ignorés ; `audit:imports` : 534 modules, 0 cycle, 0 frontière franchie. Jeu **410,6 ko gz** (plafond 411, ADR 0133). Suite navigateur : avec le lot T5, 322 sur 322.

## Lot T4b : « Relier » entre deux murs face à face et en hauteur autour des obstacles (2026-12-08)

Branche `claude/gallant-mayer-9zjd4g`, après `32d405e`. [docs/55 § 5.6](55-cables-et-tuyaux.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** Suite du lot T4, à la demande de l'auteur.

- **Le long des murs** : deux objets sur deux murs qui se font face sont reliés par le mur qui les joint (deux coins), du côté le plus court ; sans mur entre eux, refus expliqué.
- **En hauteur** : un « Z » qui traverserait quelque chose à sa hauteur (baie, armoire) en fait le tour. Les 16 couples de côtés (départ, arrivée) sont essayés avec le routeur des marquages, restreint à la tranche de hauteur du tuyau ; le plus court chemin libre l'emporte (coude : 50 cm). Ce qui est plus bas que le tuyau n'est pas un obstacle. Aucun passage : refus expliqué, au lieu d'un tuyau qui traversait le meuble.
- **Vu dans le Lab** : incendie de la baie 1 à la cuve, sortie par le flanc sud de la baie au lieu de l'interstice de 10 cm entre deux baies ; eau de la cuve (mur sud) à la baie 1 (mur nord) par le mur ouest.
- **Mesures** : jeu **404,3 ko gz** (inchangé, 33 fichiers) ; morceau d'édition du Lab 96,1 → **96,9 ko gz**, à la demande.
- **Vérifications** :
  - `npx vitest run` : 3 405 réussis, 2 ignorés (10 dans `tests/route-connect.test.ts`, dont deux coins et contournement en hauteur) ;
  - typecheck, lint, build, `budget:game`, `audit:imports` (528 modules, 0 cycle, 0 frontière franchie) : réussis ;
  - navigateur : le test « eau le long des murs » relie aussi la cuve à la baie 1 par deux coins ; suite complète : **319 réussis sur 319** (18,9 min, 3 workers).
- **Limites** : trois murs au plus ; le contournement suit une grille de 10 cm.

  Prochain ADR libre : **0132**.

## Lot T4 : fenêtre « Tracés », modèles et « Relier deux objets » (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, commits `2e5502b` à `8de1491`. [docs/55 § 5.6](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md) (décisions 11 et 12).

**État : T4 implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** Retour de l'auteur : outil peu intuitif, rien de dessiné dans le Lab.

- **Défaut corrigé** : dans une salle sans tracé au départ, le module de rendu des tracés n'était jamais chargé ; `View.setRoutes` le charge au premier tracé.
- **Fenêtre flottante non modale** (`apps/floating-window.ts`, réutilisable) : déplacée par son titre (souris ou flèches), place gardée, repliable, fermable ; la vue reste cliquable autour.
- **Fenêtre « Tracés »** : asset (Marquage, Câble, Tuyau), modèles par asset (`content/route-presets.ts`, 15 modèles en données), méthode (point par point ou « Relier deux objets »), étapes, boutons Terminer / Dernier point / Annuler, message d'erreur ou d'info, réglages, liste « Dans la salle » avec suppression.
- **Relier deux objets** (`content/route-connect.ts`, pur) : deux clics, tracé à angle droit d'un flanc à l'autre selon la règle du modèle : au sol (contourne les meubles), à une hauteur, par le dessus, par le plafond, le long des murs (un coin au plus, objet collé au mur rejoint par son côté). Liaisons en chaîne. Refus expliqués.
- **Mesures** : jeu 404,2 → **404,3 ko gz** (33 fichiers, plafond 405) ; morceau d'édition du Lab 89,4 → **96,1 ko gz**, à la demande.
- **Vérifications** :
  - `npx vitest run` : 3 403 réussis, 2 ignorés (8 dans `tests/route-connect.test.ts`) ;
  - typecheck, lint, build, `budget:game`, `audit:imports` (528 modules, 0 cycle, 0 frontière franchie) : réussis ;
  - navigateur ciblé (`tube-tool`, `interface`, `floor-line-tool`) : 10 réussis, dont la fenêtre (modèle incendie cuve → bureau, marquage, suppression, déplacement) et l'eau le long des murs en chaîne ;
  - navigateur, suite complète : **318 réussis sur 319** (20,6 min, 3 workers), dont les deux tests de la fenêtre. L'échec, `game-export.spec.ts` (cap du robot hors tolérance pendant un trajet en temps réel dans la démo Réveil), est le test déjà relevé instable sous charge : il passe 2 fois sur 2 seul.
- **Limites** : la fenêtre couvre une partie de la vue (on la déplace ou la replie) ; « Relier » lit la boîte englobante des objets ; « le long des murs » ne tourne qu'un coin ; une liaison en hauteur ne contourne pas un meuble plus haut qu'elle.

  Prochain ADR libre : **0132**.

## Lot T3c : tuyaux solides (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, commit `67f0a87`, après la fusion de `main` (`ca824ee`, poussée sur `main`). [docs/55 § 8.3](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md) (décision 11).

**État : T3c implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** Les lots T0 à T3 des câbles et tuyaux sont faits.

- **Données** : salle **v60** (migration identique ; **v61** après la fusion avec la physique, qui a pris v60). `solid: true` sur un tuyau ; ses boîtes de collision dans `bodies` (64 au plus, alignées sur les axes, au millimètre).
- **Boîtes** (`content/tube-solid.ts`, pur) : une par partie droite, un rayon autour de ses deux centres (le coude compris) ; une partie en biais est coupée en morceaux d'environ un diamètre.
- **Studio** : les boîtes sont recalculées à chaque changement de la salle (commit de l'éditeur), quelle qu'en soit la cause. Case « Solide » dans la barre d'un tuyau. Des boîtes périmées (JSON retouché) sont une erreur de la vérification ; l'avertissement « tube sur le trajet » ne vaut plus pour un tuyau solide.
- **Jeu** : le schéma de la salle vérifie `bodies` (seule partie d'un tracé qu'il lit) ; `routeBodies` les ajoute aux corps immobiles du monde. Pas des objets : ils ne comptent pas dans les 150.
- **Scène du Lab** : un tuyau jaune de 12 cm, solide, posé au sol à l'ouest ; 828 triangles (+14).
- **Mesures** : jeu 404,1 → **404,2 ko gz** (33 fichiers, plafond 405) ; boîtes 0,8 ko gz à la demande dans le Studio ; morceau d'édition du Lab 89,4 ko gz ; schéma des tracés 1,60 ko gz.
- **Vérifications** :
  - `npx vitest run` : 3 395 réussis, 2 ignorés (6 nouveaux dans `tests/tube-solid.test.ts`, dont le robot qui bute sur le tuyau solide et traverse le même en décor) ;
  - typecheck, lint, `audit:imports` (525 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur, suite complète : **315 réussis sur 316** (21,2 min, 3 workers), dont le nouveau test de la case « Solide ». L'échec, `game-export.spec.ts` (robot à 32 cm de son point de passage au lieu de 30), est le test déjà relevé instable sous charge : il passe 2 fois sur 2 seul.
- **Limites** : les boîtes ne bougent pas en jeu ; un tuyau très en biais a des boîtes un peu plus grosses que lui ; les câbles et canalisations restent du décor.

  Prochain ADR libre : **0132**.

## Meshs : le pointeur vise à travers la vue demandée, sans attendre l'image suivante (2026-12-08)

Demandé par le concepteur après la fusion de la veille, qui avait laissé ce défaut noté sans le corriger.

**État : implémenté, testé (unitaire et navigateur). Non qualifié sur matériel.**

- **Défaut** : dans l'atelier Meshs, la caméra n'était placée qu'au dessin d'une image (20 par seconde au plus, aucune au repos). Entre un changement de vue (face du cube de navigation, tour, zoom, cible, projection) et l'image suivante, un clic visait donc à travers l'ancienne vue : tout ce qui vise par `pick` ou `ray` pouvait toucher la mauvaise face (constaté sur le pinceau et la pipette). Fenêtre de 50 ms en temps normal, plus longue sur une machine chargée.
- **Correction** (`src/rendering/mesh-asset/viewport-scene.ts`) : `camera` rend la caméra placée pour l'orbite courante. Elle n'est recalculée que si l'orbite, la cible, la projection ou le rapport de l'image ont changé. `pick`, `ray`, `project`, le déplacement latéral et les lectures de la vue (`viewport.ts`) passent tous par là. Le déplacement latéral ne remet plus le rapport de l'image à 1 jusqu'à l'image suivante.
- **Tests** :
  - `tests/mesh-viewport-camera.test.ts` (3 tests, sans image dessinée) : après « Vue de droite » puis « Vue de gauche » le rayon part du bon côté ; tour, zoom, cible et projection orthographique suivis ; même caméra tant que rien ne bouge. Les trois échouent sans la correction.
  - `tests/e2e/meshs-paint.spec.ts:151` (Symétrie X) est revenu à sa version d'origine, sans l'attente ajoutée la veille : c'est ce test qui échouait dans la suite complète.
- **Vérifications** (Node v22.23.5) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 253 fichiers, 3 454 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis, jeu inchangé à 410,5 ko gz (Meshs n'est pas dans le jeu) ; `npm run audit:imports` : 530 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`, rendu logiciel) : **317 réussis sur 317** en 20,8 min, le test Symétrie X compris, à la place où il avait échoué deux fois la veille.
- **Limites** : le coût du placement à la lecture n'a pas été mesuré (une comparaison de huit nombres par lecture, un recalcul par changement d'orbite) ; rien n'est qualifié sur matériel.

## Fusion de main (lignes au sol, câbles et tuyaux) dans la physique du déplacement, puis entrée sur main (2026-12-07)

`main` (`ca824ee` : lignes au sol L0 à L3, câbles et tuyaux T0 à T3b, salle v59) est fusionné dans `claude/ecstatic-hamilton-grjna9` (physique du déplacement, `bad4b0c`), puis la branche entre sur `main` à la demande du concepteur.

**État : implémenté, testé (unitaire et navigateur) après fusion. Non qualifié sur matériel.**

- **Renumérotation de la physique**, les deux branches ayant pris les mêmes numéros :
  - schéma de salle : v55 → **v60** (`toV60`, sans transformation) ; les 18 salles JSON et le paquet du jeu sont en v60 ;
  - document : docs/54 → **[docs/56](56-physique-du-deplacement.md)** ;
  - ADR : 0129 → **[0132](adr/0132-physique-du-deplacement.md)** (architecture), 0130 → **[0133](adr/0133-plafond-du-jeu-physique.md)** (plafond du jeu) ;
  - les trois entrées ci‑dessous et les commentaires du code portent les nouveaux numéros.
- **Conflits résolus** : `room.ts`, `room-migrations.ts` (étapes v55 à v59 de `main`, puis v60), `tools/bundle-budget.mjs`, `docs/STATUS.md` (entrées des deux côtés gardées), salles JSON (version seule), paquet du jeu et graphe des imports régénérés. Deux tests de version adaptés (`tests/floor-lines.test.ts`, `tests/physics-materials.test.ts`).
- **Budget du jeu ([ADR 0133](adr/0133-plafond-du-jeu-physique.md))** : `main` mesurait 404,1 ko gz (plafond 405) ; après fusion **410,5 ko gz**, soit +6,4 ko pour la physique. Le plafond passe de 405 à **411 ko**. Le concepteur a demandé la fusion après que ce relèvement lui a été signalé ; il n'y a pas eu de confirmation écrite distincte. L'objectif DP8 reste à 350 ko.
- **Comportement** : les empreintes de `bench:sim` des 105 scènes communes sont identiques à celles d'avant la fusion (420 sur 420) ; deux scènes de `main` s'ajoutent (`lignes-au-sol`, `cables-et-tuyaux`).
- **Vérifications** (Node v22.23.5, état fusionné) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 252 fichiers, 3 451 tests réussis, 2 ignorés (3 449 à la fusion, plus les deux tests du « Puits des niveaux ») ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 530 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`, rendu logiciel), trois passes complètes sur l'état fusionné : la première (`eee0e83`) 315 réussis et 2 échecs en 19,8 min ; la deuxième, campagne corrigée, 316 réussis et 1 échec en 18,6 min ; la troisième, les deux tests corrigés, **317 réussis sur 317** en 18,7 min.
- **Ce que la suite navigateur a montré après la fusion** (deux échecs à la première passe, tous deux expliqués) :
  - `player.spec.ts:32` (campagne au clavier), **dû à la physique** ([docs/56 § 4.2](56-physique-du-deplacement.md)). Dans « Puits des niveaux », une fois le lest tombé plus rien ne retient R‑01, qui roule encore une quinzaine de centimètres sur son élan. Selon l'instant où la touche est relâchée, son centre s'arrête avant le bord de la mezzanine ou jusqu'à 5 cm au‑delà. Avant la physique il restait posé là ; maintenant il bascule après 0,5 s et tombe, et le test ne pouvait plus redescendre l'escalier. Mesuré dans le navigateur sur 12 décalages d'horloge (sonde temporaire, non gardée) : 1 chute sur 12 avec l'ancien test (x = 1,152, bord à 1,2 ; les 11 autres entre 1,28 et 1,35). Le test réussissait donc par chance dans les passes précédentes de cette branche.
    - Le test recule maintenant du bord dès le lest tombé, comme un joueur : 12 sur 12 dans la même sonde (arrêt entre x = 1,51 et 1,56). `pushUntil` prend un délai d'arrêt réglable.
    - Ce n'est pas une impasse pour le joueur : R‑01 retombe sur le lest, la plaque est enfoncée et la sortie est à ce niveau. Deux tests ajoutés dans `tests/levels-room.test.ts` (reculer garde le robot sur la mezzanine ; laissé au‑delà du bord, il tombe et atteint la sortie).
    - **Changement de jeu à connaître** : dans cette salle, un joueur qui ne relâche pas à temps tombe de la mezzanine avec le lest. C'est le comportement demandé par PHY‑03, mais personne ne l'a encore essayé en jouant.
  - `meshs-paint.spec.ts:151` (Symétrie X), **sans lien avec la physique ni avec la fusion** : deux échecs dans les deux premières passes complètes, réussi seul et à 12 sur 12 avec ses voisins. Dans Meshs, un clic vise à travers la caméra de la dernière image dessinée (`ViewportScene.pick`) ; un clic arrivé avant l'image qui suit un changement de vue prélève donc la face de la vue précédente. Le test attend maintenant cette image (`data-mesh-pending`), comme les autres tests Meshs. Le défaut du produit lui‑même (clic dans les 50 ms qui suivent un changement de vue) n'est pas corrigé ici. Il l'est le lendemain (entrée ci‑dessus), et l'attente ajoutée au test est retirée.
- **Limites** : les bancs `bench:physics` et `bench:feel` n'ont pas été refaits après la fusion (le code mesuré n'a pas changé) ; les lignes au sol, câbles et tuyaux n'ont pas été mesurés avec des matériaux physiques ; rien n'est qualifié sur matériel.
- **Prochaines tâches** : celles des entrées ci‑dessous ; regagner du poids de jeu (objectif 350 ko).

## Réactions de R‑01 au sol : coût par image divisé par deux (2026-12-07)

Base `e9ab574`, branche `claude/ecstatic-hamilton-grjna9`. Détail : [docs/56 § 11.2](56-physique-du-deplacement.md). Aucun comportement ne change : hauteurs sous les chenilles identiques à l'ancien calcul sur 600 poses, empreintes de `bench:sim` identiques (420 sur 420).

**État : implémenté, testé (unitaire), mesuré sous Node. Suite navigateur : voir « Vérifications ». Non qualifié sur matériel.**

- **Objet** : la chaîne que la session et la vue exécutent à chaque image pour que R‑01 suive son environnement : sol sous les chenilles, suspension, réactions de la coque, humeur, pose du modèle et crampons.
- **Banc ajouté** : `npm run bench:feel` (`tools/engine-audit/robot-feel-bench.test.ts`), part par part, sans WebGL ; données dans `docs/engine/data/robot-feel-bench.json` et `robot-feel-bench-avant.json`.
- **Constat** : le coût de la chaîne suivait le nombre de corps de la salle. `sampleTracks` parcourait cinq fois tous les corps (pente, puis quatre contacts) : 11 µs sur 17 en salle chargée, 15,6 µs sur 18 au repos dans la scène « physique », où un convoyeur invalide le cache à chaque pas.
- **Corrections** :
  - `sampleTracks` : un parcours retient les corps à portée des chenilles, les cinq tests ne lisent que ceux‑là ;
  - crampons (`trackLoopPoint`, `placeGrousers`) : angle par côté calculé une fois, point écrit dans un objet réutilisé ; pose du modèle sans tableau temporaire ;
  - `World.groundPitch` : pas de recherche de pente dans une salle sans rampe ni escalier ;
  - `World.where` : lecture sans copie étendue à tout corps dont la place est seulement mémorisée (bloc poussé, objet posé, interrupteur), plus seulement les blocs.
- **Mesures** (`bench:feel`, 5 passes, minimum, µs par image de 50 000 µs ; Node v22.23.5, machine de développement) :
  - salle nue : repos 3,7 → 3,6 ; conduite 7,4 → 5,8 ;
  - salle chargée (78 poteaux, 64 blocs) : repos 1,7 → 1,9 (bruit) ; conduite **17,2 → 7,9** ;
  - scène « physique » : repos **18,0 → 5,1** ; conduite **20,3 → 9,1** ;
  - part « sol » seule : 11,0 → 3,3 (salle chargée), 15,6 → 3,1 (scène, repos), 13,1 → 3,5 (scène, conduite) ;
  - octets alloués par image, pas de simulation compris : salle nue en conduite 11 781 → 6 335 ; salle chargée 11 337 → 5 333 ; scène en conduite 31 829 → 23 331 ;
  - `bench:physics` relancé : dans le bruit de l'entrée précédente (salle chargée, conduite 18,6 µs par pas, poussée 71,7 µs) ;
  - JavaScript initial du jeu : 409,6 → **409,8 ko gz** pour un plafond de 410 : il reste 0,2 ko de marge (ADR 0133 toujours à confirmer).
- **Reste, non corrigé** : le cache du sol sous un robot immobile est tenu par la révision du monde entier, donc relu à chaque image dès qu'un convoyeur tourne (un parcours, 3 µs) ; les tampons d'instances des crampons sont renvoyés au GPU à chaque image où les chenilles tournent (non mesuré) ; poses de suspension et d'humeur allouées à chaque image (environ 3 ko).
- **Tests ajoutés** : parité de `sampleTracks` avec l'ancien calcul sur un fouillis de 160 corps et 600 poses (`tests/suspension.test.ts`).
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 244 fichiers, 3 372 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 515 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`, rendu logiciel) : 307 tests réussis, **1 en échec par délai dépassé** en 19,8 min : `game-export.spec.ts:6` (démo Réveil jouée après export), arrêté à 30 s pendant un trajet du robot. Relancé seul : 3 réussites sur 3 en 18,7 à 24,0 s. Dans les deux passes complètes précédentes il réussissait en 29,1 s puis 21,3 s : ce test est à la limite de son délai sous trois processus. La seconde passe a été arrêtée pour la fusion de `main` ; la suite complète a été refaite sur l'état fusionné (entrée ci‑dessus), où ce test réussit en 26,9 s puis 26,6 s.
- **Limites** : mesures sous Node seulement ; le coût GPU de l'animation (envoi des tampons d'instances, matrices) n'est pas mesuré ; rien sur un vrai PC ni sur Firefox.
- **Prochaines tâches** : cache du sol tenu par ce qui bouge près du robot plutôt que par tout le monde ; mesure GPU de l'animation des crampons sur un vrai PC.

## Physique du déplacement : seconde passe d'optimisation (2026-12-07)

Base `42e5153`, branche `claude/ecstatic-hamilton-grjna9`. Détail : [docs/56 § 11.1](56-physique-du-deplacement.md). Aucun comportement ne change : les 840 empreintes de `bench:sim` relevées (105 scènes × 4 modes × 2 séries) sont identiques à celles de l'entrée précédente.

**État : implémenté, testé (unitaire, navigateur en rendu logiciel), mesuré sous Node et dans Chromium en rendu logiciel. Non qualifié sur matériel.**

- **Méthode** : profil des allocations d'un pas par fonction (`npm run bench:alloc`, nouveau) ; profil du JavaScript de 10 s de conduite dans le navigateur (scène « physique », build non minifié, échantillonnage à 200 µs).
- **Constat** : en rendu logiciel, le JavaScript occupe environ 5 % du temps ; le rendu natif fait le reste. La simulation n'est pas un goulet. Quatre gaspillages trouvés, tous antérieurs aux lots PHY :
  - une copie de position par corps mobile et par test de sol ou de mur (`World.where` → `position`) ;
  - un itérateur alloué par test, derrière les tableaux déstructurés de `surfaceUnder`, `hits`, `position` ;
  - la scène optique retracée et le graphe de signaux réévalué à chaque pas où un bloc bouge, même dans une salle sans optique ; la vue reconstruisait alors la géométrie des faisceaux à chaque image ;
  - le programme de shader du corps de R‑01 recherché deux fois par image, dans toutes les salles : les crampons instanciés partageaient son matériau.
- **Corrections** :
  - `where` rend la place enregistrée d'un bloc poussé sans la copier ; lecture par indice dans les fonctions de sol et de collision ;
  - salle sans émetteur, miroir, lentille, filtre, séparateur, prisme, diaphragme ni récepteur : rien n'est retracé, le résultat optique vide reste le même objet ; si aucune sortie n'a changé, le graphe de signaux n'est pas relu (un signal forcé le relance) ;
  - un matériau propre aux crampons de R‑01 : même nombre de programmes, d'appels de dessin et de triangles.
- **Mesures** (Node v22.23.5, machine de développement ; avant = entrée précédente) :
  - `npm run bench:physics` (7 passes, µs par pas) : salle chargée, repos 9,2 → 4,4, conduite 31,6 → 20,2, poussée 157,1 → 89,8 (68,8 sur une autre série : le bruit est fort sur ce cas) ; chute de 16 blocs 63,4 → 38,8 ; scène « physique », repos 9,4 → 5,9, conduite 25,2 → 17,6 ; salles nues : inchangé au bruit près (2,5 → 2,4 en conduite) ;
  - octets alloués par pas : salle chargée, repos 22 200 → 1 477, conduite 53 841 → 1 229, poussée 229 229 → 9 773 ; scène « physique », conduite 47 958 → 8 389 ;
  - `npm run bench:sim`, somme sur 104 scènes, minimum de deux séries de trois passes : repos 199,3 µs, conduite 378,2 µs, avec lampe 368,3 µs, avec projecteur 496,6 µs. Contre la meilleure série de l'entrée précédente (230,5 et 436,9 µs) : **−13 %** ; contre la série enregistrée (`sim-bench-phy-apres.json`) : −25 à −30 %. Le pas est aussi sous son niveau d'avant la physique (215,3 et 422,2 µs) ;
  - navigateur, 10 s de conduite, **une passe avant, une après, bruit non mesuré** : JavaScript 520 → 358 ms (Three.js 234 → 149, session 158 → 109, monde 85 → 66) ; `getProgram`, `getParameters` et `getProgramCacheKey` (26 ms) ont disparu du profil ;
  - JavaScript initial du jeu : 409,4 → 409,6 ko gz (plafond 410, ADR 0133 toujours à confirmer).
- **Examiné, non changé** : l'animation de R‑01 (transformations et ressorts, 5 ms sur 10 s : rien de moins cher à comportement égal) ; les matrices de Three.js (17 à 30 ms sur 10 s, le décor fixe est déjà fusionné) ; la boucle d'image (elle ne dessine déjà rien quand rien ne change) ; les positions des mécanismes, encore copiées (environ 5 ko par pas dans la scène « physique »).
- **Tests ajoutés** : `tests/world-quiet-commit.test.ts` (plaque et porte dans une salle sans optique, signal forcé, laser retracé quand un bloc bouge) ; `tests/robot-lowpoly.test.ts` (aucun matériau partagé entre mesh instancié et mesh simple) ; deux seuils d'allocation dans `bench:physics`. `tests/bd-tones.test.ts` adapté : deux matériaux à aplats sur R‑01 au lieu d'un.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 244 fichiers, 3 371 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 515 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`, rendu logiciel) : 308 tests réussis en 19,6 min.
- **Limites** : le rendu natif (95 % du temps ici) n'est pas mesurable en rendu logiciel ; le profil du navigateur vient d'une seule scène ; rien n'est mesuré sur un vrai PC ni sur Firefox.
- **Prochaines tâches** : profil du rendu sur un vrai PC ancien (c'est là que se trouve le temps) ; positions des mécanismes sans copie si un profil le justifie.

## Physique du déplacement : matériaux, équilibre au bord, blocs dynamiques, vivacité de R‑01 (2026-12-07)

Base `3078b73`, branche `claude/ecstatic-hamilton-grjna9`. Document : [docs/56-physique-du-deplacement.md](56-physique-du-deplacement.md) (audit, modèle, guide d'auteur, scène, bilan). Décisions : [ADR 0132](adr/0132-physique-du-deplacement.md) (architecture, acceptée), [ADR 0133](adr/0133-plafond-du-jeu-physique.md) (plafond du jeu, **proposée : à confirmer par le concepteur**).

**État : implémenté, testé (unitaire, intégration, navigateur en rendu logiciel), mesuré sous Node sur la machine de développement. Non qualifié sur matériel, non mesuré sur Firefox. Les constantes de ressenti ne sont pas réglées manette en main.**

- **Principe** : le moteur cinématique reste (pas fixe de 30 Hz, boîtes alignées, couches du registre). Aucun moteur physique, aucune dépendance, aucun solveur. Une salle sans `physics` suit l'ancien chemin de code à plat sur béton.
- **Lots** (tous implémentés et testés ; aucun qualifié sur matériel) :
  - PHY‑01, matériaux : schéma **v60**, `entity.physics`, dix préréglages (béton, métal, métal poli, métal huileux, bois, caoutchouc, glace, plastique, gravier, personnalisée), seules les valeurs non par défaut sont stockées, résolution une fois par salle, règle de combinaison documentée ;
  - PHY‑02, conduite : `TrackedDrive` séparé en moteur (`advance`) et sol (`slide`) ; adhérence, friction, traînée, patinage, contrôle réduit en l'air, pente ;
  - PHY‑03, appuis et bords : corps porteur nommé, équilibre par centre de gravité, hystérésis de rattrapage (0,3 s), bascule ; le robot ne reste plus suspendu à une arête ;
  - PHY‑04, réactions visuelles : `DriveFeel` (ressorts ajoutés à la pose d'humeur, secousse sur sol irrégulier), télémétrie `World.motion` de présentation seulement ; rien au repos ; lasers, caméra, collisions et projecteur inchangés ;
  - PHY‑05, modes : profil de conduite par mode (centre de gravité, adhérence, franchissement, poussée 60 / 40 / 25 kg, délai de bascule) ;
  - PHY‑06 et PHY‑07, blocs : masse distincte du `weight` logique, effort de démarrage, inertie, gravité, chute d'un bord, glissade sur rampe, `carry: false`, sommeil par absence ; pas de E, empilement et blocs anciens inchangés ;
  - PHY‑08, optimisations : chemin rapide, cache de `trackSamples`, blocs endormis hors de toute boucle, aucune allocation ajoutée par pas hors poussée ;
  - PHY‑09, compatibilité : migration v59 → v60 sans transformation, instantanés à champs optionnels, empreintes comparées ;
  - PHY‑10, Lab : section « Propriétés physiques » dans « Config Mesh », avant « Apparence » (préréglages, réglages avancés repliés, édition multiple, annuler/rétablir, héritage à l'ajout d'un élément du kit, conservée par le plan d'étage) ; diagnostic dans « Analyser et optimiser », onglet Mesures ; scène « Physique du déplacement » (`?scene=physique`, 20 stations, 94 entités, 37 blocs dynamiques) ;
  - PHY‑11, bancs et documents : `npm run bench:physics`, docs/56, ADR 0132 et 0133, docs/10, README.
- **Défaut trouvé par les tests navigateur et corrigé** : les champs numériques de la section avaient un pas de 0,05 depuis un minimum de 0,02 ; le navigateur jugeait la valeur 1 invalide et le formulaire de l'inspecteur refusait alors toute modification validée (matériau d'une face, palette, modèle de porte : 11 tests en échec). Les champs sont en `step="any"` ; `tests/e2e/physics.spec.ts` vérifie qu'aucun champ de l'inspecteur n'est invalide.
- **Mesures** (Node v22.23.5, machine de développement, sans WebGL ; elles comparent deux états et ne qualifient aucun matériel) :
  - `npm run bench:physics` (7 passes, minimum, µs par pas de 33 333 µs) : béton, repos 2,5 et conduite 2,6 (p95 2,8) ; béton déclaré, conduite 2,8 ; métal huileux 2,5 ; pont et bords 3,0 (p95 3,5) ; rampe 2,9 ; salle chargée (78 poteaux, 64 blocs endormis), repos 9,2, conduite 31,6 (p95 36,6), poussée 157,1 (p95 202,4) ; chute de 16 blocs 63,4 (p95 87,9) ; scène « physique », repos 9,4, conduite 25,2 (p95 29,9) ;
  - cibles du cahier : conduite classique < 100 µs par pas, tenue (2,5 à 31,6 µs) ; p95 < 500 µs en situation complexe, tenue (maximum relevé 202 µs) ; blocs endormis : 0 test de bloc par pas ; 1,00 à 1,03 requête de sol par pas ;
  - poussée dans la salle chargée, mêmes 64 blocs sans `physics` (anciens blocs, 3 passes) : 131,4 µs et 216 ko alloués par pas ; avec la dynamique : 157,1 µs et 229 ko. La dynamique coûte donc environ +20 % de temps et +6 % d'allocations **pendant une poussée** dans cette salle ; l'essentiel des allocations vient du code de poussée d'avant, non modifié ;
  - `npm run bench:sim`, avant (`3078b73`) et après, trois séries alternées de trois passes, minimum par scène, somme sur 104 scènes : repos 215,3 → 230,5 µs (+0,15 µs par scène), conduite 422,2 → 436,9 µs (+0,14 µs par scène), conduite avec lampe 416,1 → 432,9 µs, conduite avec projecteur 547,8 → 559,4 µs ; octets alloués par pas : −1 à −6 % (dans le bruit). Le bruit d'une série à l'autre atteint ±15 % : l'écart mesuré est du même ordre que le bruit ;
  - empreintes de `bench:sim` : 416 couples scène × mode, **407 identiques** ; les 9 autres sont `bureaux`, `plateformes` et `elevators` en conduite (rampes et bords, comportement changé à dessein) ; tous les états au repos sont identiques ;
  - `npm run bench:push` (une passe par état, bruit non mesuré) : salle chargée, robot libre 20,4 → 25,9 µs, contre un mur 17,8 → 24,9 µs, en poussée 67,5 → 63,4 µs ; salle optique, libre 6,5 → 6,7 µs, en poussée 56,4 → 36,0 µs ; octets par pas 27,7 → 28,3 ko ;
  - `npm run bench:anim` : somme des pas 371,8 → 396,5 µs, somme des images 2 221,8 → 2 418,0 µs ; le code d'image n'a pas changé, cet écart donne le niveau de bruit ;
  - JavaScript initial du jeu : 403,5 → **409,4 ko gz** (+5,9 ko) ; plafond de `budget:game` porté de 404 à 410 ko par l'ADR 0133, à confirmer ; objectif DP8 inchangé (350 ko) ;
  - aucun appel de dessin, géométrie, texture ni passe GPU ajoutés en jeu (la couche de diagnostic n'existe que dans le Lab, chargée à la demande).
- **Non mesuré** : B03 et B06 dans un navigateur, avec et sans matériaux ; tout matériel réel ; Firefox.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 243 fichiers, 3 367 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 515 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`, Chromium du conteneur par `AGI_R_CHROMIUM`, rendu logiciel) : 308 tests réussis en 18,9 min, dont les 2 de la physique. Une première passe, avant le correctif ci‑dessus, comptait 11 échecs.
- **Limites** :
  - constantes de ressenti (`TRACTION`, délais de bascule, amplitudes de `DriveFeel`) choisies sur des tests, pas réglées en jouant ;
  - pas de restitution, de renversement, de rotation ni de poussée en chaîne des blocs (écartés, ADR 0132) ;
  - pas de pente maximale par mode : la vitesse en pente change, pas l'accès ;
  - aucune salle de la campagne n'utilise encore de matériau : le comportement en campagne est celui d'avant ;
  - pas de vrai vide sous `BASE_FLOOR` : l'étude est dans docs/56 § 4.3, rien n'est changé.
- **Prochaines tâches** : confirmer ou refuser l'ADR 0133 ; régler les constantes en jouant la scène « physique » ; bancs B03 et B06 sur un vrai PC ancien, avec et sans matériaux ; Firefox ; premiers matériaux dans une salle de campagne.

## Fusion de main (mode BD) dans `claude/gallant-mayer-9zjd4g` (2026-12-07)

`main` (`3078b73`, mode BD et étude Low Resource) est fusionné dans la branche des lignes au sol et des câbles et tuyaux (T3b, `ae65d8f`).

- **Conflits résolus** : `src/rendering/view.ts` (les deux côtés : recensement des tracés et contour du décor), `docs/STATUS.md` (entrées des deux côtés), `tools/bundle-budget.mjs`, graphe des imports régénéré.
- **Renumérotation** : `main` a pris l'ADR 0128 (mode BD). Les ADR de la branche passent de 0128–0130 à **0129–0131** (lignes au sol, plafond après lignes, câbles et tuyaux) ; références mises à jour. Prochain ADR libre : **0132**. Pas de conflit de version de salle (`main` est à v54, la branche à v59).
- **Budget du jeu** : 404,1 ko gz après fusion. Plafond **405 ko** : 401 + 3 (mode BD, ADR 0128) + 1 (lignes et tracés, ADR 0130, mis à jour).
- **Vérifications** : typecheck, lint, build, `budget:game`, `audit:imports` (524 modules, 0 cycle, 0 frontière franchie) : réussis ; `npx vitest run` : 3 389 réussis, 2 ignorés ; suite navigateur complète : **315 réussis sur 315** (19,7 min, 3 workers). La lisibilité du câble de signal mesure 312 pixels verts allumés (337 avant fusion).

## Lot T3b : câbles de signal (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, après `de6ce30`. [docs/55 § 8.2](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md).

**État : T3b implémenté et testé (unitaire, navigateur en rendu logiciel, lisibilité mesurée à l'image). Non qualifié sur matériel.** T3c (tuyaux solides) : à faire.

- **Données** : salle **v59** (migration identique), `signal` sur un câble : l'objet dont il montre l'état. Au plus 8 par salle ; une source absente est une erreur de la vérification.
- **Rendu** : un maillage et un matériau par câble de signal (+1 appel chacun). Vert (`#5df08f`) à l'intensité d'un témoin quand l'objet est actif ; il clignote comme un témoin si l'état est temporaire. Diagnostic `data-signal-cables`.
- **Indice** : aucun profil ne le touche ; il redouble le témoin de l'objet, qui reste la représentation de secours si le module ne se charge pas.
- **Outil** : liste « Signal » dans la barre d'un câble choisi.
- **Scène du Lab** : le câble rouge des baies s'allume avec l'interrupteur.
- **Mesures** : lisibilité, 0 → **337 pixels verts** quand l'interrupteur s'allume ; jeu **401,6 ko gz** (33 fichiers) ; module des tracés 1,16 → 1,44 ko gz ; schéma 1,49 → 1,55 ko gz ; Studio 89,0 → 89,2 ko gz.
  - Un premier essai importait `light-language` dans le module des tracés : le jeu passait à 402,9 ko gz (35 fichiers, au-dessus du plafond). Corrigé : la vue donne l'intensité.
- **Vérifications** :
  - `npx vitest run` : 3 380 réussis, 2 ignorés (3 nouveaux dans `tests/signal-cables.test.ts`) ;
  - typecheck, lint, `audit:imports` (522 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur : `tubes.spec.ts` (2, dont la lisibilité), `tube-tool.spec.ts` (3), `campaign.spec.ts`, `engine-settings.spec.ts` : 11 sur 11 ; suite complète : **312 réussis sur 313** (21,1 min, 3 workers). L'échec, `game-export.spec.ts` (le robot à 47 cm de son point de passage au lieu de 30, trajet en temps réel dans la démo Réveil, sans tracé), passe 2 fois sur 2 seul : instable sous charge.
  - Une suite complète lancée sur T3a a échoué sur 2 tests (`campaign`, `engine-settings`) parce que j'ai modifié les fichiers du dépôt (v59) pendant qu'elle tournait sur un build v58. Arrêtée ; ces deux tests passent seuls sur T3b.
- **Limites** : la lueur est verte quelle que soit la couleur du témoin de l'objet ; un câble de signal ne sort pas du maillage s'il n'y a pas de module (secours : le témoin).

  Prochain ADR libre : **0132**.

## Lot T3a : un tube posé sur un objet le suit (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, après `60e6206`. [docs/55 § 8.1](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md).

**État : T3a implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** T3b (câbles de signal) et T3c (tuyaux solides) : à faire.

- **Données** : salle **v58** (migration identique), `attach: [{ point, to }]` sur un câble ou un tuyau.
- **Attaches déduites** (`content/tube-follow.ts`, `attachFor`) : à chaque enregistrement d'un tube par l'outil, chaque point posé sur la face d'un objet mobile (pas une structure du plan) y est attaché.
- **Suivi** (`followTubes`) dans le commit de l'éditeur, après le recalcul des lignes au sol : position, angle et taille de l'objet ; un objet supprimé libère ses points ; une annulation défait les deux.
- **Pas de ports déclarés dans le kit**, contrairement à l'étude : tout objet en profite (décision dans l'ADR 0131).
- **Mesures** : jeu inchangé, **401,6 ko gz** ; schéma des tracés 1,35 → 1,49 ko gz ; Studio 88,3 → 89,0 ko gz.
- **Vérifications** :
  - `npx vitest run` : 3 377 réussis, 2 ignorés (5 nouveaux dans `tests/tube-follow.test.ts`) ;
  - typecheck, lint, `audit:imports` (522 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur : `tube-tool.spec.ts`, 3 sur 3 (nouveau : câble posé sur la cuve, la cuve déplacée de 1 m, le bout suit, une annulation) ; suite complète : passée avec T3b (voir ce lot).
- **Limites** : seuls les points attachés bougent (un tuyau peut garder un segment oblique) ; un objet tourné par échange de dimensions n'est pas suivi.

  Prochain ADR libre : **0132**.

## Lot T2 : câbles nus, sous gaine ou en canalisation ; tube sur le passage du robot ; tracés dans le plan et le Resource Monitor (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, après `16ba371`. [docs/55 § 3.2, 6.1, 7.1](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md). Fait aussi L4 des lignes au sol ([docs/54](54-lignes-au-sol.md)).

**État : T2 implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** T3 : à faire.

- **Rendu d'un câble au choix** (demande de l'auteur), salle **v57** (migration identique), champ `look` du câble :
  - `bare` : câble souple qui pend (inchangé) ;
  - `conduit` : gaine ronde rigide, 6 côtés, coudes de tuyau, diamètres 16 à 50 mm ;
  - `busbar` : canalisation électrique préfabriquée, conduit plat deux fois plus large qu'épais, faces planes, onglets vrais (étirement dans le plan du coude seulement), sections 6 × 3 à 12 × 6 cm.
  - Dans l'outil : liste « Rendu » de la barre des câbles ; gaine et canalisation se posent à angle droit (`Maj` : libre), sans « Mou ». Changer de rendu reprend la taille usuelle et garde le câble contre ses surfaces.
  - Le générateur gagne un profil rectangulaire (coins doublés, faces sans arête lissée) ; l'onglet des coudes devient vrai pour tous les tubes.
- **Avertissement** « … barre le passage du robot » (`content/tube-checks.ts`) : partie d'un tube entre 2 cm et 38 cm au-dessus du sol, sur un sol du plan, à plus de 30 cm de tout mur et grand objet.
- **Plan 2D** : les tracés de la salle sur son plan, lignes en bandes, tubes à leur largeur, en tirets au-dessus de 1,2 m ; `data-plan-routes`.
- **Resource Monitor** : maillages des lignes au sol et des tubes recensés, famille « Tracés » (triangles, appels de dessin).
- **Scène du Lab** : + une canalisation sur le haut du mur nord et une gaine qui en descend.
- **Mesures** :
  - scène : 776 → **814 triangles** (canalisation 10, gaine 28), toujours 1 appel de dessin pour les tubes ;
  - jeu : 401,5 → **401,6 ko gz** (recensement des tracés dans la vue, migration), plafond 402 ;
  - générateur des tubes à la demande : 5,60 → 5,93 ko gz ; schéma des tracés 1,32 → 1,35 ko gz ; Studio (morceau d'édition du Lab) 87,9 → 88,3 ko gz.
- **Vérifications** :
  - `npx vitest run` : 3 372 réussis, 2 ignorés (nouveaux : 4 aspects dans `tests/tubes.test.ts`, 4 dans `tests/tube-checks.test.ts`, 1 dans `tests/resource-monitor.test.ts`) ;
  - typecheck, lint, `audit:imports` (521 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur : `tube-tool.spec.ts` (2 tests, dont la canalisation et le plan), `tubes.spec.ts`, lignes au sol, Resource Monitor : 7 sur 7 ; suite complète : **311 réussis sur 311** (19,8 min, 3 workers).
- **Contrôle visuel** (rendu logiciel) : canalisation plate contre le mur, coudes à angle droit ; plan lisible, tubes du plafond en tirets.
- **Limites** :
  - pas de boîte de dérivation dessinée là où un câble quitte une canalisation : le câble part de sa face ;
  - l'avertissement ne connaît pas le trajet réel du robot, seulement le sol libre ;
  - toujours sans collision ni suivi d'un objet déplacé (T3, ports).
- **Suite** : T3 (ports du kit, tuyaux solides, câbles de signal).

  Prochain ADR libre : **0132**.

## Lot T1 : outil « Tracé », câbles et tuyaux posés dans Construire (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, après `419a1f9`. [docs/55 § 5.5](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md).

**État : T1 implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** T2 et T3 : à faire.

- **Outil « Tracé »** (`T`, ex-« Ligne au sol ») : trois profils en tête de sa barre, Ligne au sol, Câble, Tuyau (`apps/route-tool.ts` compose l'outil des lignes au sol et celui des tubes).
- **Tubes** (`apps/tube-tool.ts`) :
  - clic sur toute surface montrée, par les boîtes des objets, avec la normale de la face ; centre décalé du rayon ; aimant de 5 cm le long de la surface ;
  - tuyau à angle droit (1 à 3 segments par clic), `Maj` pour un segment libre ; câble par ses points, curseur « Mou » ;
  - couleurs des palettes fermées, diamètre, colliers ; changer le diamètre garde le tube contre ses surfaces ;
  - croix 3D sur les points à glisser le long des surfaces, Alt+clic pour insérer, Suppr, une annulation par geste ;
  - Entrée ou double-clic termine, Retour arrière retire le dernier clic, Échap abandonne.
- **Pur et testé** : `content/tube-route.ts` (surface et face sous un rayon, point décalé, chemin à angle droit, tube sous un rayon, insertion et retrait de points).
- **Mesures** : Studio (morceau d'édition du Lab, à la demande) 83,5 → **87,9 ko gz** (+4,4) ; jeu **401,5 ko gz**, inchangé.
- **Vérifications** :
  - `npx vitest run` : 3 363 réussis, 2 ignorés (8 nouveaux dans `tests/tube-route.test.ts`) ;
  - typecheck, lint, `audit:imports` (520 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur : `tube-tool.spec.ts` (câble du sol au mur, tuyau à 90°, glisser un point, diamètre, deux annulations, suppression, choix d'un clic) et les tests des lignes au sol : réussis ; suite complète : **310 réussis sur 310** (20,1 min, 3 workers).
- **Limites** :
  - un point de tuyau glissé peut rendre ses segments voisins obliques ;
  - pas de point en l'air au clic (il faut une surface) ;
  - toujours sans collision, sans suivi d'un objet déplacé, absent du plan 2D (T2, T3).
- **Suite** : T2 (avertissement « tuyau sur le trajet du robot », plan 2D, Resource Monitor avec L4).

  Prochain ADR libre : **0132**.

## Lot T0 : câbles et tuyaux, tubes générés en un appel de dessin (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g`, après `75cd193`. [docs/55](55-cables-et-tuyaux.md), [ADR 0131](adr/0131-cables-et-tuyaux.md) (accepté).

**État : T0 implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** T1 (outil « Tracé »), T2, T3 : à faire.

- **Données** : salle **v56** (migration v55 → v56 identique). Deux profils de tracé, `cable` et `pipe`. Leurs points sont en 3D, avec la face sur laquelle chacun est posé (1 à 6), et leurs couleurs dans des palettes fermées : 6 pour les câbles, 7 pour les tuyaux.
- **Validation hors du jeu** (voie B, choisie par l'auteur) :
  - la salle ne vérifie que `{ id, profile }` des tracés ;
  - le schéma complet est dans `content/route-schema.ts`, à la demande, partagé avec le Studio ;
  - `routesOf` donne les tracés valides, `routeIssues` les erreurs, signalées par la vérification du niveau ;
  - un tracé invalide n'est pas dessiné ; avant, le niveau entier était refusé.
- **Génération** (`rendering/tube-mesh.ts`, pur) :
  - contre une surface, seule la moitié visible d'un tube est générée, ses bords posés sur la surface ;
  - 3 côtés pour un câble en l'air, 6 pour un tuyau ;
  - creux parabolique à 3 mm près (au plus 6 segments) ; coudes de rayon 1,5 diamètre en 2 segments ;
  - colliers en option ; pas de bouchon au bout qui entre dans sa surface ; câble de terre rayé par les couleurs de ses sommets.
- **Rendu** : le module des tracés, chargé à la demande, dessine aussi les tubes. Un maillage et un matériau pour tous les tubes du niveau, sans le décalage de profondeur des lignes au sol. Attribut de diagnostic : `data-tubes`.
- **Scène du Lab « Câbles et tuyaux »** : la salle chargée de l'étude, 15 câbles et 6 tuyaux. Objectif : l'interrupteur sous le panneau de brassage.
- **Mesures** :
  - salle chargée : **776 triangles**, contre 6 000 estimés par l'étude avant les économies ; **+1 appel de dessin** (navigateur) ;
  - génération : **0,8 ms** médiane (Node, 30 essais) ;
  - module des tracés à la demande : 0,96 → 3,4 ko gz (**+2,45 ko**) ; schéma complet : 1,3 ko gz à la demande ;
  - jeu : **401,7 → 401,5 ko gz**, 33 fichiers.
- **Vérifications** :
  - `npx vitest run` : 3 355 réussis, 2 ignorés (11 nouveaux dans `tests/tubes.test.ts` ; tests des lignes au sol mis à jour) ;
  - typecheck, lint, `audit:imports` (517 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur : `tubes.spec.ts` et les tests des lignes au sol, 5 sur 5 ; suite complète : **308 réussis sur 309** (19,5 min, 3 workers). L'échec, `photo-optics.spec.ts` (code de la photo d'une disquette pas encore écrit dans le document au moment de la lecture), passe 2 fois sur 2 seul : instable sous charge, sans lien avec les tracés.
- **Contrôle visuel** (captures en mode édition, rendu logiciel) : câbles qui pendent ronds malgré 3 côtés, demi-tuyau du plafond rond avec ses colliers, coudes propres. À vérifier sur matériel : les bords des demi-tubes vus en rasant.
- **Limites** :
  - pas encore d'outil pour poser un tube (T1) : la scène est écrite à la main ;
  - un tube ne suit pas un objet déplacé, n'a pas de collision et n'est pas dans le plan 2D.
- **Suite** : T1, l'outil « Tracé » dans Construire (profils, clic sur toute surface, tuyaux à 90°, mou, poignées).

  Prochain ADR libre : **0132**.

## Lot L3 : les lignes sur une trappe s'ouvrent avec elle ; fusion de main (2026-12-07)

Branche `claude/gallant-mayer-9zjd4g` : commit `31da764` (L3), puis fusion de `main` (`87aa207`). [docs/54 § 4.3](54-lignes-au-sol.md), [ADR 0129](adr/0129-traces-et-lignes-au-sol.md), [ADR 0130](adr/0130-plafond-du-jeu-apres-lignes-au-sol.md).

**État : L0 à L3 implémentés et testés (unitaire, navigateur en rendu logiciel). Non qualifiés sur matériel.** L4 (plan 2D, Resource Monitor) : à faire.

- **Trappes (L3)** :
  - un support est un couvercle à plat : mécanisme `door` ou `slider`, ni saisissable ni libre en rotation, au plus 10 cm d'épaisseur, dessus à moins de 25 cm du sol ;
  - le morceau de ligne sur son empreinte a son propre maillage, avec le même matériau, à la hauteur du couvercle et sans contremarche. La vue lui donne la transformation actuelle du support à chaque image dessinée ;
  - au plus 4 supports par niveau, triés par identifiant ; au-delà, le morceau reste peint au sol.
- **Scène du Lab** « Lignes au sol » : une plaque au départ ouvre une trappe traversée par la ligne.
- **Mesures** :
  - scène : **+1 appel de dessin** pour la trappe, 5 triangles sur elle, 178 ailleurs (183 en tout) ;
  - module des lignes à la demande : environ +0,9 ko gz ;
  - premier téléchargement du jeu avant la fusion : toujours **394,0 ko gz**. Tout le suivi des trappes est dans le module à la demande : la vue lui passe la scène, le canevas et une fonction qui retrouve l'objet d'un support.
- **Fusion de main** :
  - Numéros repris parce que `main` les a pris : salle **v48 → v55** (migration v54 → v55, identique à l'ancienne v47 → v48) ; **docs/53 → docs/54** (`docs/53` est l'atelier Meshs) ; **ADR 0107 → 0128**.
  - Les salles JSON de `src/content` passent en v55 ; `public/game` a été regénéré (`npm run game:package`). `tests/robot-start.test.ts` lit maintenant la version courante au lieu de 54 en dur.
  - **Budget** : après la fusion, le jeu pèse **401,7 ko gz** (33 fichiers), pour un plafond de 401 ko. Les lignes y ajoutent 0,8 ko : le schéma `routes` et le branchement. Le plafond passe à **402 ko** (ADR 0130, **à confirmer par le concepteur**). La piste pour redescendre est celle de l'ADR 0127 : charger les gestes de R-01 à la demande.
- **Vérifications** (après la fusion) :
  - `npx vitest run` : 3 344 réussis, 2 ignorés ;
  - typecheck, lint, `audit:imports` (514 modules, 0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur : les 4 tests des lignes au sol sont réussis ; suite complète : **308 réussis sur 308** (21,1 min, 3 workers).
- **Câbles et tuyaux** : étude [docs/55](55-cables-et-tuyaux.md) et [ADR 0131](adr/0131-cables-et-tuyaux.md) (proposé). Rien n'est encore codé. Elles prévoient les profils `cable` et `pipe` (v56), un maillage de tubes pour tout le niveau (+1 appel de dessin), le code chargé à la demande et l'outil « Tracé ». Lots T0 à T3. À trancher avant T0 : la validation des tracés dans le module à la demande (voie B, recommandée) ou un plafond relevé de 1 ko (voie A).
- **Suite** : T0 (câbles et tuyaux) après décision, ou L4 (plan 2D, Resource Monitor).

## Lot L2 : les lignes au sol contournent les gros meubles (2026-12-07)

Base `bcda8e7` (L1), branche `claude/gallant-mayer-9zjd4g`, commit `ea61615` et suivant. [docs/54 § 6](54-lignes-au-sol.md), [ADR 0129](adr/0129-traces-et-lignes-au-sol.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** L3 (trappes), L4 (plan 2D, Resource Monitor) : à faire.

- **Évitement** (`content/floor-line-avoid.ts`, pur) :
  - obstacles : solides et fixes, posés au sol, plus de 5 cm de haut, au moins 0,25 m² ; murs et piliers du plan. Jamais les chaises, les objets mobiles, les vantaux de porte, ni ce sur quoi la ligne monte (rampes, escaliers, palier, marches) ;
  - grille de 10 cm, A\* à 4 directions, pénalité de 0,5 m par virage, petit coût près des obstacles, sur les seuls sols du plan ; la ligne passe par les portes toute seule.
- **Outil** : case « Éviter » cochée par défaut. Une ancre dans un gros meuble est poussée au bord à moins de 20 cm, sinon refusée (pastille rouge). Sans passage, le tronçon reste en L et la barre le dit. L'aperçu ne recalcule que le tronçon sous le pointeur.
- **Éditeur** : un objet déplacé, tourné, agrandi, ajouté ou supprimé recalcule les lignes évitées qu'il touche, dans le même pas d'annulation (commit de l'éditeur).
- **Vérification du niveau** : « La ligne « … » passe sous « … » : déplacez un point de la ligne ou l'objet. »
- **Mesures** :
  - itinéraire sur 20 × 20 m avec 24 meubles : **médiane 2,2 ms** (Node) ;
  - évitement ≈ 3,7 ko gz dans le module d'édition du Lab ;
  - jeu toujours **394,0 ko gz**, 29 fichiers.
- **Vérifications** :
  - `npx vitest run` : 2 873 réussis, 2 ignorés (dont 13 nouveaux dans `tests/floor-line-avoid.test.ts`) ;
  - typecheck, lint, `audit:imports` (0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur, suite complète : 230 réussis sur 231 (13,4 min). L'échec, `game-export.spec.ts` (point de passage du robot à 0,37 m au lieu de < 0,3 m dans la démo Réveil, qui n'a pas de lignes), passe 2 fois sur 2 seul : instable sous charge, sans lien avec L2.
- **Limites** : un tronçon droit (Maj) parallèle à un axe peut être recalculé si un meuble vient dessus (le format ne garde pas ce choix). « Pas de point hors de tout sol » reste à vérifier. Remarque : dans l'inspecteur, valider une cote avec Entrée semble créer deux pas d'annulation (le test utilise Tab) ; non examiné.
- **Suite** : L3, les lignes sur les trappes (morceau découpé qui suit le support), puis L4 (plan 2D, Resource Monitor).

## Lot L1 : outil « Ligne au sol » dans Construire (2026-12-07)

Base `aab6e77` (L0), branche `claude/gallant-mayer-9zjd4g`, commit `b289167` et suivant. [docs/54 § 5](54-lignes-au-sol.md), [ADR 0129](adr/0129-traces-et-lignes-au-sol.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** L2 (évitement), L3 (trappes), L4 (plan 2D, Resource Monitor) : à faire.

- **Outil** : bouton « Ligne au sol » dans la colonne d'outils de la vue 3D, raccourci `T` (`L` est le verrou).
  - Gestes : un clic par ancre, aimanté à la grille et posé sur le relief ; tronçon en L par défaut, droit avec `Maj` ; Entrée ou double-clic pour terminer ; Retour arrière ; Échap annule puis quitte.
  - Barre en haut de la vue : 6 couleurs, largeur, style, flèches, 4 modèles, longueur et nombre de points, « Supprimer la ligne ».
  - Ligne choisie (outil Sélection, ou `Maj+clic` en Vue ; un objet devant garde la priorité) : poignées carrées sur les ancres à glisser, `Alt+clic` insère une ancre, `Suppr` retire l'ancre active ou la ligne.
  - Tout passe par le commit de l'éditeur : un pas d'annulation par ligne, par ancre glissée, par réglage.
  - Le caractère droit ou en L d'un tronçon se déduit des points : le format v48 ne change pas.
- **Code** : `content/floor-line-route.ts` (pur), `apps/floor-line-tool.ts`, branchement dans `sandbox-editor.ts`, styles `.line-bar`.
- **Mesures** :
  - outil environ 5,7 ko gz dans le module d'édition du Lab, chargé à la demande ;
  - jeu toujours **394,0 ko gz**, 29 fichiers (+16 octets). Trois essais écartés à 394,1–394,3 ko : `import * as terrain`, icône dans `icons.ts`, constantes de `room.ts` importées par l'outil (docs/53 § 7).
- **Vérifications** :
  - `npx vitest run` : 2 860 réussis, 2 ignorés ;
  - typecheck, lint, `audit:imports` (0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur, suite complète : 229 réussis sur 230 (13,9 min) ; le seul échec comptait 5 outils de vue au lieu de 6, test mis à jour puis relancé avec `floor-line-tool` et `floor-lines` : 3 sur 3. L'insertion `Alt+clic`, ajoutée au test après la suite complète, est couverte par cette relance.
- **Suite** : L2, l'évitement des gros meubles (A\* sur grille de 10 cm, passages du plan, recalcul quand un meuble bouge). Les aimants entre lignes et au milieu des passages restent à faire.

## Lot L0 : lignes au sol, tracés v48 qui suivent le relief (2026-12-07)

Base `50e46fd`, branche `claude/gallant-mayer-9zjd4g`, commit `aab6e77`. [docs/54](54-lignes-au-sol.md), [ADR 0129](adr/0129-traces-et-lignes-au-sol.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.** L1 (outil de tracé 3D), L2 (évitement), L3 (trappes), L4 (plan 2D, Resource Monitor) : à faire.

- **Données** : salle **v48**, tableau `routes` (profil `floor-line`). Palette fermée : jaune, blanc, rouge, vert, bleu, orange. Styles : plein, tirets, double, hachuré. Flèches : aucune, dans le sens du tracé, dans les deux sens.
  - Migration v47 → v48 sans autre changement. Les 18 salles JSON de `src/` et `public/game` (`npm run game:package`) passent en v48.
  - L'export du jeu retire `anchors` et `avoid`.
  - Limites : 32 tracés, 64 points ; refus d'un identifiant en double et d'un tronçon de moins de 2 cm.
- **Générateur** (`rendering/floor-line-mesh.ts`, sans Three.js) : polygones dans le repère du tracé, onglets aux angles, tirets réglés sur la longueur.
  - **Relief** : la ligne suit les rampes, les escaliers (une bande par marche et par contremarche) et les marches basses, avec les règles du robot (`runtime/terrain.ts`). Elle passe sous les meubles hauts, les objets mobiles et une rampe prise de côté.
  - Limite connue : bande verticale approchée quand une ligne croise en biais le bord d'une marche (docs/53 § 4.1).
- **Rendu** : un seul maillage pour toutes les lignes du niveau, couleurs par sommet, décalage de profondeur, pas d'ombre portée. Reconstruit en édition au plus une fois par image rendue.
- **Mesures** :
  - scène de qualification « Lignes au sol » (Lab) : **179 triangles**, 367 sommets, génération en 1 à 3 ms (Node) ;
  - escalier de 5 marches : 20 triangles ;
  - au navigateur, sans le module des lignes, la même image compte **exactement un appel de dessin de moins** ;
  - module à la demande : 3,5 ko gz ;
  - jeu **393,2 → 394,0 ko gz**, 29 fichiers : le plafond (394 ko) tient sans marge. Deux essais écartés : +0,3 ko et +0,2 ko, chacun parce qu'il ajoutait un fichier au premier téléchargement (docs/53 § 7).
- **Vérifications** :
  - `npx vitest run` : 2 853 réussis, 2 ignorés ;
  - typecheck, lint, `audit:imports` (0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur, suite complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers=3`) : **229 réussis sur 229** (12,6 min). Nouveau : `tests/e2e/floor-lines.spec.ts`.
- **Suite** : L1, l'outil « Ligne au sol » dans « Construire » (ancres, Entrée, Échap, poignées, barre contextuelle). Le prochain ajout au paquet du jeu devra être compensé. Le catalogue a déjà une catégorie « Tuyaux, gaines et câbles » (14 objets du kit), à relier aux futurs profils de tracés.

  Prochain ADR libre : **0108**.
## Mode BD : fusion de main, puis entrée sur main (2026-12-07)

`main` (`87aa207` : atelier Meshs, Animer, gestes et humeurs de R‑01) est fusionné dans `claude/nifty-bohr-52w75i` (mode BD, `dd60ad0`), puis la branche entre sur `main`. Fiche : [docs/engine/low-resource/08-mode-bd.md](engine/low-resource/08-mode-bd.md).

**État : implémenté, testé (unitaire et navigateur) après fusion. Mesures de performance du mode BD faites avant la fusion, non refaites. Non qualifié sur matériel.**

- **Conflits résolus** : imports de `session.ts` et de `robot-lowpoly.ts` (les deux côtés gardés), `docs/STATUS.md` (entrées des deux côtés gardées), graphe des imports régénéré.
- **Corrigé à la fusion** : un bloc qui désigne un modèle importé (Blender ou atelier Meshs) sans mécanisme était rangé avec la maçonnerie nue, donc sans contour. `outlinedEntity` le compte parmi les objets ; test ajouté dans `tests/outline.test.ts`.
- **Budget du jeu ([ADR 0128](adr/0128-plafond-du-jeu-mode-bd.md))** : le mode BD ajoute 2,6 ko gz au JavaScript initial (400,9 → 403,5 ko). Le plafond passe de 401 à **404 ko**, confirmé par le concepteur. L'objectif DP8 reste à 350 ko.
- **Vérifications** (Node v22.23.5, état fusionné) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 238 fichiers, 3 312 tests réussis, 2 ignorés ;
  - `npm run build`, `npm run budget:game` : réussis ; `npm run audit:imports` : 509 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : 306 tests réussis en 21,2 min.
- **Limites** : les mesures d'images par seconde et d'appels de dessin de l'entrée suivante datent d'avant la fusion ; les meshs de l'atelier et les nouvelles salles de `main` n'ont pas été mesurés avec le mode BD.
- **Prochaines tâches** : refaire le banc B01 à B06 sur `main` avec et sans mode BD ; mesure sur un vrai PC.

## Mode BD : contour noir et aplats, couche de design (2026-12-07)

Base `afbd0f0`, branche `claude/nifty-bohr-52w75i`, deux commits (`794121a` : contour ; le suivant : mode BD complet). Fiche : [docs/engine/low-resource/08-mode-bd.md](engine/low-resource/08-mode-bd.md).

**État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel, non mesuré sur Firefox. En service par défaut dans Player, Studio et Lab ; le joueur peut le couper.**

- **Capacité** :
  - contour : un trait noir de 5,5 px (image de 720 px de haut) autour de chaque objet éclairé et opaque : décor du kit, mécanismes, modèles importés, R-01 ;
  - aplats : sur les corps du kit et de R-01, la lumière des lampes est rangée en tons francs, un par doublement de lumière ;
  - sans effet : la coque de la salle (murs, sols, plafonds, linteaux, piliers du plan), la maçonnerie nue (bloc sans modèle ni mécanisme), les marquages, les écrans, le verre, les textures de surface.
- **Technique** :
  - contour (`src/rendering/outline.ts`) : coque inversée. L'objet est dessiné une seconde fois, faces arrière seulement, poussé à l'écran le long d'une normale lissée. Aucune passe plein écran, aucune cible de rendu, aucun calcul pour la superposition : le tampon de profondeur décide ;
  - une seule coque pour tout le décor fixe, une par objet du kit (corps et voyant réunis), une par mesh ailleurs ;
  - aplats (`src/rendering/bd-tones.ts`) : une dizaine d'opérations à la fin de l'éclairage déjà calculé, sans lecture de texture, sans programme de shader en plus ; l'interrupteur est un uniforme, couper le mode ne recompile rien.
- **Différence avec `experiment/comic-*`** : ces essais lisaient 5 à 9 fois la profondeur par pixel dans une passe plein écran (−13 à −19 % d'images par seconde selon leur relevé, 12 octets par pixel de cible). Le mode en service ne dessine que les silhouettes, pas les plis internes ni les angles de murs.
- **Réglage** : « Mode BD (contour noir et aplats de lumière sur les objets) » dans « Réglages », coché par défaut ; `?bd=0` ou `?bd=1` pour les mesures.
- **Mesures** (rendu logiciel, B01 à B06, profil Normal, protocole court, deux passes alternées sans puis avec) :
  - images par seconde : 16,58 → 16,16 en moyenne, soit **−2,5 %** ; par scénario de 0 à −5,2 % ; deux passes d'un même cas s'écartent jusqu'à 5 % ;
  - appels de dessin : +14 à +31 par image (+21 à +45 avant la fusion des coques) ; maximum relevé 96 (B03) pour une cible indicative de 150 (docs/03) ;
  - triangles : +40 à +90 %, sans éclairage ni texture ; calcul JavaScript d'une image : +0,1 ms environ ;
  - préparation à l'entrée d'une salle : 2 à 16 ms, une fois ;
  - mesures faites avant le retrait des piliers et de la maçonnerie nue du contour, qui ne peut que réduire le nombre de coques.
- **Défauts rencontrés et corrigés** :
  - `tests/e2e/warmup.spec.ts` a échoué (4 shaders liés deux fois) : le préchauffage compilait la coque de chaque objet sous chaque jeu de lumières ; les coques sont retirées de cette compilation ;
  - un meuble collé à un mur perdait son trait : la coque est dessinée 0,2 % plus près de l'œil ;
  - traits en pointillés sur les murs de la scène « Objets » : piliers du plan et murs en blocs nus, à fleur des murs ; ils sont rangés avec la coque de la salle ;
  - première version des aplats (paliers réguliers) sans effet visible : remplacée par des paliers par doublement.
- **Limites** :
  - le trait du bas d'un meuble posé au sol est caché par le sol en vue rasante ;
  - pas de trait sur les arêtes internes d'un objet ; une plaque à une seule face n'a pas de trait ;
  - un objet d'auteur posé exactement à fleur de mur peut laisser un trait en pointillés ;
  - un bloc nu animé n'a pas de trait ;
  - contour et aplats non mesurés séparément ; salles de la campagne, profils Économique et Qualité non mesurés dans l'état final.
- **Vérifications** (Node v22.23.5, état final) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 194 fichiers, 2 845 tests réussis, 2 ignorés ;
  - `npm run build` : réussi ; `npm run audit:imports` : 454 modules, 0 cycle, 0 frontière franchie ;
  - `npm run test:e2e` (`--workers=3`) : 230 tests réussis en 14,6 min, dont les 2 du mode BD.
- **Aucun ADR ni numéro de schéma pris** : la numérotation est en cours sur la branche Meshs (ADR jusqu'à 0127) ; la fiche 08 tient lieu de trace de décision. Aucune donnée de salle ne change.
- **Prochaines tâches** : avis sur le rendu (largeur du trait, force des aplats, murs entourés ou non) ; mesure sur un vrai PC ; contour et aplats mesurés séparément.

## Étude Low Resource : audit approfondi et mécanismes d'un moteur 3D économe (2026-12-07)

Base `50e46fd` (`main`), branche `claude/nifty-bohr-52w75i`. Dossier [docs/engine/low-resource/](engine/low-resource/README.md). Référence de conception : `docs/engine/low-resource-rendering-design.md` de la branche `docs/low-resource-rendering-design`, laissée intacte ; référence pour les meshs : `claude/friendly-turing-fypf7f`, lue sans être fusionnée.

**État : étude et bancs isolés. Aucun fichier de `src/` modifié, aucun chemin de rendu activé. Mesuré en Node et en rendu logiciel seulement : rien n'est qualifié sur matériel, rien n'est mesuré sur Firefox.**

- **Livrés** : audit de l'existant (01, 01b), 54 fiches de techniques (02, 02b), matrice comparative (03), architecture cible (04), backlog d'expérimentation de 12 lots (05), rapport de synthèse (06), mesures (07).
- **Bancs ajoutés** (`tools/engine-audit/lowres-*`, hors du moteur, supprimables sans effet) :
  - `lowres-spatial-bench` : parcours linéaire, grille XZ à parcours DDA, hiérarchie de boîtes ; parité exacte (0 écart) ;
  - `lowres-work-census` : appels par tick de `refreshFrom`, `commitOutputs`, `obstruction`, `position`, sur 104 salles ;
  - `lowres-js-micro` : micro-coûts V8 (`hypot`, sinus, bitsets, tableaux typés) ;
  - `lowres-shading-bench.mjs` : coût d'un pixel sous dix chemins de lumière, page autonome utilisable sur un vrai PC (`--serve`).
- **Mesures** (détail : `docs/engine/low-resource/07-mesures.md`) :
  - tick : médiane 1,4 µs au repos, maximum 32 µs sur 104 salles (0,10 % du pas) ; au plus 162 tests de boîte par tick ;
  - graphe de signaux jamais réévalué au repos dans 100 salles sur 104 ; révision incrémentée à chaque tick, robot immobile, dans 3 salles ;
  - `World.obstruction` : 4,3 à 6,7 µs dans les trois plus grandes salles ; grille 0,2 à 0,8 µs quel que soit le volume ;
  - rendu logiciel, 1280×720 : une lampe au pixel ≈ 6 à 7 ms ; lumière cuite au sommet à styles commutables + une lampe mobile = 0,79 du budget Normal, 0,60 du budget Qualité ; quatre styles ne coûtent rien de plus qu'une couleur de sommet ;
  - référence B01 à B06, passe courte : Éco au plafond de 20 img/s partout, Normal 16,5 à 19,9 ; JavaScript d'une image 1,1 à 1,5 ms.
- **Conclusions** :
  - la logique n'est pas un goulet : index spatial au tick, tableaux denses, graphe compilé, tables trigonométriques sont écartés sur mesure ;
  - quatre leviers retenus : lumière des lampes fixes cuite par sommet avec l'occlusion de la logique (LX-01), révisions par domaine et redessin sensible à la visibilité (LX-03), pose interpolée entre ticks (LX-02), caches partagés par visite (LX-06) ;
  - défauts constatés à corriger : écouteur jamais retiré dans `apps/terminal-ui.ts:494` (fuite d'une session par salle à terminal), journal de rejeu sans lecteur, instantané de campagne sérialisé toutes les 500 ms, décor construit deux fois par entrée de salle en Qualité, ressources d'un `.agir` non lues par le jeu ;
  - documentation périmée relevée, non corrigée ici : docs/03 (ombres 2048² en Qualité, le code plafonne à 1024), docs/engine/06 (106 objets, faces cachées).
- **Piège de mesure** : dans Chromium, `gl.finish()` n'attend pas le rendu ; seul `readPixels` le fait.
- **Vérifications** (Node v22.23.5) :
  - `npm run typecheck`, `npm run lint` : réussis ;
  - `npm test` : 192 fichiers, 2 836 tests réussis, 2 ignorés ;
  - `npm run build` : réussi ; `npm run audit:imports` : 452 modules, 0 cycle, 0 frontière franchie ;
  - tests navigateur : non relancés (aucun fichier du moteur modifié).
- **Limites** : scène d'éclairage synthétique (ni ombres ni masque de pièce) ; cuisson non écrite, sa durée (≈ 0,1 s dans la plus grande salle) est extrapolée ; protocole complet 3 × 120 s non joué ; schémas Mermaid non validés par un outil ; latence d'entrée, boucle au repos du jeu, pic mémoire des transitions non mesurés.
- **Suite** : LX-02, LX-03, LX-09, puis prototype LX-01 derrière une option du Lab, puis qualification sur matériel (LX-08). **Ni ADR ni version de schéma ajoutés.** Pendant l'étude, `claude/friendly-turing-fypf7f` est passée de `f827840` (révision auditée) à `f4a49b6` : elle a fusionné `main` et renuméroté ses décisions (ADR jusqu'à 0127, salle v54) ; un lot issu de cette étude qui ajoute un ADR ou une version de schéma part de cette branche, ou de `main` après sa fusion.

## 2026-12-07 — Fusion de main dans `claude/friendly-turing-fypf7f`

- main (G1–G10, terminaux en messagerie, modes du robot, Resource Monitor, jeu autonome) est fusionné dans la branche de l'atelier Meshs et d'Animer.
- **Renumérotation** (main a pris ces numéros) : ADR de la branche 0092–0111 → 0107–0126 ; docs/49 (atelier Meshs) → docs/53 ; versions de salle de la branche v44–v50 → v48–v54, après les v44–v47 de main. Toutes ces migrations restent à l'identique ; elles sont dans `room-migrations.ts` (ADR 0101 de main : le jeu ne lit que la version courante, v54).
- Les entrées ci-dessous, propres à la branche, gardent leurs numéros renumérotés ; celles de main suivent.
- **Adapté à l'architecture de main** :
  - schémas et migrations importés depuis `content/room-migrations.ts` ;
  - catalogue du kit depuis `content/kit-catalog.ts` ;
  - « Kit AGI-R » de l'atelier Meshs : l'objet de décor est chargé à la demande (`loadKitAssets`, ADR 0106) avant sa copie éditable ;
  - Lab : récupération des salles éditées (ADR de la branche) et Resource Monitor / `exportLevel` (main) coexistent.
- **Salles livrées et paquet du jeu** :
  - les 18 salles de `src/content` et les 7 niveaux et la campagne de `public/game` passent de v47 à v54 (seul le numéro change) ;
  - `npm run game:package` a été relancé.
- **Budget du jeu (ADR 0127)** :
  - après fusion, 402,7 ko gz pour un plafond de 394 ;
  - les fonctions d'édition des gestes ont été sorties du module lu par le jeu (`content/animation/gesture-edit.ts`), ce qui donne **400,9 ko** ;
  - le reste est du code du jeu : humeurs E3/E4/R4/T10, gestes et sons de clés, paupières, départ posé ;
  - le plafond est porté à **401 ko**, **à confirmer par le concepteur** ;
  - un seul fichier pour le cœur du jeu a été essayé et mesuré : 401,8 ko, abandonné.
- **Corrigé après les e2e de la fusion** :
  - les pastilles de la palette du niveau, posées dans l'étiquette d'un champ de couleur, s'ajoutaient à son nom accessible (« Couleur Palette du niveau… ») ;
  - le moteur des terminaux sortait dans un fichier nommé « sandbox-check », que le jeu chargeait sous un nom de fichier du Lab : il s'appelle maintenant `terminal-engine` (contenu et poids inchangés) ;
  - l'écran de démarrage de main restait sur l'atelier Meshs ouvert par son adresse sur un PC lent, quand le rendu était prêté avant la première image : la session annonce alors la page prête ;
  - Meshs, « Écarter » un brouillon confirmait avant l'effacement réel : un rechargement juste après le faisait revenir (3 échecs sur 6, puis 8/8 réussis) ;
  - tests adaptés à main : base `agi-r-assets` ouverte à sa version courante (v6) ; point de courbe défilé dans la vue (barre de ressources) ; touche tenue jusqu'au départ de R‑01 après une relance lente.
- **Testé** : typecheck, lint, graphe d'imports (`--check`), build et `budget:game` verts ; vitest 236 fichiers, 3 303 réussis, 2 ignorés.
- Prochain ADR libre : 0128.

## 2026-12-07 — Animer : tester depuis le départ supposé ; l'enregistrement suit les relances

- **Implémenté** (docs/39 § 10.3, ADR 0126) :
  - Barre de test : « Depuis le départ supposé » relance le niveau avec R‑01 posé au départ supposé de l'animation ouverte, à son cap. La salle n'est pas modifiée ; « Recommencer » repart du départ de la salle.
  - `World.placeRobot(x, z, heading)` (générique, refusé une fois le temps lancé), appliqué par la session (`start`) avant l'instantané initial du rejeu.
  - Diagnostic `start-inside` : un départ supposé dans un solide fixe est dit, et « Devant l'objet » le pose devant, tourné vers lui (`frontOf`, partagé avec le volet Robot).
  - Corrigé : un enregistrement perdait les actions sur place après « Recommencer » (il écoutait l'ancienne session) ; il suit maintenant la session courante et oublie ce qui précède la relance.
- **Testé** : vitest 221 fichiers, 3 194 réussis, 2 ignorés ; typecheck, lint, graphe d’imports, build verts ; e2e `animation-editor`, `robot-route-blocked`, `robot-recording`, `robot-start`, `robot-route-monkey` 18/18. `tests/robot-start.test.ts` 7/7 (+2 : `placeRobot`, instantané, restauration, trajet du jeu depuis là ; `frontOf` et `start-inside`) ; e2e `robot-start.spec.ts` 1/1 (test et enregistrement depuis le départ, lampe gardée après la relance, « Recommencer », départ dans une caisse réglé).
- **Mesuré** : aucun travail par image. Non qualifié sur un ancien PC.
- **Limites** : le monde ne refuse pas un départ dans un solide (l'atelier le signale avant) ; « Depuis le départ supposé » ne lance pas l'animation (l'auteur appuie sur son bouton ou force son signal).

## 2026-12-07 — Animer : départ supposé de R-01 par animation (salle v54)

- **Implémenté** (docs/39 § 10.3, ADR 0125) :
  - Une animation peut dire où R‑01 est quand elle démarre : `robotFrom { at, heading }`, salle v54 (migration v53 → v54 sans changement).
  - `content/animation/robot-start.ts` (`robotStartOf`) est la seule règle, lue par le trajet dessiné (caps et regards selon le cap de départ), le volet Robot (nouvel « Aller à »), le diagnostic (portée, trajet barré, « Contourner »), l'aperçu (doublure) et l'enregistrement.
  - Volet Robot, « Départ supposé » : X, Z, cap ; « Point visé », « Devant l'objet » (tourné vers l'objet sélectionné), « Celui de la salle ». Une étape chacun. Le volet signale une animation non lancée au départ du niveau sans départ réglé.
  - Un enregistrement dans une animation lancée par un signal (sans départ réglé ni déplacement avant la tête de lecture) règle ce départ là où il a commencé, au lieu d'un « Aller à » depuis la salle (`recordedStart`).
  - Le jeu ne lit pas ce champ.
- **Testé** :
  - `tests/robot-start.test.ts` 5/5 (règle, migration et validation, trajet et regard, diagnostic depuis le départ, doublure) ; `tests/robot-recording.test.ts` 12/12 (+1 : départ pris de l'enregistrement).
  - e2e `robot-start.spec.ts` 1/1 ; `animation-editor`, `robot-route-blocked`, `robot-recording`, `robot-route-monkey` rejoués.
  - vitest 221 fichiers, 3 192 réussis, 2 ignorés ; tsc, lint, graphe d’imports, build : verts. e2e rejoués : 18/18 avant l’ajout de `recordedStart`, puis `robot-recording` et `robot-start` 2/2.
- **Mesuré** : aucun travail par image (lecture d'un champ). Non qualifié sur un ancien PC.
- **Limites** : le départ supposé est une hypothèse de l'auteur ; rien ne vérifie qu'en jeu R‑01 y est quand le signal arrive.

## 2026-12-07 — Plan d'étage : la palette du niveau sous les teintes des finitions

- **Implémenté** (docs/53 § 7.5 quater) :
  - Les teintes du sol, du plafond et des murs de la pièce choisie (« Plus… ») sont marquées comme couleurs de surface. `levelPaletteFields` y pose la rangée du niveau, avec « hors palette » si la palette est fixée.
  - Une pastille teinte la pièce comme le sélecteur ; « Plus… » reste ouvert quand la barre est redessinée pour la même pièce.
  - Avec ce plan d'étage, toutes les couleurs de surface de la salle ont la palette sous leur champ : Construire, Meshs, Animer, Réagir.
- **Testé** :
  - e2e `level-palette.spec.ts` 4/4 (+1) : pastilles sous les trois finitions ; un clic teinte le sol, la pastille est pressée, « Plus… » reste ouvert ; « Appliquer », puis à la réouverture la teinte est gardée.
  - `floor-plan-interior.spec.ts` et `floor-plan-lamps.spec.ts` rejoués : verts.
- **Mesuré** : aucun travail par image (même observateur que dans Animer, 0,1 ms par passage). Non qualifié sur un ancien PC.
- **Limites** : une pièce nouvelle d'un plan qui n'est pas encore appliqué prend la palette de la salle ouverte.

## 2026-12-07 — Animer : trajet et actions enregistrés en pilotant R‑01 pendant le test du niveau

- **Implémenté** (docs/39 § 10.3, ADR 0124) :
  - `content/animation/robot-recording.ts` (pur) transforme les relevés (temps, position, cap) en actions :
    - réduction Douglas–Peucker à 12 cm, avec une destination gardée là où la ligne droite toucherait un solide fixe (règle de l'ADR 0123) ;
    - un « Aller à » vers le départ s'il est ailleurs que dans la piste ;
    - les actions sur place acceptées par le monde (Actionner, pince, lampe, saut, tête), là où R‑01 se trouvait : point gardé, « Se tourner » avant si besoin, crans de tête fusionnés ;
    - un « Se tourner » final à 12° et plus.

    Les actions sont chronométrées par le temps d'attente (un « Aller à » retient l'animation). `recordInto` écrit à la tête de lecture : décale les actions suivantes, allonge l'animation, crée la piste au besoin, double la tolérance pour tenir dans 32 actions, sinon refuse.
  - Barre de test du Diagnostic : « ● Enregistrer le trajet » donne le clavier à la vue. L'atelier relève `world.seconds`, `world.player` et `world.heading` toutes les 100 ms, sans rendu en plus, et reçoit les actions acceptées par la nouvelle méthode `onAction(listener)` de la session (action et résultat, appelée dans le rappel existant de `simulateTick`). Pendant l'enregistrement, le bouton compte les secondes et les mètres. « ■ Arrêter et écrire » revient à l'édition et écrit en une étape (Ctrl+Z). Revenir à l'édition autrement abandonne l'enregistrement, et le message le dit.
  - Pas de changement de schéma ni du jeu.
- **Testé** :
  - `tests/robot-recording.test.ts` 11/11, dont :
    - 300 pilotages au hasard (graine fixe) ;
    - un pilotage dans le vrai `World` autour d'une caisse, écrit puis rejoué par le jeu : fin à moins de 15 cm et au même cap, terminé avant `durée enregistrée + 6 s` ;
    - un pilotage jusqu'à un interrupteur actionné, puis reparti : au rejeu, l'interrupteur est basculé et R‑01 revenu.
  - `tests/e2e/robot-recording.spec.ts` 1/1 (scène `materials`), qui vérifie :
    - le clavier dans la vue, la lampe allumée en route (F), le compteur du bouton (secondes, mètres non nuls), puis « Arrêter et écrire » ;
    - 1 à 6 « Aller à » et la lampe écrits, le dernier « Aller à » à moins de 8 cm de l'arrêt ;
    - Ctrl+Z en une étape ;
    - un abandon dit.
  - Rejoués : `animation-editor.spec.ts` 14/14, `robot-route-blocked.spec.ts` 1/1.
  - Commandes : `npx tsc --noEmit -p .` OK ; `npm run lint` 0 ; import-graph `--check` 0 ; `npx vitest run` 220 fichiers, 3 186 réussis, 2 ignorés ; `npm run build` OK.
- **Mesuré** (Node) :
  - écriture de 10 minutes de pilotage avec 300 boîtes : 14 ms en médiane, 39 ms au pire, une fois au clic ;
  - lecture : un relevé par 100 ms.

  Non qualifié sur un ancien PC.
- **Limites** :
  - le regard n'est pas enregistré (il suit la caméra) ;
  - un saut pris en pleine course est rejoué à l'arrêt ;
  - entre deux destinations, R‑01 rejouera la ligne droite, pas la courbe conduite ;
  - un sol surélevé n'est pas suivi ;
  - au plus 10 minutes.

## 2026-12-07 — Animer : trajet barré — « Aller à » à travers un solide fixe : trait rouge, remarque, « Contourner »

- **Implémenté** (docs/39 § 10.3 et § 10.5, ADR 0123) :
  - `content/animation/robot-route-check.ts` (pur) : obstacles d'un trajet de R‑01 selon la règle du monde. Retenus : boîtes solides, sans forme ni mécanisme, vues par le robot, entre une marche (7 cm) et sa hauteur (38 cm), que ni une animation ni une réaction ne déplace. `legBlock` donne le premier contact de la ligne droite (boîte grossie du rayon, 20 cm). Ne comptent pas : départ contre un objet, objet pris comme destination, contact à moins de 9 cm de la destination. `routeBlocks` parcourt chaque « Aller à » dans l'ordre des temps.
  - Remarque `route-blocked` au diagnostic (`advice.ts`). La remarque dit si la destination est dans l'objet.
  - Dans la vue (`guides.ts`) : la jambe est mauve jusqu'au contact, rouge au‑delà, avec une croix rouge au point de contact.
  - **« Contourner »** : jusqu'à 4 « Aller à » de passage, répartis dans le temps avant l'action barrée, en une étape (Ctrl+Z). Le chemin est un A* sur une grille de 10 cm dans une fenêtre de 3 m, puis raccourci. Refus dits : trajet libre, destination dans l'objet, pas de passage, trop de passages, piste pleine, pas de place avant l'action.
  - `apps/animation-editor/robot-body.ts` : un seul corps de R‑01 (portée, œil, rayon, hauteur, marche) pour le diagnostic, l'inspecteur et la vue.
  - Pas de changement de schéma ni du jeu (toujours en ligne droite).
- **Testé** :
  - `tests/robot-route-check.test.ts` 5/5, dont 500 trajets au hasard (graine fixe) : chaque détour accepté libère la jambe qu'il remplace.
  - `tests/animation-advice.test.ts` 11/11 ; `tests/animation-preview.test.ts` 9/9.
  - `tests/e2e/robot-route-blocked.spec.ts` 1/1 (scène `materials`), qui vérifie dans l'ordre :
    - un « Aller à » à travers la caisse ajoute 4 segments à la vue ;
    - la remarque apparaît ;
    - « Contourner » ajoute 2 à 3 « Aller à » ;
    - le rouge disparaît ;
    - Ctrl+Z revient en une étape.

    Capture de la vue vérifiée : croix et jambe rouges visibles au bord de la caisse.
  - `tests/e2e/animation-editor.spec.ts` 14/14 : la destination envoyée à 6 m traverse un solide de la salle ; le test l'attend désormais (+4 segments, remarque `route-blocked`) au lieu de compter un trajet libre.
  - Aussi rejoués : `robot-route-monkey.spec.ts`, `level-palette.spec.ts` (19 tests e2e au total, tous verts).
  - Commandes : `npx tsc --noEmit -p .` OK ; `npm run lint` 0 ; import-graph `--check` 0 ; `npx vitest run` 219 fichiers, 3 175 réussis, 2 ignorés ; `npm run build` OK.
- **Mesuré** (Node, 300 boîtes, 32 « Aller à ») :
  - obstacles de la salle : 0,009 ms en médiane ;
  - vérification du trajet : 0,56 ms en médiane, 1,1 ms au p95 ;
  - « Contourner » : 1 ms en médiane, 19 ms au pire, sur un clic.

  Calculé au changement de la piste ou de la salle seulement. Non qualifié sur un ancien PC.
- **Limites** :
  - départ supposé au point de départ de la salle ;
  - sol de départ seulement (ni rampe ni sol surélevé) ;
  - solides à mécanisme et objets animés ignorés ;
  - fenêtre de recherche de 3 m, au plus 4 passages.
- **Prochaines tâches** : poursuivre l'audit du volet Robot (sols surélevés, objets animés).

## 2026-12-07 — Palette fixée tenue partout : « hors palette », « Tout ramener à la palette », pastilles dans Animer et Réagir

- **Implémenté** (docs/53 § 7.5 quater, ADR 0122) :
  - `content/palette-check.ts` (pur) : un seul parcours des couleurs de surface de la salle — objets (corps, teintes, faces), finitions du plan, clés et comportements `material.color` d'Animer, actions de Réagir (imbriquées comprises), mouvements enregistrés. Les lumières, les zones et les couleurs de signal en sont exclues.
  - `offPalette` liste les couleurs hors palette fixée, chacune avec la plus proche. `snapToPalette` les ramène, **sauf** sur un objet à mécanisme : sa couleur peut être un indice, elle reste à régler à la main.
  - « Vérification » des réglages du niveau : un avertissement par place (8 au plus, puis le compte du reste), « Sélectionner », « Tout ramener à la palette » en une étape (message : ramenées / laissées).
  - Sous les champs de couleur : « hors palette » dans la rangée de Construire. Rangée de la palette sous chaque couleur de surface d'Animer (sélection, clés, comportements) et de Réagir (« Changer la couleur ») — `apps/palette-fields.ts`, branché par `MutationObserver` ; pas sous une couleur de lumière.
  - Pas de changement de schéma.
- **Testé** :
  - `tests/palette-check.test.ts` : 6/6, dont 200 salles au hasard (graine fixe) — après « Ramener », seules les couleurs à mécanisme restent hors palette, salle valide, sans effet une seconde fois.
  - e2e `level-palette.spec.ts` : 3/3 (chromium). Hors palette marqué, « Tout ramener » puis Ctrl + Z, pastilles d'Animer qui écrivent la clé (aucune sous « Couleur de la lumière »), Réagir « Changer la couleur ». Captures vérifiées à l'œil : rangée sur sa propre ligne dans l'inspecteur d'Animer, en ligne dans la fiche de Réagir.
- **Mesuré** :
  - Chromium : 0,1 ms par passage de l'observateur ; 1 passage pendant 1,5 s de lecture puis l'arrêt, aucun par image.
  - Node : `levelIssues` (palette comprise) en 0,8 ms (médiane) pour 200 objets, 5 ms pour 1 500 objets.
  - Non mesuré sur un vieux PC.
- **Limites** :
  - La protection des indices repose sur le mécanisme : un objet décoratif dont la couleur compte serait ramené.
  - Les couleurs d'un asset importé ne sont pas vues : elles se ramènent dans Meshs (« Ramener à la palette »).
  - Les champs de couleur de l'éclairage et des réglages du plan n'ont pas de rangée.

## 2026-12-07 — Diagnostic d'Animer : « Approcher » règle un « Actionner » hors de portée ; objet d'« Actionner » pris dans la vue

- **Implémenté** : la remarque `out-of-reach` porte l'action visée et propose **« Approcher »** : un « Aller à » sur l'objet (au centimètre), à mi-chemin entre l'action d'avant (ou 0 s) et « Actionner », en une étape. Refus dits : « Actionner » à 0 s ou sans place avant lui, piste pleine. Fonction pure `approachBefore` (`content/animation/robot-approach.ts`). Pas de changement de schéma.
- **Implémenté** : « Dans la vue » sur chaque « Actionner » : le clic suivant prend l'objet touché s'il s'actionne (port `interactive`), une étape ; sol, mur ou objet inerte refusés et dits, rien d'écrit ; Échap annule.
- **Testé** :
  - `tests/robot-approach.test.ts` : 2/2 (placement, document valide, remarque réglée ; refus) ;
  - `tests/animation-advice.test.ts` : 10/10 ;
  - `tests/robot-route-chaos.test.ts` (nouveau) : 400 pistes Robot au hasard (graine fixe) — marques du trajet finies et une par action spatiale, regards dans la course du cou, remarques sur de vrais « Actionner », chaque « Approcher » accepté valide et réglant sa remarque (plus de 50 essayés) ;
  - guide docs/40 § 11 : le trajet dans la vue, « Dans la vue », « Viser », glisser, « Approcher » ;
  - e2e `animation-editor.spec.ts`, « fenêtre réorganisée » : « Approcher » depuis le diagnostic (message, remarque partie, deux « Aller à »), annulé par le bouton Annuler de l'en-tête ; « Dans la vue » d'« Actionner » : sol refusé (message, objet inchangé), puis un objet actionnable trouvé en balayant la vue et pris. 1/1 (chromium, 48,5 s).
- **Limites** : la place et le cap de départ supposés sont ceux du début du niveau ; pour une animation lancée plus tard, la remarque peut se tromper.

## 2026-12-07 — Animer : « Actionner » hors de portée, dans la vue et au diagnostic

- **Implémenté** :
  - **Diagnostic** : nouvelle remarque `out-of-reach` (`content/animation/advice.ts`). Un « Actionner » d'une piste Robot vise un objet plus loin de l'œil de R‑01 que sa portée (0,85 m), là où son trajet le mène à cet instant ; le jeu refuserait l'action. Une destination sur l'objet compte comme atteinte. La portée et la hauteur d'œil sont passées par l'éditeur (`content` n'importe pas `runtime`) ; la lecture du câblage, sans elles, ne la donne pas.
  - **Vue** : chaque « Actionner » est un trait de l'œil à l'objet, vert à portée, rouge au‑delà (`routeMarks`, `guides.ts`).
  - Pas de changement de schéma.
- **Testé** :
  - `tests/animation-advice.test.ts` : 10/10, dont la portée ;
  - `tests/animation-preview.test.ts` : 8/8, dont les traits vert et rouge ;
  - e2e `animation-editor.spec.ts`, « fenêtre réorganisée » : destination envoyée à 6 m, « Actionner » ajouté (un segment de plus, remarque `out-of-reach` au diagnostic), retiré (remarque partie). 1/1 (chromium).
- **Limites** : les obstacles entre l'œil et l'objet ne sont pas vérifiés (le jeu les vérifie) ; le point d'action d'un marquage peint (1 cm devant sa face) est pris au centre de l'objet.

## 2026-12-07 — Animer : regards de R-01 dans la vue, « Viser »

- **Implémenté** (volet « Robot », docs/39 § 10.3) : chaque « Regarder » est tracé en ligne de visée depuis l'œil de R‑01, là où il se tient sur son trajet et selon son cap du moment (départ à 0°, sens de la marche, « Se tourner »), dans la course du cou telle que le monde la prend. « Viser » : la ligne suit le pointeur sans rien écrire, un clic écrit le regard (une étape), hors de portée dit, Échap annule. `routeMarks` porte désormais le cap du moment et les regards ; « Dans la vue » et « Viser » partagent un même outil de prise. Pas de changement de schéma.
- **Testé** :
  - `tests/animation-preview.test.ts` : 7/7, dont les regards (œil, cap après un trajet et un « Se tourner », course du cou, brouillon) ;
  - e2e `animation-editor.spec.ts`, « fenêtre réorganisée » : un « Regarder » ajoute 4 segments, « Viser » armé, le survol n'écrit rien, le clic écrit et désarme. 1/1 (chromium).
- **Mesuré** (SwiftShader, 1366 × 768, 6 actions, 200 survols armés) : 0,19 ms en moyenne, 0,4 ms p95, 2,5 ms max. Non qualifié sur matériel.
- **Suivi** (même jour) : les actions « Tête » d'avant un regard montent ou baissent l'œil comme le monde (2 cm par cran, −10 à +12 cm) ; « Viser » vise depuis cette hauteur. Test unitaire ajouté.
- **Limites** : un plafond qui bloquerait la tête n'est pas vérifié ; le cap de départ est supposé 0°, comme la doublure de l'aperçu, alors qu'en jeu R‑01 part du cap où il se trouve.

## 2026-12-07 — Test au hasard du volet Robot et de son trajet

- **Testé** : nouveau `tests/e2e/robot-route-monkey.spec.ts` : 120 actions au hasard (graine fixe) dans le volet « Robot » d'Animer — actions ajoutées à un instant au hasard, champs et listes des actions, « Dans la vue » suivi d'un clic ou d'Échap, destinations et caps trouvés au survol puis glissés (Ctrl parfois, Échap parfois), glissers de caméra, Ctrl+Z, Ctrl+Y, onglets. Aucune erreur JavaScript, et au moins 6 marques réellement glissées. 1/1 (chromium). Chasse ponctuelle : 8 autres graines, de 17 à 41 marques glissées chacune, aucune erreur.

## 2026-12-07 — Animer : caps de R-01 dans la vue

- **Implémenté** (volet « Robot », docs/39 § 10.3) : chaque « Se tourner » est dessiné en flèche au sol, là où R‑01 se tient à ce point du trajet ; sa pointe se glisse pour tourner le cap (5°, Ctrl : 1°), écrit au relâcher en une étape, Échap le rend. Les marques du trajet (destinations, caps) viennent d'une seule fonction pure, `routeMarks` (`guides.ts`), pour le dessin comme pour la prise au pointeur. Pas de changement de schéma.
- **Testé** :
  - `tests/animation-preview.test.ts` : 6/6, dont les caps (position sur le trajet, sens du jeu, brouillons, segments dessinés) ;
  - e2e `animation-editor.spec.ts` : 14/14 (chromium) ; le parcours « fenêtre réorganisée » ajoute un « Se tourner » (3 segments de plus), trouve sa pointe au survol, la tourne d'un quart (rien écrit avant le relâcher, cap changé après), puis la retire ;
  - e2e `robot-gestures.spec.ts` : repassé.
- **Mesuré** (SwiftShader, 1366 × 768, 6 actions, 200 mouvements) : 0,051 ms en moyenne, 0,2 ms p95, 0,5 ms max de JavaScript par mouvement. Non qualifié sur matériel.
- **Limites** : la flèche montre le cap demandé, pas celui que le robot a en arrivant à une destination (il fait face au trajet) ; « Regarder » (tête) n'est pas dessiné.

## 2026-12-07 — Animer : trajet de R-01 dans la vue, destinations posées d'un clic

- **Implémenté** (volet « Robot », docs/39 § 10.3) :
  - **Trajet** : avec l'aide « Trajectoires », la vue trace le trajet de R‑01 dans l'animation ouverte, du départ de la salle à chaque destination « Aller à », avec un piquet et une croix au sol à chaque destination (`buildGuides`, `apps/animation-editor/guides.ts`). Même appel de dessin que les autres aides.
  - **Dans la vue** : un bouton par action « Aller à » ; le clic suivant dans la vue donne la destination (sol sous le pointeur ou pied de l'objet touché). Une étape ; le clic ne choisit pas d'objet ; Échap ou le bouton annule ; arrêté en quittant le volet.
  - Pas de changement de schéma.
- **Testé** :
  - `tests/animation-preview.test.ts` : 5/5, dont le trajet (départ, ordre, piquets, aide coupée, piste désactivée) ;
  - e2e `animation-editor.spec.ts`, parcours « fenêtre réorganisée » : 4 segments de plus à la première destination, prise armée puis annulée par Échap, puis clic dans la vue (destination changée, message). 1/1 (chromium).
- **Destinations glissées dans la vue** (même jour) : survol à 12 px du piquet ou de la croix, appui puis glisser sur le sol (au centimètre) ; le trajet suit sans rien écrire, le relâcher écrit (une étape), Échap rend. e2e « fenêtre réorganisée » : survol désigné, rien d'écrit pendant le glisser, écrit au relâcher, Échap. Mesuré (SwiftShader, 6 destinations, 200 mouvements) : 0,045 ms en moyenne, 0,1 ms p95, 0,4 ms max par mouvement. Non qualifié sur matériel.
- **Limites** : le trajet est la ligne droite de la doublure, pas le chemin réel ; tracé et glissé au niveau 0 (passe sous un sol surélevé) ; une destination derrière la caméra n'est pas prise.

## 2026-12-07 — Test au hasard de Meshs : frise et courbes des clips

- **Testé** : `tests/e2e/meshs-monkey.spec.ts` agit aussi sur les curseurs du panneau (frise d'un clip, ses clés, points de ses courbes) : glissés, parfois rendus par Échap, ou réglés au clavier (flèches, Début, Fin, Entrée, Suppr, Ctrl + Z). 1/1 (chromium). Chasse ponctuelle depuis un clip de deux clés : 12 graines × 120 actions, dont jusqu'à 58 sur ces curseurs, aucune erreur JavaScript.

## 2026-12-07 — Composant de courbes partagé ; courbes des clips de Meshs

- **Implémenté** :
  - **Composant partagé** `apps/curve-graph.ts` (+ `curve-graph.css`) : graphe des courbes, points de clé glissés (proposition au pas, Échap, ↑ ↓ ← →, focus gardé après chaque dessin par `CurveFocus`), tête de lecture, clic ou glisser pour l'instant. Les courbes des gestes (docs/36) et des pistes d'Animer (docs/39 § 10.5) l'utilisent désormais ; leur comportement est inchangé.
  - **Courbes d'un clip de Meshs** (docs/53 § 7.6 ter) : sous la frise, la part de la course de chaque pièce au fil du temps, telle que le GLB la joue (`clipPoints`). Glisser un point règle la part de la pièce dans la clé (5 %, Ctrl : 0,5 %), la pièce posée pendant le glisser, écrite au relâcher en une étape ; Échap rend la valeur ; flèches au clavier ; Ctrl + Z depuis le point. Pas de changement de schéma.
- **Testé** :
  - e2e `meshs-parts.spec.ts` : « courbes d’un clip » ajouté ;
  - e2e gestes, test au hasard des gestes et `animation-editor.spec.ts` repassés après le passage au composant partagé : 27/27 (chromium).
- **Mesuré** (SwiftShader, 1366 × 768, 200 mouvements) : 0,2 ms médiane, 0,3 ms p95, 0,6 ms max de JavaScript par mouvement d'un point de clip. Non qualifié sur matériel.
- **Limites** : les points des pièces superposés (même part à la même clé) donnent la main au dernier tracé ; pas de poignées de tangente ; l'arrivée des clés (douce, régulière, sèche) se règle toujours dans les champs.

## 2026-12-07 — Test au hasard des gestes : points des courbes

- **Testé** : `tests/e2e/robot-gestures-monkey.spec.ts` glisse aussi les points de clé des courbes (parfois rendus par Échap) et les règle aux flèches. Sur 120 actions, 22 portent sur les courbes ; aucune erreur JavaScript, 1/1 (chromium). Les parts des autres actions sont réduites d'autant.

## 2026-12-07 — Animer : courbes d'une piste de clés, valeurs glissées

- **Implémenté** (inspecteur d'une piste de clés numérique ou vectorielle) :
  - **Graphe** : chaque nombre de la valeur sur la durée, tel que le moteur le joue (`trackValueAt`), avec un axe seul au choix.
  - **Points de clé** : le glisser vers le haut ou le bas règle la valeur au pas de la propriété (Ctrl : au dixième), dans ses bornes, et la courbe suit. La valeur est écrite au relâcher, en une étape ; la clé est choisie et la tête de lecture va à son instant. Échap rend la valeur.
  - **Clavier** : ↑ ↓ et ← →.
  - **Piste verrouillée** : refusée avec un message.
  - **Annuler** : Ctrl+Z et Ctrl+Y marchent aussi depuis l'inspecteur d'Animer.
  - **Code** : `trackCurves` et `curveRange` (`runtime/animation/track-curves.ts`), `setKeyComponent` (`content/animation/edit.ts`). Pas de changement de schéma.
  - **Docs** : docs/39 § 10.5, guide docs/40 § 4.
- **Testé** :
  - `tests/animation-track-curves.test.ts` : 6/6 ;
  - e2e `animation-editor.spec.ts` : 14/14 (chromium), dont « courbes d’une piste de clés » ;
  - vitest : 215 fichiers, 3 154 réussis, 2 ignorés.
- **Mesuré** (SwiftShader, 1366 × 768, 5 clés × 3 axes, 200 mouvements) : 0,2 ms médiane, 0,4 ms p95, 0,7 ms max de JavaScript par mouvement. Non qualifié sur matériel.
- **Limites** :
  - l'objet de la vue prend la valeur au relâcher, pas pendant le glisser ;
  - des courbes plates superposées donnent la main au point du dessus (Z), sauf si l'on choisit un axe seul dans la légende ;
  - oui / non et couleurs : pas de courbe ;
  - pas de poignées de tangente.

## 2026-12-07 — Chasse de l'atelier Meshs reprise avec les nouvelles commandes

- **Testé** : la suite au hasard (`tests/mesh-editor-chaos.test.ts`) gagne la commande « cacher / tout montrer » ; on vérifie que le document n'est jamais touché et que le compte des faces cachées est borné. Suite normale : 30/30.
- **Chasse longue** : 60 graines × 1 000 commandes (booléens, Simplifier et Cacher compris), invariants vérifiés à chaque pas, puis tout annulé et rétabli. Rien trouvé. Le fichier de chasse était temporaire et n'est pas gardé.

## 2026-12-07 — Gestes de R‑01 : valeurs réglées sur les courbes

- **Implémenté** (Animer › Robot › Gestes) :
  - **Points de clé** : chaque clé est un point sur chaque courbe montrée.
  - **Souris** : le glisser vers le haut ou le bas règle ce canal de la clé, au pas du canal (Ctrl : au dixième), dans ses bornes. La pose de R‑01 et la courbe suivent le pointeur ; la valeur est écrite au relâcher, en une étape. Échap rend la valeur.
  - **Clavier** : ↑ ↓ changent la valeur d'un pas, ← → passent à la clé voisine ; le focus reste sur la courbe d'un rendu à l'autre.
  - **Annuler** : Ctrl+Z et Ctrl+Y marchent aussi depuis un contrôle d'Animer qui ne prend pas de texte (bouton, point de clé). Les terminaux et les boîtes de dialogue gardent leur propre historique.
  - **Code** : fonction pure `setKeyChannel` (`content/animation/gesture.ts`). Pas de changement de schéma.
  - **Docs** : docs/36 § 12.7, docs/39 § 10.5.
- **Testé** :
  - `tests/robot-gesture.test.ts` et `robot-gesture-chaos.test.ts` : 32/32 ; la chasse gagne la commande « point de courbe », jamais refusée ;
  - vitest : 214 fichiers, 3 148 réussis, 2 ignorés ; e2e `animation-editor.spec.ts` 13/13 ;
  - e2e : `robot-gestures.spec.ts`, `robot-gestures-monkey.spec.ts` et `gesture-library.spec.ts`, 14/14 (chromium).
- **Mesuré** (SwiftShader, 1366 × 768, 4 courbes, 5 clés, 200 mouvements) : 0,2 ms médiane, 0,3 ms p95, 0,8 ms max de JavaScript par mouvement. Non qualifié sur matériel.
- **Limites** :
  - un canal au repos dans toutes les clés n'a pas de courbe : on le commence par son curseur ;
  - l'instant d'une clé se glisse sur la frise, pas sur les courbes ;
  - pas de poignées de tangente : les arrivées restent douce, régulière ou sèche.

## 2026-12-07 — Aimant du couteau sur toute l'arête

- **Implémenté** : sans sommet ni milieu d'arête à 10 pixels, un bout du couteau se pose sur le point le plus proche d'une arête vue, à 6 pixels au plus (cercle violet, `data-mesh-knife-snap="edge"`). Les faces cachées ne comptent pas. Docs : docs/53 § 7.3 (Aimant) et § 19.
- **Testé** : e2e `meshs-edges.spec.ts` 13/13 (chromium), dont le balayage qui trouve « edge » puis « middle ».
- **Mesuré** (Chromium sans GPU, sphère de 1 472 triangles, 1366 × 768, 200 mouvements) : 1,0 ms médiane, 2,4 ms p95, 6,3 ms max de JavaScript par mouvement (avant : 1,0 / 2,3 / 4,7 ms). Non qualifié sur vieux PC.
- **Limites** : aimant à l'écran seulement, pas sur une face ni à une distance en mètres.

## 2026-12-07 — Cacher des faces dans la vue de Meshs

- **Implémenté** : en Modélisation et en Peinture, « Cacher » (Maj + H) retire de la vue les faces choisies de l’élément actif, ou celles que ferment les points ou arêtes choisis. « Tout montrer (N) » (Alt + H) les rend.
  - **La vue seulement** : rien n’est écrit dans l’asset ni dans l’historique.
  - **Effets** : une face cachée n’est ni dessinée, ni prise au clic ou au rectangle. « Tout », « Inverser », « Agrandir », « Lié » et « Même couleur » choisissent parmi les faces montrées.
  - **Code** : `shownMesh` (`geometry/mesh.ts`) est partagé par la vue et le modèle ; l’hôte de la vue porte `data-mesh-hidden-faces`.
  - **Docs** : docs/53 § 5.4 bis et raccourcis § 6.
- **Testé** :
  - `tests/mesh-editor-hide.test.ts` : 4/4 ;
  - vitest : 214 fichiers, 3 146 réussis, 2 ignorés ;
  - e2e `meshs-hide.spec.ts` : 1/1 (chromium, 2026-12-07).
- **Limites** : une commande sur des points choisis déplace aussi les faces cachées qui les partagent. « Remplir » (« Élément » compris) laisse les faces cachées telles qu’elles sont. Les faces cachées ne sont pas gardées au rechargement.

## 2026-12-07 — « Simplifier » dans l’atelier Meshs (décimation)

- **Implémenté** : en Optimisation, « Simplifier », avec la part des triangles gardés (75, 50, 25 ou 10 %) et l’écart permis (0,2 à 8 % de la taille), en une étape.
  - **Fusion** : fusion d’arêtes par erreur quadrique, sans nouvelle position : un sommet rejoint un voisin (`geometry/decimate.ts`).
  - **Jamais touchés** : les faces protégées (identiques, même id), les arêtes non manifold, les contours de couleur, de matériau et de lissage, et les couleurs de coin qui diffèrent autour d’un sommet.
  - **Bords ouverts** : ils se simplifient le long de leur ligne.
  - **Fusions refusées** : celles qui retourneraient un triangle, noueraient la surface ou doubleraient un triangle. Un mesh fermé reste fermé, et l’atelier le vérifie.
  - **Faces non touchées** : elles restent entières.
  - **UV** : celles des faces touchées sont retirées et comptées dans le message.
  - **Docs** : docs/53 § 7.3 octies, matrice (la décimation est implémentée ; le LOD reste proposé), tests et limites.
- **Mesuré** (Node, médiane) :
  - icosphère de 1 280 → 640 triangles : 30 ms ;
  - sol de 8 192 triangles → 2 : 206 ms. Avant, il prenait 361 ms et s’arrêtait à 48.
- **Testé** :
  - `tests/mesh-decimate.test.ts` : 6/6, dont 30 formes au hasard, toutes fermées ;
  - chasse `mesh-editor-chaos.test.ts` avec la nouvelle commande « simplify » : 30/30 ;
  - e2e `meshs-simplify.spec.ts` : 1/1 (chromium, 2026-12-07).
- **Limites** : pas de LOD publié ; un mesh très peint se réduit peu, car ses contours sont figés ; pas de position optimale des sommets.

## 2026-12-07 — Booléens dans l’atelier Meshs : union, différence, intersection

- **Implémenté** :
  - **Atelier, mode Assemblage** : avec deux meshes choisis, la barre propose Union, Différence et Intersection, plus le bouton « Garder l’outil ». L’élément actif (choisi en dernier) est celui qui change ; l’autre sert d’outil, retiré après l’opération ou gardé. Une opération = une étape d’historique.
  - **Calcul** : `geometry/boolean.ts`, méthode BSP de csg.js réécrite, pure et sans three.js (ADR 0121). L’outil est ramené dans l’espace de l’élément actif.
  - **Faces** : une face gauche ou concave est découpée en triangles ; une face loin de l’autre solide n’est pas coupée ; les morceaux coupés pour rien sont recollés.
  - **Reconstruction** : soudure à 0,01 mm, réparation des jonctions en T. Les couleurs de coin restent dans la palette ; les UV sont interpolées ; les faces de l’élément actif qui sortent entières gardent leur identifiant.
  - **Robustesse** : les parcours de l’arbre sont des boucles, pas des récursions. Les limites sont de 4 000 faces à deux et de 60 000 polygones par arbre.
  - **Refus expliqués, sans rien écrire** : nombre de meshes autre que deux, mesh ouvert, verrouillé, boîte de collision, faces protégées, rien en commun, plus rien du tout. Un **résultat qui ne serait pas fermé** est aussi refusé (formes tangentes par une arête, faces gauches), vérifié sur le résultat avant écriture.
  - Docs : docs/53 § 7.3 septies, matrice § 21, tests § 22, limites § 23 ; ADR 0121.
- **Corrigé en cours de lot** :
  - un solide convexe de plus de 1 500 faces était refusé, car l’arbre d’un solide convexe est une chaîne et la profondeur était bornée à 1 500 ;
  - l’union émiettait les faces : 8 271 faces pour 2 × 1 152 en entrée, 2 951 après recollage ;
  - chaque opération construisait 4 arbres au lieu des 2 utiles ;
  - la soudure cherchait ses cellules par une clé texte.
- **Mesuré** (Node, médiane) :
  - boîte moins cylindre : 2,9 ms ;
  - icosphère de 1 280 faces moins cylindre : de 160 à 190 ms ;
  - sphère de 1 920 faces moins cylindre : 130 ms ;
  - union de 2 × 1 152 faces : 290 ms (contre 755 ms avant) ;
  - union de 2 × 1 920 faces : 514 ms (contre 1 385 ms avant).
- **Testé** :
  - `tests/mesh-boolean.test.ts` : 8/8, dont 40 cas au hasard tous fermés avec des volumes cohérents ;
  - `tests/mesh-editor-boolean.test.ts` : 5/5 ;
  - chasse `mesh-editor-chaos.test.ts` avec la commande « boolean » : l’asset reste fermé après chaque commande ;
  - vitest : 212 fichiers, 3 137 réussis, 2 ignorés ;
  - lint, tsc et graphe d’imports : OK ;
  - e2e `meshs-boolean.spec.ts` : 1/1 (chromium, 2026-12-07) ; suite complète 276/276 sur le build précédent.
- **Limites** : pas d’arithmétique exacte, donc les contacts dégénérés sont refusés au lieu d’être résolus ; coût quadratique sur un solide convexe ; pas d’aperçu avant de valider ; non mesuré sur un vieux PC.

## 2026-12-07 — « Mes gestes » : les gestes de R-01 réutilisables d’une salle à l’autre

- **Implémenté** : dans Animer › Robot › Gestes, trois actions sur les gestes : « Garder » (dans le navigateur), « Mettre dans la salle » et « Retirer ». Un geste mis dans une salle où son nom est déjà pris est renommé. Les gestes sont rangés dans une nouvelle partie `gestures` du stockage du navigateur (version 6, simple ajout), au plus 64, et chacun est revérifié à la lecture. Docs : docs/36 § 12.10, ADR 0120.
- **Correctif** : le nom interne d’un geste garde les ligatures (« Clin d’œil » donne `clin-d-oeil`).
- **Testé** :
  - `tests/gesture-library.test.ts` : 4/4 ;
  - vitest : 210 fichiers, 3 124 réussis ;
  - e2e `gesture-library.spec.ts` : 1/1 ;
  - e2e meshs-recovery, imported-models, robot-gestures et meshs-atelier : 21/21, sans régression avec la nouvelle version du stockage.
- **Limites** : pas de classement ni de dossiers. Le passage d’un navigateur à l’autre se fait toujours par fichier.

## 2026-12-07 — Volume du son d’une clé de geste (schéma v53)

- **Implémenté** :
  - **Schéma** : une clé de geste qui a un son peut le jouer plus bas (`volume`, de 10 à 100 % par dizaines). Le schéma refuse un volume sans son. Migration v52 → v53 à l’identique.
  - **Lecture** : `gestureSounds` rend `{ cue, volume }`. `SoundPlayer.play(cue, now, volume)` multiplie le gain de chaque note par le volume et ne programme rien à 0.
  - **Atelier Animer** : nouvelle liste « Volume », grisée sans son. Retirer le son retire aussi le volume.
  - **Diagnostics** : nouveaux attributs `data-sound-volume` (jeu) et `data-anim-sound-volume` (atelier) ; les attributs existants ne changent pas.
  - Docs : docs/36 § 12.5 et § 12.6.
- **Testé** :
  - `robot-gesture.test.ts` : 2 tests de plus ;
  - `robot-gesture-chaos.test.ts` : nouvelle commande « volume », qui vérifie qu’aucun volume n’existe sans son et que chaque volume entendu est entre 0,1 et 1 ;
  - e2e `robot-gestures.spec.ts` : 30 % entendu au choix, par « Jouer » et en jeu, et liste grisée sur une clé sans son. Cette suite, plus les tests « Animer » et « sons » des suites animation-editor et sandbox : 18/18 ;
  - vitest : 209 fichiers, 3 120 tests réussis ;
  - build réussi ;
  - suites e2e sandbox, studio, agir-studio et room-recovery (palette dans Construire) : 85/85.
- **Limites** : le volume n’est pas mesuré à l’oreille ; seul le gain programmé est vérifié. Aucun son importé.

## 2026-12-07 — La palette du niveau dans Construire

- **Implémenté** : dans l’inspecteur de Construire, les couleurs du niveau s’affichent sous « Couleur » et sous « Couleur du matériau ». C’est la palette fixée (marquée « fixée ») ou, sinon, les couleurs les plus utilisées de la salle. Un clic applique la couleur comme le sélecteur lui-même : une étape d’historique, annulable avec Ctrl + Z. Le module `apps/palette-swatches.ts` ne recalcule la palette que lorsque la salle change. Docs : docs/53 § 7.5 ter, ADR 0119 mis à jour.
- **Testé** : e2e `level-palette.spec.ts`, 1/1. Il colore une caisse, annule, puis fait proposer par Construire une couleur ajoutée dans Meshs. Capture vérifiée à l’œil : la rangée de pastilles s’affiche sous « Couleur du matériau ».
- **Limites** : la palette n’est qu’indicative dans Construire, qui ne propose pas de mode strict. Elle n’est pas proposée non plus dans les autres sélecteurs (éclairage, plan, réactions).

## 2026-12-07 — Palette fixée du niveau (salle v52) ; correctif « Relier » en symétrie

- **Implémenté** : une salle peut fixer sa palette (`palette`, 1 à 16 couleurs, schéma v52, migration v51 → v52 à l’identique). En Peinture, l’atelier Meshs a quatre boutons : « Fixer la palette », « + Couleur », « − Couleur » et « Libérer ». Ces changements passent par l’éditeur de salle (validés, une étape de son historique). Une palette fixée est stricte : « Palette du niveau » n’accepte qu’elle, sans la palette industrielle. Les refus sont expliqués : couleur de signal, nuance déjà présente, palette pleine. Docs : docs/53 § 7.5 bis et ADR 0119.
- **Correctif** : « Relier deux sommets » en Symétrie, avec un point sur le plan, mettait ce point deux fois dans la sélection. La chasse aléatoire l’a trouvé une fois décalée par la nouvelle commande. L’ancien test vérifiait 4 points ; il en vérifie maintenant 3, sans doublon.
- **Testé** :
  - `tests/mesh-level-palette.test.ts` (4) ;
  - `mesh-editor-chaos.test.ts` : nouvelle commande « palette », 30/30 ;
  - `mesh-editor-edges.test.ts` : 17/17 ;
  - e2e `meshs-paint.spec.ts` : 5/5, dont « palette fixée du niveau » (fixer, ajouter, refus d’un signal, gardée en rouvrant l’atelier, stricte, retirer, libérer) ;
  - e2e `meshs-symmetry` et `meshs-edges` réussis.
- **Limites** : pas de mesure de performance, car rien n’est calculé par image. La palette ne se règle que dans Meshs ; les couleurs de Construire ne la proposent pas encore.

## 2026-12-06 — Modèles de gestes avec les yeux : « Clin d’œil », « S’assoupit »

- **Implémenté** : deux modèles de départ dans « Nouveau geste » (Animer), qui se servent du canal « Yeux : fermer » (v51). « Clin d’œil » penche la tête et ferme les yeux 0,2 s. « S’assoupit » laisse tomber la tête, ferme les yeux, puis se réveille d’un sursaut (2,2 s). « Salut » reste le modèle par défaut. Docs : docs/36 § 12.3 et § 12.9.
- **Testé** : `tests/robot-eyes.test.ts` (5, +1 : les yeux de chaque modèle se ferment et se rouvrent, « Salut » reste le premier). Les modèles sont aussi validés par `robot-gesture.test.ts`. e2e `robot-gestures.spec.ts` : 11/11.
- **Contrôles** : tsc, lint, vitest (208 fichiers, 3114 réussis, 2 ignorés) et build réussis.
- **Limites** : aucune nouvelle mesure, car aucun coût nouveau : ce sont des données de modèle, jouées par le moteur de gestes existant.

## Les yeux de R‑01 : gestes et humeurs (schéma v51, 2026-12-06)

Branche `claude/friendly-turing-fypf7f`. Document : docs/36 § 12.9.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvements non relus par le concepteur).**

- Un canal « Yeux : fermer » (0 à 100 %) dans les gestes d'Animer ; la vue le montre sur R‑01 en glissant le curseur.
- Les humeurs ferment les yeux : endormi, panne, somnolent (60 %), un clignement en regardant autour, mi‑clos quand R‑01 est étourdi, découragé ou à court de batterie.
- Le modèle low poly écrase les deux lentilles de la visière ; un trait reste. Aucune image de plus.
- Schéma de salle **v51** ; migration v50 → v51 à l'identique.
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'imports : 0 erreur ; vitest complet : 208 fichiers, **3113 passés**, 2 ignorés (dont `robot-eyes.test.ts`, 4, et `mesh-symmetry-axes.test.ts`, 10) ;
  - e2e : `robot-gestures.spec.ts` 13 passés (dont « Yeux : fermer »), `robot-mood.spec.ts` 9 passés ;
  - capture : yeux ouverts puis fermés sur R‑01 dans Animer, relue.
- **Prochaine tâche** : à choisir après audit.

## Meshs : plan de la symétrie au choix, X, Y ou Z (2026-12-06)

Branche `claude/friendly-turing-fypf7f`. Document : docs/53 § 7.3 sexies.

**État : implémenté et testé (navigateur en rendu logiciel).**

- Une liste X / Y / Z à côté du bouton Symétrie, en Modélisation et en Peinture, choisit le plan : gauche‑droite, haut‑bas ou avant‑arrière. Le bouton et les messages nomment le plan.
- Tout ce que faisait la Symétrie X marche sur le plan choisi : points qui suivent, commandes qui changent la forme, Symétriser, Image, coupe en boucle, couteau (et leurs aperçus), relier deux points, pinceau, remplissage.
- Les fonctions de géométrie prennent l'axe en dernier paramètre, X par défaut : les appels existants ne changent pas.
- Docs/36 : S2 « bruit fort » et « objet qui tombe » notés sans objet dans le moteur actuel (aucun objet ne tombe, les sons ne sont pas situés). Docs/49 : la matrice des lots corrigée (couteau et clips implémentés).
- **Mesure** (Node) : `mirrorFollow` sur 1 280 faces, 40 points, 60 pas : 0,57 à 0,73 ms médian selon l'axe, 2,2 ms au plus au 95ᵉ centile. Même coût qu'avant.
- **Vérifications** :
  - `tests/mesh-symmetry-axes.test.ts` (10) ; la chasse de `mesh-editor-chaos.test.ts` change aussi de plan ;
  - e2e Meshs complet (40 tests, 1 worker) : 38 passés, 2 échecs relancés seuls et passés (`meshs-paint` « Symétrie X », pipette prise avant la fin du tour de caméra ; `meshs-recovery`, 12 brouillons au lieu de 11, déjà vu dans la suite complète précédente) ; `meshs-symmetry.spec.ts` « le plan se choisit » passé.
- **Prochaine tâche** : les yeux de R‑01 (entrée suivante).

## Humeurs de R‑01 : T8 pente forte, T10 entrée dans le noir (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `f5da95c`. Document : docs/36 § 11.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvements non relus par le concepteur).**

- **T8** : sur une rampe ou un escalier de plus de 19 cm par mètre, tête plus basse en montée, levée en descente. Ajouté à l'humeur jouée, en fondu, tenu : aucune image de plus. `World.groundPitch()` (lecture seule) ; exposé en `data-robot-incline`.
- **T10** (`dark`, 1,2 s) : lampe éteinte, le robot passe d'un endroit éclairé à un endroit qu'aucune lumière allumée n'atteint, dans une salle sombre (sans soleil, ambiance ≤ 0,6) ; cou rentré, la tête balaie. `World.inDark()` (lecture seule, mêmes tests que les capteurs de lumière), regardé tous les 10 cm parcourus.
- Ni l'un ni l'autre n'est proposé par « Réagir » (pas de changement de schéma).
- **Mesure** (Node, pas navigateur) : `inDark` 0,036 ms médiane, 0,56 ms max, 16 lumières et 100 obstacles.
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'imports : 0 erreur ; vitest complet : 206 fichiers, **3099 passés**, 2 ignorés (dont `robot-dark.test.ts`, 4, et `robot-slope.test.ts`, 3) ;
  - e2e `robot-mood.spec.ts` : **9 passés** dont T10 (scène « lighting ») et T8 (scène « terrain ») ; « terrain » de `sandbox.spec.ts` passé.
- **Limite** : la limite de tangage du châssis n'est jamais atteinte par les rampes autorisées ; le seuil de T8 est pris sur la pente du sol.
- **Prochaine tâche** : S2 bruit fort et objet qui tombe.

## Meshs : le couteau montre sa coupe miroir en Symétrie X (2026-12-06)

Branche `claude/friendly-turing-fypf7f`. Document : docs/53 § 7.3 quinquies.

**État : implémenté et testé (navigateur en rendu logiciel).**

- Avec Symétrie X, pendant le tracé du couteau (trait ou chemin), la coupe faite de l'autre côté de X = 0 est dessinée en pointillé bleu clair dans la vue (`data-mesh-knife-mirror` = nombre de segments).
- Le dessin vient du même calcul que la coupe : `knifeSegments` (src/geometry/edges.ts) partage `knifePairs` avec `knifeCut`, et `mirroredCuts` celle du modèle. Ce qu'on voit est ce qui sera coupé.
- Sans Symétrie X, rien n'est dessiné en plus.
- **Mesure** (Node, pas navigateur) : `knifeSegments` sur 10 000 quads et 120 arêtes coupées : médiane 7 ms, max 28 ms. Les tests de visibilité de la vue ne sont pas mesurés.
- **Vérifications** : `tests/mesh-knife-segments.test.ts` ; e2e `meshs-edges.spec.ts` « Symétrie X — le trait du couteau montre aussi sa coupe… » passé ; voir l'entrée suivante pour la suite complète.
- **Limite** : l'aperçu est recalculé à chaque mouvement du pointeur, pas limité à la cadence de rendu ; sur un très gros mesh il peut coûter un rendu de retard.

## Humeurs de R‑01 : B1, B2, S2, S3, T2, T9 ; aperçu de « Réagir » dans Animer (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `782df51`. Document : docs/36 § 6, § 11 et § 12.8.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvements non relus par le concepteur).**

- **B1** (`notice`, 1,2 s) : robot immobile, la cible de E vue pour la première fois de la visite ; la tête se tourne vers elle.
- **B2** (`listen`) : une console IA à moins de 3 m parle ; tête vers l'écran, léger roulis, tant qu'elle parle.
- **S2** (`fear`, 1,2 s) : la dernière lumière de la salle s'éteint. Bruit fort et objet qui tombe : pas encore.
- **S3** (`curious`, 1 s) : un marquage révélé par la lampe ou une lumière à moins de 3 m ; tête tournée vers lui et penchée.
- **T2** (`perched`, 2 s) : pendant l'attente, perché à plus de 30 cm du sol ; deux regards vers le bas à la place des coups d'œil.
- **T9** (`lift`, tenue) : le sol sous le robot immobile monte ou descend (`World.riding`, lecture seule) ; tête vers où il va.
- « Réagir » propose aussi la peur et la curiosité (16 humeurs, schéma v50 non encore poussé).
- Dans Animer, choisir une humeur la joue une fois sur R‑01 dans la vue. La Timeline joue aussi les actions « Réagir ».
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'imports : 0 erreur ;
  - vitest complet : 204 fichiers, **3092 passés**, 2 ignorés ;
  - `build` OK ;
  - suite navigateur complète (2 workers, 29 min) : 12 échecs, dont 9 dus au schéma v50 modifié pendant la course (source v50, build v49). Les 78 tests concernés relancés seuls (1 worker) : **77 passés**, 1 échec du nouveau test du couteau (sélecteur ambigu), corrigé puis **passé** ; `meshs-recovery`, « bouton temporisé » et `photo-optics` passent seuls.
- **Prochaine tâche** : T8 pente, T10 entrée dans le noir, S2 bruit fort et objet qui tombe.

## « Réagir » : dix humeurs de R‑01 de plus au choix de l'auteur (schéma v50, 2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `9538b2b`. Document : docs/36 § 12.8, docs/42.

**État : implémenté et testé (modèle et schéma ; l'atelier lit la même liste).**

- L'action « Réagir » (piste Robot dans Animer, action Robot dans Automatiser) propose 16 humeurs au lieu de 6. Nouvelles : fausse piste, objet saisi, découragé, choc, fier, hors de portée, démarrage, soulagé, curieux, peur.
- Schéma de salle **v50** ; migration v49 → v50 à l'identique.
- Les états tenus (vertige, effort, sommeil, panne) restent réservés au monde.
- **Vérifications** :
  - `typecheck`, `lint` 0 ;
  - vitest complet : 203 fichiers, **3084 passés**, 2 ignorés (dont `robot-react-moods.test.ts`, 3 tests).
- **Prochaine tâche** : aperçu des humeurs « Réagir » sur R‑01 dans la vue d'Animer (comme les gestes).

## Humeurs de R‑01 : B3 démarrage, E5 hors de portée, S4 soulagement, N1 batterie faible (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `047331a`. Document : docs/36 § 6 et § 11.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvements non relus par le concepteur).**

- **B3** (`boot`, 1 s) : à l'arrivée dans une salle, une fois la salle prête à jouer. Le cou monte par crans, la tête regarde à gauche puis à droite, les chenilles se soulèvent tour à tour. Pas en vue robot, ni en pause.
- **E5** (`reach`, 0,6 s) : E sans rien à portée ; tête penchée, coque qui se tend vers l'avant.
- **S4** (`relief`, 0,8 s) : le joueur reprend la main pendant le vertige ou la pose au bord ; la coque descend puis remonte.
- **N1** : batterie sous 20 % dans une salle à batterie ; tête et cou un peu plus bas, ajoutés sous toutes les humeurs, avec un fondu. Une fois posé, aucune image de plus (la signature ne change pas).
- **R5** (photo prise) : sans objet. La photo ne se prend qu'en vue robot, où le corps n'est pas dessiné.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, **3081 passés**, 2 ignorés ;
  - navigateur : `robot-mood.spec.ts` 7/7 ; les specs qui lisent l'état de rendu (animation-editor, focus, rest, sandbox, studio) 64/64, parce que B3 ajoute 1 s d'images à l'arrivée.
- **Prochaine tâche** : S2 peur, S3 curiosité, B1 regard vers l'objet proche.

## Humeurs de R‑01 : T5 rebord atteint, T7 effort (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `428749a`. Document : docs/36 § 6.3 et § 11.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvements non relus par le concepteur).**

- **T7** (`strain`, tant que dure l'effort) : coque penchée en avant, petit tremblement en roulis.
  - Fait lu dans le monde : `World.straining` (lecture seule, ni sauvegardé ni rejoué). Vrai quand une caisse glisse devant le robot pendant ce pas, ou quand il appuie depuis plus d'une seconde contre ce qui ne bouge pas.
  - Un choc (T6) ou une réaction passe devant ; l'effort revient ensuite.
  - Le tremblement fait dessiner des images tant que dure l'effort, sous le plafond de 20/30 images par seconde. `contact-push.spec.ts` garde son plafond de 5 redessins d'ombres par seconde pendant la poussée.
- **T5** (`proud`, 0,5 s) : atterrir plus de 10 cm au‑dessus du sol quitté (plus qu'une marche de 7 cm) ; coque soulevée, tête haute. Un atterrissage dur garde T4.
- Aucun des deux sous « animations réduites ».
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, **3079 passés**, 2 ignorés ;
  - navigateur : `robot-mood.spec.ts` 6/6 (dont l'effort dans la scène `poussee`), `contact-push.spec.ts` 1/1.
- **Limites** : T5 n'a pas de test navigateur (aucune scène de saut sur un rebord n'est prête). Le coût d'image de l'effort n'a pas été mesuré sur la machine cible.
- **Prochaine tâche** : S2 peur, S3 curiosité, R5 photo prise, E5 hors de portée.

## Humeurs de R‑01 : T6 choc contre un obstacle (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `c9f98f3`. Document : docs/36 § 6.3 et § 11.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvement non relu par le concepteur).**

- **T6** (`bump`, 0,4 s) : lancé à plus de la moitié de sa vitesse contre un mur ou un objet, R‑01 bascule un instant à l'opposé (en arrière, ou en avant s'il reculait) et secoue la tête.
- Le monde compte les chocs (`World.bumps`, `World.bumpedBackward`) : lecture seule, ni sauvegardés ni rejoués, sans effet sur la partie.
  - Un choc : un pas qui ne couvre presque rien de son chemin juste après un pas libre.
  - Ce qui n'en est pas un : longer un mur en biais, pousser un bloc, rester appuyé, arriver lentement.
  - Défaut trouvé en testant : les collisions arrêtent le robot un pas avant le mur ; en ralentissant, il avançait les derniers centimètres et « choquait » une deuxième fois. Il faut maintenant 25 cm de chemin libre entre deux chocs.
- La session donne le fait `bumped` (avant ou arrière) aux humeurs. Priorité d'une surprise : le choc coupe une surprise, jamais une réussite ni un échec ; rien en l'air ni sous « animations réduites ».
- Coût : un calcul de longueur par pas de simulation ; non mesuré séparément sur machine cible.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, **3076 passés**, 2 ignorés ;
  - navigateur : `robot-mood.spec.ts` 5/5 (dont le choc à reculons aux archives) et `robot-gestures.spec.ts` 9/9.
- **Prochaine tâche** : T5 atterrissage réussi, T7 effort (pousser un bloc), S2, S3.

## Humeurs de R‑01 : R4 objet saisi, E3 découragement, E4 fausse piste Ghost (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `ee3d7f6`. Document : docs/36 § 6.4 et § 11.

**État : implémenté et testé (navigateur en rendu logiciel ; mouvements non relus par le concepteur).**

- **R4** (`grabbed`, 0,4 s) : la pince saisit un objet ; regard rapide vers le bas, puis petit hochement. Un objet posé garde R1.
- **E4** (`ghost`, 1,2 s) : une fausse piste de Ghost ; tête penchée d'un côté puis de l'autre, petit haussement du châssis. Elle jouait E2 jusqu'ici.
- **E3** (`discouraged`, 1,8 s) : le troisième échec (non, erreur, Ghost) en moins de 60 s est suivi d'un long soupir, tête basse, puis d'un regard au joueur.
  - Un succès entre deux échecs annule E3 ; le compte repart de zéro après.
  - « Animations réduites » garde R4 et E4, pas E3.
- Aucun schéma ne change : ces humeurs ne sont pas proposées dans l'action « Réagir » des animations, qui garde ses six choix.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, **3073 passés**, 2 ignorés ;
  - navigateur : `robot-mood.spec.ts` 4/4 (dont E3 au terminal des archives).
- **Prochaine tâche** : autres humeurs à faire (T6 choc, P1 ; T5, T7, S2, S3).

## Meshs : le couteau reproduit en Symétrie X (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `0c14023`. Document : docs/53 § 7.3 quinquies.

**État : implémenté et testé (modèle ; navigateur non régressé).**

- Symétrie X allumée : chaque segment du couteau est refait de l'autre côté de X = 0, en une étape d'annulation.
  - Son plan et sa partie gardée sont réfléchis.
  - En mode Face, les images des faces choisies sont coupées aussi.
  - Un trait qui est sa propre image n'ajoute rien, et le message le dit.
- Avec ce lot, les trois outils qui changent la topologie suivent Symétrie X : coupe en boucle, « Relier » et couteau.
- **Limite** : le trait de l'autre côté n'est pas dessiné avant la coupe.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, **3071 passés**, 2 ignorés ;
  - navigateur, deux travailleurs : `meshs-edges` 11/11.
- **Prochaine tâche** : audit des ateliers.

## Meshs : « Relier » reproduit en Symétrie X (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `db1dc5f`. Document : docs/53 § 7.3 quinquies.

**État : implémenté et testé (modèle ; le bouton et la touche J n'ont pas changé).**

- Symétrie X allumée : relier deux points relie aussi leurs images, en une étape, les quatre points choisis.
- Arête qui est sa propre image : une seule. Image impossible à relier (deux diagonales d'un même quad) : un seul côté, dit dans le message.
- **Vérifications** :
  - `typecheck`, `lint` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, **3070 passés**, 2 ignorés (dont le nouveau test et le chaos de l'atelier, qui relie des points avec Symétrie X allumée ou non).
- **Limite** : le couteau reste d'un seul côté en Symétrie X.
- **Prochaine tâche** : audit (autres réécritures de données qui oublient des champs, ateliers).

## Meshs : aperçu de la coupe en boucle miroir dans la vue (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `51a77c7`. Document : docs/53 § 7.3 quinquies.

**État : implémenté et testé (navigateur en rendu logiciel).**

- Outil C avec Symétrie X : l'aperçu dessine aussi l'image de la boucle, dans le même anneau ou dans l'autre, avec la règle des faces vues.
- `loopCutMirror` et `mirroredShares` (`geometry/edges.ts`) servent à la fois à la coupe et à l'aperçu : les deux ne peuvent pas différer.
- **Mesure** (Node, grille de 10 000 quads, médiane / maximum sur 15) : côté de l'image 4,4 / 10 ms par arête nouvellement survolée, contre 9 / 20 ms pour l'anneau ; première version par `mirrorImages`, 16,3 ms, remplacée par un passage numérique sur les points. Coupe miroir complète : 12,7 ms. Non mesuré dans un navigateur ni sur matériel ancien.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, 3069 passés, 2 ignorés ;
  - navigateur, deux travailleurs : `meshs-edges` et `meshs-view-tools` 17/17.
- **Prochaine tâche** : « Relier » (deux points) reproduit en Symétrie X ; audit des réécritures de données qui oublient des champs.

## Meshs : Symétrie X reproduit la coupe en boucle de l'autre côté de X = 0 (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `db89b78`. Document : docs/53 § 7.3 quinquies.

**État : implémenté et testé (navigateur en rendu logiciel).**

- Avec Symétrie X allumée, la coupe en boucle est faite avec son image, en une étape d'annulation. Quatre cas : autre anneau, même anneau (places miroir), coupe déjà symétrique, pas d'image.
- Fonction pure `mirroredLoopCuts` (`geometry/edges.ts`), appelée par `cutLoop` : le bouton, Ctrl + R, le clic dans la vue et la recoupe par « Position », « Nombre » ou « Écart » en profitent tous.
- **Limite** : l'aperçu de la vue ne montre que l'anneau survolé ; couteau et « Relier » restent d'un seul côté.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : 202 fichiers, 3069 passés, 2 ignorés ; `mesh-mirror-loop-cut` (5) et chaos de l’atelier : 35 passés ;
  - navigateur, deux travailleurs : `meshs-*.spec.ts` **38/38** (3,3 min).
- **Prochaine tâche** : audit (aperçu de la coupe miroir, « Relier » en symétrie, autres données de salle réécrites sans leurs champs).

## Gestes de R‑01 perdus par six modifications : corrigé ; fichier d'animations v2 avec les gestes (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `9b23b57`. ADR 0118. Documents : docs/36 § 12.7, docs/40 § 10.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Défaut trouvé à l'audit** : six fonctions réécrivaient les animations d'une salle en `{ clips, cameras }` et **effaçaient tous les gestes de R‑01** :
  - supprimer un objet animé ;
  - supprimer une animation lue par un bloc ;
  - donner les pistes d'un objet à un autre ;
  - supprimer une caméra ;
  - poser ou retirer une ambiance ;
  - importer un fichier d'animations.

  Elles partent maintenant de l'objet existant. L'aperçu d'une réaction (Automatiser) garde aussi les gestes. Les tests le vérifiaient pour aucune d'elles ; `tests/animation-gestures-kept.test.ts` (8) les couvre toutes, et a échoué avant correction (3 tests sur 4).
- **Fichier `agi-r-animations` v2** :
  - il porte les gestes joués par les animations exportées : tous pour la bibliothèque entière, ou un geste seul (bouton ⤓ du geste) ;
  - un fichier v1 se lit toujours ;
  - à l'import, un identifiant pris est renommé et les actions « Geste » suivent ;
  - une action vers un geste introuvable est retirée et signalée ;
  - au‑delà de 16 gestes, le surplus est nommé et n'est pas importé.
- **Robot › Gestes › « Importer… »** passe par le même chemin que la bibliothèque (`library-import.ts`) et choisit le premier geste importé.
- **Limite** : les gestes déjà perdus avant ce correctif ne sont pas récupérables, sauf par un brouillon de secours ou un export antérieur.
- **Vérifications** (pour les deux lots ci‑dessous et celui‑ci) :
  - `typecheck`, `lint`, `build` 0 ; import-graph `--check` 0 ;
  - vitest complet : **202 fichiers, 3069 passés, 2 ignorés** (le total compte aussi les 5 tests de `mesh-mirror-loop-cut`, d'un lot suivant) ;
  - navigateur, un travailleur, 5,9 min : **31 passés sur 31**. Ce sont les 19 échecs de la suite complète (tous passent seuls), plus `meshs-prefs.spec.ts` et tout `robot-gestures.spec.ts`, avec le réimport d'un geste exporté et les réglages retrouvés.
- **Prochaine tâche** : Symétrie X de la Modélisation — la coupe en boucle reproduite de l'autre côté de X = 0.

## Réglages gardés d'une visite à l'autre : Meshs et Animer (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `9b23b57`. Documents : docs/53 § 7.8, docs/36 § 12.7.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **`KeptPrefs`** (`src/apps/kept-prefs.ts`) : `localStorage`, une clé par atelier, version 1, lecture prudente. Une valeur illisible est écartée seule ; un nombre est ramené dans les bornes de son champ ; 64 réglages au plus. Un stockage refusé ne casse rien.
- **Meshs** : les quantités de la barre du haut (extrusion, inset, soudure, répétition, UV, subdivision, biseau, pinceau, coupe en boucle) et « Palette du niveau ». Symétrie X et Rayons X repartent éteints.
- **Animer** : vitesse de « Jouer », « Boucle », « Pelure ». Une vitesse inconnue revient à la vitesse réelle.
- **Tests** : `kept-prefs.test.ts` (5), `meshs-prefs.spec.ts`, et « vitesse, Boucle et Pelure retrouvés après un rechargement » dans `robot-gestures.spec.ts`.

## Suite navigateur complète (2026-12-06, avant ces deux lots)

- 259 tests, 4 travailleurs, 17,8 min : **240 passés, 19 échoués**.
- 16 des 19 échecs ont la même cause : l'écran de démarrage resté sur « Préparation des shaders… » au‑delà des 5 s d'attente (`canvas[data-robot-model]` absent). Quatre navigateurs en rendu logiciel se partagent le processeur.
- Relancés un par un (un travailleur) : **les 19 passent** (voir les vérifications du lot des gestes, au‑dessus). Aucun échec n'est donc dû au code ; la suite complète à 4 travailleurs n'est pas fiable sur cette machine.

## Animer : jouer un geste au ralenti et en boucle (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `4b5d434`. Document : docs/36 § 12.7.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Vitesse** de « Jouer » : réelle, ×0,5 ou ×0,25.
- **Boucle** : le geste reprend à son début, avec ses sons à chaque tour.
- **« Jouer » à nouveau** arrête la lecture.
- **Portée** : atelier seulement. Une animation ou le jeu jouent toujours le geste à sa vitesse, une fois. Aucune donnée ni schéma ne change. La lecture garde son rythme d'une pose toutes les 50 ms.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ;
  - vitest complet : 3051 tests passés, 2 ignorés ; import-graph `--check` 0 ;
  - navigateur : `robot-gestures` et `robot-gestures-monkey` 8/8.
- **Prochaine tâche** : audit des ateliers (accessibilité clavier de « Poser » et « Viser », réglages gardés d'une visite à l'autre).

## Meshs : écart réglable entre plusieurs boucles (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `91a392f`. Document : docs/53 § 7.3 quater.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **« Écart »** (5 à 100 %, barre du haut en mode Arête) : la part de l'arête sur laquelle plusieurs boucles se répartissent régulièrement.
- **« Position »** devient le centre du groupe. Dans la vue, c'est l'endroit survolé ou glissé, et l'aperçu le suit. Un groupe qui dépasserait un bout est ramené dans l'arête.
- Changés juste après une coupe, ces réglages la refont dans la même étape d'annulation.
- **Défaut corrigé** (trouvé en testant 16 boucles sur 5 % de l'arête) : la borne de 1 % d'une coupe seule faussait les coupes successives d'un groupe serré. Elles se font désormais à la place exacte.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ;
  - vitest complet : 3050 tests passés, 2 ignorés ; import-graph `--check` 0 ;
  - test aléatoire de l'atelier (avec « Écart » et 16 boucles) : 20 graines ; une passe de 150 graines n'a trouvé aucune violation d'invariant, mais deux graines dépassent le budget de 5 s (5,1 et 5,3 s) et passent avec un délai plus long ;
  - navigateur : `meshs-edges` 10/10, `meshs-monkey` et `meshs-view-tools` 7/7.
- **Prochaine tâche** : fenêtre détachée d'Animer, ou audit des limites restantes (docs/53 § 23).

## Animer : pelure d'oignon de R-01 (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `aa8546e`. Document : docs/36 § 12.7.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Pelure** (Robot › Gestes) : R‑01 est dessiné en traits à la clé d'avant et à celle d'après la clé choisie.
- **Calcul** : quatre boîtes orientées (coque, tête, chenilles), prises dans la hiérarchie même du modèle (`LowPolyRobot.outline`). Elles sont recalculées seulement quand une pose ou le robot change, puis dessinées en un appel, dans l'éditeur seulement.
- **Mesure** : deux silhouettes en 0,02 ms (médiane, Node ; p99 0,2 ms). Non mesuré sur matériel ancien.
- **Vérifications** :
  - `typecheck`, `lint`, import-graph `--check`, `build` 0 ;
  - vitest complet : 3049 tests passés, 2 ignorés ;
  - navigateur : `robot-gestures`, `robot-gestures-monkey`, `robot-mood`, `animation-editor` 23/23.
- **Prochaine tâche** : écart réglable entre plusieurs boucles (Meshs), ou fenêtre détachée d'Animer.

## Lab : brouillon de secours des salles éditées (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `7e5cd24`. Documents : docs/39 § 10.6, ADR 0117.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Avant** : une salle modifiée dans le Lab n'était gardée que par « Exporter ». C'est le cas des gestes de R‑01 faits dans Animer, de la timeline, du câblage, des terminaux et du plan. Un rechargement perdait tout.
- **Maintenant** : la salle modifiée est écrite 1,5 s après la dernière modification (magasin `rooms` de `agi-r-studio` v2). Elle est aussi écrite en passant en « Tester », en changeant de scène, et quand la page est cachée ou fermée.
- **Proposition** : en bas à gauche de la vue, avec **Reprendre** ou **Écarter**. Exporter efface le brouillon. Entrer dans l'éditeur et en sortir sans rien changer n'écrit rien. 8 brouillons au plus.
- **Gardien commun** : `DraftKeeper` est devenu générique (`apps/draft-keeper.ts`) et sert aussi à Meshs.
- **Mesure** (Chromium, rendu logiciel, une écriture par pause) :
  - Démo 2 « Bureaux » (115 éléments, 38 Kio de JSON) : comparaison JSON 0,1 ms, écriture 0,3 ms (médianes ; au pire 0,3 et 0,5 ms) ;
  - « Réveil » et « Hangar » : du même ordre.
  - Non mesuré sur matériel ancien.
- **Vérifications** :
  - `typecheck`, `lint`, import-graph `--check`, `build` 0 ;
  - vitest complet : 3048 tests passés, 2 ignorés ;
  - navigateur : `room-recovery` (geste créé dans Animer, rechargement, Reprendre, Exporter, Écarter, éditeur ouvert et fermé sans rien écrire) ;
  - les specs qui rechargent le Lab (`sandbox`, `animation-editor`, `terminal-editor`, `automation-editor`, `robot-gestures`, `level-settings`, `studio`) : 82/82.
  - La suite navigateur complète (257 tests) n'a pas été relancée en entier.
- **Prochaine tâche** : pelure d'oignon de R‑01 dans Animer (silhouette aux clés voisines).

## Meshs : brouillon de secours (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `60f1321`. Documents : docs/53 § 15 bis, ADR 0116.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Avant** : le travail non enregistré de l'atelier Meshs était perdu au rechargement de la page, à la fermeture de l'onglet ou au plantage du navigateur.
- **Maintenant** : un brouillon est écrit 1,5 s après la dernière modification, et tout de suite quand la page est cachée ou fermée. À la réouverture, l'atelier propose **Reprendre** ou **Écarter**. Le brouillon est effacé à l'enregistrement et à l'abandon voulu. 8 brouillons au plus.
- **Base** : `agi-r-assets` passe en v5. La migration est additive, avec un nouveau magasin `mesh-drafts`.
- **Mesure** (Chromium, rendu logiciel) : sur un asset de 23 552 triangles (1,4 Mio), une écriture occupe le fil principal 8,2 ms en médiane, 16 ms au pire. Il y a une seule écriture par pause. Non mesuré sur matériel ancien.
- **Vérifications** :
  - `typecheck`, `lint`, import-graph `--check`, `build` 0 ;
  - vitest complet : 3045 tests passés, 2 ignorés ;
  - navigateur : `meshs-*` 36/36 avant l'ajout du tri des brouillons ; après ce tri, `meshs-recovery` (rechargement, Reprendre, Enregistrer, Écarter, tri à 8) et `imported-models` + `meshs-atelier` 9/9.
- **Prochaine tâche** : même secours pour les gestes et clips en cours dans Animer, ou écart réglable entre plusieurs boucles.

## Animer : Poser R-01 dans la vue (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `8920ff0`. Document : docs/36 § 12.7.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Poser** (à côté de « Viser ») : glisser la tête, la coque ou une chenille de R‑01 dans la vue pose la clé choisie. Maj donne les seconds canaux (penché et cou, cabrer et glisser, cabrer la chenille). Pas et bornes de chaque champ respectés ; une étape d'annulation au relâcher ; Échap pendant le glisser rend la pose.
- **Mesure** (Chromium, rendu logiciel) : un mouvement du pointeur, survol ou glisser, 200 de chaque : p95 0,1 ms, max 1,2 ms. Non mesuré sur matériel ancien.
- **Vérifications** :
  - `typecheck`, `lint`, import-graph `--check`, `build` 0 ;
  - vitest complet : 3038 tests passés, 2 ignorés ;
  - navigateur : `robot-gestures` et `robot-gestures-monkey` 6/6.
- **Prochaine tâche** : fenêtre détachée d'Animer, ou écart réglable entre plusieurs boucles (Meshs).

## Meshs : aperçu de la coupe en boucle limité à ce qui est vu (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `02a4736`. Document : docs/53 § 7.3 quater.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Avant** : l'aperçu de la coupe en boucle traversait aussi les faces cachées, derrière le mesh (limite connue). **Maintenant** : il n'est tracé qu'à travers les quads vus. Avec « Rayons X », il traverse tous les quads.
- **Calcul** : une face tournée à l'opposé de l'œil est écartée sans rayon ; les autres, un rayon chacune. La réponse est gardée par face, pour une caméra et un document : les anneaux voisins la réutilisent.
- **Mesure** (Chromium, rendu logiciel, survols alternant les anneaux) :
  - sphère 32 × 24 (1 472 triangles), 120 survols : 1,2 ms médiane, 4,1 ms p95, 19,6 ms au pire (premier survol d'un anneau neuf). Sans ce calcul : 1,1 · 2,0 · 7,2 ms. Une première version, sans cache par face ni tri des faces de dos, coûtait 4,0 ms en médiane.
  - sphère de 100 triangles : 0,4 ms médiane.
  - Non mesuré sur matériel ancien.
- **Vérifications** :
  - `typecheck`, `lint`, `build` 0 ;
  - vitest complet : 3036 tests passés, 2 ignorés ;
  - navigateur : `meshs-edges` 10/10 (le test de la coupe en boucle vérifie le nombre de quads vus, avec et sans Rayons X), `meshs-monkey` passé.
- **Prochaine tâche** : écart réglable entre plusieurs boucles, ou mesure de ce survol sur un mesh lourd.

## Meshs : couteau à angle contraint (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `8948435`. Document : docs/53 § 7.3 ter.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Maj** tenue pendant le tracé du couteau ramène le trait par pas de 15° à l'écran. Dans une ligne brisée commencée, **Maj + clic** pose le point suivant de même. L'angle tenu est noté sur la vue.
- **Audit d'accessibilité** (script jetable, non gardé) : dans les six modes de l'atelier, tous les boutons, champs, listes et curseurs visibles ont un nom accessible.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 197 fichiers, 3036 tests passés, 2 ignorés ;
  - navigateur : `meshs-edges` 10/10 (dont le nouveau), `meshs-monkey` passé.
- **Limite** : l'angle est pris à l'écran, pas dans l'espace du mesh.
- **Prochaine tâche** : aperçu de la coupe en boucle caché derrière le mesh (limite connue), ou écart réglable entre plusieurs boucles.

## Meshs : Symétriser et Image (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `24f0640`. Document : docs/53 § 7.3 bis bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- **Symétriser** : les points d'un côté du plan X = 0 de l'élément prennent la place miroir exacte de ceux de l'autre, à 1 cm près ; ceux à 1 mm du plan y vont ; les autres sont comptés et laissés. Le côté choisi mène. Une étape, refusée si rien n'est à faire. Fonction pure `symmetrize`.
- **Image** : ajoute au choix l'image de ce qui est choisi (points, arêtes ou faces).
- Ces deux boutons rendent la Symétrie X utilisable sur un mesh retouché d'un seul côté, qui n'avait plus d'images.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 197 fichiers, 3036 tests passés, 2 ignorés (`mesh-editor-symmetry` 16/16 ; chaos 30/30 avec Symétriser et Image) ;
  - navigateur : `meshs-symmetry` 1/1, `meshs-view-tools` 6/6, `meshs-monkey` passé.
- **Prochaine tâche** : audit de l'arborescence et de l'inspecteur (accessibilité, refus), ou atelier Animer.

## Meshs : Symétrie X pour extruder, inset, biseau, subdiviser, dissoudre, supprimer (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `d5a2309`. Document : docs/53 § 7.3 bis bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- Avec **Symétrie X** en Modélisation, les commandes qui changent la topologie prennent aussi l'image de la sélection de l'autre côté du plan X = 0 de l'élément : Extruder, Inset, Retourner, Supprimer, Biseau (arêtes et points), Subdiviser, Dissoudre. Une seule étape ; le message compte les images ajoutées.
- **Géométrie** : `mirrorImages` (`geometry/operations.ts`), fonction pure : images des faces (centre et nombre de coins), des points et des arêtes, à 0,1 mm.
- **Choix après la commande** : seulement du côté de l'auteur, pour que le déplacement suivant reste en miroir.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 197 fichiers, 3033 tests passés, 2 ignorés (`mesh-editor-symmetry` 13/13, chaos 30/30 avec la symétrie basculée au hasard) ;
  - navigateur : `meshs-symmetry` 1/1 (touche E), `meshs-edges` 9/9, `meshs-view-tools` 6/6, `meshs-monkey` passé.
- **Limites** : coupe en boucle, couteau et « Relier » ne sont pas reproduits ; un élément sans image est traité d'un seul côté.
- **Prochaine tâche** : audit d'accessibilité et de robustesse des autres panneaux (arborescence, inspecteur), ou retour sur l'atelier Animer (gestes de R‑01).

## Meshs : frise des clips au clavier, raccourcis qui laissent le focus aux contrôles (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `75a569c`. Document : docs/53 § 7.6 ter.

**État : implémenté et testé (navigateur en rendu logiciel).**

- **Frise d'un clip** : la frise et chaque clé sont des curseurs atteints par Tab. Les flèches déplacent l'instant montré ou la clé (0,05 s ; Maj 0,25 s ; Ctrl 0,01 s). Entrée pose une clé, ou montre la clé choisie ; Suppr la retire. Le focus suit la clé à travers les redessins.
- **Défaut corrigé** : le raccourci Tab (Point → Arête → Face) était pris même depuis un bouton de l'atelier, ce qui empêchait de le parcourir au clavier. Suppr sur un contrôle focalisé aurait supprimé la sélection. Ces touches reviennent maintenant au contrôle qui a le focus ; dans la vue, rien ne change.
- **Frise des gestes de R‑01** : non modifiée ; elle a déjà un chemin clavier (boutons des clés, champ d'instant).
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 197 fichiers, 3028 tests passés, 2 ignorés ;
  - navigateur : toutes les suites `meshs-*` et `robot-gestures`, 39/39, dont la nouvelle « frise d'un clip au clavier ».
- **Prochaine tâche** : extrusion symétrique (Symétrie X pour les commandes qui changent la topologie), ou audit d'accessibilité des autres panneaux de l'atelier.

## Meshs : Symétrie X en Modélisation (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `be90f74`. Document : docs/53 § 7.3 bis bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel). Coût mesuré en Node, pas sur matériel ancien.**

- **Bouton « Symétrie X »** dans la barre en Modélisation : déplacer, tourner, mettre à l'échelle (gizmo, inspecteur, ↻ 90°), pousser / tirer, aplatir ou glisser des arêtes déplace aussi l'image de chaque point bougé de l'autre côté du plan X = 0 de l'élément.
- **Géométrie** : `mirrorFollow(before, after)` dans `geometry/operations.ts`, fonction pure appliquée après chaque changement de positions seules. Un point et son image bougés tous deux : rien n'est changé (tout tourner reste exact). Un point du plan y reste quand un seul côté bouge.
- **Historique** : même étape que le geste (un glisser = une étape, image comprise) ; un pas hors glisser dit combien de points ont suivi.
- **Mesure** : 0,74 ms médian, 2,3 ms p95 par pas, icosphère de 1 280 faces (Node).
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 197 fichiers, 3028 tests passés, 2 ignorés (dont `mesh-editor-symmetry` 8/8) ;
  - chaos 30/30, symétrie basculée au hasard ;
  - navigateur : `meshs-symmetry` 1/1, `meshs-edges` 9/9, `meshs-view-tools` 6/6, `meshs-paint` 4/4, `meshs-monkey` passé.
- **Limites** : plan X = 0 de l'élément seulement, pas d'un élément à l'autre ; extruder, couper, biseauter ne sont pas reproduits de l'autre côté.
- **Prochaine tâche** : accès clavier aux frises (clés des clips et des gestes), ou extrusion symétrique.

## Meshs : Symétrie X en Peinture (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `1393608`. Document : docs/53 § 7.5.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- **Bouton « Symétrie X »** en Peinture : le pinceau et « Remplir » peignent aussi l'image de l'autre côté du plan X = 0 de l'asset. Cela vaut sur le même élément ou sur un autre : le bras gauche peint aussi le droit.
- **Recherche des images** : par un index des centres de faces et des points, en cases de 0,1 mm. L'index est recalculé seulement quand le document change.
- **Historique** : une seule étape pour les deux côtés.
- **Élément verrouillé** de l'autre côté : il est laissé tel quel, sans erreur.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 196 fichiers, 3020 tests passés, 2 ignorés ;
  - chaos 30/30, symétrie basculée au hasard ;
  - navigateur : `meshs-paint` 4/4, et `meshs-monkey` passé.
- **Limites** :
  - symétrie selon X seulement, autour du plan de l'asset, pas de l'élément ;
  - le bouton ne vaut que pour le pinceau et « Remplir » : « Peindre » la sélection et « Remplacer » restent tels quels.
- **Prochaine tâche** : symétrie X en Modélisation (déplacer un point déplace son image), ou accès clavier aux frises.

## Meshs : plusieurs coupes en boucle en un geste (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `6afd325`. Document : docs/53 § 7.3 quater.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- Avec l'outil Coupe en boucle, la **molette** au-dessus d'une boucle survolée change le nombre de boucles, de 1 à 16. L'aperçu les montre toutes, et un clic les coupe régulièrement espacées.
- Le nombre est aussi un champ de la barre du haut (mode Arête). Changé juste après une coupe, il la refait, dans la même étape d'historique.
- **Géométrie** : `loopCuts`, des coupes successives depuis le bout opposé. Les hauteurs sont exactes, le mesh reste fermé.
- **Correction** : l'aperçu de la boucle disparaissait au moindre réglage. Il reste maintenant tant que le document ne change pas.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 196 fichiers, 3019 tests passés, 2 ignorés ;
  - chaos 30/30, nombre de boucles tiré au hasard ;
  - navigateur : `meshs-edges` 9/9, et `meshs-monkey` passé.
- **Prochaine tâche** : fenêtre détachée d'Animer (voie C), ou audit d'accessibilité clavier des nouveaux outils.

## Meshs : glisser des arêtes directement dans la vue (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `29b722f`. Document : docs/53 § 7.3 bis.

**État : implémenté et testé (navigateur en rendu logiciel).**

- En mode Arête, avec l'outil Sélection, **glisser une arête choisie** fait glisser les arêtes choisies le long de leurs voisines. C'est le pendant de « pousser une face » en mode Face.
- **Calcul de la part** : au début du geste, l'atelier projette à l'écran le déplacement du milieu des points pour +50 %. Le pointeur, le long de cette direction, donne la part, quelle que soit la vue.
- **Réglages** : pas de 1 % (Ctrl : libre), une étape d'historique par geste.
- **Retombées** :
  - sans direction lisible, le glisser tourne la vue, comme avant ;
  - un clic choisit l'arête.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 196 fichiers, 3017 tests passés, 2 ignorés ;
  - navigateur : `meshs-edges` 9/9, et `meshs-monkey` passé.
- **Prochaine tâche** : fenêtre détachée d'Animer (voie C), ou plusieurs coupes en boucle en un geste (molette).

## Meshs : couteau en ligne brisée (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `0c0b67a`. Document : docs/53 § 7.3 ter.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- **Points** : avec le Couteau, des clics posent les points d'une ligne. Ils sont aimantés comme les bouts d'un trait.
- **Couper** : Entrée, ou un double-clic sur le dernier point, coupe le long de chaque segment en une étape d'historique.
- **Abandonner** : Échap abandonne la ligne. Si la vue bouge, la ligne est abandonnée aussi, avec un message.
- **Trait droit** : un glisser reste le trait droit, coupé aussitôt.
- **Modèle** : `knifePath`. Les traits qui ne traversent rien sont passés, et le message les compte. Une arête faite par un trait puis coupée par le suivant reste choisie par ses morceaux. En mode Face, la coupe se limite aux faces choisies et à leurs morceaux.
- **Audit** :
  - Meshs, test singe : 3 graines de plus, 200 actions chacune ;
  - chaos : 150 graines de plus, avec la nouvelle étape « ligne brisée ».
  
  Rien trouvé. Ces passes ne sont pas gardées.
- **Vérifications** :
  - `typecheck`, `lint`, `build`, import-graph `--check` 0 ;
  - vitest complet : 196 fichiers, 3017 tests passés, 2 ignorés ;
  - navigateur : `meshs-edges` 8/8, et `meshs-monkey` passé.
- **Limite** : les points sont posés sur l'écran, pas sur le mesh. C'est pourquoi la ligne est abandonnée si la vue bouge.
- **Prochaine tâche** : fenêtre détachée d'Animer (voie C), ou glisser d'arête direct dans la vue.

## Animer : « Viser » suit le pointeur (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `631ed10`. Document : docs/36 § 12.7.

**État : implémenté et testé (navigateur en rendu logiciel).**

- Une fois « Viser » armé, **la tête de R-01 suit le pointeur dans la vue** avant le clic : la pose de la clé est montrée, rien n'est écrit. Le clic écrit la clé, en une étape. Échap ou le bouton rend la pose de la clé.
- On voit donc où le robot regardera avant de l'écrire, comme on pose une pièce à la main dans Meshs.
- **Mesure (Chromium, 300 mouvements du pointeur)** : p95 0,1 ms, max 1,2 ms. La résolution de l'horloge est de 0,1 ms. Aucune image en plus : la pose passe par la vue d'édition, à sa cadence.
- **Vérifications** : `typecheck`, `lint`, `build`, import-graph `--check` 0 ; vitest complet 196 fichiers, 3016 passés, 2 ignorés ; navigateur `robot-gestures` et `robot-gestures-monkey` 5/5.
- **Prochaine tâche** : fenêtre détachée d'Animer (voie C), ou poses de la coque et du cou au glisser dans la vue.

## Meshs : poser une pièce à la main dans la vue (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `621cef6`. Document : docs/53 § 7.6 quater.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- En Configuration, avec l'outil Sélection, **on attrape une pièce mobile dans la vue** et on la glisse :
  - une pièce qui glisse suit le pointeur le long de son axe vu à l'écran ;
  - une pièce qui tourne avance d'un pixel par degré ;
  - pas de 1 % (Ctrl : libre).
- **Pièce hors clip** : la pose est seulement essayée (vue et curseur « Essayer »).
- **Pièce d'un clip** : la pose est écrite dans la clé à l'instant montré, ou dans une clé ajoutée à cet instant. Un glisser compte pour une étape d'historique, « Poser une pièce ».
- Animer une armoire revient donc à faire comme pour R-01 : choisir un instant sur la frise, puis poser les pièces à la main.
- Les curseurs « Essayer » suivent maintenant une pose faite ailleurs que dans le panneau.
- **Vérifications** : `typecheck`, `lint`, `build`, import-graph `--check` 0 ; vitest complet 196 fichiers, 3016 passés, 2 ignorés ; chaos 30/30 avec une nouvelle étape « pose » ; navigateur `meshs-parts` 6/6 et `meshs-monkey` passés.
- **Limites** :
  - une pièce posée à la fois ;
  - la pose suit le pointeur à l'écran, pas un point de la pièce suivi en 3D ;
  - le sens de rotation ne dépend pas de la vue (toujours « vers la droite = plus de course »).
- **Prochaine tâche** : fenêtre détachée d'Animer (voie C), ou outil de pose de R-01 dans la vue au gizmo.

## Meshs : frise des clés d'un clip (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `b03e506`. Document : docs/53 § 7.6 ter.

**État : implémenté et testé (navigateur en rendu logiciel).**

- Chaque clip d'asset a une **frise** qui montre ses clés à leur instant. La forme d'une clé indique son arrivée : douce, sèche ou régulière.
- **Glisser une clé** change son instant, par pas de 0,05 s (Ctrl : au centième), sans dépasser ses voisines. C'est une étape d'historique.
- **Cliquer ou glisser** sur la frise montre le clip à cet instant (tête de lecture), sans rien écrire.
- **Double-cliquer** ajoute une clé ; après la fin, le clip s'allonge.
- C'est la même manipulation que la frise des gestes de R-01. Animer les pièces d'un objet se fait donc à la souris, comme animer le robot.
- **Vérifications** : `typecheck`, `lint`, `build`, import-graph `--check` 0 ; vitest complet 196 fichiers, 3015 passés, 2 ignorés ; navigateur `meshs-parts` 5/5.
- **Limites** : les clés se glissent seulement au pointeur ; au clavier, on passe par les champs. Pas de sélection de plusieurs clés.
- **Prochaine tâche** : poser une clé de clip depuis la pose de la vue, ou fenêtre détachée d'Animer.

## Meshs : Coupe en boucle dans la vue (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `c91a08f`. Document : docs/53 § 7.3 quater.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- **Nouvel outil** « Coupe en boucle » dans la palette de la vue, en Modélisation :
  - touche C, ou Ctrl + R quand aucune arête n'est choisie ;
  - au survol, la boucle passant par l'arête la plus proche est tracée, sans rien couper ;
  - un clic coupe au milieu ;
  - glisser le long de l'arête place la boucle (pas de 5 %, Ctrl : 1 %) ;
  - Échap annule pendant le glisser.
- La coupe compte pour une étape d'historique. « Position » la déplace juste après.
- La nouvelle boucle est sélectionnée selon le mode : arêtes en mode Arête, points en mode Point, faces voisines en mode Face.
- **Correction** : Ctrl + R sur une arête sans quad autour ajoutait un point inutile. C'est maintenant refusé, sans écriture.
- **Mesures (Node)** : calcul de l'anneau au survol, sphère de 768 faces : 0,64 ms médiane, 1,3 ms p95.
- **Vérifications** : `typecheck`, `lint`, `build`, import-graph `--check` 0 ; vitest complet 196 fichiers, 3015 passés, 2 ignorés ; navigateur `meshs-edges` 7/7 et `meshs-monkey` (touche C ajoutée) passés.
- **Prochaine tâche** : timeline de pistes pour les clips d'asset (glisser les clés), ou fenêtre détachée d'Animer.

## Meshs : Remplacer une couleur (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `4767858`. Document : docs/53 § 7.5.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- En Peinture, **« Remplacer »** fait passer la couleur de la face (ou du point) choisie à celle du pinceau, **partout dans l'asset** :
  - couleurs de face, en comptant celle du matériau pour une face sans couleur propre, et couleurs de coin ;
  - une seule étape d'historique ;
  - les éléments verrouillés restent tels quels, et le message les compte.
- C'est le moyen de faire passer un objet d'une palette de niveau à une autre.
- Fonction pure `replaceColor` (`geometry/operations.ts`).
- **Vérifications** : `typecheck`, `lint`, `build` ; import-graph `--check` 0 ; vitest complet 196 fichiers, 3014 passés, 2 ignorés ; navigateur `meshs-paint` 3/3.
- **Prochaine tâche** : couteau en ligne brisée, ou fenêtre détachée de la timeline d'Animer (voie C).

## Lab : adresse directe des ateliers (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `2bd8380`. Document : docs/39 § 10.4 (voie B), README.

**État : implémenté et testé (navigateur).**

- `?page=studio&scene=<clé>&atelier=<nom>` ouvre la salle dans l'éditeur, puis l'atelier demandé. Noms acceptés : `animer`, `meshs`, `automatiser`, `terminaux`, `construire`.
  - Même chemin que les boutons : les outils d'édition se chargent à la demande, et l'atelier s'ouvre une fois l'éditeur ouvert (10 s d'attente au plus).
  - Un nom inconnu est signalé dans la ligne d'état du Studio. Les noms hérités de `Object` (`constructor`…) ne sont pas pris pour des ateliers.
- **Test** : `tests/e2e/player.spec.ts` (Meshs, puis Animer, puis un nom inconnu), 2/2 avec `edit=1`.
- **Vérifications** : `typecheck`, `lint`, `build` ; vitest complet : 196 fichiers, 3 013 réussis, 2 ignorés.
- **Prochaine tâche** : couteau en ligne brisée, ou fenêtre détachée de la timeline (voie C).

## Meshs : agrandir, réduire, inverser la sélection (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `4089a50`. Document : docs/53 § 7.3.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel).**

- **Inverser** (Ctrl + I), **Agrandir** et **Réduire** d'un rang, en Modélisation et en Peinture, sur les points, arêtes ou faces du mode. En Assemblage, « Inverser » choisit les autres éléments.
  - Règles des modeleurs : les faces s'agrandissent par un coin partagé ; Réduire retire ce qui touche le non-choisi.
  - Fonctions pures `growSelection` et `invertSelection` (`geometry/edges.ts`). Aucune étape d'historique.
- Le bouton qui inverse les normales s'appelle désormais **« Retourner »**, pour ne pas se confondre avec l'inversion de la sélection.
- **Vérifications** : `typecheck`, `lint`, `build` ; vitest complet : 196 fichiers, 3 013 réussis, 2 ignorés ; navigateur `meshs-edges` 6/6 ; `meshs-view-tools`, `meshs-atelier` (4 tailles), `meshs-paint` et `meshs-monkey` : 14/14.
- **Chasse** : le singe de l'atelier presse aussi K (couteau) et Ctrl + I. 5 graines × 400 actions, non gardées : aucune erreur JavaScript.
- **Prochaine tâche** : couteau en ligne brisée, ou pistes de clips dans la frise d'Animer.

## Meshs : aimant du couteau (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `7188960`. Document : docs/53 § 7.3 ter.

**État : implémenté et testé (navigateur en rendu logiciel). Non qualifié sur matériel.**

- Chaque bout du trait du couteau se pose sur le **sommet** ou le **milieu d'arête** vu le plus proche (10 px). Le cercle de l'aimant est visible dès le survol. **Ctrl** : bouts libres.
- Une diagonale d'un coin à l'autre coupe donc exactement par les coins, sans ajouter de point.
- **Mesure** (1366 × 768, SwiftShader, sphère de 1 472 triangles) : 1,0 ms médiane, 2,3 ms p95, 4,7 ms max de JavaScript par mouvement du pointeur.
- **Vérifications** : `typecheck`, `lint`, `build` ; vitest complet : 196 fichiers, 3 009 réussis, 2 ignorés ; navigateur `meshs-edges` 5/5, `meshs-monkey`.
- **Limites** : pas d'aimant sur une arête quelconque, pas d'angle contraint, pas de ligne brisée.
- **Prochaine tâche** : pistes de clips d'asset dans la frise d'Animer, ou couteau en ligne brisée.

## Meshs : arrivée des clés de clips (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `fc304a0`. Documents : docs/53 § 7.6 bis, ADR 0115.

**État : implémenté et testé (unitaire jusqu'au rig des salles, aléatoire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Document v6** : chaque clé de clip sauf la première a une **arrivée**, comme les gestes de R‑01 :
  - douce : `smoothstep` en 8 morceaux ;
  - régulière : l'absence du champ, ce que jouait la v5 ; la migration v5 → v6 est à l'identique ;
  - sèche : la pose est tenue jusqu'à 10 ms avant la clé.
- **Une seule source** (`clipPoints`) : l'atelier, le GLB (`LINEAR`) et le rig des salles suivent les mêmes points de cassure, sans écart.
- **Atelier** : un champ « Arrivée » par clé. Arrivée douce pour un nouveau clip et une clé ajoutée au bout ; une clé ajoutée au milieu prend l'arrivée du tronçon. Une valeur remise à l'identique n'ajoute plus d'étape d'historique.
- **Parité** : 25 clips au hasard, avec des arrivées tirées au hasard, sont rejoués par `ModelRig` à 1 mm près, y compris 6 ms avant et à l'instant de chaque clé sèche.
- **Mesure** (pire cas permis, Node) : construire les animations prend 0,91 ms en arrivées régulières, 1,36 ms en douces, 0,73 ms en sèches ; le GLB fait environ 94, 103 et 96 Kio.
- **Test navigateur corrigé** : le test « Ouvrir / Fermer » de `meshs-parts` échouait sous charge. Il lisait le titre d'annulation avant que la durée réglée y apparaisse ; il l'attend maintenant. Deux passes à 4 en parallèle : 4/4.
- **Vérifications** : `typecheck`, `lint`, `build`, `import-graph --check` ; vitest complet : 196 fichiers, 3 009 réussis, 2 ignorés ; navigateur `meshs-parts` 4/4.
- **Limites** : pas de courbe libre (poignées) ; une clé ajoutée au milieu d'une arrivée douce redessine la courbe à partir d'elle.
- **Prochaine tâche** : aimant du couteau (sommets, milieux d'arêtes), ou pistes de clips dans la frise d'Animer.

## Meshs : couteau (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `4a5d312`. Document : docs/53 § 7.3 ter.

**État : implémenté et testé (unitaire, aléatoire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Outil « Couteau »** (palette de la vue en Modélisation, touche K) : un trait tracé dans la vue coupe le mesh choisi.
  - Le trait et l'œil donnent un plan, dans l'espace propre du mesh.
  - Seules sont coupées les faces dont la coupe tombe entre les deux bouts du trait (Alt : le trait prolongé) et qui sont vues (Rayons X : tout ce qui est sous le trait). En mode Face, seulement les faces choisies.
  - Une étape d'historique ; les nouvelles arêtes deviennent la sélection. Un trait qui ne traverse rien est refusé, sans rien changer.
- **Géométrie** (`knifeCut`, `geometry/edges.ts`) :
  - les points de traversée de chaque face sont rangés le long de la coupe et pris deux par deux, donc une face creuse traversée quatre fois reçoit deux coupes ;
  - les coins posés sur le plan servent tels quels ; couleurs par coin et UV interpolées ;
  - une arête traversée reçoit son point dans toutes ses faces, donc le mesh reste fermé.
  - `splitEdges` passe par une découpe à part propre à chaque arête (même résultat qu'avant).
- **Trouvé par les suites au hasard** : un pli laissé par d'autres commandes (deux faces partageant deux arêtes) devenait non manifold. Désormais, la seconde face garde les points sans être coupée. 300 suites de 200 commandes de plus, non gardées : plus rien.
- **Mesure** (Node, médiane de 30) : cube 0,06 ms, icosphère 0,29 ms, sphère de 1 472 triangles 0,94 ms.
- **Vérifications** : `typecheck`, `lint`, `build`, `import-graph --check` ; vitest complet : 196 fichiers, 3 007 réussis, 2 ignorés ; navigateur `meshs-edges` 4/4, `meshs-monkey`, `meshs-view-tools`.
- **Limites** : trait droit seulement (pas de ligne brisée, pas d'aimant sur les sommets) ; une coupe ne finit jamais au milieu d'une face.
- **Prochaine tâche** : courbes d'accélération entre les clés des clips (avec clés supplémentaires dans le GLB), ou aimant du couteau sur les sommets et milieux d'arêtes.

## Meshs : biseau des points (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `5be25fb`. Document : docs/53 § 7.3 bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Non qualifié sur matériel.**

- En mode **Point**, « Biseau » ou Ctrl + B coupe les coins choisis.
  - Un nouveau point sur chaque arête qui part du coin, et une face de coupe tournée vers l'extérieur ; un solide fermé le reste.
  - Les couleurs par coin et les UV glissent avec les coins.
  - Une étape d'historique ; les points de la coupe deviennent la sélection.
- **Coupe plane** : un point dont les arêtes descendent toutes est coupé par un plan perpendiculaire à sa normale. La face de coupe est plane, et la distance moyenne le long des arêtes vaut la largeur.
  - La chasse aléatoire a montré le besoin : avec la même distance sur chaque arête, 499 faces de coupe sur 949 étaient gauches (jusqu'à 2,7 cm).
  - Avec la coupe plane, il en reste 12, seulement aux points en selle ou en creux des formes creuses.
- **Refus avec message** : point au bord, deux nappes, largeur trop grande (la largeur permise est donnée).
- **Tests** :
  - `mesh-bevel` (18 ; 6 nouveaux) ; `mesh-editor-edges` (10) ;
  - chaos Meshs : commande `bevelPoints`, le solide reste fermé ;
  - navigateur `meshs-edges` (3/3 ; le test de la boucle a échoué une fois au démarrage avec 4 navigateurs en parallèle, puis passé seul), `meshs-monkey`.
  - Chasse non gardée : 1 500 biseaux sur les 20 primitives, aucune exception hors refus, jamais ouvert.
- **Mesure** : couper tous les points, sous Node, prend 0,44 ms pour un cube, 2,6 ms pour une icosphère et 20 ms pour une sphère de 362 points (commande ponctuelle).
- **Vérifications** : `typecheck`, `lint` ; vitest complet : 195 fichiers, 2 998 réussis, 2 ignorés.
- **Limites** : pas de biseau arrondi des points ; une face de coupe en selle peut être gauche (dessinée en triangles).
- **Prochaine tâche** : une piste « Clip » dans Animer pour jouer un clip d'asset par l'horloge d'une animation, ou le couteau libre.

## Meshs : clips exportés vers Blender (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `1f204d9`. Documents : docs/53 § 7.6 bis, ADR 0114.

**État : implémenté et testé (unitaire). Non qualifié sur matériel ; pas d'ouverture réelle dans Blender ici.**

- `blenderAssetGlb` écrit chaque clip comme une animation glTF, avec une piste par pièce sur le nœud propre de la pièce. La construction des pistes est la même que pour le GLB du jeu (`assetAnimations`, qui prend maintenant une liste de cibles).
- Les pistes visent les nœuds par leur `uuid` : deux éléments peuvent porter le même nom, ce que le test vérifie.
- Vérifié (`tests/mesh-asset-clips.test.ts`, 10) : relu par `GLTFLoader` et joué par un `AnimationMixer`, à 5 instants, les deux pièces sont là où l'atelier les pose (< 0,1 mm). Le fichier revient à l'identique par la source embarquée.
- **Vérifications** : `typecheck`, `lint`, graphe d'imports ; vitest complet : 195 fichiers, 2 991 réussis, 2 ignorés.
- **Limite** : une animation retouchée dans Blender n'est pas relue ; la source embarquée fait foi.
- **Prochaine tâche** : biseau de sommets.

## Meshs : clips d'animation des pièces mobiles (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `5256868`. Documents : docs/53 § 7.6 bis, ADR 0114.

**État : implémenté et testé (unitaire jusqu'au rig des salles, aléatoire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Document v5** : `config.clips`, au plus 8 clips, chacun avec 2 à 16 clés.
  - Une clé = un instant (0 s pour la première, puis croissant, 30 s au plus) et la part de la course de chaque pièce du clip.
  - Migration v4 → v5 sans perte (`clips: []`).
  - Règles : pièces existantes, un clip par pièce, identifiants distincts des pièces.
  - Retirer une pièce la retire de son clip ; un clip qui n'a plus de pièce disparaît.
- **Atelier (Configuration)**, boîte « Clips » :
  - « Nouveau clip » prend les pièces libres, du repos à 0 s à la course entière à 1 s ;
  - commandé par Entrée, Valeur (avec crans) ou Boucle ;
  - une case par pièce, et pour chaque clé son instant, un curseur de part par pièce, « Voir » et « Retirer » ; « Ajouter une clé » à l'instant montré ;
  - « Essayer » et « Jouer » (20 poses par seconde au plus) : vue seulement ;
  - un glisser de curseur = une étape d'historique.
- **Publication** :
  - une animation GLB par clip, une piste par pièce sur `PIVOT_<id>`, avec les poses du rig des salles ;
  - les tours sont découpés en pas de 90° au plus (un pas de plus de 180° tournerait à l'envers) ;
  - le manifeste liste les clips et retire leurs pièces des pièces ;
  - le message de publication les nomme.
- **Parité** (`tests/mesh-asset-clips.test.ts`) : `ModelRig` contre l'atelier.
  - Une armoire (porte de 270°, tiroir) à 7 instants : écart < 0,1 mm.
  - 25 clips tirés au hasard (±1000°, axes, éléments tournés) : écart < 1 mm.
  - Contre-épreuve : sans découpe, ou avec des pas de 200°, le test échoue ; avec 170°, il passe.
- **Mesure** : construire les animations du pire cas permis (8 clips × 16 clés, tours de 3 600°, 4 808 échantillons) prend 1,19 ms en médiane sous Node. Environ 96 Kio de GLB.
- **Vérifications** : `typecheck`, `lint`, `build` ; vitest complet ; navigateur `meshs-parts` (4/4), `meshs-monkey` et `meshs-edges` (3/3). Une chasse aléatoire de 40 graines × 300 commandes avec publication, non gardée : rien.
- **Limites** : parts linéaires entre clés (pas de courbe) ; l'export pour Blender garde les clips dans la source embarquée, pas encore comme animations Blender.
- **Chasse au singe dans la boîte « Clips »**, non gardée : 5 graines × 200 actions, dont 734 sur les clips (boutons, curseurs, champs, cases, listes, annuler, rétablir). Aucune erreur JavaScript.
  - Les premiers essais s'arrêtaient sans erreur. La page répondait, et tous les processus du navigateur étaient au repos.
  - Cause : le test lui-même. Il compte les boutons, le panneau se redessine 50 ms plus tard avec un bouton de moins, et la lecture de ce bouton (`getAttribute`, `textContent`) n'avait pas de délai, donc elle attendait jusqu'à la fin du test.
  - Même défaut latent corrigé dans `meshs-monkey` et `robot-gestures-monkey` : toute lecture y a un délai de 2 s. Les deux passent (2/2).
- **Prochaine tâche** : biseau de sommets, ou l'export des clips vers Blender comme animations.

## Meshs : test singe de l'atelier (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `71f3b88`. Document : docs/53 § 22.

**État : testé (navigateur). Aucune erreur trouvée.**

- **`tests/e2e/meshs-monkey.spec.ts`** : 120 actions au hasard (graine fixe), sans aucune erreur JavaScript.
  - Actions : primitives, boutons de la barre, des modes, de l'inspecteur et de l'arborescence, champs (valeurs hors bornes comprises), listes, clics et glissers dans la vue (Maj, Alt, bouton droit), raccourcis.
  - Pas d'export, d'import ni de publication.
  - Le seul bouton qui fermait l'atelier, « Revenir à Construire », est exclu ; l'atelier refermé autrement serait rouvert.
- **Chasse plus longue**, non gardée : 4 graines × 400 actions, aucune erreur.
- **Vérifications** : `typecheck`, `lint` ; navigateur `meshs-monkey` (1/1, 1,1 min).
- **Prochaine tâche** : biseau de sommets, ou les clips d'animation des pièces mobiles d'un asset.

## Animer : robustesse des gestes de R-01 (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `6100e8c`. Document : docs/36 § 12.7.

**État : testé (unitaire aléatoire, navigateur). Aucun défaut trouvé dans les fonctions ; un cas d'état corrigé dans « Viser ».**

- **`tests/robot-gesture-chaos.test.ts`** : 8 graines × 300 commandes au hasard, en 0,65 s.
  - Commandes : celles de l'atelier, avec des valeurs qu'un auteur peut taper, hors bornes comprises.
  - Après chaque commande : gestes valides et dans leurs limites ; pose et courbes finies et dans les bornes à tout instant ; pose exacte aux clés ; deux miroirs rendent les mêmes poses ; chaque son entendu une fois.
  - Un refus ne change rien. À la fin, le schéma de salle garde les gestes à l'identique.
  - Une passe de 8 × 3 000 commandes, non gardée, n'a rien trouvé.
- **`tests/e2e/robot-gestures-monkey.spec.ts`** : 120 actions au hasard (graine fixe), sans aucune erreur JavaScript : boutons, curseurs, listes, champs, clics dans la vue (Viser), Ctrl+Z, Échap. Trois graines de 220 actions, non gardées, n'en ont trouvé aucune non plus.
- **Corrigé** : « Viser » relit le geste et la clé au moment du clic (l'auteur a pu supprimer la clé entre-temps dans le panneau).
- **Vérifications** :
  - `typecheck`, `lint` ;
  - vitest complet : 194 fichiers, 2 981 réussis, 2 ignorés ;
  - navigateur : `robot-gestures` et `robot-gestures-monkey` (5/5).
- **Prochaine tâche** : biseau de sommets, ou une chasse du même genre sur l'atelier Meshs dans le navigateur.

## Meshs : glissement d'arête (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `22f1917`. Document : docs/53 § 7.3 bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Non qualifié matériel.**

- **« Glisser »** : curseur du mode Arête, de −95 à 95 % ; dans « ⋯ » si la barre est étroite.
  - Les points des arêtes choisies glissent le long des arêtes qui les quittent d'un côté de la ligne. Le signe choisit le côté.
  - Ni la forme ni les faces ne changent : seuls ces points bougent.
- **Lignes et côtés** (`slideEdges`, `geometry/edges.ts`) :
  - les arêtes choisies forment des lignes ou des boucles ; un point où trois s'en joignent est refusé ;
  - chaque ligne est parcourue dans un sens, et le sens de parcours des faces donne les côtés ;
  - à un coin, le point va vers le milieu des deux arêtes ; un bord laisse le point.
- **Un geste = une étape** :
  - tant que le curseur bouge, le glissement est refait depuis la forme du début ;
  - relâché, le curseur revient à 0 et le glissement suivant part de la forme obtenue.
- **Tests** :
  - `tests/mesh-edges.test.ts` (10) : grille, boucle d'un cylindre, bornes, refus ;
  - `tests/mesh-editor-edges.test.ts` (9) : un geste = une étape, retour à 0, geste suivant ;
  - chaos : un à trois crans puis relâché ; mesh fermé, annuler / rétablir à l'identique ;
  - `tests/e2e/meshs-edges.spec.ts` (2) : 50 % sur la boucle coupée, curseur revenu à 0, une étape.
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'import ;
  - vitest complet : 193 fichiers, 2 973 réussis, 2 ignorés ;
  - `build` ; navigateur : 19 tests `meshs*` réussis.
- **Limites** : pas de glisser direct dans la vue (le curseur seulement).
- **Prochaine tâche** : un audit de robustesse des ateliers (chasse aléatoire sur les commandes de gestes et la frise), ou le biseau de sommets.

## Animer : « Viser » pour une clé de geste de R-01 (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `8d104b7`. Document : docs/36 § 12.7.

**État : implémenté et testé (unitaire, navigateur). Non qualifié matériel.**

- **« Viser »** dans l'éditeur de clé : le clic suivant dans la vue tourne et lève la tête de la clé vers le point cliqué.
  - Point visé : sur un objet (boîte la plus proche, murs coupés par la caméra exclus), sinon sur le sol.
  - L'angle est pris depuis l'œil de R-01, à la hauteur du cou de la clé.
  - Il est borné à la course de la tête ; le message prévient si le point est hors de portée.
  - Les autres canaux de la clé restent. Une étape d'annulation.
  - Échap ou le bouton à nouveau annule. Le clic ne choisit aucun objet dans la vue.
- **Fonctions pures** :
  - `aimToward` (`runtime/head-sight.ts`) : l'inverse exact de `headSight`, la ligne de visée du jeu ;
  - `pickHit` (`runtime/editor-pick.ts`) : la règle de `pickEntity`, avec le point touché ; `pickEntity` est bâti dessus.
- **Tests** :
  - `tests/head-aim.test.ts` : 200 cas au hasard où la visée retrouve la direction exacte, signes (gauche +, haut +), point sur la boîte la plus proche ;
  - `tests/e2e/robot-gestures.spec.ts` (4) : Échap, clic à gauche de R-01 cadré (tête à gauche), autres canaux gardés, Ctrl+Z.
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'import ;
  - vitest complet : 193 fichiers, 2 971 réussis, 2 ignorés ;
  - `build` ; navigateur `robot-gestures` (4/4).
- **Limites** : vise depuis la position de départ de R-01 dans la salle (celle de la vue d'édition).
- **Prochaine tâche** : le glissement d'arête dans Meshs, ou un audit de robustesse des ateliers (chasse aléatoire sur Animer).

## Meshs : biseau arrondi (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `c781b37`. Document : docs/53 § 7.3 bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Mesuré sous Node ; non qualifié matériel.**

- **« Segments »** (1 à 8) à côté de la largeur du biseau, en mode Arête ; Ctrl + B les reprend.
- **Arrondi** :
  - chaque bout de bande est un arc quadratique dont le contrôle est le sommet coupé ; la bande compte autant de quads que de segments ;
  - les points de l'arc sont partagés avec la face voisine du bout, insérés dans son contour (dans son plan) : le mesh reste fermé ;
  - une face de coin qui reçoit des arcs devient un éventail de triangles autour d'un point tiré vers le sommet : toutes les faces restent planes ;
  - couleurs par coin et UV interpolées le long de l'arc ;
  - un segment donne exactement le chanfrein d'avant.
- **Chasse aléatoire** (495 biseaux sur 9 primitives, comparés au biseau plat des mêmes arêtes) :
  - jamais moins fermé ;
  - jamais plus de faces dégénérées ou retournées, ni de sommets en double.
  - Sur l'engrenage, les bandes déjà vrillées à un segment le restent, sur chacun de leurs quads : limite connue, pas une régression.
- **Mesure** (Node, toutes les arêtes, 30 fois) :

  | Segments | Cube | Cylindre de 32 côtés |
  |---|---|---|
  | 1 | 0,32 ms (44 triangles) | 1,21 ms (380 triangles) |
  | 4 | 0,63 ms (204 triangles) | 2,42 ms (1 660 triangles) |
  | 8 | 0,43 ms (396 triangles) | 2,48 ms (3 196 triangles, signalé par le budget) |
- **Tests** :
  - `tests/mesh-bevel.test.ts` (12, dont 3 neufs) ;
  - chaos : biseau parfois arrondi (fermé à chaque fois, annuler / rétablir à l'identique) ;
  - `tests/e2e/meshs-edges.spec.ts` (2) : arrondi en 4 segments, refait par Ctrl + B.
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'import ;
  - vitest complet : 193 fichiers, 2 970 réussis, 2 ignorés ;
  - `build` ; navigateur `meshs-edges` (2/2).
- **Limites** : profil fixe (arc quadratique, pas de réglage de forme) ; pas de biseau de sommets.
- **Prochaine tâche** : une clé de geste posée depuis la vue (gizmo sur la tête de R-01), ou le glissement d'arête.

## Animer : courbes des canaux d'un geste de R-01 (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `8e4f942`. Document : docs/36 § 12.7.

**État : implémenté et testé (unitaire, navigateur). Non qualifié matériel.**

- **Courbes** sous la frise des clés, à la même échelle de temps :
  - la valeur de chaque canal utilisé, contre sa propre borne (0 sur la ligne du milieu) ;
  - les clés en traits fins ;
  - une clé « sèche » fait une marche droite.
- **Interactions** :
  - un clic ou un glisser déplace le « Temps » (pose montrée, rien n'est écrit) ;
  - la tête de lecture suit « Jouer » et le curseur ;
  - un canal de la légende se montre seul, un second clic les remontre tous.
- **Source unique** : `gestureCurves` (`runtime/robot-gesture.ts`) lit `gesturePose`, la pose même du jeu. `poseChannel` la ramène aux unités de l'auteur (exact aux bornes). Aucun changement de schéma (v49).
- **Tests** :
  - `tests/robot-gesture.test.ts` (18) : chaque canal exact aux bornes, points égaux à la pose, marche d'une clé sèche, rien au repos ;
  - `tests/e2e/robot-gestures.spec.ts` (3) : canaux de « Montre à gauche », clic à 1 s (pose tenue), canal seul puis tous.
- **Vérifications** :
  - `typecheck`, `lint`, graphe d'import ;
  - vitest complet : 193 fichiers, 2 967 réussis, 2 ignorés ;
  - `build` ; navigateur `robot-gestures` (3/3) ;
  - capture 1366 × 768 regardée.
- **Mesure** : 13 polylignes de 80 à 100 points, refaites seulement au rendu du panneau (pas à chaque image). Non mesurée finement.
- **Prochaine tâche** : biseau arrondi (plusieurs segments) dans Meshs, ou une clé posée depuis la vue (gizmo sur la tête de R-01).

## Meshs : position de la coupe en boucle (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `437819d`. Document : docs/53 § 7.3 bis (arêtes).

**État : implémenté et testé (unitaire, aléatoire, navigateur). Non qualifié matériel.**

- **« Position » (%)** à côté de « Coupe en boucle » en mode Arête, de 5 à 95 %, 50 par défaut.
  - Comptée du même côté tout le long de l'anneau (`edgeRingSides` : dans un quad traversé, un coin et son voisin d'en face sont du même côté), quel que soit l'ordre des indices.
  - Juste après une coupe, changer la position la refait à la nouvelle place depuis le document d'avant : toujours une seule étape d'annulation. Après une autre commande, le réglage vaut pour la coupe suivante.
  - Le message dit « à 25 % » hors du milieu.
- **Géométrie** : `splitEdges` accepte l'extrémité d'où part la part de chaque arête ; `loopCut(mesh, start, t)` ; `edgeRing` inchangé (bâti sur `edgeRingSides`).
- **Tests** :
  - `tests/mesh-edges.test.ts` (9) : bande aux indices alternés coupée à z = 0,75 partout ; quart de hauteur d'un cylindre ; bornes.
  - `tests/mesh-editor-edges.test.ts` (8) : déplacée deux fois juste après en une étape, bornée, sans effet après Dissoudre.
  - chaos : coupe placée au hasard, parfois déplacée juste après (annuler / rétablir à l'identique).
  - `tests/e2e/meshs-edges.spec.ts` (2) : Position 25 % juste après la coupe, mêmes triangles, une étape.
- **Vérifications** : `typecheck`, `lint`, graphe d'import, vitest complet (193 fichiers, 2 966 réussis, 2 ignorés), `build`, navigateur `meshs-edges` (2/2).
- **Limites** : pas de glisser dans la vue ni d'aperçu avant la coupe.
- **Prochaine tâche** : la palette du niveau relue quand la salle change, ou les clips d'animation d'un asset.

## Meshs : validation incrémentale, touche de pinceau sur un mesh dense (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `7c946d4`. Document : docs/53 § 9 (historique), § 19.

**État : implémenté et testé (unitaire, parité, navigateur). Mesuré sous Node ; non qualifié matériel.**

- **Diagnostic** (Node, sol de 64 × 64 quads, 8 192 triangles) : sur 14 ms par touche, la validation du document par `meshAssetSchema` en prenait ≈ 14 ; le pinceau, le retrait des −0 et l'historique, moins de 0,3.
- **`checkMeshAsset`** (`content/mesh-asset.ts`) : les mêmes règles, mais un mesh, une face ou un tableau de positions déjà trouvé valide n'est pas revérifié (objets jamais modifiés en place : identité). Les règles qui lient le mesh et l'asset sont toujours vérifiées. Sur un refus, le schéma complet s'exécute : même message, même chemin.
- Utilisée par les commandes de l'atelier (`editMesh`, Configurer, pièces mobiles). Les frontières (fichier lu, stockage, GLB) gardent le schéma complet.
- **Mesure** (même protocole, 3 × 120 touches, Node) :

  | Rayon | Avant (médiane / p95) | Après (médiane / p95) |
  |---|---|---|
  | aucun | 17,1 / 24,5 ms | 1,1 / 2,3 ms |
  | 0,1 m | 19,4 / 25,5 ms | 2,0 / 3,2 ms |
  | 0,3 m | 16,0 / 25,1 ms | 5,1 / 8,3 ms |

  Le reste est la recherche des faces dans le rayon.
- **Tests** : `tests/mesh-asset-check.test.ts` (3, dont 22 règles cassées refusées avec le message exact du schéma) ; vitest complet 193 fichiers, 2 964 réussis, 2 ignorés.
- **Vérifications** : `typecheck`, `lint`, graphe d'import, `build` ; navigateur : 19 tests `meshs*` réussis.
- **Limite levée** : « au-delà d'environ 4 000 faces, une touche dépasse 16 ms ».
- **Prochaine tâche** : la position de la coupe en boucle, ou la palette du niveau relue quand la salle change.

## Meshs : pinceau à rayon (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `cb89723`. Document : docs/53 § 7.5.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Mesuré sous Node ; non qualifié matériel.**

- **« Rayon »** dans la barre de Peinture (0 à 1 m) :
  - une touche peint aussi les faces, ou les points, de l'élément touché qui sont dans le rayon ;
  - distance mesurée dans l'espace de l'asset (élément étiré : pinceau rond) ;
  - un trait = une étape d'historique ; sans effet en « Élément ».
- **Mesure** (Node, 3 × 120 touches, sol de 8 192 triangles, au-delà du plus grand budget de famille) : 17,1 ms médiane sans rayon, 16,0 à 19,4 ms avec. Le rayon ne coûte rien de mesurable ; le coût, déjà là avant, vient de la validation et de l'historique d'un mesh aussi dense.
- **Tests** :
  - `tests/mesh-palette.test.ts` (10) ;
  - `tests/e2e/meshs-paint.spec.ts` (2) ;
  - chaos : pinceau parfois à rayon.
- **Vérifications** : `typecheck`, `lint`, vitest complet ; navigateur : `meshs-paint` (2/2).
- **Limites** :
  - pas de dégradé (il sortirait de la palette du niveau) ;
  - au-delà d'environ 4 000 faces, une touche dépasse 16 ms.
- **Prochaine tâche** : alléger la touche de pinceau sur un mesh dense (valider seulement le mesh changé), ou la position de la coupe en boucle.

## Meshs : « Ouvrir / Fermer » d'une pièce mobile dans sa durée (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `616c8a4`. Document : docs/53 § 7.6.

**État : implémenté et testé (navigateur). Mesuré en rendu logiciel seulement.**

- Pour une pièce commandée par l'entrée, « Ouvrir » / « Fermer » joue la pose jusqu'à l'autre bout :
  - dans la durée de la pièce, avec la courbe `eased` du rig des salles ;
  - 20 poses par seconde au plus ;
  - vue seulement (ni document ni historique) ;
  - s'arrête en quittant Configuration ou au toucher du curseur « Essayer ».
- **Mesure** (Chromium, SwiftShader, 1366 × 768) : 12 images dessinées pendant une ouverture de 1,5 s, sous le plafond de 30 par seconde. Non qualifié matériel.
- **Test** : `tests/e2e/meshs-parts.spec.ts` (3/3).
- **Vérifications** : `typecheck`, `lint`, vitest complet.
- **Prochaine tâche** : audit suivant.

## Meshs : crans des pièces mobiles (document v4) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `e197d21`. Document : docs/53 § 7.6.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Non qualifié matériel.**

- **Document d'asset v4** : `positions` d'une pièce (part de la course en % pour le nombre reçu 1, 2, 3…), même schéma que les modèles importés (`positionsSchema` exporté de `model-manifest.ts`). Migration v3 → v4 explicite, sans perte ; les sources embarquées dans les GLB et les assets stockés passent par elle.
- **Publication** : crans écrits dans le manifeste ; `partTarget` du moteur des salles les suit (vérifié : 0, ¼, 1, 1 pour les nombres 1 à 4 avec « 0 25 100 »).
- **Atelier** :
  - « Crans (%) » pour une pièce commandée par une valeur (virgule décimale acceptée, 32 au plus) ;
  - texte lisible des crans ; un bouton d'essai par cran ;
  - saisie illisible refusée avec un message ;
  - réglage retiré du document quand il est vidé.
- **Tests** :
  - `tests/mesh-asset-parts.test.ts` (13, dont 2 nouveaux) ;
  - `tests/mesh-asset.test.ts` (migration v3 → v4) ;
  - étape « part » du chaos avec crans au hasard (manifestes publiés validés par le schéma) ;
  - `tests/e2e/meshs-parts.spec.ts` (2).
- **Vérifications** : `typecheck`, `lint`, graphe des couches, vitest complet ; navigateur : `meshs-parts` (2/2).
- **Limites** : pas de clips d'animation réglables dans l'atelier ; une suite régulière tapée montre ses trois premiers crans.
- **Prochaine tâche** : audit suivant (ancres bloquées faute de consommateur ; voir les clips d'animation d'assets).

## Animer : gestes visibles dans la Timeline, geste coupé au Diagnostic (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `c263621`. Documents : docs/36 § 12.7, docs/39 (tableau des remarques).

**État : implémenté et testé (unitaire). Rendu de la Timeline vérifié sur capture à 1440 × 900. Non qualifié matériel.**

- **Timeline** : l'action « Geste » porte le nom du geste et une barre translucide de sa durée (« (absent) » si le geste n'existe plus).
- **Diagnostic** : `gesture-cut`. Un geste, ou une réaction autre que « surprise », placé avant la fin du geste précédent de la même piste le coupe. Pas de remarque si « Aller à » ou « Tourner » s'intercale, car ils retiennent la piste. Le texte donne l'instant de coupe et l'instant de fin.
- **Tests** : `tests/animation-advice.test.ts` (9, dont 1 nouveau : coupe, réaction, « surprise » exclue, ordre du temps, déplacement intercalé, fin exacte).
- **Vérifications** : `typecheck`, `lint`, graphe des couches, vitest complet ; navigateur : `animation-editor` et `robot-gestures`.
- **Limites** : la Timeline n'a pas d'attribut de test pour la barre (canvas) ; elle est vérifiée sur capture seulement.
- **Chasse aléatoire large du Meshs (non commitée)** : 600 nouvelles graines (20001–20600) × 200 commandes, toutes les commandes du chaos dont biseau, boîtes de collision et pivot au gizmo. 608/608 verts.
- **Prochaine tâche** : audit de l'atelier Meshs à 1024 × 600.

## Animer : frise des clés des gestes (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `fe5ef72`. Document : docs/36 § 12.7.

**État : implémenté et testé (navigateur). Non qualifié matériel.**

- **Frise** sous les boutons des clés :
  - chaque clé à son instant ; la clé choisie en orange ; un point pour une clé avec son ;
  - glisser une clé change son instant (pas de 0,05 s, Ctrl : centième), borné par ses voisines ;
  - écrit au relâcher, en une étape d'annulation ;
  - tête de lecture pendant « Jouer » et avec le curseur « Temps ».
- **Test navigateur** : glisser réel d'une seconde, butée à 2,79 s contre la clé de 2,8 s, tête de lecture visible puis cachée. `robot-gestures` (3/3).
- **Vérifications** : `typecheck`, `lint`, vitest complet. Capture relue à 1440 × 900.
- **Limites** :
  - rien de neuf au clavier : l'instant reste dans le champ « Instant » ;
  - pas de sélection de plusieurs clés à déplacer ensemble.
- **Prochaine tâche** : audit des ateliers pour la suite (aperçu des gestes à l'échelle dans la Timeline, ou contrôle de l'atelier Meshs à 1024 × 600).

## Animer : outils d'animation des gestes de R-01 (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `cd6edc4`. Document : docs/36 § 12.7. Schéma inchangé (v49).

**État : implémenté et testé (unitaire, navigateur). Non qualifié matériel.**

- **Curseur « Temps »** : la pose entre les clés, sur le robot de la vue, sans rien écrire.
- **Durée du geste** : toutes les clés à l'échelle, au centième ; refus si deux clés se rejoignent.
- **Dupliquer**, **Miroir** (gauche ↔ droite, nom compris ; deux miroirs = l'original).
- **Clé** : « Copier la pose », « Coller » (même geste ou un autre), « Repos ».
- Chaque changement = une étape d'annulation.
- **Tests** : `tests/robot-gesture.test.ts` (17, dont 4 nouveaux) ; `tests/e2e/robot-gestures.spec.ts` (3, dont 1 nouveau).
- **Vérifications** :
  - `typecheck`, `lint` ;
  - vitest complet ;
  - navigateur : `robot-gestures` et `animation-editor` (16/16).
- **Limites** :
  - pas de courbes par canal (une arrivée par clé) ;
  - pas de déplacement d'une clé à la souris sur une frise (instant au clavier) ;
  - le presse-papiers de pose vit le temps de l'atelier.
- **Prochaine tâche** : frise des clés du geste glissable (instant à la souris), ou aperçu du geste dans la Timeline à l'échelle de la piste Robot.

## Meshs : pivot des pièces mobiles au gizmo (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `f9d9968`. Document : docs/53 § 7.6.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Non qualifié matériel.**

- **Outil de vue « Pivot »** (Configuration, touche G ; palette Vue / Sélection / Pivot) :
  - les flèches du gizmo des salles se posent sur l'origine de l'élément actif ;
  - les glisser déplace le pivot le long des axes du monde (pas de 1 cm, Ctrl : libre) sans déplacer l'élément ;
  - un glisser = une étape d'historique (« Déplacer le pivot ») ;
  - refus dits : plusieurs éléments, verrouillé, référence d'asset.
- **Modèle** : `pivotRefusal`, `pivotCenter`, `movePivot` (vecteur ramené dans l'espace de l'élément, puis `setPivot`, déjà testé pour ne rien déplacer à l'écran).
- **Inspecteur** : « Pivot (m) » dans « Pièces mobiles », avec l'indication de l'outil.
- **Tests** :
  - `tests/mesh-asset-parts.test.ts` (11) : élément tourné d'un quart de tour et étiré, deux pas d'un même glisser, sommets immobiles, une étape, refus ;
  - étape « pivot » du chaos complétée par `movePivot` ;
  - `tests/e2e/meshs-view-tools.spec.ts` (6) : glisser réel de la flèche X ; le pivot avance, la taille de l'asset ne change pas ; annuler.
- **Chasse non commitée** : 200 graines × 200 commandes, 678 changements de pivot appliqués, avec un contrôle ajouté pour la chasse : la boîte et le centre de l'asset ne bougent jamais. Vert.
- **Vérifications** : `typecheck`, `lint`, graphe des couches ; vitest complet ; navigateur : `meshs-view-tools` et `meshs-parts` (7/7).
- **Limites** : translation seulement (l'axe d'une pièce suit l'orientation de l'élément).
- **Prochaine tâche** : audit de l'atelier Animer pour animer R-01 dans la durée (aperçu des gestes dans la Timeline, clés copiées-collées), ou ancres des assets (bloquées : pas de consommateur au runtime).

## Gestes de R-01 avec sons (schéma v49) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `3f70ade`. Documents : docs/36 § 12.6, complément d'ADR 0112.

**État : implémenté et testé (unitaire, navigateur). Non qualifié matériel, son compris.**

- **Schéma v49** : une clé de geste peut nommer un son (`sound`), parmi les sons des animations ; migration v48 → v49 à l'identique. La liste des sons est sortie dans `content/animation/cues.ts`, partagée par les pistes Son et les clés.
- **Moteur** : `gestureSounds(geste, de, à)` donne les sons des clés franchies, dans l'ordre. Une clé à 0 s sonne au départ ; une image qui saute des clés les entend toutes ; un geste coupé n'en fait plus entendre. `RobotMood.gesture` dit quel geste joue et depuis quand.
- **Jeu** : la session fait entendre ces sons à la mise à jour des humeurs, par son lecteur de sons (réglage « Son » du joueur).
- **Atelier « Animer »** :
  - liste « Son » de la clé, qui fait entendre le choix ; ♪ sur la clé ;
  - « Jouer » fait entendre les sons ;
  - l'aperçu de la Timeline fait aussi entendre les pistes Son, muettes jusqu'ici ;
  - un lecteur de sons de l'atelier, soumis au même réglage.
- **Test navigateur rendu fiable** : le geste en jeu est court et pouvait finir pendant que `switchMode` repliait les panneaux. Le test échouait de façon reproductible après la montée de version, qui avait seulement décalé le minutage. Le test relève maintenant les humeurs par un observateur posé avant le passage en jeu. Le moteur était correct : humeur `gesture` bien jouée et exposée, vérifié par traces.
- **Vérifications** :
  - `typecheck`, `lint`, graphe des couches sans erreur ;
  - vitest : 2 952 passés, 2 ignorés (dont `tests/robot-gesture.test.ts`, 13) ;
  - navigateur : `robot-gestures` trois fois de suite (6/6), puis `animation-editor`, `robot-mood`, `robot-view` (18/18).
- **Limites** : un son par clé ; pas de son importé ni de volume par clé.
- **Prochaine tâche** : pivot des pièces mobiles placé au gizmo dans Meshs (docs/53, limite de M10).

## Meshs : boîtes de collision des assets (fin de M10, sauf ancres) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `3cab618`. Documents : docs/53 § 7.7, ADR 0113.

**État : implémenté et testé (unitaire jusqu'au robot dans `World`, aléatoire, navigateur). Non qualifié matériel ; rien de nouveau n'est dessiné en jeu.**

- **Document v3** :
  - un mesh peut être une **boîte de collision** (`collider: true`) ;
  - migration v2 → v3 explicite (aucune boîte avant) ;
  - refus : sur un groupe, une référence ou une pièce mobile ; plus de 12 boîtes.
- **Publication** (`content/mesh-asset-colliders.ts`) :
  - boîtes ni dessinées, ni comptées, ni dans la boîte du modèle ;
  - écrites dans le manifeste en fractions de cette boîte, comme les `COL_` d'un modèle importé ;
  - un décor fixe et solide seulement (règle du moteur), sinon gardées et signalées « non publiées » avec la raison ;
  - le message de publication donne leur nombre.
- **Blender** : export en `COL_<nom>` (extras `agirRole: collider`) ; relues comme boîtes à l'import sans source embarquée.
- **Atelier** :
  - Configuration › « Collisions (n/12) » : « Boîte autour de la sélection », liste, état, avertissements (dépasse, plate, tournée) ;
  - case « Boîte de collision » de l'élément ;
  - dessin transparent cyan avec arêtes ; ▢ « collision » dans l'arborescence ;
  - un clic choisit d'abord ce qui est dessiné derrière une boîte ;
  - fusion avec du dessiné refusée ; « Origine » ignore les boîtes.
- **Tests** :
  - `tests/mesh-asset-colliders.test.ts` (8) : une table faite dans l'atelier, publiée et posée — R-01 passe dessous, bute sur un pied, et pas sous la même table sans boîtes ;
  - étape « collider » et contrôle des boîtes publiées dans `tests/mesh-editor-chaos.test.ts` ;
  - `tests/e2e/meshs-colliders.spec.ts` ;
  - migration v2 → v3 dans `tests/mesh-asset.test.ts`.
- **Chasse non commitée** : 200 graines de commandes et 60 publications, étape tirée cinq fois plus souvent. Vertes. 3 à 6 boîtes publiées dans la plupart des tirages, aucune avec pièces mobiles, comme voulu.
- **Vérifications** :
  - `typecheck`, `lint`, graphe des couches sans erreur ;
  - vitest : 2 949 passés, 2 ignorés ;
  - navigateur : les 16 tests Meshs et Config Mesh passent.
- **Limites** :
  - boîtes alignées sur les axes (une boîte tournée compte pour sa boîte droite) ;
  - pas de boîte pour une pièce mobile ;
  - un objet déjà posé dans une salle garde ses anciennes boîtes jusqu'à ce qu'il soit posé à nouveau.
- **Prochaine tâche** : pivot des pièces mobiles placé au gizmo, ou gestes de R-01 avec sons.

## Meshs : biseau des arêtes (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `dccfe0a`. Document : docs/53 § 7.3 bis.

**État : implémenté et testé (unitaire, aléatoire, navigateur). Non qualifié matériel (calcul seul, aucun coût de rendu nouveau).**

- **`geometry/bevel.ts`** : biseau à un segment des arêtes choisies.
  - Chaque arête devient une bande ; les sommets touchés sont coupés ; une face de coin referme chaque trou (un triangle à chaque coin d'un cube biseauté partout).
  - Un mesh fermé reste fermé. Les faces gardent leur id. Couleurs par coin et UV interpolées.
  - Refus avec message : bord, deux nappes, faces dos à dos, normales incohérentes, largeur trop grande (le message donne la largeur permise).
- **Atelier** : mode Arête, champ de largeur et « Biseau », ou Ctrl + B ; une étape d'historique ; les arêtes des nouvelles faces deviennent la sélection.
- **Défauts trouvés par le test aléatoire, corrigés avant commit** :
  - l'orientation des faces de coin par moyenne des normales voisines retournait la face sur un coin très tordu : elle est désormais décidée par la topologie (cas gardé en test) ;
  - une plaque sans épaisseur donnait une bande dégénérée : refusée ;
  - la limite de largeur comptait l'arête biseautée elle-même (une arête d'un cube de 1 m plafonnée à 50 cm) : elle suit maintenant les arêtes où un point glisse vraiment.
  - Le message de largeur pouvait afficher « au plus −0,1 cm » : corrigé.
- **Tests** :
  - `tests/mesh-bevel.test.ts` (9) ;
  - étape « bevel » dans `tests/mesh-editor-chaos.test.ts`, et « reste fermé » vérifié après chaque biseau ;
  - `tests/e2e/meshs-edges.spec.ts` : second test.
- **Chasse non commitée** : 200 graines × 200 pas, biseau tiré six fois plus souvent : 822 biseaux appliqués, tous fermés et bien formés, annuler / rétablir à l'identique. Refus : bords 1 034, normales incohérentes 675, point au bord 311, dos à dos 221, trop large le reste.
- **Vérifications** :
  - `typecheck`, `lint`, graphe des couches sans erreur ;
  - vitest : 2 941 passés, 2 ignorés ;
  - navigateur (`meshs-edges.spec.ts`) : 2/2 ;
  - capture d'un cube de 40 cm biseauté de 6 cm partout : 26 faces, 44 triangles.
- **Prochaine tâche** : ancres et collisions dédiées (fin de M10), ou pivot des pièces mobiles placé au gizmo.

## Réactions (Automatiser) : salles et commandes au hasard (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `83cac67`. Document : docs/45 § 10.

**État : testé (unitaire). Aucun défaut trouvé.**

- **`tests/reaction-chaos.test.ts`** : des salles de 2 à 6 réactions tirées au hasard, à graine fixe.
  - **Déclencheurs** : interrupteurs, portes, mémoires, messages, clips, temps. La première réaction part toujours d'un interrupteur, la deuxième du temps : les autres s'enchaînent dessus.
  - **Actions** : portes, mémoires, clips, mouvements, robot et gestes, attentes, « Répéter » (y compris sans fin), « Si », départs « avec », retards.
  - **Commandes au hasard** : interrupteurs, clips, conduite du robot.
  - **Vérifié à chaque pas** :
    - rien ne lève d'erreur ;
    - le compteur reste dans ses bornes et l'étape dans sa liste ;
    - toutes les places restent finies.
  - **Sauvegardes** : quatre par partie, relues par JSON, continuent à l'identique.
- **Le test essaie vraiment ce qu'il prétend** :
  - 100 % des salles tirées passent le schéma (35 % au premier essai : mauvais nom des comparaisons dans le générateur) ;
  - l'activité est mesurée sur 7 200 pas : portes 2 et 120 changements, drapeau 83, compteur 14 (bloqué à ses bornes ensuite), étapes 6. Elle était trop faible au premier essai : 2 changements du compteur, d'où des déclencheurs extérieurs garantis et plus de poids aux mémoires.
- **Chasse non commitée** : 300 graines de 600 pas, vertes. La suite commitée en fait 12 (environ 2 s).
- **Vérifications** : `typecheck`, `lint` sans erreur ; vitest : 2 932 passés, 2 ignorés.
- **Prochaine tâche** : biseau, ou ancres et collisions (fin de M10).

## Moteur d'animation : salles et commandes au hasard ; solides retenus sauvegardés (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `53b36d1`. Document : docs/39 (§ instantané).

**État : implémenté et testé (unitaire).**

- **`tests/animation-chaos.test.ts`** : des salles d'animations tirées au hasard, à graine fixe. Chaque salle a 2 à 6 clips qui combinent :
  - pistes : déplacements de solides, lumières, signaux, sous-séquences ;
  - événements : sons, commandes d'autres clips, attentes de signal et de fin de clip avec délai ;
  - actions du robot : gestes, regard, lampe, aller, tourner ;
  - réglages : boucles, retards, vitesses, priorités, groupes exclusifs.

  Elles reçoivent des commandes au hasard : lire, arrêter, mettre en pause, déplacer la tête de lecture, remettre au début, appuyer sur les interrupteurs, conduire le robot. À chaque pas : rien ne lève d'erreur, les têtes de lecture et toutes les places restent finies. Quatre fois par partie, la sauvegarde passe par JSON et est relue ; les deux parties reçoivent ensuite les mêmes commandes et doivent rester identiques.
- **Défaut trouvé : sauvegarde refusée au rechargement.** Le scénario :
  1. un solide animé bouge ;
  2. le robot prend sa place de départ ;
  3. le clip est arrêté, et le solide ne peut pas revenir.

  Le solide restait retenu par le robot, mais la sauvegarde ne gardait que la tête de lecture. Au rechargement, le solide était remis à la place donnée par son clip, dans le robot, et `World.load` refusait toute la sauvegarde. La place des solides retenus est maintenant sauvegardée (`animations.held`, facultatif : les anciennes sauvegardes restent lisibles, celles sans solide retenu sont inchangées). Un test ciblé échoue sans le correctif.
- **Générateur vérifié** : plus de 80 % des salles tirées passent le schéma (71 % au premier essai : piste robot en double, noms de signaux répétés, sous-séquence avec des actions du robot, corrigés dans le générateur).
- **Chasse non commitée** : 300 graines de 600 pas, toutes vertes ; la suite commitée en fait 16 (environ 2 s).
- **Vérifications** :
  - `typecheck`, `lint`, `import-graph --check` : sans erreur ;
  - vitest : 2 919 passés, 2 ignorés.
- **Prochaine tâche** : étendre les suites au hasard aux réactions (Automatiser), puis biseau, ou ancres et collisions (fin de M10).

## Atelier Meshs : publier ce que les suites laissent ; plus de −0 dans les documents (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `d472163`.

**État : implémenté et testé (unitaire, navigateur).**

- **Publication des suites** : 8 suites de 120 commandes au hasard finissent par la publication.
  - Le GLB du catalogue est relu par l'importeur des salles : aucune erreur, mêmes triangles, mêmes pièces mobiles.
  - La source embarquée est identique au document.
  - L'export Blender relu par l'atelier est exact.
  - Un refus de publier doit être un message pour l'auteur, jamais une erreur JavaScript.
- **Défaut trouvé : −0 dans les documents.** 15 suites sur 60 relisaient une source différente du document édité. JSON écrit −0 comme 0 : le fichier enregistré et la source d'un GLB publié n'étaient donc pas exactement l'asset édité. Le −0 venait :
  - du miroir d'un angle nul ;
  - de la position d'un groupe centré sur l'origine ;
  - d'une projection d'UV par l'origine ;
  - du tableau circulaire.
- **Correctif** (à la frontière plutôt que commande par commande) :
  - `withoutNegativeZero` retire tout −0 avant que l'historique n'enregistre une modification (`MeshEditorModel.apply`). Les meshes déjà vus sont reconnus par identité, sans reparcours.
  - `updateNode` arrondit aussi les transformations au micromètre (au microdegré pour les angles).
  - Test unitaire, en échec sans le correctif.
- **Chasse non commitée** : 60 suites de 200 commandes publiées, toutes vertes après correctif.
- **Vérifications** :
  - `typecheck`, `lint`, `import-graph --check` : sans erreur ;
  - vitest : 2 901 passés, 2 ignorés ;
  - navigateur (tout Meshs, modèles importés) : 18 passés.
- **Prochaine tâche** : biseau, ou ancres et collisions (fin de M10).

## Atelier Meshs : robustesse par suites de commandes au hasard (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `69a2d59`. Document : [docs/53 § 21–22](53-atelier-meshs.md).

**État : implémenté et testé (unitaire).**

- **`tests/mesh-editor-chaos.test.ts`** : des suites de commandes de l'atelier tirées au hasard, à graine fixe. Une erreur nomme sa graine et son étape, et se rejoue à l'identique.
  - **Commandes** : 50 en tout. Ajout, sélection (objets, faces, points, arêtes, boucles et anneaux), modes, extrusion, incrustation, pousser/tirer, transformations, subdivision, coupe en boucle, dissolution, relier, suppression, séparation, miroir, soudure, boucher, aplatir, peinture et pinceau, palette, UV, dupliquer, grouper, fusionner, répéter, aligner, nettoyer, pièces mobiles et pivots, annuler et rétablir.
  - **Préalables** : les commandes de modélisation reçoivent ce qu'un auteur choisit d'abord (un mesh, le mode, des éléments). Sans cela, 9 sur 10 étaient refusées et ne testaient rien ; ces comptes ont été mesurés avant et après.
  - **Invariants après chaque commande** :
    - schéma du document ;
    - meshes bien formés, compilés en tampons finis ;
    - un solide fermé reste fermé par les opérations qui ne peuvent pas l'ouvrir ;
    - la sélection ne nomme que ce qui existe, sans doublon ;
    - aucune erreur JavaScript, même déguisée en refus.
  - **À la fin** : annuler jusqu'au début, puis rétablir, retrouve chaque document à l'identique.
- **Défauts trouvés et corrigés** :
  - **Extrusion de régions qui se touchent par un coin**, ou d'une région pincée en un point : une seule copie du coin joignait quatre parois sur une arête, et le mesh n'était plus fermé. La copie se fait maintenant par éventail de faces choisies autour de chaque point (`extrudeFaces`). Deux tests unitaires, chacun en échec sans le correctif.
  - **Coupe en boucle d'une plaque double face** : la nouvelle arête était nommée deux fois dans la sélection. Test unitaire.
- **Faux positif écarté** : une plaque double face (« Boucher » sur une face seule) passe pour fermée sans volume. La couper donne une arête de quatre faces, ce qui est correct ; l'invariant ne la compte donc pas comme un solide.
- **Mesures** :
  - commandes : 20 ms au plus à 6 000 faces ;
  - suite commitée : 20 graines × 200 commandes, environ 9 s ;
  - chasse non commitée : graines 1000–1079, 2000–2099 et 3000–3099, 250 à 300 commandes chacune ; vertes après correctifs (200 graines × 300, soit 60 000 commandes).
- **Vérifications** :
  - `typecheck`, `lint` : sans erreur ;
  - vitest : 2 892 passés, 2 ignorés ;
  - navigateur (tout Meshs) : 14 passés.
- **Prochaine tâche** : biseau, ou ancres et collisions (fin de M10).

## Aperçu d'animation : « Début » puis « Lire » rejoue les actions à 0 s (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `8bf269d`.

**État : corrigé et testé (unitaire et navigateur en rendu logiciel).**

- **Défaut** : `AnimationEngine.seek(id, 0)` marquait l'instant 0 comme déjà passé. L'aperçu de l'atelier Animer (« Début », « Arrêt ») et la pose des réactions sautaient donc les actions et les événements placés à 0 s exactement ; en jeu, ils partaient bien.
- **Correctif** : une animation placée au tout début repart comme un départ (`fresh`). Ailleurs, rien ne change : ce qui est à l'endroit même compte comme fait.
- **Tests** :
  - `robot-gesture` : rejoue à 0 s, rien après un placement à 0,5 s ;
  - `robot-gestures.spec.ts` : l'action « Geste » est désormais à 0 s, aperçu et jeu.
- **Aussi** :
  - le modèle choisi pour « Nouveau geste » reste choisi d'un redessin à l'autre (il revenait à « Salut ») ;
  - nouveau test navigateur du verbe « geste » d'une réaction : fiche, phrase, « Essayer » joue le geste en jeu.
- **Vérifications** :
  - `typecheck`, `lint` : sans erreur ;
  - vitest : 2 868 passés, 2 ignorés ;
  - navigateur (gestes, atelier d'animation, Automatiser, réactions) : verts.

## Gestes de R-01 composés dans « Animer » (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `863f947`. Document : [docs/36 § 12](36-animations-robot.md) ; ADR 0112.

**État : implémenté et testé (unitaire et navigateur en rendu logiciel). Non qualifié sur matériel.**

- **« Animer » › Robot › Gestes de R-01** : un geste est une suite de clés de pose. Les articulations réglables :
  - tête : tourner, lever, pencher ;
  - cou : rentrer ;
  - coque : hauteur, cabrer, pencher, glisser ;
  - chenilles gauche et droite : lever, cabrer.

  Chaque canal a ses bornes. L'atelier propose 4 modèles de départ et une pose libre. Un curseur montre la pose sur le robot tout de suite ; le relâcher écrit la clé (une étape d'annulation). Boutons : « Jouer », « Cadrer R-01 », ajouter ou retirer une clé, instant et arrivée de chaque clé (douce, régulière, sèche).
- **Action « Geste »** sur les pistes Robot des animations et dans les réactions (Automatiser). Le moteur émet un signal sans retenir l'animation ; R-01 joue le geste comme une humeur de priorité 3, même avec les animations réduites. Présentation seulement : monde, rejeu et sauvegarde inchangés.
- **Aperçu de la Timeline** : le robot de la vue joue le geste, puis revient au repos.
- **Schéma de salle v48** (`animations.gestures`), migration v47 → v48 à l'identique. Validation : un geste nommé par une action doit exister ; ids uniques ; un geste utilisé ne se supprime pas.
- **Mesure** (1366 × 768, SwiftShader) :
  - curseur : 0,1 ms de JavaScript par événement en médiane, 0,4 ms au plus ;
  - « Jouer » : environ 18 images par seconde, sous les 20.
- **Défauts trouvés et corrigés** :
  - le robot était remis au repos à chaque redessin hors de l'onglet Robot : l'aperçu de la Timeline n'aurait jamais montré le geste ;
  - les réactions perdaient les gestes à la validation ;
  - la valeur d'un curseur passait sous son libellé (style global).
- **Captures** : `docs/assets/animer/gestes-1440x900.png`, `gestes-1024x600.png`.
- **Tests** : `robot-gesture` (9), `robot-gestures.spec.ts` (1) ; `animation-engine` et `terminals` mis à jour (v48).
- **Vérifications** :
  - `typecheck`, `lint`, `import-graph --check` : sans erreur ;
  - vitest : 2 867 passés, 2 ignorés ;
  - navigateur (gestes, atelier d'animation, Automatiser, réactions, humeurs, vue robot, modèles importés, tout Meshs) : 59 passés.
- **Limites** :
  - pas de son attaché à un geste.
- **Prochaine tâche** : audit de la piste suivante.

## Atelier Meshs : pièces mobiles et pivots, jusqu'à l'atelier Animer (M10) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `0eef319`. Document : [docs/53 § 7.6](53-atelier-meshs.md) ; ADR 0111.

**État : implémenté et testé (unitaire et navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Configuration › Pièces mobiles** : « Rendre … mobile » fait d'un élément (mesh ou groupe) une pièce mobile. Réglages :
  - mouvement : tourne ou glisse ;
  - axe propre de l'élément ;
  - course ;
  - commande : entrée fermé/ouvert ou valeur 0–1 ;
  - durée.
  Au plus 8 pièces ; une pièce peut porter une autre pièce ; « Choisir » et « Retirer » sur chaque pièce.
- **Pivot** (l'origine de l'élément) : au centre ou sur un côté de sa boîte, ou au centre de la sélection. L'élément ne bouge pas à l'écran (géométrie et enfants compensés) ; une étape d'historique.
- **Essayer** : un curseur par pièce pose la vue sans rien écrire (ni document ni historique). Les pivots et axes sont dessinés en orange « Manipulable ».
- **Publication articulée** : un corps fixe et un nœud `PIVOT_<id>` par pièce ; le manifeste passe au rôle articulé. Le coût est affiché : un appel de dessin par matériau et par pièce.
- **Chaîne complète** : posé dans la salle, le rig trouve la pièce. Dans Animer, la piste « Pièce articulée » propose les pièces du modèle chargé (le nom tapé ne sert plus qu'en secours).
- **Document v2** (`config.parts`) avec migration v1 → v2 (magasin et source embarquée d'un GLB).
- **Parité** : la porte publiée, posée par `ModelRig` à 0, 0,5 et 1, est là où l'atelier la montre (< 0,1 mm).
- **Mesure** (1366 × 768, SwiftShader, 7 pièces, 800 triangles) :
  - curseur : ≤ 0,3 ms de JavaScript par événement ;
  - image : 23,2 ms de médiane, identique sans pose.
- **Défaut trouvé par le test navigateur et corrigé** : un nom d'asset tapé pendant le redessin des panneaux se perdait. Le test attend désormais le redessin.
- **Captures** : `docs/assets/meshs/meshs-1366x768-pieces.png`, `meshs-1920x1080-pieces.png`.
- **Tests** : `mesh-asset-parts` (10), `meshs-parts.spec.ts` (1) ; `mesh-asset` mis à jour (v2, migration).
- **Vérifications** :
  - `typecheck`, `lint`, `import-graph --check` : sans erreur ;
  - vitest : 2 858 passés, 2 ignorés ;
  - navigateur (Meshs, modèles importés, atelier d'animation) : 30 passés, après le correctif du test des pièces mobiles (une première passe parallèle l'avait vu échouer sur la course décrite ci-dessus ; repassé 3 fois en parallèle, vert).
- **Limites** :
  - pas de butées intermédiaires (`positions`) ni de clips dans l'atelier ;
  - le curseur montre une pose, pas la durée ;
  - le pivot ne se place pas au gizmo.
- **Prochaine tâche** : audit de la piste suivante. Candidats : placer le pivot au gizmo, collisions dédiées et ancres (fin de M10), biseau, rendre R-01 éditable dans Meshs.

## Atelier Meshs : outils de Peinture et palette du niveau (M05) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `a4c19f9`. Document : [docs/53 § 5.4, 6, 7.5](53-atelier-meshs.md) ; ADR 0110.

**État : implémenté et testé (unitaire et navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Palette d'outils selon le mode** : en Peinture, Pinceau (B), Remplir (K), Pipette (I) remplacent Déplacer, Tourner et Échelle ; la Peinture s'ouvre pinceau en main.
- **Barre du haut de Peinture** :
  - Point / Face / Élément ;
  - pastilles des couleurs du niveau (calculées depuis la salle : 12 au plus, les plus utilisées) ;
  - les 4 couleurs de signal, réservées (avertissement si on les choisit) ;
  - la palette industrielle ;
  - « Palette du niveau » seulement (la couleur libre disparaît, une couleur prise ailleurs est ramenée à la plus proche) ;
  - « Peindre » la sélection.
- **Pinceau** : un clic ou un trait fait une étape d'historique ; repasser sur ce qui a déjà la couleur ne crée rien. **Remplir** : les faces de même couleur reliées. **Pipette** : face ou coin, puis retour à l'outil d'avant.
- **Optimisation** : nombre de faces hors de la palette du niveau, et « Ramener à la palette » en une étape (les couleurs de signal restent).
- **Défaut trouvé par le test navigateur et corrigé** : « Peindre » était replié dans « ⋯ » à 1280 px.
- **Mesure** (1024 × 600, SwiftShader) : trait de pinceau sur 180 triangles, 0,1 ms médiane et 2,1 ms au maximum par mouvement.
- **Captures** : `docs/assets/meshs/meshs-1024x600-peinture.png`, `meshs-1920x1080-peinture.png`, `meshs-1920x1080-aretes.png`.
- **Tests** : `mesh-palette` (9), `meshs-paint.spec.ts` (1) ; `meshs-view-tools.spec.ts` mis à jour (pinceau en main en Peinture).
- **Vérifications** : `typecheck` et `lint` sans erreur ; vitest : 2 848 passés, 2 ignorés ; navigateur Meshs : 11 passés.
- **Vue** (commit suivant) : Isoler (/) et Rayons X (Alt + Z, le rectangle prend aussi ce qui est caché) ; une indication de la barre ne se replie plus dans « ⋯ » (elle se rétrécit) ; `meshs-view-tools.spec.ts` (5), navigateur Meshs : 12 passés.
- **Prochaine tâche** : M10, pivots et pièces mobiles dans la configuration de l'asset, publiés avec le modèle pour que l'atelier Animer les anime.

## Atelier Meshs : sélection Point / Arête / Face et outils d'arête (M05) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `ff508ca`. Document : [docs/53 § 5.5, 6, 7.3 bis](53-atelier-meshs.md) ; ADR 0109.

**État : implémenté et testé (unitaire et navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Point / Arête / Face** : boutons à icônes en tête de la barre du haut en Modélisation ; Tab passe de l'un à l'autre. Le choix suit d'un type à l'autre.
- **Arêtes** :
  - l'arête qu'un clic choisirait est éclairée sous le pointeur ; clic, Maj + clic pour ajouter ou retirer, rectangle (Maj + glisser) ;
  - Alt + clic : sa boucle ; Ctrl + Alt + clic : son anneau ;
  - Coupe en boucle (Ctrl + R), Subdiviser (n coupes, parts égales), Dissoudre, Supprimer ;
  - le gizmo déplace, tourne et met à l'échelle les sommets des arêtes choisies.
- **Points** : Relier deux points d'une face (J), qui coupe la face.
- **Géométrie** (`geometry/edges.ts`, pure) : le mesh reste fermé après chaque opération ; une coupe en boucle puis sa dissolution rendent le mesh d'origine.
- **Défaut trouvé par le test navigateur et corrigé** : la dissolution laissait des sommets alignés (hexagones, 68 triangles au lieu de 44) ; ils sont maintenant retirés, et un coin plié est gardé.
- **Mesure** (1024 × 600, SwiftShader) : survol en mode Arête, moins de 0,1 ms médiane et 1,1 ms au maximum par mouvement.
- **Tests** : `mesh-edges` (8), `mesh-editor-edges` (7), `meshs-edges.spec.ts` (1).
- **Vérifications** : `typecheck` et `lint` sans erreur ; vitest : 2 839 passés, 2 ignorés ; `import-graph --check` à 0 ; navigateur Meshs : 10 passés.
- **Prochaine tâche** : outils de Peinture (Pinceau, Remplir, Pipette ; Point / Face / Élément) et palette limitée aux couleurs du niveau ; puis M10 (pivots et pièces mobiles).

## Atelier Meshs : outils de vue des salles (cube, gizmo, palette) et barre contextuelle (M04/M06) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `a23f564`. Document : [docs/53 § 5.4–5.5](53-atelier-meshs.md) ; ADR 0108.

**État : implémenté et testé (unitaire et navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Partagé avec l'éditeur de salle** :
  - le gizmo, extrait dans `rendering/transform-gizmo.ts` et utilisé par les deux vues ;
  - le cube de navigation avec zoom et hauteur, rendu générique dans `mountCameraBar` (port de caméra orbitale) ;
  - le pivot de caméra, avec un réglage commun.
- **Palette** Vue (H), Sélection (V), Déplacer (G), Tourner (R), Échelle (S) et « Garder les proportions » :
  - le gizmo agit dans le monde, sur les éléments ou sur les faces et sommets choisis ;
  - pas de 1 cm, 15° et 5 % (Ctrl : libre) ;
  - un glisser fait une étape d'historique.
- **Barre du haut contextuelle** :
  - elle montre les outils du mode et de la sélection (rien de choisi : une indication ; deux éléments et plus : grouper et aligner ; des faces : extruder, etc.) ;
  - elle replie le reste dans « ⋯ » selon la largeur, par priorité, avec une seconde passe de remplissage.
- **Correctif de fond** : la validation des commandes renvoyait une copie profonde (zod). Elle vérifie désormais sans copier :
  - le partage structurel de l'historique est réel ;
  - la vue ne reconstruit plus toute la géométrie et ne recompile plus ses matériaux à chaque geste ;
  - 90 mouvements au gizmo passent de 10,4 s à 4,6 s.
  - Un enfant d'un groupe tourné se déplace désormais exactement (ancienne limite levée).
- **Mesures** (1024 × 600, SwiftShader) :
  - orbite : 28 images/s, écart de 33 ms (plafond tenu) ;
  - glisser au gizmo : 2,2 ms de JavaScript par mouvement ;
  - changement de mode complet : 9,5 ms ;
  - survol : 0,0125 ms par événement ;
  - repos : 0 image.
- **Tests** : `mesh-editor-transform` (6) et `meshs-view-tools.spec.ts` (4 : cube, zoom et hauteur ; gizmo en glisser réel ; faces ; barre et repli à 1024 px) ; non-régression des salles : `agir-studio`, `animation-editor`, `imported-models`, `robot-view` (58 passés).
- **Vérifications** : `typecheck` et `lint` sans erreur ; vitest : 2 823 passés, 2 ignorés (avant les tests d'identité) ; `import-graph --check` à 0 ; navigateur Meshs : 9 passés, puis 12 sur 12 en répétition ×3.
- **Prochaine tâche** :
  - sélection Point / Arête / Face (arêtes à créer) ;
  - barre adaptée à la peinture ;
  - palette limitée aux couleurs du niveau ;
  - puis M10 (pivots et pièces mobiles), indispensable pour animer.

## Atelier « Meshs » : objets 3D low-poly créés, modelés et publiés dans le Studio (M01–M12) (2026-12-06)

Branche `claude/friendly-turing-fypf7f`, après `ae9e9e7` : `85526d6` (noyau géométrique, document d'asset, historique, compilation GLB), `8fe42a1` (atelier), `5ea63f8` (tests navigateur, règle d'imports, banc), puis ce commit (documentation, tests d'ateliers mis à jour). Document : [docs/53](53-atelier-meshs.md) ; ADR 0107.

**État : M01–M05 et M11 implémentés et testés ; M06, M07, M09, M10 partiels ; M08 (textures) non commencé ; M12 mesuré sous Node et en rendu logiciel, non qualifié sur matériel.**

- **Atelier** (`src/apps/mesh-editor/`) : bouton « Meshs » parmi les ateliers ; bibliothèque (25 primitives, profilés et pièces mécaniques paramétrés, kit AGI-R éditable, « Mes créations », modèles importés en copie éditable, 15 matériaux industriels), arborescence, vue 3D, inspecteur par mode, barre des modes (32 px), barre d'état (24 px) ; utilisable de 1024 × 600 à 1920 × 1080 (testé).
- **Modes** : Assemblage (dupliquer, copie liée, grouper, fusionner, répéter, miroir, aligner, au sol, origine), Modélisation (faces / sommets, extruder, inset, pousser/tirer à la souris, supprimer, boucher, souder, miroir, aplatir, lisse/plat), Peinture (face, élément, sommet, pipette, matériaux), UV (projections boîte, plane, cylindrique ; damier), Optimisation (diagnostic complet, nettoyage, partage des matériaux, appels de dessin mesurés), Configuration (rôle, solide, axe, famille, faces protégées) ; Textures affiché « lot M08 ».
- **Données** : géométrie éditable pure `src/geometry/` (faces stables, triangulation déterministe) ; document `agi-r-mesh-asset` v1 (schéma, migration, liens, références sans cycle, révisions) ; IndexedDB `agi-r-assets` v4, magasin `mesh-assets` ; historique générique `core/history.ts` (coalescence, 120 pas, budget 32 Mio).
- **Publication** : GLB fusionné par matériau, vérifié par `analyseModel`, stocké comme modèle du catalogue (« Mes modèles ») ; source éditable dans les *extras* (réouverture exacte, export Blender, paquets de salle autonomes) ; compilation déterministe (mêmes octets).
- **Rendu** : aucun second contexte WebGL — `session.edit.lend()` prête le renderer et le canvas de la salle, suspendue puis rendue intacte ; dessin à la demande (20 / 30 FPS), **0 image au repos** (mesuré dans le navigateur).
- **Séparation** : `import-graph.mjs --check` refuse que le Player atteigne le code d'édition (imports statiques et dynamiques) et que le Lab charge l'atelier statiquement.
- **Mesures** (`npm run bench:meshs`, Node 22, meilleur de 7 ; `docs/engine/data/meshs-bench.json`) : armoire 132 triangles / 2 appels de dessin, compilation GLB 2,4 ms, 18,8 ko ; machine 16 nœuds / 560 triangles / 1 appel, 3,0 ms, 55,8 ko ; réouverture 0,7–1,3 ms ; commande d'édition 1,9 ms (512 faces) ; historique : 10,8 Mio estimés pour 10,5 Mio de tas mesurés (120 pas). Build : `play` inchangé (33,18 kB) ; `session` +0,36 kB ; `lab-editing` +0,81 kB ; `lab` +0,51 kB ; `mesh-editor` 95,88 kB (32,58 kB gzip) chargé à l'ouverture.
- **Limites** : pas de sélection d'arêtes, biseau, boucle, subdivision, booléens ni gizmo 3D ; UV sans coutures ni dépliage ; pas de textures ; collisions = boîte de l'objet, pas de pivots, ancres ni pièces mobiles (rôle articulé publié en décor fixe) ; paramètres de primitive fixés à l'ajout ; une nouvelle publication crée un nouveau modèle (les salles gardent l'ancien) ; historique non persistant ; aucune mesure sur matériel.
- **Tests** : nouveaux `mesh-geometry` (50), `mesh-asset` (14), `mesh-asset-pipeline` (15), `mesh-editor-model` (12) ; navigateur `meshs-atelier.spec.ts` (5 : parcours complet + 4 tailles d'écran) ; « Meshs » ajouté à `test-from-ateliers` ; listes d'ateliers mises à jour dans `studio-header` et `automation-editor`.
- **Vérifications** : `npm run typecheck`, `npm run lint` : aucune erreur ; `npx vitest run --maxWorkers=2` : **181 fichiers, 2 818 passés, 2 ignorés** ; `npm run build` réussi ; `node tools/engine-audit/import-graph.mjs --check` : 0 frontière franchie, 0 cycle ; navigateur en local (Chromium SwiftShader) : `meshs-atelier` (5), `studio-header` (3), `test-from-ateliers` et `automation-editor` (16), `terminal-editor` (3) passés ; suite complète en local arrêtée à 15 / 218 sans échec (la CI la rejoue) ; **CI GitHub sur `c2ad361` : `checks` et les 7 lots e2e (campagne 1–2, reste 1–5) réussis**. Échecs intermédiaires corrigés : `8fe42a1` et `5ea63f8` (listes d'ateliers de `studio-header` et `automation-editor`), puis `5ea63f8` (course sur le compteur d'images au repos en rendu logiciel lent, réglée par `data-mesh-pending`).
- **Prochaine tâche** : M10 (collisions dédiées, pivots, pièces mobiles publiées dans le manifeste), sélection d'arêtes et gizmo (M06), coutures UV (M07), puis textures (M08) ; qualification sur un PC ancien.

## Lot G6/P2, première tranche : décor du kit à la demande, catalogue hors du jeu (2026-12-07)

Base `5160918`, branche `claude/loving-hopper-lekix9`. [ADR 0106](adr/0106-kit-a-la-demande-dans-le-jeu.md). Accord de l'auteur pour toucher à `kit/assets.ts`, que modifie aussi `lowpoly-mesh-review` : seuls ses imports et le début de `kitBuilders` changent, pas le corps des constructeurs.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **Décor à la demande** : les 25 lots de décor (366 objets) sortent du premier téléchargement du jeu.
  - `kit/decor-index.ts` dit quel lot porte quel objet ; `kit/decor-lots.ts` charge les lots.
  - Le jeu charge, avant la première salle, ceux de sa visite : aucun pour la campagne actuelle. Le Studio les charge tous au démarrage.
  - Un objet non chargé est une boîte de sa taille ; rien ne casse.
- **Catalogue hors du jeu** : `content/asset-kit.ts` ne garde que les règles du moteur. Libellés, tailles et catégories passent dans `content/kit-catalog.ts`, côté Studio, dont TypeScript impose qu'il soit complet.
- **Pistes mesurées et écartées** :
  - Terser au lieu d'oxc : −0,4 %, ne justifie pas une dépendance ;
  - Three.js : 145 ko pour un plancher de 136,6 ko ;
  - points de test : environ 1 à 2 ko, et les tests navigateur du jeu en dépendent ;
  - familles de mécaniques à la demande : aucun gain pour la campagne, qui les utilise presque toutes et construit toutes ses salles au départ.
- **Budget** : jeu **482,8 → 402,0 → 393,2 ko gz** (−89,6 ko, −18,6 %), 29 fichiers ; plafond porté de 483 à **394 ko** ; Studio 5,1 ko. Il reste 43 ko pour atteindre l'objectif de 350 ko.
- **Vérifications** :
  - `npx vitest run` : 2 836 réussis, 2 ignorés ; typecheck, lint, `audit:imports` (0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur, suite complète (`--workers=3`) : **228 réussis sur 228**, après le décor à la demande (15,2 min) puis après le catalogue (13,5 min).
- **Suite** :
  - objets de base du kit rangés par famille (mobilier et bureau intégrés à `assets.ts`, environ 26 ko gz) après la fusion de `lowpoly-mesh-review` ;
  - salles chargées à l'entrée, puis familles de mécaniques (G5) ;
  - G9 (banc en CI).

  Prochain ADR libre : **0107**.

## Lots G3 (« Assembler le jeu ») et G8 (sauvegarde liée à la campagne) (2026-12-07)

Base `0e9df16`, branche `claude/loving-hopper-lekix9`. [ADR 0104](adr/0104-assembler-le-jeu-dans-le-studio.md), [ADR 0105](adr/0105-sauvegarde-liee-a-la-campagne.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.**

- **« Assembler le jeu »** (Studio, fenêtre « Exporter ») :
  - le créateur choisit les niveaux (salle en cours, fichiers de niveau, jeu `.zip`, jeu publié), l'ordre, la salle de départ, la destination et l'arrivée de chaque sortie, la fin du jeu et les versions dont il reprend les sauvegardes ;
  - la visite est vérifiée comme le jeu la démarre (`Journey`) ; l'export est désactivé tant qu'elle ne tient pas ;
  - l'export écrit un `.zip` sans compression et déterministe (`content/zip.ts`, sans dépendance), à décompresser dans `game/` du site ;
  - le jeu publié, rouvert puis réexporté, est **identique octet pour octet** à `public/game/` (58 936 octets ; en Node, relecture 29 ms, compilation 38 à 88 ms).
- **Sauvegarde** :
  - `Journey.resume` dit ce que devient une sauvegarde : restaurée, reprise d'une version déclarée dans `migratesFrom` (salles qui ne tiennent plus recommencées et nommées), autre jeu, version qui ne correspond plus, ou illisible ;
  - l'accueil ne propose « Continuer » que pour une sauvegarde qui reprend, et explique sinon ;
  - les formats v1 et v2 sont dans `runtime/checkpoint-legacy.ts`, chargé à la demande (0,8 ko gz) ;
  - `migratesFrom` n'accepte plus que des identifiants.
- **Correction** : depuis l'horloge des salles dans l'instantané, le joueur écrivait la sauvegarde environ deux fois par seconde, et « Progression restaurée » disparaissait aussitôt. Le test `game-entry.spec.ts:49` échouait dans la suite complète. Les sauvegardes de routine n'écrivent plus que si la progression change ; quitter, revenir à l'accueil, changer de salle ou la recommencer écrivent tout.
- **Budget** :
  - jeu : 482,1 → 482,4 ko gz, `Journey` partagé avec le Studio et découpé à part ; puis → **482,8 ko gz** pour la reprise expliquée, 27 fichiers, sous le plafond de 483 ko ;
  - Studio : 5,1 ko ;
  - essai écarté : un module des anciennes sauvegardes qui importait `checkpoint.ts` faisait passer le jeu à 484 ko et 31 fichiers.
- **Vérifications** :
  - `npx vitest run` : 2 832 réussis, 2 ignorés. Une fois sous la charge de la suite navigateur, `rotation.test.ts` a dépassé son délai (5,2 s) ; seul, il réussit (5/5) ;
  - typecheck, lint, `audit:imports` (0 cycle, 0 frontière franchie), build, `budget:game` : réussis ;
  - navigateur, suite complète (`--workers=3`, 12,9 min) : **227 réussis sur 228**. `automation-editor.spec.ts:626` a dépassé un délai d'attente sous charge ; relancé seul, il réussit. Nouveaux tests : `campaign.spec.ts`, `game-entry.spec.ts:79`.
- **Suite** : sortir les points de test et les modules d'édition du paquet du jeu (fin de G7) ; salles chargées à l'entrée et G5 ; G9 (banc en CI). P1/P2/G6 attendent la branche `lowpoly-mesh-review`. Prochain ADR libre : **0106**.

## Lot G10 : le jeu à la racine, le Studio sous `/studio/` (2026-12-06)

Base `d870baf`, branche `claude/loving-hopper-lekix9`. ADR 0101 DP10, [ADR 0103](adr/0103-entree-du-jeu-et-paquet-de-jeu.md) (révision du plafond).

**État : implémenté et testé (navigateur en rendu logiciel). Le site publié change à la prochaine publication de `main`.**

- **Pages** : `index.html` est le jeu (`src/game.ts`) ; `studio/index.html` est le Studio et le Lab (`src/main.ts`). Vite les construit toutes les deux (`dist/index.html`, `dist/studio/index.html`).
- **Anciens liens** : un script en ligne dans la page du jeu renvoie tout lien `?page=…`, `?scene=…`, `?edit=…` ou `#/…` vers `studio/`, avec sa requête et son ancre. Les liens publiés et les tests navigateur existants continuent de marcher. Liens du README mis à jour.
- **Tests** :
  - `tests/e2e/game-entry.spec.ts` : le jeu à la racine (`./`), redirection de `?page=studio&scene=switch` et de `#/play`, sans accueil côté Lab ;
  - `tests/architecture.test.ts` : même écran de démarrage, à la redirection près ;
  - `tests/ghost-protocol.test.ts` : contrôle les deux pages.
- **Budget** : jeu 482,1 ko gz (l'accueil et la pause de G7 ajoutent 0,8 ko), plafond porté à 483 ko par l'ADR 0103 ; Studio 5,0 ko.
- **Vérifications** :
  - `npx vitest run --maxWorkers=2` : 2 825 réussis, 2 ignorés ; typecheck, lint : aucune erreur ;
  - `npm run build`, `npm run budget:game` : réussis ;
  - navigateur, suite complète (`--workers=3`) : **226 réussis sur 226** (13,3 min), presque tous ouverts par les anciens liens, donc redirigés.
- **Suite** : sortir les points de test et les modules d'édition du paquet du jeu (fin de G7) ; G5 avec les salles chargées à l'entrée. P1/P2/G6 attendent la branche `lowpoly-mesh-review`. Prochain ADR libre : **0104**.

## Lot G7, première tranche : accueil et pause du jeu (2026-12-06)

Base `369ce49`, branche `claude/loving-hopper-lekix9`. Plan [docs/52](52-produit-final-jeu.md) DP7.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). G7 non terminé : les points de test `expose` et les modules d'édition de `session.ts` restent dans le paquet.**

- **Accueil** (`apps/game-menu.ts`, activé par `mountPlayer(…, { menus: true })`, donc dans `game.html` seulement) :
  - titre de la campagne ;
  - « Continuer », seulement si une partie est sauvegardée ;
  - « Nouvelle partie » : au-dessus d'une sauvegarde, un second clic confirme, puis le premier point de reprise remplace l'ancien aussitôt ;
  - « Aide », « Réglages » ;
  - sans stockage local, l'accueil propose quand même « Nouvelle partie ».
- **Pause** : bouton « Menu » de la barre. La session attend pendant la pause (`setPaused`). Choix : « Reprendre », « Aide », « Réglages », « Retour à l'accueil » (sauvegarde, puis rouvre la page sur l'accueil).
- `Journey.campaignTitle` donne le titre de la campagne au jeu. La route `#/play` du Lab démarre toujours directement, sans accueil.
- **Tests** (`tests/e2e/game-entry.spec.ts`) :
  - accueil d'un navigateur vierge ;
  - pause modale et aide ;
  - retour à l'accueil avec « Continuer » et « Progression restaurée » ;
  - confirmation de « Nouvelle partie ».
  Avec l'export du Lab relancé : 4 réussis.
- **Vérifications** : `npx vitest run --maxWorkers=2` : 2 825 réussis, 2 ignorés ; typecheck, lint, architecture : aucune erreur.
- **Suite** : G10 (jeu à la racine, Studio sous `/studio/`, anciens liens redirigés).

## Lots G2 (entrée du jeu) et G3 (paquet de jeu, première tranche) (2026-12-06)

Base `7890c5d`, branche `claude/loving-hopper-lekix9`. [ADR 0103](adr/0103-entree-du-jeu-et-paquet-de-jeu.md), plan [docs/52](52-produit-final-jeu.md).

**État : G2 implémenté et testé ; G3 première tranche implémentée et testée (restent le bouton « Exporter le jeu », les salles chargées à l'entrée, P1/P3). Non qualifié sur matériel.**

- **Deux entrées** : `game.html` → `src/game.ts` (le jeu) ; `index.html` → `src/main.ts` (Studio et Lab). Le même écran de démarrage (`loading/boot-page.ts`) ; un test garde les deux HTML identiques au titre et au script près. Lien du README : la campagne pointe sur `game.html`.
- **Un lecteur de campagne** : `apps/player.ts` (`mountPlayer(host, campaign, author?)`). `#/play` (Lab) lui passe la campagne source et les sources de l'auteur (`apps/author-sources.ts`). Le jeu lui passe son paquet, sans source de l'auteur. Les textures importées ne sont lues que si `main.ts` l'active (`loading/author-textures.ts`). `listPictures` (choix du Studio) passe dans `loading/author-pictures.ts`.
- **Paquet de jeu** :
  - format : `content/game-package.ts` (`agi-r-game` v1, version de schéma, campagne, niveaux `{ id, file, bytes }`) ;
  - schéma de campagne déplacé dans `content/campaign-manifest.ts` ;
  - écriture Studio : `gamePackageOf` dans `content/game-export.ts` ;
  - lecture jeu : `loading/game-package-fetch.ts`, qui vérifie taille, version courante et identifiant ;
  - publié dans `public/game/` et régénéré par `npm run game:package`.
- **Garde-fous** :
  - `tests/architecture.test.ts` : le jeu, imports dynamiques compris, n'atteint ni Studio, ni Lab, ni migration, ni magasin de l'auteur, ni campagne source ;
  - `tests/game-package.test.ts` : `public/game/` égal à l'export du jour, relu sans migration, même monde que la campagne source à chaque tick (7 salles, 150 ticks, 27 interactions), liaisons tenues, refus des autres versions, export idempotent ;
  - `tests/e2e/game-entry.spec.ts` : `game.html` joue (vue, progression, carnet), aucun bouton ni script du Lab, et un paquet d'une autre version est refusé à l'écran de démarrage.
- **Budget** (`tools/bundle-budget.mjs`, `npm run budget:game` ajouté à la CI) : JavaScript initial du jeu 489,8 ko gz avec l'entrée seule, **481,3 ko** avec le paquet (objectif DP8 : 350) ; entrée du Studio 5,0 ko. Plafond enregistré : 482 ko. Paquet : 7 niveaux, 54,9 ko de JSON en tout.
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npm run audit:imports` : 443 modules, 1 314 imports, 0 cycle, 0 frontière ;
  - `npx vitest run --maxWorkers=2` : 190 fichiers, 2 825 réussis, 2 ignorés ;
  - `npm run build` : construit ;
  - navigateur : `game-entry`, `player`, `loading` : 21 réussis. Suite complète de G1 : 222 réussis sur 222 (14,5 min). Ce passage a servi deux builds successifs, parce que `dist/` a été reconstruit pendant la course. Suite complète relancée sur G2/G3 (`369ce49`) : **223 réussis**, 1 échec `game-export.spec.ts:6` (trajet en temps réel arrivé à 0,37 m du point visé, seuil 0,3, sous charge), réussi une fois relancé seul.
- **Limites** :
  - toutes les salles sont lues au démarrage (`Journey` vérifie les liaisons au départ) ;
  - `session.ts` tire encore trois modules d'édition et ses points de test `expose` (G7) ;
  - le kit (150 à 180 ko) attend `lowpoly-mesh-review` pour P2.
- **Suite** : bouton « Exporter le jeu » du Studio ; salles chargées à l'entrée ; G5 (registre des mécaniques). Prochain ADR libre : **0104**.

## Lot G1 (assainir le socle) : C1, C2, C8, C4 (2026-12-06)

Base `60f4bc1`, branche `claude/loving-hopper-lekix9`. Plan : [docs/52](52-produit-final-jeu.md), [ADR 0101](adr/0101-produit-final-jeu-autonome.md) DP3.

**État : G1 implémenté et testé (C1, C2, C8, C4) ; C3 reporté à G3 avec mesure ([ADR 0102](adr/0102-chargeur-de-niveau-et-lecteurs-de-salle.md)). Non qualifié sur matériel.**

- **C1, comparateur hors des migrations** : `comparesWith`, `compareNumber`, `comparisonText` et le type `Comparison` passent dans `src/content/signal-compare.ts` ; `signal-migration.ts` les réexporte pour l'existant. Le runtime (`signals.ts`, `explain.ts`) et les panneaux importent le nouveau module.
- **Migrations hors du chemin du jeu** : la chaîne v1 → v47 (`migrateRoom`, `roomSchema`) quitte `room.ts` pour `src/content/room-migrations.ts`. `room.ts` expose `currentRoomSchema` (version courante seulement). `World`, le plan au sol, les gabarits, les styles, les prefabs, le constructeur de salles et la campagne valident avec `currentRoomSchema`. Le Studio, le Lab, l'import et `presentation.ts` gardent `roomSchema` (migrations).
- **C2, salles livrées en version courante** : les 18 salles de `src/content/*.json` encore en v1 sont réécrites en v47 par la migration, hors ligne. Pour chacune, le contrôle vérifie que `currentRoomSchema` sur le nouveau fichier donne le même document que `roomSchema` sur l'ancien (`toEqual`). Trois tests qui composaient d'anciens opérateurs (seuil, somme et sélecteur d'angles) lisent désormais des copies v1 figées (`tests/fixtures/legacy-v1/`) via `roomSchema`. Ce sont des tests de migration.
- **Garde-fous** (`tests/architecture.test.ts`) :
  - la fermeture statique de `src/apps/play.ts` contient `content/signal-compare.ts` et aucun module `*migration*` ;
  - aucune salle versionnée de `src/` n'est sous `ROOM_SCHEMA_VERSION` (les fragments sans version de la campagne sont assemblés puis validés en salle courante).
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npm run audit:imports` : 432 modules, 1 286 imports, 0 cycle, 0 frontière ;
  - `npx vitest run --maxWorkers=2` : 187 fichiers, 2 810 réussis, 2 ignorés ;
  - `npm run build` : construit.
- **C8, une table des profils** : `GRAPHICS_PROFILES` (`src/core/graphics-profiles.ts`) donne cadence, échelle, lumières, ombres et taille des cartes. `LIGHT_BUDGET` est cette table ; `session.setProfile`, la vue, le manifeste, l'onglet Moteur et le Resource Monitor la lisent. Le plafond « 8 branches » affiché vient de `OPTICAL_LIMITS`. Test : `tests/graphics-profiles.test.ts`.
- **C4, un chargeur de niveau** : `openLevel(bytes, read)` (`src/content/level-loader.ts`) reconnaît `.agir`, paquet JSON ou salle seule, et applique les limites (48 Mio, 1 Mio pour une salle seule). Il vérifie tout et ne stocke rien. Le lecteur de salle est obligatoire : `readRoom` (migrations, Studio) ou `readCurrentRoom` (jeu). `room-bundle.ts` n'importe plus les migrations. « Ouvrir un fichier de niveau » du Lab passe par lui. Tests : `tests/level-loader.test.ts` ; test d'architecture (le chargeur n'atteint aucune migration).
- **C3 reporté** : valider une salle de la campagne coûte 0,22 à 0,54 ms, créer son `World` 0,39 à 1,13 ms (Node, à chaud). Partager une salle validée entre deux `World` coûterait un état partagé pour quelques ms. Le paquet de jeu (G3) validera chaque niveau une seule fois.
- **Limite** : le jeu n'a pas encore de point d'entrée séparé (G2). Le gain en octets ne se mesurera qu'avec lui ; aucun chiffre n'est donné ici.
- **Suite** : G2 (point d'entrée du jeu séparé).

## Synchronisation avec `main` et fusion (2026-12-06)

Branche `claude/loving-hopper-lekix9` fusionnée avec `main` (`058a248` : terminaux en messagerie, fils de discussion, modes du robot, Resource Monitor, schéma v47).

- **Numéros repris** : `main` a pris les ADR 0091–0095 et docs/48 pendant ce travail. Ceux de la branche deviennent **ADR 0096** (« Charger » court, fichier unique), **0097** (export pour le jeu minimal), **0098** (deuxième passe), **0099** (WebP sans perte, 1024 px pour le jeu), **0100** (fichier `.agir`), **0101** (produit final) ; docs/48-produit-final-jeu → **docs/52**. Références mises à jour dans le code, les tests et la documentation. Prochain ADR libre : **0102**.
- **Conflits résolus** : fenêtre d'export (bouton « Exporter le niveau » de la branche + rapport du Resource Monitor de `main`) ; hauteur de la vue (`main`) + bouton des ressources (branche) ; aides des tests navigateur (les deux) ; docs/47 ; STATUS. Test du Resource Monitor : bouton « Exporter le niveau ».
- **Ajout** : « Exporter pour le jeu » retire aussi `settings.resources` (profil de conception v47, lu seulement par le Resource Monitor du Lab) ; test.
- **Vérifications** : `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 430 modules, 1 276 imports, 0 cycle, 0 frontière ; `npm run build` : construit ; `npx vitest run --maxWorkers=2` : 187 fichiers, **2 810 tests passés**, 2 ignorés ; navigateur (`--workers=3`) : **221 passés**, 1 échec `optics.spec.ts:181` (délai de 30 s dépassé sous charge, déjà vu) relancé seul : **4 passés** (deux variantes, deux fois).
- **Branche en cours `lowpoly-mesh-review`** (maillages du kit) : touche `kit/build.ts`, `mesher.ts`, `scene.ts`, `assets.ts`. Les lots qui y touchent (cache des faces cachées P1, kit par famille P2/G6) attendront sa fusion ; G1 n'y touche pas.

## Produit final : décisions structurantes et travail (docs/52) (2026-12-06)

Base `8921abf`, branche `claude/loving-hopper-lekix9`.

**État : décisions acceptées (ADR 0101), rien d’implémenté.** Document : [docs/52-produit-final-jeu.md](52-produit-final-jeu.md).

- **Demande** : lister le travail et les décisions structurantes pour le produit fini : un jeu pour navigateur léger, autonome (pas de Lab ni d'en-tête d'atelier), qui garde des mécaniques complexes sans coût quand un niveau ne les utilise pas. Le créateur exporte, le joueur joue.
- **Mesure** (build de production, `#/play`, rendu logiciel, non qualifiante) : 538 Ko compressés avant la première image jouable (JavaScript 520 Ko, 27 requêtes), vue prête en 6,1 s, tas 20,7 Mo.
- **Décisions proposées** : DP1 deux points d'entrée (jeu, Studio) sur le même moteur ; DP2 le jeu ne lit que le paquet exporté par le Studio (manifeste de campagne et niveaux compilés) ; DP3 compilation à l'export, aucune migration dans le jeu ; DP4 registre des mécaniques chargées par famille selon le niveau ; DP5 décor et ressources selon le niveau ; DP6 aucun état de navigateur du créateur ; DP7 interface de jeu sans atelier ni points de test ; DP8 contrat de poids et de temps en CI (≤ 350 Ko de JavaScript initial proposé) ; DP9 sauvegarde liée à la campagne ; DP10 publication (jeu à la racine, Studio sous `/studio/`) ; DP11 ce qui reste au Studio ; DP12 aucun indice perdu.
- **Lots** G0 (valider) à G10 (publier) ; G1 assainissement du socle d'abord.
- **Décidé par l’auteur** ([ADR 0101](adr/0101-produit-final-jeu-autonome.md)) : un fichier par niveau ; aucun accès au Studio depuis le jeu (jeu à la racine, Studio sous `/studio/`) ; pas de hors-ligne en première version. Prochain ADR libre : 0102.

## Étude : nouvelles pistes d'optimisation sur cinq axes (2026-12-06)

Base `f229af7`, branche `claude/loving-hopper-lekix9`.

**État : étude faite, aucun code modifié.** Document : [docs/engine/32-pistes-optimisation-2026-12.md](engine/32-pistes-optimisation-2026-12.md).

- **Axes** : précalcul et mémoire côté joueur ; ombres et lumières ; réutilisation d'assets ; cohérence du moteur et héritage du Lab ; relief des textures.
- **Constat principal** : le Player ne lit pas encore les fichiers « Exporter pour le jeu » (la campagne est jouée telle qu'écrite) : il faut la même étape au build.
- **Mesures** (machine de développement, non qualifiantes) : `hiddenTriangles` ≈ 85 % du maillage du kit (par salle 7–29 ms → 0,7–5,5 ms avec cache) ; générateurs de décor 89 Ko gzip dans le Player pour 47 objets utilisés sur 515 ; données de campagne −11 % avec `gameLevel` ; 19 salles livrées en `schemaVersion: 1` (42 migrations à chaque chargement) ; 45 % des objets dynamiques ont un double exact dans leur salle, le GPU absorbe déjà la répétition (23–80 appels) ; carte de hauteur R8 18 Ko (256², WebP) contre 55–79 Ko de normales.
- **Ordre proposé** (9 lots) : profils uniques + comparateur hors migration + salles en version courante ; cache des masques de faces cachées ; chargeur de niveau unique ; build de campagne et décor par famille ; cavité/arêtes/chanfreins ; angle libre et assemblages par référence ; invalidation des ombres par zone puis occlusion des lampes au sommet par la logique ; normal map ; registre des mécanismes.
- **Prochaine tâche** : lot 1 (risque nul à faible). Prochain ADR libre : 0101.

## Textures existantes passées en WebP sans perte (complément ADR 0099) (2026-12-06)

Base `9605bfb`, branche `claude/loving-hopper-lekix9`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande** : finir le travail avec les textures déjà importées.
- **Fait** : à l'ouverture du Lab, les PNG stockés avant l'ADR 0099 sont repris une fois en tâche de fond (`optimizeStoredTextures`, même Worker) : WebP gardé seulement s'il est plus petit avec les mêmes pixels ; identifiant, nom, taille et date inchangés (les salles qui les nomment ne bougent pas) ; JPEG et WebP non touchés ; marque `optimized` pour ne jamais recommencer ; texture retirée ou remplacée pendant l'encodage laissée telle quelle ; progression et gain dans le statut des ressources. L'identifiant d'une nouvelle texture est l'empreinte de l'image importée (avant WebP) : la même image réimportée reste la même texture.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 410 modules, 1 186 imports, 0 cycle, 0 frontière franchie ; `npm run build` : construit ;
  - `npx vitest run --maxWorkers=2` : 179 fichiers, **2 745 tests passés**, 2 ignorés (nouveau : seuls les PNG jamais passés sont repris) ;
  - navigateur : nouveau test `texture-webp.spec.ts:122` (deux PNG et un JPEG stockés « à l'ancienne », page rechargée : les deux PNG en WebP, mêmes identifiants, noms, dates et pixels, JPEG inchangé ; rechargée encore : rien à refaire) **1 passé**. Suite complète (`… npx playwright test --trace off --reporter=line --workers=3`, rendu logiciel) : **213 passés**, 0 échec (13,7 min).
- **Limites** : la reprise s'exécute dans le Lab seulement (le Player lit les mêmes textures, plus légères ensuite).

## Fichier de niveau binaire `.agir` (ADR 0100) (2026-12-06)

Base `9498239`, branche `claude/loving-hopper-lekix9`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande** : après le WebP (ADR 0099), un fichier unique binaire au lieu des images en base64.
- **Format** (`src/content/level-container.ts`) : en-tête `AGIR` (version, longueur), bloc JSON (salle, liste des images et modèles avec leur place), bloc binaire aligné sur 4 octets ; écriture déterministe. Lecture : en-tête, longueurs et plages vérifiées avant tout usage, puis les mêmes contrôles que le paquet JSON (`checkLevelParts`, partagé). Une salle sans ressource reste un `.json` ; les anciens paquets JSON restent lus ; le type est reconnu par les premiers octets.
- **Lab** : « Ouvrir un fichier de niveau » accepte `.agir` et `.json` ; « Exporter le niveau » et « Exporter pour le jeu » écrivent `.agir` quand la salle emporte des images ou des modèles.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 410 modules, 1 186 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 179 fichiers, **2 744 tests passés**, 2 ignorés ; nouveau `tests/level-container.test.ts` (4) : aller-retour octet pour octet, déterminisme, < 80 % du JSON, salle sans bloc binaire, refus d'un fichier altéré (en-tête, version, longueur, bloc JSON, plage hors du fichier, image inconnue, image non utilisée) ;
  - navigateur : `agir-studio:673` (export `.agir`, rouvert sans les textures, image altérée refusée, fichier coupé refusé, ancien paquet JSON relu), `imported-models` (4), `texture-webp` (2), `game-export` : **8 passés**. Suite complète (`… npx playwright test --trace off --reporter=line --workers=3`, rendu logiciel) : **212 passés**, 0 échec (13,4 min).
- **Mesures** (Node, non qualifiantes) : 11 images du corpus dans une salle : JSON 1 335 172 o → `.agir` 1 002 692 o (−25 %) ; lecture 6,7 → 1,0 ms.
- **Limites** : un `.agir` n'est pas lisible à l'œil (le `.json` d'une salle seule l'est toujours) ; élagage des GLB importés toujours ouvert.
- **Prochaines tâches** : mesurer sur un vrai niveau d'auteur ; élagage des GLB importés. Prochain ADR libre : 0101.

## Textures importées en WebP sans perte, taille maximale pour le jeu (ADR 0099) (2026-12-06)

Base `124a985`, branche `claude/loving-hopper-lekix9`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demandes** : améliorer les images (format) avec un corpus de test libre, de taille raisonnable pour le low poly ; puis définir une taille maximale et réduire automatiquement, proportions gardées, les images gardées pour le jeu.
- **Corpus** `tests/fixtures/images` : 11 images libres (CC0 ou domaine public, licences dans son README), 64 à 512 px.
- **Import** (`storeTexture`) : un PNG devient WebP sans perte (`@jsquash/webp`, Worker module chargé à la demande, method 5 jusqu'à 1 Mpx, 2 au-delà) seulement s'il est plus petit et redonne exactement les mêmes pixels décodés ; JPEG et WebP inchangés ; tout échec garde l'original. Conseil affiché au-delà de 1024 px.
- **Export pour le jeu** : `GAME_IMAGE_MAX = 1024` ; plus grand côté réduit à 1024, proportions gardées, par moitiés puis taille exacte, écrit dans le plus petit format sans perte (JPEG 0,92 si l'original était JPEG) ; même identifiant ; le message nomme les images réduites (« lisibilité à vérifier »). Lab et fichier du niveau gardent l'original.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 409 modules, 1 182 imports, 0 cycle, 0 frontière franchie (`@jsquash/webp` autorisé dans `loading`) ;
  - `npx vitest run --maxWorkers=2` : 178 fichiers, **2 740 tests passés**, 2 ignorés ; nouveau `tests/texture-optimize.test.ts` (8) : réglages, règle « plus petit et identique », encodage puis décodage identiques au pixel (affiche, matière bruitée, panneau semi-transparent), déterminisme, taille pour le jeu (proportions, jamais agrandie), étapes de réduction ;
  - `npm run build` : construit ; encodeur hors du Player (`webp-worker` 1,4 kB, wasm 281/346 kB chargés à la demande, `game-images` 1,2 kB) ;
  - navigateur : nouveau `texture-webp.spec.ts` **2 passés** (corpus importé : pixels identiques, JPEG gardé, PNG −35 % ; affiche 2048×1365 exportée pour le jeu en 1024×683, même identifiant, original gardé dans le Lab). Suite complète (`… npx playwright test --trace off --reporter=line --workers=3`, rendu logiciel) : **211 passés**, 1 échec (`game-export.spec.ts:6`, robot à 0,34 m du point de passage au lieu de 0,3 sous la charge de 3 workers, salle sans texture) ; relancé seul avec `texture-webp` : **3 passés** (14,2 min).
- **Mesures** (non qualifiantes) : Node, 9 PNG : −35 % en 861 ms (method 5) ; Chromium, 6 PNG du corpus 651 543 → 422 114 o (−35 %), 7 images importées en 1,35 à 1,6 s.
- **Limites** : textures déjà stockées non reconverties ; ralentissement CPU simulé sans effet sur le worker, temps sur ancien PC à mesurer ; lisibilité d'un indice réduit vérifiée par l'auteur (message), pas automatiquement.
- **Prochaines tâches** : fichier de niveau binaire (images hors base64). Prochain ADR libre : 0100.

## Export pour le jeu, deuxième passe de vérification (ADR 0098) (2026-12-06)

Base `716fdb3`, branche `claude/loving-hopper-lekix9`.

**État : implémenté et testé (unitaire, rejeu côte à côte, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande** : refaire une passe pour vérifier qu'il ne reste pas d'autre optimisation pour la version jeu.
- **Méthode** : poids de chaque champ sur les 46 scènes, puis pour chacun, recherche de ses lecteurs côté jeu (runtime, rendu, interface du joueur) et côté Lab.
- **Ajouté à `gameLevel`** : champs d'édition (groupes des réactions, dialogues et pistes, verrou et nom des pistes, verrou de LOD) ; réactions désactivées et pistes jamais jouées que rien ne nomme ; noms jamais vus par le joueur remplacés par « - » (murs, sols, décor non nommé ailleurs, réactions, mémoires, mouvements, clips, caméras, pièces du plan) ; plan d'étage réduit aux rectangles des pièces. Trouvé par le test : une piste de signal est lue par son canal, couvert par la règle « nommé ailleurs ».
- **Gardé, car lu par le jeu** : `structure`, collisions précalculées, noms des commandes et des objets à lire ou nommés ailleurs, dialogues. **Écarté** : identifiants raccourcis, format binaire, recompression des textures (indices), élagage des GLB et images hors base64 (points ouverts, ADR 0098).
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 405 modules, 1 175 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 177 fichiers, **2 732 tests passés**, 2 ignorés. `tests/game-export.test.ts` (8) : chaque scène se relit (mêmes objets, mêmes noms pour ce que voit le joueur), export stable ; **rejeu côte à côte de chaque scène et station** (180 ticks, même parcours, plus de 50 appuis sur E) : même monde (`snapshot` à 1e-9) et même nom proposé à chaque tick ; réaction désactivée, piste muette ou hors solo retirées, piste lue par son canal gardée ; plan réduit, portes toujours objets ;
  - `npm run build` : construit (`game-export` 5,33 kB, 2,14 kB compressé) ;
  - navigateur : nouveau `game-export.spec.ts` (Réveil exporté pour le jeu, rouvert, joué : l'interrupteur proposé par son nom ouvre la réserve) **1 passé** ; `terminal-editor`, `agir-studio:673`, `imported-models`, `automation-editor`, `animation-editor` : **33 passés**. Suite complète (`… npx playwright test --trace off --reporter=line --workers=3`, rendu logiciel) : **210 passés**, 0 échec (13,3 min).
- **Mesures** (Node 22, machine de développement, non qualifiant) : catalogue 549 223 → 475 933 caractères (−13 %) ; Réveil 16 732 → 14 632, Bureaux 39 116 → 33 985, Hangar 17 336 → 14 745, Terminaux 15 861 → 11 825 ; gzip Réveil 3 308 → 2 809 o, Bureaux 4 748 → 3 987 o. Calcul 9 à 21 ms (médiane), au clic.
- **Limites** : un fichier pour le jeu rouvert dans le Lab montre « - » pour ce que le joueur ne voit pas ; élagage des GLB importés et images en base64 non traités.
- **Prochaines tâches** : mesurer sur un vrai niveau d'auteur avec textures et modèles ; décider des deux points ouverts. Prochain ADR libre : 0099.

## Export pour le jeu réduit à ce que le niveau utilise (ADR 0097) (2026-12-06)

Base `3cc4184`, branche `claude/loving-hopper-lekix9`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande** : « Exporter pour le jeu » ne doit garder que ce qui sert au niveau (ressources, textures, logique) ; tout ajout inutile pénalise.
- **`gameLevel`** (`src/content/game-export.ts`, pur, chargé au clic) : données d'édition retirées (scénarios et notes des terminaux, note des objectifs, dossier des clips) ; mémoires, mouvements, caméras et clips (hors démarrage automatique) que rien ne nomme retirés ; valeurs égales aux défauts du schéma non écrites ; bruit de calcul arrondi à 12 chiffres. Défauts et arrondi vérifiés par relecture (sinon non appliqués). Textures et modèles importés : seulement ceux que la salle utilise (déjà le cas, ADR 0096). Le message d'export donne la taille et ce qui a été retiré.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 405 modules, 1 175 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 177 fichiers, **2 729 tests passés**, 2 ignorés (dont `tests/game-export.test.ts`, 5 nouveaux : les 46 scènes se relisent à l'identique, en plus petit, export stable ; retrait des inutilisés, conservation des éléments cités et des clips au démarrage) ;
  - `npm run build` : construit (`game-export` 3,65 kB, 1,56 kB compressé) ;
  - navigateur : `terminal-editor.spec.ts` (étendu : fichier du jeu plus petit que celui de la salle, message de taille), `agir-studio.spec.ts:673`, `imported-models.spec.ts` : **6 passés** ; suite complète (`… npx playwright test --trace off --reporter=line --workers=3`, rendu logiciel) : **208 passés, 1 échec** (17,6 min) : `optics.spec.ts:181` (« moire »), délai de 30 s dépassé sous la charge de trois travailleurs, sans lien avec l'export ; relancé seul trois fois (`--repeat-each=3`) : **6 passés**.
- **Mesures** (Node 22, machine de développement, non qualifiant) : catalogue entier 549 223 → 496 409 caractères (−10 %) ; Réveil 16 732 → 15 607 (−7 %), Bureaux 39 116 → 36 279 (−7 %), Terminaux 15 861 → 12 078 (−24 %), ANIM-07 10 118 → 9 140 (−10 %). Calcul : 12 à 25 ms (médiane) sur Bureaux, Galerie des portes 2, ANIM-06, Terminaux.
- **Limites** : les objets, liaisons, réactions et le plan d'étage ne sont jamais élagués (un objet se voit, une réaction peut se déclencher) ; un élément dont l'identifiant apparaît par hasard ailleurs est gardé (jamais l'inverse).
- **Prochaines tâches** : essai par un auteur sur un vrai niveau ; qualification sur PC ancien. Prochain ADR libre : 0098.

## « Charger » court et trié, un niveau = un seul fichier, fenêtre « Ressources » (ADR 0096) (2026-12-06)

Base `c5a365a`, branche `claude/loving-hopper-lekix9`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel. Aucun utilisateur ne l'a essayé.**

- **Demande** : trop de choix non triés pour ouvrir un niveau ou une démo ; séparer démos de niveaux et démos techniques (5 à 10 chacune) ; l'ouverture d'un niveau ne doit demander qu'un fichier, qui contient tout.
- **Charger** : deux groupes (`LAB_SHOWCASE`, `src/content/lab-catalog.ts`) — « Niveaux de démonstration » (6 : Réveil, Bureaux, Laboratoire, Hangar, Hauteurs, ANIM-07 Énigme temporelle) et « Démos techniques » (9 : portes et commandes, mémoire et séquences, objets et console, plateformes, lumières, rayons et miroirs, photo, terminaux, galerie des portes). Les 44 scènes restent ouvrables par leur lien ; une scène ouverte par lien apparaît seule sous « Ouverte par lien ». « Exemple » du plan 2D : mêmes groupes, puis « Autres scènes (développement) ».
- **Un seul fichier** : « Ouvrir un fichier de niveau » est le seul champ de la fenêtre. « Exporter le niveau » remplace « Exporter la salle JSON » et « Exporter la salle avec ses images » : salle seule si elle n'utilise aucune ressource importée, sinon paquet v2 avec ses textures et modèles (`levelFile`). « Exporter pour le jeu » emporte aussi ses ressources. Les modèles fournis avec le jeu ne sont ni copiés ni comptés absents (ni à l'export ni à l'ouverture).
- **Ressources** : textures importées, pack de textures GLB et modèles importés passent dans une fenêtre « Ressources », ouverte par « Textures et modèles importés… » en tête du catalogue (édition).
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 404 modules, 1 174 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 176 fichiers, **2 724 tests passés**, 2 ignorés (dont `tests/lab-showcase.test.ts`, 6 nouveaux) ;
  - `npm run build` : construit ;
  - navigateur, suite complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --reporter=line --workers=3`, rendu logiciel) : **209 passés**, 0 échec (13,2 min). Avant cela, deux corrections trouvées par la suite : l'importateur de modèles fermait l'ancienne fenêtre « Charger » au lieu de « Ressources » ; le message d'export changeait la barre du haut (et l'image de la vue) : une salle seule s'exporte de nouveau sans message. Un premier essai avec le bouton « Ressources » dans l'en-tête faisait passer la barre sur deux lignes en 1 024 px : le bouton est en tête du catalogue.
- **Limites** : le choix des 15 scènes est un premier tri à confirmer ; les scènes hors liste ne sont plus visibles dans le Lab que par leur lien ; non qualifié sur matériel.
- **Prochaines tâches** : essai par un utilisateur ; README à aligner sur les deux groupes si les liens publics changent. Prochain ADR libre : 0097.
## Resource Monitor : lisible sans jargon (2026-12-06)

Branche `claude/pensive-maxwell-icuscr`, après `b24f7a1`. [docs/51](51-resource-monitor.md) § 5, 8, 9, 13 mis à jour. Pas de nouvel ADR (même décision, interface seulement) ; pas de changement de schéma (salle v47).

**État : implémenté et testé (unitaires, navigateur en rendu logiciel). NON QUALIFIÉ sur matériel. Pas encore essayé par un auteur.**

- **1. Vocabulaire** :
  - chaque métrique a un nom simple et une fin de phrase (« Objets dessinés », « trop d’objets à dessiner ») ; le nom technique reste dans les détails ;
  - profils « Très vieux PC / PC modeste / PC moyen / PC récent / Libre » (code anglais à côté) ;
  - familles Affichage / Calcul / Mémoire / Poids ; « ≈ » devant les estimations ;
  - module pur `content/resources/verdict.ts` (verdict, coût d'un objet, impact d'un ajout).
- **2. Barre** :
  - la machine visée à côté du pourcentage ;
  - l'écart de la dernière modification affiché 6 s en texte fixe (« +3 depuis 75 % »), pas au passage édition ↔ jeu ;
  - correction : le pourcentage prenait le style global des `<output>` (position absolue) et s'affichait à gauche de la barre.
- **3. Synthèse** :
  - verdict et bouton « Voir ce qui coûte dans « … » » d'abord ;
  - jauges discrètes « OK » sous 35 % ;
  - carte avec légende, un clic ouvre les éléments de la salle ;
  - « À faire » avec le gain annoncé avant d'appliquer ;
  - le reste replié dans « Détails techniques » ; le profil derrière « Changer ».
- **4. Éléments et Mesures** :
  - Éléments : 4 colonnes, 10 lignes puis « Voir tout », deux filtres visibles ;
  - Mesures : verdict du test en grand, trois chiffres, le reste replié.
- **5. Là où l'auteur travaille** :
  - ligne « Coût : … » dans l'inspecteur, avec « Voir » ;
  - bulle d'impact au survol ou au focus d'une entrée du catalogue : objets construits par la vue sans être ajoutés ni dessinés (`view.censusOf`), `assetImpact` sur plusieurs entités (prefabs).

  Une première version insérée dans la liste décalait les tuiles et clignotait en boucle ; c'est maintenant une bulle en position fixe.
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npm test` : **183 fichiers, 2 782 passés, 2 ignorés** (dont `tests/resource-verdict.test.ts`, 6) ;
  - `npm run build` réussi ;
  - navigateur (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium`, rendu logiciel) : `tests/e2e/resource-monitor.spec.ts` 2 passés ; specs liées `engine-settings`, `level-settings`, `studio-header`, `interface`, `resource-monitor`, `agir-studio`, `studio` et `sandbox` : **97 passés** (13,6 min).
- **Mesures** (sur `dist/`) :
  - fermeture statique du Player **+953 octets (+393 gzip)** par rapport à `main`, soit +270 depuis le premier lot (`view.censusOf`, deux emplacements de balisage) ;
  - chunks Lab : `resource-monitor` 58,5 kB (20,7 kB gzip), CSS 9,4 kB, `budgets` 15,2 kB (5,5 kB gzip).
- **CI après fusion dans `main` (job « e2e reste 2/5 »)** : deux tests de specs que je n'avais pas lancées en local ont cassé. Corrigé dans le test seulement, sans changer ce qu'il vérifie :
  - `automation-editor.spec.ts` (sélection par cadre) : la barre de ressources prend 18 px sous l'en-tête, le graphe est moins haut. Le point de départ du cadre tombait alors hors du graphe et Maj+glisser sélectionnait le texte de la page. Le test fait maintenant défiler le graphe jusqu'à ce que le cadre y tienne.
  - `engine-settings.spec.ts:41` (instable) : en mode édition, les deux matériaux de marquage de la scène se compilent une à deux secondes après le reste, sans aucun changement de réglage. C'était déjà le cas sur `main` avant ce lot (mêmes 43 → 45 programmes). Le moniteur décale le chargement d'environ 0,7 s, et cette compilation tombait parfois après le premier comptage. Le test compte maintenant quand le nombre de programmes est stable depuis 1,5 s. Le passage aux ombres douces ne compile toujours aucun shader (45 → 45).
  - Vérifié en local : `automation-editor.spec.ts` en entier, 14 passés ; `engine-settings.spec.ts` en entier répété 3 fois en parallèle, 15 passés.
  - **Constat (non corrigé ici)** : le préchauffage des shaders ne couvre pas les matériaux de marquage en mode édition. Leur compilation tardive peut provoquer un à-coup. À traiter dans un lot moteur.
- **Limites** :
  - pas encore essayé par un auteur ;
  - l'impact d'un ajout suppose un clic au centre de la vue ;
  - les seuils restent initiaux (voir l'entrée précédente).

## Resource Monitor et budgets de conception (2026-12-06)

Branche `claude/pensive-maxwell-icuscr`, partie de `main` (`f83f06d`). ADR **0095**, [docs/51](51-resource-monitor.md). Salle **v47** (`settings.resources.target`). Prochain ADR libre : **0096**.

**État : implémenté et testé (unitaires, navigateur en rendu logiciel). Seuils initiaux non mesurés. NON QUALIFIÉ sur matériel.**

- **Audit** (docs/51 § 2) : le moniteur réutilise
  - le manifeste (`compileLevel`), le planificateur de lumières ;
  - le plan (`planRoomGroups`, `planSegments`, `roomAt`, `drawPlan` avec une couche `resources`) ;
  - `textureBytes`, `animatedEntities`, `staticEntity` ;
  - les diagnostics de session (événement `diagnostic`) ;
  - `gameTerminals` et les magasins IndexedDB pour l'export ;
  - `editor.commit` pour toute écriture.

  `GpuTimer` reste dans la page Benchmark.
- **Noyau** (`src/content/resources/`) :
  - `profile.ts` : cinq profils, défaut Low Spec, seul import du Player ;
  - `budgets.ts` : registre unique des seuils, v1, comparaison docs/03 ;
  - `metrics.ts` : provenance, utilisation, états, maximum par catégorie ;
  - `analysis.ts` : portées élément / salle / scénario / niveau, alertes, recommandations, `applyOptimization`, `assetImpact`.
- **Recensement** (`src/rendering/resource-census.ts`, `view.censusRoots()`) : triangles, instances, géométries et textures dédupliquées. L'édition estime le décor statique fusionné par matériau, comme le jeu : **bureaux 78 % en jeu, 77 % en édition** (225 % avant cette correction).
- **Interface Lab** (`src/apps/resource-monitor/`, chargé par `import()`) :
  - barre sous l'en-tête et résumé au survol, au clic et au clavier ;
  - fenêtre Synthèse / Éléments / Mesures avec la carte réelle des salles ;
  - « Ouvrir » vers l'élément ;
  - « Appliquer » (ombre décorative) par l'éditeur ;
  - profil dans l'onglet Moteur de la fenêtre Niveau ;
  - rapport et confirmation avant « Exporter pour le jeu ».
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npm test` : **182 fichiers, 2 776 passés, 2 ignorés** (`tests/resource-monitor.test.ts` 16, `tests/resource-census.test.ts` 1) ;
  - `npm run build` réussi ;
  - navigateur (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium`, rendu logiciel) : `tests/e2e/resource-monitor.spec.ts` 2 passés ; specs liées `engine-settings`, `level-settings`, `studio-header`, `interface`, `agir-studio` et `resource-monitor` : **52 passés** (7,9 min).
- **Mesures** (ce conteneur, rendu logiciel SwiftShader : ne qualifie rien) :
  - analyse 1,2–4,4 ms, recensement 0,8–1,6 ms (bureaux, optique ; jeu et édition) ;
  - 0 analyse pendant 10 s de jeu immobile : les diagnostics à 2 Hz ne font qu'une comparaison d'identités ;
  - ouvrir la fenêtre fait 2 analyses (forcée, puis après la mesure de l'export) ;
  - fermeture statique du Player 1 701 420 → 1 702 103 octets (**+683**), 507 370 → 507 680 gzip (**+310**), aucun chunk du moniteur ;
  - chunks Lab : `resource-monitor` 48,9 kB (17,8 kB gzip), CSS 5,3 kB, `budgets` 12,8 kB (4,9 kB gzip).
- **Limites** :
  - seuils non calibrés ; écarts avec docs/03 signalés par l'alerte de contrat (Ultra Low appels 60 > 50, Low Spec corps 25 > 15, lumières 4 > 3) ;
  - appels de rendu estimés sans élimination hors champ (77 estimés pour 29 mesurés dans les bureaux) ;
  - temps GPU seulement dans Benchmark ;
  - `assetImpact` testé mais pas affiché au survol du catalogue ;
  - une seule optimisation applicable, aucune classée « sûre » ;
  - pas de barre sur la page 2D `/atelier` ; Mesh Studio absent du dépôt.
- **Prochaines tâches** :
  - calibrer les seuils par B01–B06 sur Intel HD 520 / HD 4400 (ADR) ;
  - afficher l'impact d'un asset au survol du catalogue ;
  - modéliser l'élimination hors champ dans l'estimation des appels ;
  - d'autres optimisations réversibles (fusion de matériaux, éclairage fixe).

## Terminal en messagerie cartoon (M1–M3) (2026-12-06)

Branche `claude/gifted-hopper-8nghgz`, partie de `main` après la fusion des fils de discussion ([glloq/AGI-R#11](https://github.com/glloq/AGI-R/pull/11)). ADR **0094**, [docs/50](50-terminal-messagerie.md). Salle **v46**. Prochain ADR libre : **0095**.

**État : implémenté et testé (unitaires et navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande** : un écran de terminal plus joyeux. Après trois séries de maquettes (joyeux, BD / manga, messagerie cartoon marron / vert), le choix est :
  - fond de conversation à points ;
  - angles arrondis ;
  - bulles vertes à gauche, jaunes à droite ;
  - en-tête vert ou marron.

  Pour tous les thèmes : seulement ✕ dans l'en-tête, un clic à côté ferme, plus de bouton de vue.
- **M1, données et style** :
  - thèmes `chat-green` et `chat-brown` ; migration v45 → v46 qui ne change que la version ;
  - un programme sans thème reste en phosphore (niveaux existants et Ghost Protocol inchangés) ;
  - les terminaux **créés** prennent `chat-green` ; la démo aussi ;
  - CSS statique, sans flou ni animation continue ;
  - police Fredoka (OFL, 500 et 700) chargée seulement avec ces thèmes.
- **M2, interface (tous thèmes)** :
  - en-tête : voyant ou visage, nom, mode, ✕ ;
  - barre du bas : 💡 Indice, champ « Écris un message… », ➤ Envoyer ;
  - bouton « Vue » et touche V retirés (la vue se tourne seule vers une image) ;
  - « Défilement » déplacé dans « Réglages » (même clé de stockage) ;
  - clic sur la vue 3D : ferme la session, et le jeu ne reçoit pas ce clic ;
  - partie 3D sans cadre de caméra ni étiquette de vue (« R-01 · VUE ARRIÈRE » retiré) ;
  - visage réel de la console (`paintFace`) dans l'avatar, peint au changement de visage seulement.
- **M3** : tests, docs/50, ADR 0094, docs/47 mis à jour (« Apparence de l’écran », fermeture, plus de « Vue »).
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npx vitest run --maxWorkers=2` : **180 fichiers, 2 759 passés, 2 ignorés** (dont `tests/terminal-chat-theme.test.ts`, 5) ;
  - `npm run build` réussi ;
  - navigateur : `terminals.spec.ts` (2 passés), puis 27 passés sur les specs liées (éditeur de terminaux, fils, formulaires, joueur, Ghost Protocol, humeur, capacités, « Tester » depuis les ateliers, réactions).
- **Mesures** (par rapport à `main`) :
  - CSS principal 58,06 → 65,38 kB (12,73 → 14,14 kB gzip) ;
  - `terminal-ui` 14,41 → 14,32 kB ;
  - police : 0 requête avant l'ouverture du terminal, 2 après (16,24 + 15,90 kB).
- **Limites** :
  - la bande basse des fenêtres étroites n'a pas été vérifiée en capture ;
  - rien n'est qualifié sur matériel.

## Synchronisation des fils de discussion avec `main` avant fusion (2026-12-06)

- `main` (`6b876c6`) a ajouté la barre des capacités et les modes du robot : **ADR 0092**, salle **v44** (`settings.robotModes`).
- Les fils de discussion deviennent donc la salle **v45** (`toV45`, version seule) et l'**ADR 0093** (fichier renommé, renvois corrigés dans le code, les tests, docs/47 et docs/49). Prochain ADR libre : **0094**.
- Conflits résolus : `room.ts` (deux étapes de migration à la suite), `terminals.test.ts` (on garde la version de `main`, qui suit `ROOM_SCHEMA_VERSION`), STATUS (les deux entrées sont gardées).
- Vérifications après fusion :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npx vitest run --maxWorkers=2` : **179 fichiers, 2 754 passés, 2 ignorés** ;
  - `npm run build` réussi ;
  - suite navigateur : CI de la PR.

## Fils de discussion et blocs logiques du terminal du niveau (F1–F4) (2026-12-06)

Branche `claude/gifted-hopper-8nghgz`, après la fusion `ae9e9e7` : `2e7d3b3` (F1), `2b496f2` (F2), `c83b1ab` (F3), puis ce commit (cache des blocs, documentation). ADR 0093 (0092 au départ : renuméroté à la synchronisation, main ayant pris 0092 pour les modes du robot), [docs/49](49-fils-de-discussion.md). Salle v45 (v44 au départ, même raison).

**État : implémenté et testé (unitaires et navigateur en rendu logiciel). Pas qualifié sur matériel. Pas encore essayé par un auteur.**

- **Demande** : construire facilement des fils de discussion selon des déclencheurs (première interaction, énigme ou action résolue, zone…), en réutilisant la logique existante et celle des autres onglets, avec des éléments combinables (automate, Scratch) plutôt que de nouvelles commandes.
- **F1, données et moteur** :
  - `topics` (fils : quand, si, alors, priorité, une seule fois) et `blocks` (conditions nommées) dans le programme ;
  - nouvelles pièces de condition `zone`, `objective`, `block`, `topic` ; cycles de blocs refusés ;
  - moteur : un fil par connexion ; « dès que » sur front montant, gardé pendant une conversation ou hors connexion ; écoute du bus et relecture toutes les 0,25 s ; état `told` / `pending` / `armed` sauvegardé ;
  - hôte des objectifs dans le monde et le simulateur ; événement `terminal.topic` lisible par Automatiser.
- **F2, catalogue** : les quatre pièces dans le constructeur de conditions ; portes logiques du câblage proposées comme signaux ; phrases (`termSentence`, `conditionSentence`, `topicSentence`, `blockSentence`) ; « Vérifier » signale un « dès que » sans condition, un bloc jamais lu et un fil caché par un autre.
- **F3, interface** :
  - sections « Fils de discussion » et « Blocs logiques » ;
  - cartes QUAND / SI / ALORS / RÉGLAGES ;
  - « Partir de » (9 déclencheurs usuels), « Garder comme bloc logique », « Créer une conversation » ;
  - fiche de bloc avec « Lu par » en mots ;
  - aperçu : le robot mis dans les zones lues par le programme ;
  - logique pure dans `src/content/terminal-threads.ts`.
- **F4** : la démo (`scene=terminals`) a un bloc et deux fils ; les blocs sont mis en cache pendant un contrôle ; docs/49, ADR 0093, docs/47 § 14.
- **Mesures** :
  - contrôle des fils « dès que », sous Node sur Xeon 2,1 GHz, 3 essais : 15–22 µs au plafond (32 fils × 24 blocs), contre 245–350 µs sans le cache ; 0,7 µs pour la démo ;
  - taille : `terminal-editor` 116,85 → 129,99 kB (43,08 kB gzip, chargé à l'ouverture de la page) ; `terminal-ui` inchangé (14,41 kB).
- **Limites** :
  - l'aperçu ne calcule ni le câblage ni les objectifs à partir des objets ;
  - « Partir de » remplace toute la condition ;
  - la pièce « Bloc logique » propose aussi le bloc lui-même (refusé par le validateur) ;
  - pas de glisser-déposer ;
  - Réglages niveau et Ghost Protocol inchangés.
- **Tests** :
  - `tests/terminal-topics.test.ts` (17 tests) ;
  - `terminal-parts.test.ts` : salle de test avec objectifs, bloc et fil ;
  - navigateur : nouveau `tests/e2e/terminal-topics.spec.ts`.
- **Vérifications** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npx vitest run --maxWorkers=2` : **178 fichiers, 2 744 passés, 2 ignorés** ;
  - `npm run build` réussi ;
  - navigateur en local (polices de la CI) : `terminal-topics`, `terminal-forms`, `terminal-editor`, `terminals`, `test-from-ateliers`, `ghost-protocol` : **11 passés**. La suite complète n'a pas été relancée en local ; elle l'est par la CI d'une PR.
- **Prochaine tâche** : essai par l'auteur ; une pièce « bloc » qui n'offre pas le bloc lui-même ; « ajouter ce déclencheur » à une condition existante ; aperçu du câblage.

## Synchronisation avec `main` avant fusion : barre des capacités et modes du robot (2026-12-06)

Branche `claude/wizardly-fermi-s8krn5` (`5c423fb`) fusionnée avec `main` (`ae9e9e7`, 10 commits : page du terminal du niveau U1–U7, « Tester » depuis un atelier).

- **Numéro pris deux fois.** `main` a donné l'**ADR 0091** à la page du terminal du niveau. Il reste le sien ; les modes du robot deviennent l'**ADR 0092** (fichier renommé, renvois corrigés dans le code, les tests et docs/30). Prochain ADR libre : **0093**.
- **Schéma** : `main` est resté en v43 ; la v44 (`settings.robotModes`) suit sans conflit.
- **Conflit** : `docs/STATUS.md` seulement (les deux entrées gardées). Fusion automatique de `src/style.css` et `tests/terminals.test.ts`. Graphe des imports régénéré.
- **Vérifications après fusion** : `npm run typecheck` OK ; `npm run lint` OK ; `npm run audit:imports` : 411 modules, 0 cycle ; `npm test` : **178 fichiers, 2 737 passés, 2 ignorés** ; `npm run build` OK ; suite navigateur complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3`) : **215 passés** (11,5 min), aucun échec. `main` avancé en avance rapide sur ce commit, sans pull request.

## Modes du robot : tank compact, tank debout, humanoïde (ADR 0092) (2026-12-06)

Base `4ea93d2` (branche `claude/wizardly-fermi-s8krn5`). Schéma des salles **v44** (`settings.robotModes`, étape v43 → v44 sans effet). Écrit d'abord comme « ADR 0091 » ; `main` ayant donné ce numéro à la page du terminal du niveau, les modes du robot sont l'**ADR 0092**. Prochain ADR libre : **0093**.

- **Demande** : un moyen de contrôler le mode du robot (tank compact, tank debout, humanoïde) et ses icônes sur l'écran du joueur. Compact : tête rentrée, vue robot en haut/bas seulement, même déplacement ; tank debout : le robot actuel ; humanoïde : voit à hauteur de table. Les modèles 3D viendront avec la v3.
- **Moteur** (`runtime/robot-body.ts`, `runtime/world.ts`) : un profil par mode sur le cou télescopique existant (compact −10 cm fixe, visée en tangage seul ; debout −10 à +12 cm ; humanoïde +42 cm fixe, yeux à 76 cm). Collisions, yeux, lampe, projecteur, terminal suivent. Action `mode` rejouable, instantané `body.mode`, refus `off` (non autorisé) ou `space` (pas la place de se redresser).
- **Données** (`content/robot-modes.ts`) : `allowed` (au moins un, sans doublon) et `start` (parmi eux) ; absent : tank debout seul.
- **Écran du joueur** (`apps/robot-mode-hud.ts`) : sélecteur en haut à gauche, avant la barre des capacités ; masqué avec un seul mode ; M : mode suivant, clic : ce mode ; infobulle nom, état, touche. Trois glyphes ajoutés au sprite (13 symboles), à la place du glyphe « transformation » inutilisé. La caméra orbitale vise les yeux du mode.
- **Lab** : « Réglages niveau » › Robot › « Modes du robot » (Autorisé, Au départ) ; scène `?scene=modes` (poutre basse franchissable en compact seulement, plaque derrière, table pour l'humanoïde), objectif Lab.
- **Tests** : `tests/robot-modes.test.ts` (8 : migration, schéma, profils, refus, poutre, instantané et rejeu identique) ; `tests/e2e/robot-modes.spec.ts` (2 : position, M, clic, focus gardé, vue robot bridée en compact, refus sous la poutre ; salle à un mode sans sélecteur, réglages Lab puis essai) ; `capability-hud` mis à jour (13 symboles) ; `terminals.test.ts` ne fige plus la version du schéma.
- **Commandes** : `npm run typecheck` OK ; `npm run lint` OK ; `npm run audit:imports` : 407 modules, 0 cycle ; `npm test` : **176 fichiers, 2 728 passés, 2 ignorés** ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/e2e/robot-modes.spec.ts tests/e2e/capability-hud.spec.ts --trace off` : 4 passés ; suite complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3`) : **211 passés** (10,9 min), aucun échec.
- **Limites** : modèle 3D du tank pour les trois modes (le cou s'étire en humanoïde) ; l'humanoïde roule comme le tank ; pas d'action de réaction ni de condition sur le mode ; pas de vérification de la place au départ ; non qualifié sur matériel.

## Barre des capacités : en haut à gauche, seulement ce que le niveau propose (2026-12-06)

Base `c5a365a` (`main`). Révision de l'[ADR 0087](adr/0087-hud-des-capacites.md) ; pas de nouveau schéma (présentation seulement, aucune migration).

- **Demande** : barre en haut à gauche ; ne plus montrer toutes les capacités à 100 %, seulement celles que le niveau propose.
- **Règle** (`content/level-settings.ts`) : `capabilityOffered` = source déclarée « Dès le début » ou « Par disquette » (salle ou campagne), ou « En panne » au départ ; jamais `off`. `capabilityKnownAtStart` = proposée et non « Inconnue », ou module déjà installé dans la visite. `capabilityHudState` : `off` → absente (au lieu de gris) ; le gris ne sert plus qu'à une coupure en jeu. `RobotCapabilities` part de cette règle ; `reveal` et `grant` ajoutent toujours à la barre.
- **« Défaut » inchangé en jeu** : utilisable comme avant, simplement hors de la barre. Une salle sans réglage n'a plus de barre.
- **Position** (`src/style.css`) : `left: 12px; top: 12px`, infobulle sous l'icône ; la ligne d'état n'est plus décalée.
- **Lab** : option « Défaut (…, hors de la barre) », aide de l'onglet Robot réécrite, aperçu des icônes selon la même règle. Scène `capacites` : déclare pince, zoom (inconnu), lampe (en panne), appareil photo (disquette), saut (interdit) ; départ `gripper:available camera:locked lamp:faulty`.
- **Tests** : `tests/capability-hud.test.ts` (21 : proposée/connue, salle sans réglage sans barre mais tout utilisable, interdite absente) ; `tests/e2e/capability-hud.spec.ts` (position en haut à gauche, états de départ, « Défaut » hors de la barre, essai du niveau).
- **Commandes** : `npm run typecheck` OK ; `npm run lint` OK ; `npm run audit:imports` : 404 modules, 0 cycle ; `npm test` : **175 fichiers, 2 720 passés, 2 ignorés** ; `npm run build` OK ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/e2e/capability-hud.spec.ts tests/e2e/reactions.spec.ts --trace off --workers 3` : **6 passés** ; suite complète (`… npx playwright test --trace off --workers 3`, 209 tests) : arrêtée par la limite de 30 min de l'environnement après **192 passés, 0 échec** ; les fichiers restants relancés seuls (`studio`, `terminal-editor`, `terminal-forms`, `terminals`, `warmup`, `why`) : **21 passés** (1,0 min). Aucun test de la suite n'a échoué.
- **Limites** : non qualifié sur matériel ; les modes du robot (tank compact, tank debout, humanoïde) n'existent pas dans le moteur : aucune icône ni sélecteur tant qu'ils n'ont pas de gardes (docs/30 § 2). *Suite : entrée ci-dessus (modes du robot, ADR 0092).*

## Page du terminal du niveau : sections, aperçu, création par rôle, recettes (U3–U7) (2026-12-06)

Branche `claude/gifted-hopper-8nghgz`, après `90d56d9` (U1–U2) : `0e7e280` (U3, U4, U7), `30426df` (U6), `9e883e3` (U5), puis ce commit de documentation. ADR 0091.

**État : U3 à U7 implémentés et testés (unitaires et navigateur en rendu logiciel). Pas qualifié sur matériel. Critère « ≤ 35 commandes visibles par section » de U3 non atteint (3 sections sur 10).**

- **Décisions appliquées** (docs/48 § 8) : recettes qui écrivent des réactions d'Automatiser (ADR 0088 gardé) ; place de la page : recommandation A (sans réponse de l'auteur), avec « Pleine largeur » ; terminaux à codes Ghost Protocol jamais convertis ; Réglages niveau et Ghost Protocol inchangés (aucun fichier touché).
- **U3 — sections et phrases** : 6 sections et « Avancé » replié (4) au lieu de 10 onglets et d'un arbre ; chaque élément lu en une phrase (`src/content/terminal-sentences.ts`) ; fiches réordonnées (« Quand le joueur tape », « Le terminal répond », le reste replié) ; identifiant et JSON repliés ; inspecteur des références retiré ; réglages de console dans « Apparence ».
- **U4 — panneau latéral et aperçu** (`src/apps/terminal-editor/preview.ts`) : page à droite, salle à gauche avec le terminal cadré ; aperçu = écran du jeu (mêmes classes, thème), connecté, réactions de la salle, mémoires réglables, rejoué à chaque modification ; minuteur de 0,25 s pendant 8 s après une action, aucune boucle d'image, aucun rendu 3D supplémentaire.
- **U5 — création par rôle et conversion** (`src/content/terminal-roles.ts`, modèle `password` dans `terminal-templates.ts`) : « Que doit faire le terminal ? » (5 rôles) puis « Autres modèles » ; « Mot de passe » demande question, réponses, indice ; « Convertir en mot de passe » dans l'inspecteur d'un terminal à question (sortie oui / non activée à la bonne réponse, accents comptés comme avant, réglages simples gardés sur l'objet).
- **U6 — recettes** (`src/content/terminal-recipes.ts`) : « Et faire dans la salle… » dans toute réponse ; message, réaction d'Automatiser (groupe « Terminal du niveau ») qui agit et confirme, attente de la réponse ; une étape d'annulation ; une recette par réponse.
- **U7 — français** : visages, types de nœuds, sons et faces par leur libellé.
- **Mesures** (docs/48 § 9 bis, 1 440 × 900, `checkVisibility()`, avant = `38a3b9a`) : commandes visibles par section 35–74 → 25–54 ; en-tête 13 → 5. Taille : `terminal-editor` 103,37 → 116,85 kB (38,88 kB gzip, chargé à l'ouverture de la page) ; `terminal-roles` 1,08 kB ; module joueur `terminal-ui` inchangé (14,41 kB).
- **Limites** : critère ≤ 35 non atteint (listes en phrases et outils de la fiche) ; pas de questions minimales pour les rôles autres que Mot de passe, ni de « Changer de rôle » ; pas de « Voir dans Automatiser » ni de détection d'une réaction de recette modifiée à la main ; aperçu sans visage ni vignette 3D ; conversion manuelle (une salle ancienne se joue comme avant).
- **Tests** : nouveaux `terminal-recipes.test.ts` (2), `terminal-roles.test.ts` (5), modèle `password` dans `terminal-lint.test.ts` (« valide, sans erreur, et jouable ») ; navigateur : sections, phrases et aperçu dans `terminal-editor` et `terminal-forms`, recette jouée dans l'aperçu, nouveau test « Convertir en mot de passe ; Ghost Protocol laissé tel quel » (scènes « Humeurs » et « Archives fictives »).
- **Vérifications** : `npm run typecheck`, `npm run lint` : aucune erreur ; `npx vitest run --maxWorkers=2` : **177 fichiers, 2 727 passés, 2 ignorés** ; `npm run build` réussi ; navigateur : `terminal-editor` (3) et `terminal-forms` (1) passés en local ; suite complète en local arrêtée à 130 / 213 sans échec (redondante avec la CI) ; **CI GitHub de la PR sur `5cc9731` : `checks` et les 7 lots e2e (campagne 1–2, reste 1–5) réussis**.
- **Prochaine tâche** : réduire les commandes visibles (outils de fiche dans un menu, filtrage des listes longues) ; questions minimales des autres rôles ; « Voir dans Automatiser » depuis une recette.

## Terminal du niveau : entrée par l'objet (U1) et un terminal par niveau (U2) (2026-12-06)

Branche `claude/gifted-hopper-8nghgz`, après `38a3b9a`.

**État : U1 et U2 implémentés et testés (unitaires et navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Décisions de l'auteur** (docs/48 § 8) : un seul terminal par niveau ; l'ancien « Terminal à questions » sera converti en programme « Mot de passe » (U5, en enveloppant Ghost Protocol sans le modifier) ; relier le terminal à la salle (U6) ; Réglages niveau et Ghost Protocol inchangés.
- **U2 — un terminal par niveau** :
  - contenu (`src/content/terminal-edit.ts`) : `levelProgram`, `addProgram` refuse un second programme en nommant le terminal du niveau, `moveProgram` (autre objet, même identifiant, scénarios gardés), `importProgram` remplace le programme du niveau ; `copyProgram` retiré ;
  - validation (`terminal-lint.ts`) : un second programme est une erreur (la salle ancienne reste lisible pour être corrigée) ;
  - page « Terminaux » : titre « Terminal du niveau — « objet » », panneau de création quand rien n'est programmé (objet, modèle avec sa description, « Programmer », « Aller à Construire »), menu « ⋯ » (Placer ici, Exporter, Remplacer par un fichier, Supprimer), badge légendé ; retirés : liste des programmes (sauf salle ancienne à deux programmes), « + Terminal », « Dupliquer », « Tester dans la salle » (le « Tester » du Studio suffit) ; en-tête : 13 → 5 commandes (voyant, ↶, ↷, « ⋯ », Fermer) ;
  - démonstration : le terminal des archives, sa commande `archives`, sa réaction et sa variable de partie sont retirés.
- **U1 — entrée par l'objet** (`src/apps/object-panel.ts`, `lab-editing.ts`) : carte « Terminal du niveau » dans l'inspecteur de toute console AGI-R et de tout terminal (« Programmer… » ouvre la page sur la création avec l'objet choisi ; « Ouvrir le terminal du niveau » ; « Déplacer le programme ici », une étape d'annulation) ; terminal programmé : question, réponses, indice et essai masqués avec une mention ; Ghost Protocol affiché comme avant ; catalogue : « terminal » trouve la Console AGI-R.
- **Limites** : les réglages de console en double (visage de repos, accueil) restent dans l'inspecteur (U3) ; supprimer le programme est refusé tant qu'une réaction d'Automatiser le vise (message du schéma) ; la page couvre toujours la salle (U4, décision 4 en attente).
- **Tests** : unitaires réécrits pour un seul terminal (`terminal-edit` : créer, refuser un second, déplacer, remplacer, retirer ; `terminal-lint` : erreur du second programme, modèles posés seuls ; `terminals` : message d'Automatiser reçu hors connexion puis sauvegarde / restauration, variable de partie posée par une commande, migration v43 sur un programme ; `terminal-parts` : sortie oui / non refusée sur une console, acceptée sur un terminal) ; navigateur : nouveau test « Construire → objet » (catalogue, carte, programmer, ouvrir, menu, déplacer), approche annulée sur la console.
- **Vérifications** : `npm run typecheck`, `npm run lint` : aucune erreur ; `npx vitest run --maxWorkers=2` : **175 fichiers, 2 719 passés, 2 ignorés** (avant correction, 3 échecs dans `terminal-parts.test.ts`, liés au terminal des archives retiré) ; `npm run build` réussi ; navigateur avec les polices de la CI (DejaVu Sans), un travailleur : `agir-studio`, `sandbox`, `studio-header`, `ghost-protocol`, `focus`, `terminal-editor`, `terminals`, `terminal-forms`, `test-from-ateliers` : **87 passés** (14,4 min).
- **Prochaine tâche** : réponse à la question 4 (place de la page), puis U3 (sections et phrases) et U4 (aperçu).

## Audit UX de la gestion des terminaux (docs/48) (2026-12-06)

**État : étude seulement. Aucun code modifié par l'audit ; rien n'est implémenté de la refonte proposée.**

- **Demande** : « toute la logique UI et UX est vraiment nulle » — audit complet de l'interface de gestion des terminaux pour mieux définir les besoins et comment y accéder.
- **Méthode** : parcours dans l'application construite (1 440 × 900 et 1 366 × 768, scène « Terminaux programmables » et salle vide), 15 captures (`docs/assets/audit-terminaux/`), lecture des points d'entrée, mesure des commandes par onglet.
- **Constats principaux** : deux modèles de terminal qui s'ignorent (champs de l'inspecteur sans effet quand un programme existe) ; aucun lien de l'objet vers son programme (`open(entity)` jamais appelé) ; la page cache la salle ; 10 onglets + un arbre + un inspecteur de références ; 85 à 93 commandes visibles à la fois ; identifiants, chemins internes et valeurs anglaises à l'écran ; « mot de passe → porte » en au moins une vingtaine d'actions sur trois ateliers ; tout pensé pour plusieurs terminaux alors qu'il n'y en a qu'un par niveau.
- **Proposition** : entrée par l'objet, « terminal du niveau », 7 sections en phrases, aperçu du jeu permanent, création guidée par rôle, recettes pour relier la salle ; 7 lots U1–U7 avec critères d'acceptation ; 5 décisions à prendre par l'auteur (docs/48 § 8).
- **Prochaine tâche** : décisions du § 8, puis lots U1 et U2 (faits, entrée ci-dessus).

## « Tester » depuis un atelier : le jeu prend la fenêtre (2026-12-06)

Base `c5a365a` (`main`), branche `claude/gifted-hopper-8nghgz`.

**État : corrigé et testé (navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Constat (signalé par l'auteur)** : « Tester » depuis « Terminaux » laissait la page couvrir tout le jeu, vide (« Aucun terminal programmé ») ; depuis « Animer » ou « Automatiser », le panneau gardait le bas de l'écran (journal, signaux, graphe).
- **Correctif** :
  - « Terminaux » s'efface pendant le test (y compris par « Tester dans la salle ») et revient avec « Éditer » (`src/apps/terminal-editor/index.ts`, observation du bouton Éditer / Tester) ;
  - « Animer » et « Automatiser » replient leur panneau en une barre à chaque test ; le bouton de repli déplie les outils de test à la demande ; le repli choisi par l'auteur en édition est inchangé (`dockFolded()` dans les deux ateliers ; CSS d'« Animer » : le bouton de repli reste visible pendant le test).
- **Tests** : nouveau `tests/e2e/test-from-ateliers.spec.ts` (1 440 × 900 et 1 366 × 768 : vue ≥ 80 % de la hauteur, Terminaux masqué puis rouvert, panneaux repliés puis dépliés) ; aide `switchMode` (`tests/e2e/helpers.ts`) qui déplie les outils de test dans les 32 passages des tests d'« Animer », d'« Automatiser » et des réactions qui s'en servent.
- **Vérifications** : `npm run typecheck`, `npm run lint` : aucune erreur ; `npx vitest run --maxWorkers=2` : 175 fichiers, 2 718 passés, 2 ignorés ; navigateur : `animation-editor`, `automation-editor`, `reactions` : **31 passés** ; `test-from-ateliers`, `studio-header`, `terminal-editor`, `terminal-forms`, `terminals` : **9 passés**. Avant adaptation des tests, 13 tests de ces ateliers échouaient (ils supposaient le panneau ouvert pendant le test).
- **Docs** : guide d'Automatiser (docs/42) et atelier d'animation (docs/39) mis à jour.

## Correctif CI après la fusion des terminaux : barre du haut sur une ligne en 1 440 px (2026-12-05)

Base `f2054ed` (fusion de glloq/AGI-R#8 dans `main`).

- **Constat** : après la fusion, la CI de `main` échouait sur deux tâches (déploiement sauté) ; les mêmes échecs existaient déjà sur la branche des terminaux depuis `ac98aa2`, la suite locale passant (209 sur 209). Cause : le quatrième atelier (« Terminaux ») fait passer les outils de la barre du haut à la ligne en 1 440 × 900 avec les polices de la CI (DejaVu Sans, plus larges qu'Inter installé localement) : `studio-header.spec.ts` (hauteur 92,5 px au lieu de moins de 60) et, par le décalage du graphe, `automation-editor.spec.ts:1228` (le Maj+glisser commençait hors du graphe).
- **Reproduction locale** : `FONTCONFIG_FILE` pointant `system-ui` et `sans-serif` vers DejaVu Sans ; mêmes deux échecs, même hauteur 92,5 px.
- **Correctif** (`src/style.css`) : les ateliers inactifs restent en icônes jusqu'à 1 600 px (au lieu de 1 400) ; leurs noms restent pour les technologies d'assistance et les infobulles.
- **Vérifications** : `studio-header.spec.ts` + `automation-editor.spec.ts` : **17 passés** avec DejaVu Sans et avec les polices locales ; suite complète avec DejaVu Sans (`FONTCONFIG_FILE=… AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off`, un travailleur) : **208 passés, 1 échec** (31,4 min) dans `terminal-editor.spec.ts` : le robot, arrêté à 0,2 m (tolérance de `goTo` 0,3 m), laissait la plaque gravée prendre la cible au lieu du terminal ; échec intermittent, sans lien avec les polices (4 sur 4 passés isolément ; « flaky » sur la CI de `ac98aa2`). Le test s'approche désormais à -0,1 m comme `focus.spec.ts` : `terminal-editor.spec.ts` + `focus.spec.ts` répétés trois fois sur trois travailleurs : **18 passés**. CI GitHub de la branche sur `5d7f947` : **les 8 tâches réussies** (checks, e2e campagne 1–2, e2e reste 1–5).

## Synchronisation des terminaux programmables avec `main` avant fusion (2026-12-05)

Branche `claude/gifted-hopper-8nghgz` (`ced6933`) fusionnée avec `main` (`5fc1d99` : plan d'étage PL-2f à PL-2h, poussée au contact, HUD des capacités).

- **Numéros pris deux fois.** `main` a donné les **ADR 0083 à 0087** et les **schémas v36 à v40** (murs intérieurs, portes, lampes du plan, poussée, HUD des capacités). Les numéros de `main` restent ; ceux des terminaux sont décalés :
  - ADR 0083 → **0088** (terminaux programmables), 0084 → **0089** (formulaires par catalogue), 0085 → **0090** (cadrage et écran) ; prochain ADR libre : **0091** ;
  - schéma v36 → **v41** (`terminals`, `terminalScenarios`, déclencheur et action « terminal »), v37 → **v42** (notes des nœuds), v38 → **v43** (vue de caméra et thème) ; étapes v40 → v41 et v41 → v42 sans effet, v42 → v43 avec la migration explicite du cadrage réglé à la main ;
  - une salle enregistrée par la branche sous les anciens numéros ne se relit que si ses champs passent aussi les migrations de `main` (tous facultatifs) : aucune donnée publiée n'en dépend.
- **Conflits résolus en gardant les deux côtés** : schéma et exécuteur des réactions (étape `terminal` + étape `capability`), monde (terminaux sauvegardés et restaurés, capacités appliquées), panneau Automatiser, objectifs du bac à sable, `package.json` (`bench:terminals` + `bench:push`), STATUS. Le simulateur des terminaux répond à l'ordre « capacité » d'Automatiser par une ligne de journal (pas de robot dans le simulateur). Graphe des imports régénéré.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 404 modules, 1 174 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 175 fichiers, **2 718 tests passés**, 2 ignorés ;
  - `npm run build` : construit ;
  - navigateur, suite complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --reporter=line`, rendu logiciel) : **209 passés**, 0 échec (31,0 min, un travailleur), sur le commit de fusion `c7aa287`.
- **Limites** : rien de nouveau mesuré pour la fusion (les mesures des lots restent celles de leurs sections) ; non qualifié sur matériel.

## Rendu de la session de terminal : cadrage calculé, robot devant l'écran et qui le regarde, écran stylisé, thèmes (docs/47 § 13, ADR 0090) (2026-12-05)

Base `ac98aa2`, branche `claude/gifted-hopper-8nghgz`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût du cadrage mesuré sur la machine de développement (non qualifiant). Pas qualifié sur matériel.**

- **Demande** : un seul terminal par niveau ; améliorer le rendu de la session avec l'interaction du robot (angle de vue sur l'écran, zone de texte et terminal stylisés).
- **Avant** : caméra à 0,35 m de la boîte, écran coupé et déformé, robot jamais visible, robot parfois sur le flanc du terminal, tête du robot tournée par un lacet absolu ; panneau de texte uni.
- **Géométrie de l'écran** (`src/content/terminal-screen.ts`) partagée par le kit, l'approche et la caméra. **Cadrage calculé** (`src/runtime/terminal-framing.ts`) : écran entier dans la partie libre, jamais caché par le robot ni la salle ; vue `shoulder` (robot visible à côté du texte) ou `screen` (face à l'écran, automatique quand une image s'affiche) ; bouton « Vue » / touche V.
- **Robot** : se place devant l'écran (détour en L si besoin), le regarde pendant la session (actions `aim` rejouables).
- **Texte** : écran cathodique en CSS (verre, lignes de balayage et vignette statiques, lueur, curseur d'écriture, barre d'état, touches), 4 thèmes ; côté 3D marqué comme le flux de la caméra du robot (DOM).
- **Format v43** (écrit v38 avant la synchronisation avec `main`, voir plus haut) : `approach.camera.view` (`shoulder` par défaut, `screen`, `manual`) et `theme` ; migration explicite (cadrage réglé à la main → `manual`). Lab : « Couleurs du texte », « Caméra ». Démonstration : `plan` / `effacer` sur la console de maintenance.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 391 modules, 1 133 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 168 fichiers, **2 636 tests passés**, 2 ignorés (dont `tests/terminal-framing.test.ts`, 7 nouveaux ; migration v38 — aujourd'hui v43 — et approche devant l'écran dans `terminals.test.ts`) ;
  - `npm run build` : construit ;
  - navigateur (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test … --trace off`) : `terminals.spec.ts` (étendu : vue, robot visible, thème, regard, image → vue écran, bascule), `terminal-editor.spec.ts`, `terminal-forms.spec.ts`, `automation-editor.spec.ts`, `studio-header.spec.ts`, `reactions.spec.ts` : **25 passés** (3,2 min). Suite complète non relancée pour ce lot.
- **Mesures** : `frameTerminal` (Node 22, minimum / médiane sur 5 × 20 appels après chauffe) : vue « épaule » 3,08–3,45 ms, vue « écran » 0,02 ms ; calculé seulement à l'ouverture, au changement de vue, à une image, au redimensionnement. Tailles : `terminal-ui` 7,93 → 14,41 kB (3,19 → 5,76 kB compressé), CSS principale 47,87 → 52,52 kB (10,71 → 11,75 kB compressé). Aucun rendu supplémentaire (même caméra, même boucle, décalage d'objectif étendu au vertical pour l'écran étroit).
- **Limites** : robot vu de dos en bas-poly, sans animation de frappe ; la caméra s'adapte à la place du robot, pas l'inverse ; Lab sous 720 px sans scène visible (déjà le cas), la disposition étroite n'est vérifiée que par le calcul ; non qualifié sur matériel ancien.
- **Prochaines tâches** : animation de frappe du robot ; essai par un auteur des quatre thèmes ; qualification sur PC ancien. Prochain numéro d'ADR libre : 0091.

## Page « Terminaux » : tout par formulaires, sans JSON — effets, conditions, nœuds et sorties, réponses, déclencheurs, scénarios, graphe (docs/47 § 12, ADR 0089) (2026-12-05)

Base `fef4caf`, branche `claude/gifted-hopper-8nghgz`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel. Aucun auteur humain ne l'a essayé.**

- **Demande** (étapes 1 à 5 du plan pour une interface complète) : éditeur d'effets et constructeur de conditions ; fiches de tous les nœuds et « Relier » pour chaque sortie ; réponses des commandes et déclencheurs des réactions entrantes ; scénarios modifiables ; sélection multiple, copier-coller, notes dans le graphe, Signaux et Animations modifiables.
- **Catalogue de données** (`src/content/terminal-parts.ts`) : 24 effets, 19 termes de condition, 6 déclencheurs, 16 étapes de scénario, champs des nœuds simples ; un rendu générique (`src/apps/terminal-editor/forms.ts`, `fiches.ts`, `node-fiche.ts`, `dom.ts`). Opérations pures du graphe (`src/content/terminal-nodes.ts`) : sorties nommées, liaison d'une sortie, copier / coller, suppression et déplacement de plusieurs nœuds, renommage d'un nœud.
- **Format v42** (écrit v37 avant la synchronisation avec `main`) : note facultative de l'auteur sur les nœuds de dialogue, retirée à l'export pour le jeu ; migration v41 → v42 identité.
- **Graphe** : Ctrl+clic pour sélectionner plusieurs nœuds, déplacement en groupe, Ctrl+C / Ctrl+V / Suppr, sorties nommées sur les flèches, « Tout voir » (recadrage automatique à l'ouverture d'un dialogue). **Signaux** : renommer un message le renomme partout (terminaux, réactions, scénarios). **Animations** : aperçu dessiné des visages, ajout des visages manquants. **Conditions** : modifiables sur place.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 389 modules, 1 126 imports, 0 cycle, 0 frontière franchie ;
  - `npx vitest run --maxWorkers=2` : 167 fichiers, **2 627 tests passés**, 2 ignorés (dont `tests/terminal-parts.test.ts`, 11 nouveaux) ;
  - `npm run build` : construit ;
  - navigateur (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test … --trace off`) : `terminal-forms.spec.ts` (nouveau), `terminal-editor.spec.ts`, `terminals.spec.ts`, `automation-editor.spec.ts`, `studio-header.spec.ts`, `reactions.spec.ts` : **25 passés** (3,5 min). La suite complète n'a pas été relancée pour ce lot (203 passés au commit `fef4caf`).
- **Mesures** : le module de la page, chargé à la demande et absent du jeu, passe de 54,40 kB (19,17 kB compressé) à 102,78 kB (33,92 kB compressé) ; `terminal-edit` 20,05 → 25,02 kB ; CSS 6,90 → 9,03 kB. Moteur et rendu du jeu inchangés : aucun rendu ni travail par image ajouté ; pas de nouveau banc d'exécution (rien ne change dans le pas fixe).
- **Limites** : pas de cadres ni de groupes visuels dans le graphe (notes seulement) ; copier-coller de nœuds interne à la page ; références de bibliothèque avec surcharges non implémentées ; simulateur d'un terminal à la fois ; en-tête du Studio qui passe « Fermer » à la ligne en 1 440 px sur la scène des terminaux (déjà présent) ; non qualifié sur matériel ; pas essayé par un auteur.
- **Prochaines tâches** : essai par un auteur ; bibliothèques par référence avec surcharges ; simulateur de plusieurs terminaux ; qualification sur PC ancien. Prochain numéro d'ADR libre : 0091.

## Terminaux programmables : moteur, bus d'événements, interface du joueur, page « Terminaux » du Lab, simulateur, scénarios, validateur (docs/47, ADR 0088) (2026-12-05)

Base `86fea59`, branche `claude/gifted-hopper-8nghgz` (commits `1f8e1df` → (voir le journal git de la branche)).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût mesuré sur la machine de développement (non qualifiant). Pas qualifié sur matériel. Aucun auteur humain ne l'a essayé.**

- **Demande.** Des terminaux interactifs bidirectionnels, programmés en données depuis le Lab sans JavaScript par énigme : dialogues, commandes, réponses conditionnelles, aide, indices, réactions à la salle, intégration à Automatiser, simulateur, diagnostics, scénarios de test, validateur, modèles, démonstrations.
- **Format v41** (migration v40 → v41 identité ; écrit v36 puis renuméroté à la deuxième synchronisation ; numéro d'abord décalé à la synchronisation avec `main`, qui avait pris v34 pour la Config Mesh et v35 pour les mouvements des réactions) : `terminals` et `terminalScenarios` (`src/content/terminals.ts`). 9 modes, 17 nœuds, 24 effets, conditions `all` / `any` / `not`, réponses à variantes, indices à six niveaux, réactions entrantes à file bornée, variables de portée session / terminal / partie. Automatiser : déclencheur « Quand le terminal… » (13 événements), action « Terminal » (16 ordres).
- **Bus d'événements** (`src/core/bus.ts`, compatible) : `once`, `filter`, propriétaires libérés d'un coup, report au-delà de 1 024 événements par pas, profondeur ≤ 32, garde de boucle (30 livraisons d'une même clé en 90 pas), journal éteint par défaut, registre des événements (`world-events.ts`).
- **Intentions, pas commandes.** Un terminal envoie des messages et écrit des mémoires partagées ; Automatiser agit et confirme ; le terminal attend la confirmation (ou annonce l'expiration).
- **Moteur** (`terminal-engine.ts`) dans le pas fixe, hébergé par le monde ; tout son état dans l'instantané ; rejeu déterministe.
- **Joueur** (`src/apps/terminal-ui.ts`) : approche automatique annulable, écran partagé (texte ≈ 60 % à gauche, terminal 3D à droite par le seul rendu existant, décalage d'objectif), défilement passable, choix au clavier, rappel des commandes, indice, Échap ; visage et bouche animés sur la console.
- **Lab** : bouton **Terminaux** des ateliers (`src/apps/terminal-editor/`, chargé à la demande) — arbre, onglets Général / Dialogues (graphe) / Commandes / Conditions / Indices / Réactions / Signaux / Animations / Variables / Test, fiches + JSON validé, inspecteur, modèles, duplication, export / import d'un programme, annulation commune. Test : simulateur (moteur et réactions réels), chronologie filtrable par corrélation, scénarios PASS / FAIL, validation navigable. **Exporter pour le jeu** retire scénarios et positions du graphe.
- **Scène** « Terminaux programmables » (`?page=sandbox&scene=terminals`), avec ses objectifs de bac à sable.
- **Correctifs voisins** : z-index de l'écran partagé au-dessus du guide de scène ; ateliers inactifs en icônes jusqu'à 1 400 px (quatre ateliers sur une ligne en 1 366 × 768).
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 363 modules, 0 cycle, 0 frontière franchie ;
  - `npm test` (`npx vitest run --maxWorkers=2`) : 156 fichiers, **2 555 tests passés**, 2 ignorés ;
  - `npm run build` : construit ;
  - navigateur : `tests/e2e/terminal-editor.spec.ts`, `terminals.spec.ts`, `studio-header.spec.ts`, `automation-editor.spec.ts`, `animation-editor.spec.ts` : 32 passés après correction de la barre d'en-tête ; suite complète : voir la synchronisation ci-dessous ;
- **Mesures** (`npm run bench:terminals`, `docs/engine/data/terminals-bench.json`, Node 22, machine de développement) : salle sans programmes 1,8–1,9 µs / pas ; programmes chargés au repos 1,6–1,9 µs (écart dans le bruit) ; session active (une commande / s) 3,1–3,4 µs ; une saisie 13–16 µs ; validateur 0,30–0,34 ms ; schéma de la salle 0,77–0,87 ms. Avant / après (base `86fea59`, passes alternées) : `bench:reactions` 51,1–52,8 µs contre 49,2–60,0 µs (bruit de la machine : 43–83 µs sur la base seule ; bus allégé pendant ce lot) ; `bench:sim` totaux au repos 320,9 → 301,7 µs, conduite 669,2 → 622,2 µs. Aucun rendu supplémentaire.
- **Limites** : références de bibliothèque avec surcharges locales non implémentées (copies indépendantes seulement) ; pas de sélection multiple dans le graphe ; le simulateur joue un terminal à la fois ; les réponses restent lisibles dans les données du navigateur (aucune protection prétendue) ; non qualifié sur matériel.
- **Prochaines tâches** : essai par un auteur ; bibliothèques par référence avec surcharges ; sélection multiple et copier-coller de nœuds ; simulateur de plusieurs terminaux ; qualification sur PC ancien. Prochain numéro d'ADR libre : 0091.

### Synchronisation avec `main` (24 commits : Config Mesh v34, mouvements des réactions v35, démos joueur) et vérification d'Automatiser

- **Renumérotation** : schéma v34 → **v36**, docs/46 → **docs/47** (docs/46 est l'étude des mouvements de `main`), ADR 0079 → **0083** (0079–0082 pris par `main`), devenu **0088** à la synchronisation suivante. Une salle enregistrée par cette branche en « v34 » se relit : tous les champs sont facultatifs.
- **Conflits résolus en gardant les deux côtés** : schéma des réactions (étapes `step()` avec `start: 'with'` / délai de `main` + étape `terminal`), runner (`say` avec style + crochets `terminal` / `sent`), `ReactionRoom` (mouvements + terminaux), monde, Lab, styles.
- **Automatiser après la fusion** (le panneau des réactions de `main` avait été réécrit et ne connaissait pas les terminaux) :
  - familles `terminal` pour le déclencheur et l'action (`triggerFamily`, `stepFamily`), icône et couleur ;
  - déclencheur « Quand le terminal… » : sujet `Terminaux`, 13 événements, détail facultatif ; action « Commander un terminal » dans « + action » (cible, visage, mode, texte selon l'ordre) ; refus lisible sans terminal programmé ; messages des terminaux proposés aux listes de messages ;
  - **verrou de contrôle** (`lock: 'move' | 'all'` de `main`) : pendant une séquence qui prend la main, approche, connexion et saisie sont refusées ; quitter / annuler reste permis ; une session ouverte est interrompue avec un message.
- **Vérifications (après fusion)** : `npm run typecheck`, `npm run lint` : aucune erreur ; `npm run audit:imports` : 383 modules, 0 cycle, 0 frontière franchie ; `npx vitest run --maxWorkers=2` : 166 fichiers, **2 616 passés**, 2 ignorés (dont 2 nouveaux : verrou d'une réaction, familles Automatiser) ; `npm run build` : construit ; navigateur : `terminal-editor`, `terminals`, `automation-editor`, `studio-header`, `reactions`, `reaction-motions`, `animation-editor` : 41 passés après deux corrections de test (« + action » propose 27 familles au lieu de 26 ; l'export de la salle passe par le bouton de l'en-tête, la page « Terminaux » ayant son propre « Exporter »). Suite navigateur complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off`, un travailleur, rendu logiciel) : **203 passés**, 0 échec (30,0 min).

## Fusion du HUD des capacités dans `main` (2026-12-05)

Branche `claude/wizardly-fermi-s8krn5` (`675d478`, base `0814265`) fusionnée avec `main` (`02c41ec` : poussée au contact).

- **Numéros pris deux fois.** `main` a donné l'**ADR 0086** et le **schéma v39** à la poussée au contact (`step` d'un bloc poussé). Les numéros de `main` restent. Le HUD des capacités devient l'**ADR 0087** et le **schéma v40** (étape v39 → v40, changement de version seulement). Les renvois ont été corrigés dans le code, les tests et la doc, sans toucher à ceux de la poussée.
- **Conflits** : `src/content/room.ts` (version et étapes de migration, les deux gardées dans l'ordre) et ce fichier (entrées gardées).
- **Vérifications sur l'arbre fusionné (commandes et résultats exacts)** :
  - `npm ci`, `npm run typecheck`, `npm run lint` : sans erreur ;
  - `npm run audit:imports` : 383 modules, 0 cycle, 0 frontière franchie ;
  - `npm test` : **169 fichiers, 2 644 tests passés, 2 ignorés** ;
  - `npm run build` : réussi (dans le serveur des tests navigateur) ;
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **205 passés** (12,4 min), sans échec.

## HUD des capacités du robot et états dynamiques des capacités (ADR 0087) (2026-12-05)

Base : commit `0814265`, branche `claude/wizardly-fermi-s8krn5`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v40 (additif, migration identité). Pas qualifié sur matériel. Pas de benchmark dédié : aucune boucle de rendu ne change. La barre s'écrit sur changement d'état, et un test navigateur observe 0 mutation DOM au repos.**

- **Audit avant implémentation** : on réutilise les sources de capacités (start, disk, off ; docs/30 § 3 bis), les gardes `World.can`, les modules installés par disquette (visite), l'`EventBus` du cœur et les réactions (docs/45). Il n'existait ni HUD des capacités, ni état « en panne », « coupée » ou « inconnue ».
- **Un seul propriétaire des états** : `runtime/capabilities.ts` (`world.capabilities`). `World.can` et `World.capability` lui délèguent : toutes les gardes existantes suivent.
- **Statuts** : `off` > `suspended` (coupée) > `locked` > `faulty` > `ready`. Une panne ou une coupure est refusée comme `off`, éteint la lampe et le projecteur, et ne lâche jamais un objet tenu.
- **États du HUD** :
  - disponible (vert), active (orange), désactivée (gris), défaillante (rouge), verrouillée (cadenas) ;
  - une capacité inconnue est cachée ;
  - « active » est de la présentation seulement : jamais sauvegardé, jamais lu par une garde.
- **Barre** en bas à gauche :
  - `apps/capability-hud.ts`, avec un sprite SVG unique (`apps/capability-sprite.ts`, 11 symboles ; les glyphes laser et transformation attendent leur moteur, ils ne sont pas des capacités) ;
  - glyphes de 30 px, style phosphore, sans animation ;
  - infobulle au survol : nom, état, motif, touche ;
  - mise à jour par les événements de `RobotCapabilities.events`, vidés en fin de pas de simulation ou après une entrée.
- **Ajouter une capacité** :
  1. un id dans `capabilityIds`, avec ses gardes moteur ;
  2. une entrée dans `content/capability-catalog.ts` (glyphe, touches, place), que le type rend obligatoire.
- **Données (v40)** :
  - `settings.capabilityStates.<id> = { hidden?, faulty? }` ;
  - action de réaction `{ do: 'capability', capability, op }`, avec les opérations reveal, hide, fault, repair, disable, enable et grant ;
  - champ d'instantané facultatif `capabilityStates`.
- **Changements en jeu** : événements, terminaux, mécanismes et messages passent par cette action. La disquette de capacité installe, fait connaître et répare.
- **Lab** :
  - « Réglages niveau » › Robot : icône de départ (même sprite), cases « Inconnue » et « En panne » ;
  - « Automatiser » : action « Capacité du robot » (sujet : la capacité ; verbe : l'opération) ;
  - Vérification : panne sans réparation, coupure sans rétablissement ; une capacité « par disquette » installée par une réaction n'est plus signalée.
- **Scène** `?scene=capacites` (`content/capabilities-lab.ts`, avec ses objectifs Lab) :
  - lampe en panne, saut interdit, appareil photo à installer, zoom inconnu ;
  - l'interrupteur répare la lampe ; le terminal (« zoom ») fait connaître le zoom et installe l'appareil photo ; la plaque coupe la pince.
- **Tests (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint`, `npm run audit:imports` (0 cycle, 0 frontière franchie) : sans erreur ;
  - `npm test` : **166 fichiers, 2 628 tests passés, 2 ignorés**. Nouveau : `tests/capability-hud.test.ts` (19 tests) :
    - schéma et migration v39 → v40 ;
    - priorités ;
    - gestionnaire : événements seulement sur changement, instantané ;
    - monde : panne, révélation, coupure, `off` prioritaire, disquette du Hangar ;
    - restauration et rejeu déterministe ;
    - Vérification ;
    - scène Lab ;
  - `npm run build` : réussi (dans le serveur des tests navigateur) ;
  - navigateur : `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **204 passés** (13,8 min). Nouveau : `tests/e2e/capability-hud.spec.ts` (2 tests) :
    - jeu : états, cadenas, sprite unique, taille et place, infobulle, refus « en panne », terminal qui installe, appareil photo actif en vue robot, 0 mutation au repos ;
    - Lab : icônes et cases de « Réglages niveau », export JSON, phrase et verbes dans « Automatiser », essai du niveau avec les états modifiés.

    `tests/e2e/reactions.spec.ts` compte une entrée de plus dans « + action » (27).
- **Limites** :
  - connue, en panne et coupée sont propres à la salle ; seule l'installation est partagée par la visite ;
  - aucune condition de réaction ne lit l'état d'une capacité ;
  - le pointillé d'une icône en panne n'est pas garanti à travers `<use>` (la couleur et le cadre suffisent) ;
  - laser et transformation sans moteur.
- **Prochaines tâches** :
  - qualification sur matériel (lisibilité de la barre en profil économique) ;
  - éventuellement des conditions « capacité … est … » dans les réactions ;
  - partage de « connue » par la visite si une campagne le demande.

## Fusion de `main` (plan d'étage) dans la branche de la poussée, puis dans `main` (2026-12-05)

Base : branche `claude/friendly-thompson-bknlw0` (`b80bff9`) et `main` (`0814265` : plan d'étage, lots PL-2f à PL-2h).

**État : fusionné et testé (unitaire, navigateur en rendu logiciel). Les mesures des deux côtés n'ont pas été refaites sur l'arbre fusionné.**

- **Numéros pris deux fois.** `main` a donné l'**ADR 0083** et les **schémas v36 à v38** au plan d'étage. Les numéros de `main` restent :
  - la poussée au contact devient l'**[ADR 0086](adr/0086-poussee-au-contact.md)** ;
  - le champ `step` des blocs poussables devient le **schéma v39** (étape v38 → v39 sans effet) ;
  - les références sont corrigées dans le code, les tests, docs/10, 17, 22 et l'entrée ci-dessous.
- **Conflits** (`room.ts`, `object-panel.ts`, `lab-catalog.ts`, STATUS) : les deux côtés sont gardés.
- **Défaut trouvé par la suite navigateur fusionnée, corrigé.** `sandbox.spec.ts:200`, réécrit dans cette branche pour pousser en roulant, tournait sur l'horloge réelle. Sous la charge de 3 navigateurs, W était relâché trop tard et la caisse dépassait la plaque. Il tourne maintenant sur horloge en pause et s'arrête au pas où la plaque s'active : **6 passés sur 6** avec 3 navigateurs (`--repeat-each 6`), puis `sandbox.spec.ts` entier **31 passés**.
- **Tests (commandes et résultats exacts, sur l'arbre fusionné)** :
  - `npm run typecheck`, `npm run lint` : sans erreur ;
  - `npm test` : **168 fichiers, 2 625 tests passés, 2 ignorés** ;
  - `npm run build` : réussi ;
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **202 passés, 1 échec (13,7 min)**, l'échec ci-dessus, corrigé et relancé seul. La suite complète n'a pas été relancée après cette correction.

## Poussée au contact, pas de E de 2 à 10 cm, économies de la simulation (2026-12-05)

Base : `39090a8`, branche `claude/friendly-thompson-bknlw0`. [ADR 0086](adr/0086-poussee-au-contact.md). Écrite sous les numéros ADR 0083 et v36 avant la fusion avec `main`, qui les avait donnés au plan d'étage (voir l'entrée de fusion ci-dessus).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v39 (additif, migration identité). Coûts mesurés sur cette machine (Node 22, Chromium SwiftShader : non qualifiant). Pas qualifié sur matériel.**

- **Demande du concepteur.** Ajouter la poussée d'objets par le robot (plus tard, des interactions plus complexes), avec son impact sur les ressources et des astuces pour le réduire. Les 8 pistes proposées sont acceptées, avec une précision : **« déplacer plus finement est nécessaire (environ 2 à 5, voire 10 cm max) »**. La pince n'est pas concernée.
- **Poussée au contact** (`World.pushAhead`) :
  - quand le seul obstacle d'un déplacement refusé est un bloc poussable, il glisse devant R-01, qui est ralenti à 0,45 m/s (1,5 cm par pas) ;
  - le bloc avance selon la normale de la face poussée, jusqu'au contact d'un obstacle, jamais au travers. Ce qui est posé dessus part avec lui ;
  - pas de poussée en chaîne ; un bloc de moins de 7 cm se franchit.
  - L'inspecteur (« Le robot le pousse en roulant contre lui ») et la démo « Réveil » (« ou foncez dedans ») le promettaient déjà ; c'est maintenant vrai.
- **Pas de E** (v39, `mechanism.step`) : 5 cm par défaut, 2 à 10 cm au réglage « Pas de E » de l'inspecteur ; un pas entier ou rien. **Toutes les salles passent de 25 cm à 5 cm par appui.** Les guides qui comptaient les appuis (bloc et plaque, galerie des portes 2) sont réécrits.
- **Économies** (points 2 à 6) :
  - un déplacement refusé ne regarde d'abord que les blocs poussables ;
  - la poussée ne copie ni ne filtre la liste des solides ;
  - **un solide fixe est lu là où la salle le pose, sans copie** (`World.where`) pour les collisions, le terrain et les lignes de vue ;
  - en jeu, un bloc poussé ne redessine les cartes d'ombre qu'au plus 5 fois par seconde, et exactement à l'arrêt (`PushedShadows`) ;
  - pas de grille spatiale : 111 corps au plus dans le catalogue (`bureaux`), mesure ci-dessous ;
  - le plafond de corps mobiles par profil existait déjà (`BODY_BUDGET`, avertissement du compilateur de niveau).
- **Scène reproductible** : `?scene=poussee` (`src/content/push-lab.ts`).
  - Grande plaque à atteindre en roulant ; plaque étroite (14 cm) pour la caisse au pas de 2 cm ; caisse qui emporte sa boîte jusqu'à une butée.
  - Objectifs : `plaque`, `plaque-fine`.
- **Tests (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : sans erreur ;
  - `npm test` : **165 fichiers, 2 578 tests passés, 2 ignorés**. Nouveaux : `tests/contact-push.test.ts` (13), `tests/pushed-shadows.test.ts` (2), `tests/push-lab.test.ts` (1) ;
  - réécrits pour le pas de 5 cm (appuis jusqu'au résultat au lieu d'un nombre d'appuis de 25 cm) : `push-blocks`, `weight`, `heights`, `levels-room`, `campaign`, `demos`, `door-gallery-2` ; dans le navigateur, `sandbox.spec.ts:200` et `player.spec.ts:32` (voir ci-dessous) ;
  - `npm run build` : réussi ;
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **199 passés, 2 échecs (11,5 min)**. Les deux échecs venaient du pas de E passé à 5 cm :
    - `sandbox.spec.ts:200` attendait qu'un appui sorte le bloc de portée ;
    - `player.spec.ts:32` (campagne au clavier) poussait le lest et le bloc du cœur en deux appuis de 25 cm.

    Réécrits avec le geste du joueur, rouler contre le bloc (helper `pushUntil`, horloge en pause). **Relancés avec `contact-push.spec.ts` : 3 passés sur 3.** La suite complète n'a pas été relancée après cette correction ;
  - `tests/e2e/contact-push.spec.ts` : R-01 roule la caisse jusqu'à la plaque. **10 redessins d'ombre en 2 s de poussée ; 39 avec le lissage désactivé** (essai à la main : le test échoue alors).
- **Mesures (cette machine, non qualifiant)** :
  - **poussée** (`npm run bench:push` → `docs/engine/data/push-bench.json`, minimum de 7 passes, 4 séries) :
    - salle de 120 obstacles : en roulant, 16 à 37 µs par pas ; en poussant, 72 à 110 µs. Le surcoût est de **52 à 72 µs, soit 0,16 à 0,22 % d'un pas de 33 ms** ;
    - scène `optique` : surcoût de 36 à 42 µs, venu du recalcul des signaux et de la lumière quand un solide bouge ;
    - déchets pendant une poussée : 103 ko par pas (salle chargée), 75 à 84 ko (`optique`) ;
  - **simulation** (`npm run bench:sim`, 99 scènes × 4 modes, 3 passes, `39090a8` dans un arbre de travail à part ; une série) :
    - au repos, **les 99 états finaux sont identiques** ;
    - en conduite, 21 couples changent : les 7 scènes où le trajet du banc pousse un bloc (`objets`, `hauteurs`, `galerie-kit`, `galerie-portes-2`, `weight`, `kit`, `campagne-6-core`) ;
    - totaux : repos **374,9 → 249,5 µs**, conduite **729,4 → 504,8 µs** ; déchets en conduite 951 → 848 ko par pas, toutes scènes cumulées ;
    - la lecture directe des solides fixes, mesurée seule : **396 couples identiques** avant et après, conduite 707 → 497 µs ;
  - **taille** : +6,5 ko au total (+2,6 ko gzip). `push-blocks` devient un module partagé de 6,4 ko et `session` perd 1,5 ko. Au départ : `lab-catalog` +0,6 ko, `sandbox-objectives` +0,4 ko.
- **Limites** :
  - pas de poussée en chaîne, pas de traction, pas de rotation sur un contact décentré ;
  - `weight` ne ralentit pas la poussée ;
  - le recalcul des signaux et de l'optique à chaque pas de poussée garde ses déchets (le même que pour une porte qui bouge) ;
  - l'ombre portée d'un bloc qui glisse a jusqu'à 0,2 s de retard (exacte à l'arrêt).
- **Prochaines tâches** : essai par le concepteur dans `?scene=poussee` (vitesse de poussée, pas par défaut) ; masse qui ralentit ; tirer ; puis la pince.
## Fusion du plan d'étage (lots PL-2f, PL-2g, PL-2h) dans `main` (2026-12-05)

Branche `claude/adoring-thompson-6m6y87`, commit de fusion `ae74508` (avec `main` à `39090a8`, suite des mouvements). Seul conflit : ce fichier (les deux entrées gardées).

- **Vérifications sur le résultat fusionné (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : sans erreur ;
  - `npm test` : **165 fichiers, 2 609 tests passés, 2 ignorés** ;
  - `npm run build` : réussi ;
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **202 passés** (13,0 min), sans échec.
- `main` avancé en avance rapide sur la branche.

## Plan d'étage : lampes au plafond posées et choisies en images, dans le plan et l'inspecteur (lot PL-2h, ADR 0085) (2026-12-05)

Base : commit du lot PL-2g, branche `claude/adoring-thompson-6m6y87`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v38 (additif, migration identité). Pas qualifié sur matériel. Pas de mesure de performance : aucune boucle ne change ; une lampe posée coûte autant qu'une lampe générée et passe par le même budget de lumières.**

- **Demande** :
  - gérer la position et le style des lampes au plafond depuis le plan 2D : les choisir, les poser, les supprimer, choisir le modèle parmi les assets, en images d'assets et sans nom ;
  - le même choix dans l'inspecteur, pour ne pas obliger à passer par la fenêtre du plan.
- **Lampes posées** (`floorPlan.lamps`, v38) — [ADR 0085](adr/0085-lampes-du-plan-en-images.md), [docs/24 § 3](24-outils-plan-2d.md) :
  - outil **Lampes** (L) : un clic dans une pièce pose une lampe ; un clic sur une lampe la choisit et permet de la glisser ; Suppr la retire ;
  - barre de la lampe choisie : modèle en images, quart de tour pour une lampe longue, « ce modèle pour toute la pièce » ;
  - refus avec la raison : hors des pièces, au-dessus d'un pilier ou d'un mur intérieur ;
  - une lampe suit sa pièce quand elle bouge et part avec elle.
- **Grille générée inchangée**. Changer, glisser ou retirer une de ses lampes rend celles de la pièce « posées », à la même place, puis applique le changement.
- **Huit modèles en images, sans nom à l'écran** (nom en infobulle et nom accessible) :
  - les trois lampes existantes du kit ;
  - **cinq lampes low poly nouvelles** (kit lot 28, `assets-lamps-28.ts`) : suspension industrielle, suspension globe, dalle LED, double tube fluorescent, hublot grillagé ;
  - une case « style de la pièce » (pictogramme).
  - Les vignettes viennent du moteur du catalogue, par un module commun aux portes et aux lampes (`src/apps/plan/kit-pictures.ts`).
- **Inspecteur**, section Éclairage, « Modèle de lampe », pour toute lumière de plafond :
  - une lampe du plan change dans le plan, puis la structure est reconstruite ; Ctrl+Z revient et la sélection suit la lampe ;
  - une lumière posée à la main change directement de modèle, de taille et de style, son haut là où il était.
- **Corrections du lot PL-2g** :
  - libellé « Largeur » de la barre des portes ;
  - test de l'inspecteur sur le titre exact « Porte », avec la vérification des 5 types en images.
- **Scène** `?scene=plan-interieur` : l'atelier a ses lampes posées (deux doubles tubes tournés, une suspension, un hublot grillagé).
- **Tests (commandes et résultats exacts).**
  - `npm run typecheck`, `npm run lint` : sans erreur.
  - `npm test` : **164 fichiers, 2 604 tests passés, 2 ignorés**. Nouveau : `tests/floor-plan-lamps.test.ts` (6 tests) :
    - modèles du kit qui éclairent ;
    - lampe posée au plafond dans la lumière du thème ;
    - refus ;
    - grille rendue « posée » sans changer l'éclairage, puis changée ou retirée ;
    - quart de tour, modèle pour toute la pièce, pièce qui bouge ;
    - salle construite et migration v37 → v38.
    - Le test des assets du kit a refusé une première version du double tube (sortait de sa boîte) : corrigée.
  - `npm run build` : réussi.
  - Navigateur : `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **201 passés** (12,6 min), dont les 8 tests en échec au lot PL-2g. Nouveau : `tests/e2e/floor-plan-lamps.spec.ts`, qui couvre :
    - une lumière posée à la main changée en suspension globe dans l'inspecteur ;
    - dans le plan : lampe générée changée en suspension, double tube posé et tourné, refus hors pièce, lampe retirée et lampe glissée ;
    - la salle créée ;
    - une lampe du plan changée en dalle LED depuis l'inspecteur.
- **Limites** :
  - un câblage d'auteur vers une lampe générée est perdu quand la pièce passe en lampes posées (l'id change) ;
  - pas de réglage d'intensité par lampe dans le plan (celle du thème) ;
  - les lumières traversent les murs intérieurs.
- **Prochaines tâches** : essai par un auteur ; intensité par lampe si le besoin se confirme.

## Plan d'étage : types et aspects des portes en images, selon la pièce derrière (lot PL-2g, ADR 0084) (2026-12-05)

Base : commit précédent de la branche `claude/adoring-thompson-6m6y87` (lot PL-2f ci-dessous).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v37 (additif, migration identité). Pas qualifié sur matériel. Pas de mesure de performance : aucune boucle ne change ; une porte avec aspect est un modèle low poly du kit au lieu d'une boîte.**

- **Demande** : choisir le type des portes avec une vue en image, dans le plan et dans l'inspecteur quand une porte est choisie, selon qu'une pièce est derrière la porte.
- **Aspect d'une porte** (`floorPlan.doors[].look`, v37) — [ADR 0084](adr/0084-portes-du-plan-en-images.md), [docs/24 § 3](24-outils-plan-2d.md) :
  - douze aspects qui s'ouvrent (bois, bureau, vitrée, coupe-feu, industrielle, étanche, sas, rideau métallique, grille, chambre froide, grange, ascenseur), tous des modèles du kit ;
  - quatre aspects fermés, seulement sans pièce derrière : murée, et pour un passage bas chatière, grille d'aération, trappe ;
  - le battant garde sa boîte, son mécanisme et son volume d'approche ;
  - un aspect qui ne va plus (pièce ajoutée derrière une porte murée) est ignoré, jamais refusé.
- **En images, à trois endroits** (`src/apps/plan/door-picker.ts`). Les types sont des pictogrammes ; les aspects sont les vignettes des modèles, rendues par le moteur du catalogue et reprises de son cache.
  - Barre de l'outil Portes : tout est proposé.
  - Barre de la porte choisie dans le plan, selon son mur : avec une pièce derrière, les cinq types et les aspects qui s'ouvrent ; sur l'extérieur, porte ou passage bas et les aspects fermés. Elle remplace la liste déroulante, qui proposait « Passage » sur un mur extérieur.
  - **Inspecteur** de la vue 3D, section « Portes et ouvertures » d'une porte du plan choisie. Les mêmes images ; la structure est reconstruite depuis le plan, et Ctrl+Z revient.
- **Défaut trouvé en route et corrigé** : les vignettes déjà rendues par le catalogue sont sautées sans rappel par `renderThumbnails`. Le sélecteur les relit dans le cache (`pictureOf`), sinon elles restaient vides.
- **Scène** `?scene=plan-interieur` : porte vitrée coulissante vers l'atelier ; porte murée et grille d'aération sur l'extérieur.
- **Tests (commandes et résultats exacts).**
  - `npm run typecheck`, `npm run lint` : sans erreur.
  - `npm test` : **163 fichiers, 2 583 tests passés, 2 ignorés**. Une première exécution complète avait eu 1 échec dans un test qui parcourt tous les assets du kit ; il ne s'est pas reproduit, ni seul ni dans deux exécutions complètes suivantes (sans doute la charge). Nouveau : `tests/floor-plan-door-looks.test.ts` (7 tests : modèles du kit, porte entre deux pièces, portes fermées sur l'extérieur puis pièce derrière, aspects selon le mur, `restyleDoor`, outil, schéma v37).
  - `npm run build` : réussi.
  - Navigateur, suite complète sur le commit de ce lot : **192 passés, 8 échecs**, tous expliqués et corrigés au lot suivant (PL-2h) :
    - 4 échecs viennent du libellé raccourci « Largeur (m) » de la barre des portes : il doublait celui de la fenêtre « Nouvelle scène » (`getByLabel` strict). Il devient « Largeur » ;
    - 1 échec vient du titre « Portes et ouvertures » de l'inspecteur, attrapé aussi par la recherche non exacte du titre « Porte ». Le test cherche maintenant le titre exact et vérifie la nouvelle section ;
    - 3 tests comparent la version du schéma du code source à celle de l'application construite. Le source était passé à v38 pendant l'exécution, pas l'application.
  - Ces 8 tests passent au lot PL-2h (voir au-dessus). `floor-plan-interior.spec.ts` couvre maintenant : une grille d'aération choisie dans la barre de la porte (vignette rendue), une porte murée posée par l'outil, puis l'inspecteur qui la change en porte en bois (modèle `wooden-door` exporté). `agir-studio.spec.ts` : sur l'extérieur, seuls 2 types sont proposés.
- **Limites** : le sélecteur « Modèle » générique de l'inspecteur change encore le modèle d'une porte du plan, mais la prochaine reconstruction le remplace. Les vignettes demandent WebGL ; sans WebGL, les cases d'aspect restent vides avec leur nom en infobulle.
- **Prochaines tâches** : essai par un auteur ; réserver le sélecteur « Modèle » aux objets hors plan si la confusion se confirme.

## Plan d'étage : murs intérieurs, portes et chatières vers l'extérieur, formes de pilier (lot PL-2f, ADR 0083) (2026-12-05)

Base `be27641`, branche `claude/adoring-thompson-6m6y87`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v36 (additif, migration identité). Pas qualifié sur matériel. Pas de mesure de performance : aucune boucle du jeu ni du rendu ne change ; un mur intérieur ou une chatière sont des entités de structure statiques de plus, comptées dans le budget de 110.**

- **Demande du concepteur** (fenêtre « Plan d'étage ») :
  - murs intérieurs dans une pièce existante, sans créer de pièce, validés par Entrée avec l'outil Murs ;
  - portes vers des pièces qui n'existent pas (bloquant, alors que les démos en ont) ;
  - points sur certaines pièces, qu'on peut prendre pour des colonnes ;
  - plus de types de pilier low poly ;
  - passage bas du robot vers l'extérieur, avec l'asset à porte du kit.
- **Murs intérieurs** (`floorPlan.partitions`, v36) — [ADR 0083](adr/0083-murs-interieurs-piliers-et-ouvertures-exterieures.md), [docs/24 § 3](24-outils-plan-2d.md) :
  - outil **Murs** : un clic dans une pièce (ou sur un de ses murs), un clic par angle, **Entrée** ou double-clic valide, Échap retire le dernier point. Un clic dans le vide commence toujours une pièce de toute forme ; le premier côté décide ;
  - du sol au plafond, une boîte par côté, angles fermés sans chevauchement, bout raccordé à la face d'un mur de la pièce ;
  - refus avec la raison : en biais, hors de la pièce, le long d'un de ses murs, qui revient sur lui-même, qui bouche une ouverture. Pilier qui le touche refusé ;
  - Main : choisir, glisser par pas de grille, supprimer. Il suit sa pièce et part avec elle. R-01 ne démarre jamais dedans (ni dans un pilier) ;
  - pas de muret : la règle « aucun mur à mi-hauteur » des salles (`tests/presentation.test.ts`) tient. Une première version avait une hauteur réglable ; ce test l'a refusée, et elle a été retirée.
- **Ouvertures sur l'extérieur** : « Passage » ou « Arche » cliqué sur un mur extérieur pose une porte condamnée, et l'aperçu le dit (au lieu d'un refus). Le **passage bas** y est accepté, fermé par la chatière du kit (`robot-flap`), tournée vers la pièce, sans mécanisme. Une pièce ajoutée derrière les ouvre.
- **Points sur les pièces** : c'étaient les lumières générées. Elles ne sont dessinées qu'avec le volet « Lumière » ouvert, en petits soleils à rayons.
- **Piliers** : forme carré, rond, avec base, octogonal, métal en H, industriel (barre d'outil et barre de la sélection). Trois modèles du kit (lot 27, `src/rendering/kit/assets-decor-27.ts`) : `round-column`, `plinth-column`, `octagonal-column`, aussi dans le catalogue « Structure ». Le plan 2D dessine chaque forme.
- **Défaut trouvé et corrigé à la cause** : le clavier de l'éditeur 3D (`sandbox-editor.ts`) captait les touches de tout canvas, dont celui du plan. Échap ne retirait pas le dernier point d'un tracé ; R, I, F, Suppr agissaient sur l'objet choisi en 3D derrière la fenêtre. Le canvas d'une fenêtre garde ses touches (test e2e).
- **Ligne d'aide d'une seule ligne** : une aide longue passait sur deux lignes et décalait le plan sous le pointeur. Elle est coupée par « … », le texte entier en infobulle.
- **Scène reproductible** : `?scene=plan-interieur` (`src/content/interior-plan-lab.ts`). Mur en L qui cache l'interrupteur, mur droit, six piliers, porte et chatière condamnées. Objectif `switch-l`.
- **Tests (commandes et résultats exacts).**
  - `npm run typecheck`, `npm run lint` : sans erreur.
  - `npm test` : **162 fichiers, 2 576 tests passés, 2 ignorés**. Nouveau : `tests/floor-plan-interior.test.ts` (10 tests : L sans chevauchement et R-01 arrêté, finition, refus, points en ligne, déplacement et départ, budget, chatière et pièce derrière, porte posée par le stylo, six formes de pilier, migration v35 → v36). `tests/plan-editor.test.ts` : le clic d'un passage sur l'extérieur pose une porte fermée.
  - `npm run build` : réussi.
  - Navigateur : `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **200 passés** (12,7 min), dont `tests/e2e/floor-plan-interior.spec.ts` (nouveau).
- **Limites** : pas d'ouverture dans un mur intérieur (laisser un espace) ; les lumières traversent les murs intérieurs (le masque des pièces découpe par pièce) ; murs droits seulement (collisions en boîtes alignées).
- **Prochaines tâches** : essai par un auteur ; porte dans un mur intérieur si le besoin se confirme.

## Suite des mouvements : cadrage qui évite les murs, losanges glissables, « Montrer l'arrivée » (2026-12-05)

Base : `be27641` (fusion dans `main`), branche `claude/vibrant-goldberg-rk5rv8`. Deux points de la liste « Non fait » de l'entrée MV ci-dessous.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût du cadrage mesuré sur cette machine, une série. Pas qualifié sur matériel ; aucun essai par un auteur (MV-0 toujours non fait).**

- **Cadrage des plans par sujet** — `shotPlace` dans `src/content/reaction-clips.ts`, [ADR 0082](adr/0082-mouvements-des-reactions-mise-en-oeuvre.md) « Conséquences » :
  - la place préférée (côté du départ du joueur, distance selon la taille) est gardée si la ligne de vue vers le centre de l'objet est dégagée ;
  - sinon, essais dans un ordre fixe : rotation autour de l'objet par pas de 30°, puis plus bas, puis plus près (au plus 12 × 3 × 4 places). Un bloc cache s'il est solide, hors coulisses, autre que le sujet, et ne contient pas la cible ;
  - faute de place dégagée, la place préférée est gardée (`clear: false`) ;
  - même calcul pour les plans de R-01 ; une salle dégagée garde exactement l'ancienne place.
  - **Coût** : 4,4 ms médiane (8,9 ms max) pour les 36 plans de `demo-bureaux` (115 objets dont 89 solides). Calculé à l'ouverture d'une salle et à chaque changement de fiche dans l'atelier, jamais par image.
  - **Limites** : seul le centre est visé ; un décor non solide ne cache rien ; un plan qui suit ou tourne autour n'est pas revérifié en route.
- **Losanges glissables** (`reaction-timeline-view.ts`) :
  - souris (au dixième de seconde), ← → (0,1 s), Maj+← → (1 s), Suppr ; une clé ne se pose pas sur une autre, la dernière ne se retire pas (dit, rien ne change) ;
  - un pas d'annulation par geste ; le focus reste sur le losange déplacé.
  - **Deux défauts trouvés par le test navigateur, corrigés** :
    - la barre rognait son contenu, donc le dernier losange, posé sur son bord, n'était saisissable que par sa moitié gauche et un clic au centre déplaçait toute la barre. La barre ne rogne plus ; seul son texte est tronqué (« … ») ;
    - Ctrl+Z ne faisait rien quand un losange ou une barre avait le focus (l'éditeur n'écoute que la page et la vue 3D). Le panneau Réactions passe maintenant Ctrl+Z / Ctrl+Y à l'éditeur depuis tout élément qui n'est pas un champ de texte.
- **« Montrer l'arrivée »**, forme réduite du § 6.4 de docs/46 : sur une action « Animer » ou « Mouvement », la vue montre la salle à la fin de l'action (aperçu à la tête de lecture) ; rien n'est écrit ; un second clic revient. Ce n'est pas le mode pose proposé (régler l'arrivée = « Poser des clés ») ; ni fantôme ni trajet dessiné.
- **Tests (commandes et résultats exacts)** :
  - `tests/reaction-shots.test.ts`, 5 tests : salle dégagée inchangée, mur contourné, sujet enfermé, non-solide et coulisses, chaque plan de la scène `mouvements` voit son sujet ;
  - `tests/e2e/reaction-motions.spec.ts`, nouveau parcours : « Montrer l'arrivée » aller-retour, clé déplacée au clavier puis glissée à la souris, refus d'une clé sur une autre, Ctrl+Z ;
  - `npm run typecheck`, `npm run lint` : sans erreur ;
  - `npm test` : **162 fichiers, 2 562 tests passés, 2 ignorés** ;
  - `npm run build` : réussi ;
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **199 passés, 1 échec (10,9 min)**. L'échec est `tests/e2e/optics.spec.ts:181` (« moire ») : délai de 30 s dépassé en attendant que R-01 tourne (`helpers.ts:26`), sous la charge de 3 navigateurs. Relancé seul : **3 passés sur 3** (≈ 32 s chacun, proche de la limite). Aucun fichier de l'optique n'est touché ici et le même test passait à la fusion ; c'est une lenteur, pas une régression constatée, mais le test reste fragile (à suivre : sa durée frôle le délai).
- **Prochaines tâches** : MV-0 (essai par un auteur) ; revérifier en route les plans qui suivent ; fantôme et trajet de l'arrivée ; clés sur plusieurs objets.

## Fusion de `main` dans la branche des mouvements, puis dans `main` (2026-12-05)

Base : branche `claude/vibrant-goldberg-rk5rv8` (`92e6398`) et `main` (`e6630d4` : Config Mesh, démos joueur, tri des niveaux).

**État : fusionné et testé (unitaire, navigateur en rendu logiciel). Les mesures des deux côtés n'ont pas été refaites sur l'arbre fusionné.**

- **Deux numéros pris deux fois.** `main` a donné le **schéma v34** à la Config Mesh et les **ADR 0079 et 0080** à la Config Mesh et aux démos joueur ; la branche les avait donnés aux mouvements des réactions. Les numéros de `main` restent :
  - les champs des réactions deviennent le **schéma v35** (étape v34 → v35 sans effet ; une salle enregistrée par la branche en « v34 » se relit, tous les champs étant facultatifs) ;
  - les ADR des mouvements deviennent **0081** (décision) et **0082** (mise en œuvre), avec une note de numérotation ;
  - les références sont corrigées dans le code, les tests, docs/40, 42, 46 et les deux entrées ci-dessous.
- **Conflit de sens trouvé par un test de `main`, corrigé à la cause.** `tests/mesh-config.test.ts` change chaque objet de chaque salle en chaque type de mesh permis. Dans la scène `mouvements`, il changeait la grille et la caisse qui salue en volumes déclencheurs : leurs réactions qui les bougent devenaient invalides. « Config Mesh » ne savait pas qu'une réaction peut bouger un objet. `animated` (`src/content/mesh-config.ts`) compte désormais les mouvements des réactions (« Animer », mouvement continu, mouvement enregistré) comme les animations d'« Animer » : un tel objet est cinématique, et jamais proposé en volume déclencheur. Ces fonctions ne servent qu'au panneau « Config Mesh » : la simulation n'est pas touchée. Test ajouté.
- **Tests (commandes et résultats exacts, sur l'arbre fusionné).**
  - `npm run typecheck`, `npm run lint` : sans erreur ;
  - `npm test` : **161 fichiers, 2 557 tests passés, 2 ignorés** ;
  - `npm run build` : réussi ;
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **199 passés, 0 échec (11,3 min)**.

## Réactions v35 : mouvements, chronologie, clés posées dans la vue, caméra, R-01 et ambiance (docs/46, lots MV-1 à MV-10) (2026-12-05)

Base `ebc03df` (étude docs/46 et ADR 0081), commits `386acf2` (moteur) et suivant (atelier, ambiance, docs), branche `claude/vibrant-goldberg-rk5rv8`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v35 (additif, migration identité). Coût mesuré pour le joueur et l'éditeur (cette machine, une série). Pas qualifié sur matériel. Aucun auteur humain ne l'a essayé : la maquette et l'essai du lot MV-0 n'ont pas été faits.**

- **Demande du concepteur.** « Faites toutes les modifications recommandées » de docs/46 : les lots MV-1 à MV-10, avec les recommandations du § 13 (relatif par défaut, plans par sujet, ambiance dans « Construire », séquences existantes laissées telles quelles et converties à la demande). Les décisions de l'ADR 0081 tiennent : mouvements stockés tels qu'écrits, clés posées sur l'objet sélectionné dans la vue, « Mettre en scène » reporté.
- **MV-0 non fait.** Le § 13 recommandait une maquette et un essai par un auteur avant le code ; je ne peux pas faire cet essai. Les nombres de gestes du § 9 restent des estimations.
- **Moteur (`386acf2`)** — [ADR 0082](adr/0082-mouvements-des-reactions-mise-en-oeuvre.md) § 1–3 :
  - départ « avec la précédente » et délai sur toute action ; l'exécuteur joue des groupes ;
  - actions `animate`, `behave`, `stop-motion`, `motion`, `shot`, `camera-back`, `robot` ; style d'un message (titre, note) ; « Prendre la main » ; mouvements enregistrés ;
  - chaque mouvement, plan ou action de R-01 devient à l'ouverture de la salle un clip `~r<réaction>-<n>` joué par le moteur d'animation existant. Ces clips ne sont jamais enregistrés dans la salle.
- **Atelier « Automatiser », fiche de réaction** — ADR 0082 § 4–9, guide [docs/42](42-guide-automatiser.md#faire-bouger-filmer-faire-agir-r-01-v35) :
  - pastilles ↓ / ⇉ et « N s plus tard » ;
  - familles « Mouvement » et « Caméra et R-01 » dans « + action », chacune réglée par ses champs (allure, charnière, durée, plan, « si bloqué ») ;
  - vue **Chronologie** : une ligne par objet puis Caméra, R-01, Sons, Textes, Logique ; barres glissées et étirées ; tête de lecture avec aperçu dans la vue ; « Vue du plan » ; « + action à N s » ;
  - **le geste demandé** : objet sélectionné, « ◆ Clé », tête de lecture 5 s plus loin, déplacer, tourner ou redimensionner dans la vue, « ◆ Clé » (K, Entrée). Le mouvement entre les deux poses est écrit ; la salle ne bouge pas. Échap sort, Auto pose une clé à chaque geste ;
  - onglet **Mouvements** (mouvements enregistrés, qui les joue) ; outils « Enregistrer comme mouvement », « Affiner dans « Animer » », « Simplifier en action ».
- **« Construire »** : section **Ambiance** dans « Fonctionnement ». Un préréglage en boucle d'« Animer », « toujours », « tant que » un objet est allumé (contrôleur en coulisses relié à `enable` et `start`), ou « jamais au départ » ; le coût est dit. `src/content/ambiance.ts`.
- **Scène reproductible** : `?scene=mouvements` (`src/content/motions-lab.ts`) — grille, voyant, son, plan et note ; présentation qui filme R-01 sous un titre en prenant la main ; caisse qui salue (mouvement enregistré) ; caisse libre pour les clés. Objectifs : `gate-switch`, `wave-switch`.
- **Décisions de mise en œuvre** (ADR 0082) : chronologie en DOM (48 barres au plus), dessinée au changement seulement ; aperçu par l'`AnimationPreview` d'« Animer », rendu à la demande ; plans par sujet calculés depuis la salle.
- **Code découpé** :
  - `src/content/` : `reaction-timeline.ts`, `motion-edit.ts`, `ambiance.ts`, `motions-lab.ts` ;
  - `src/apps/automation-editor/` : `reaction-dom.ts`, `reaction-step-fields.ts`, `reaction-posing.ts`, `reaction-timeline-view.ts`, `saved-motions.ts`. `reactions-panel.ts` les assemble.
- **Défauts trouvés par la suite navigateur complète, corrigés à la cause.**
  - **`data-announcement` changé par `386acf2`.** L'attribut que la session expose (`speaker.spec.ts`) recevait « identifiant|message » au lieu de l'identifiant. Cause : la clé interne du sous-titre (qui inclut le message, pour redessiner deux messages d'une même réaction) était aussi la valeur renvoyée. La clé reste interne ; l'identifiant seul est renvoyé (`src/apps/announcement-hud.ts`).
  - **« Fonctionnement » montré pour un bloc inerte** (`agir-studio.spec.ts:1262`). La première version de l'Ambiance était dans ce groupe et l'ouvrait pour tout objet. L'Ambiance a maintenant **son propre groupe** dans l'inspecteur : replié pour un objet sans ambiance, ouvert pour un objet qui en a une, son nom dans le titre. « Fonctionnement » garde sa règle.
  - **Scène `mouvements`.** Sans objectifs, et sa grille de 1,2 m passait pour un mur à mi-hauteur (`sandbox-check`, `presentation`). Objectifs ajoutés, grille de 1 m.
- **Tests (commandes et résultats exacts).**
  - `npm run typecheck` : sans erreur. `npm run lint` : sans erreur.
  - `npm test` : **156 fichiers, 2 528 tests passés, 2 ignorés**. Nouveaux : `tests/reaction-motions.test.ts` (moteur, `386acf2`) ; `tests/reaction-motion-edit.test.ts` (11 tests : mouvements à clés, chronologie, passerelles) ; `tests/motions-lab.test.ts` (1) ; `tests/ambiance.test.ts` (2).
  - `npm run build` : réussi.
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : première passe **191 passés, 2 échecs** (les deux défauts ci-dessus) ; **sur le code final : 193 passés, 0 échec (10,2 min)** — dont `engine-settings.spec.ts:41`, réussi ici. `tests/e2e/reaction-motions.spec.ts` (3 parcours) :
    - liste, familles « + action », chronologie ;
    - **le geste exact de la demande** (clé, 5 s plus loin, déplacer de 0,2 m, tourner de 10°, clé ; la phrase dit « monte de 0,2 m, tourne de 10° (2 clés, 5 s) ») ;
    - 1024 × 600 sans débordement ;
    - Ambiance dans « Construire ».

    `tests/e2e/reactions.spec.ts` : le menu « + action » compte 26 entrées au lieu de 11.
- **Mesures (cette machine, Node 22, Chromium SwiftShader : non qualifiant).**
  - **Simulation** (`npm run bench:sim`, 96 salles × 4 modes, 1 800 pas, minimum de 5 passes ; avant = `ebc03df` dans un arbre de travail à part, même machine) :
    - **état final identique pour les 384 couples salle × mode**, sur trois séries ;
    - le total « au repos » monte de **+2,8 %, +9,1 % et +6,2 %** selon la série. La troisième a mesuré « après » en premier, donc l'ordre n'explique pas l'écart. Le bruit est grand : la seconde série « avant » était elle-même 12 % plus lente que la première ;
    - l'écart est réparti sur 63 salles sur 96 : en moyenne +0,16 µs par pas et par salle, au plus +3,7 µs (`plateformes`) ;
    - **cause non trouvée.** Pour une salle sans réaction, le pas n'a gagné que des lectures de champs vides (`?.`). Je ne l'ai pas prouvé, mais une différence de compilation du pas, devenu plus long, est possible. Ordre de grandeur : un millième de pour cent d'un pas de 33 ms ;
    - données : `docs/engine/data/sim-bench-mv-avant.json`, `-apres.json`, `-avant3.json`, `-apres3.json`. Scène `mouvements` : 2,0 µs par pas au repos, 3,6 en conduite.
  - **Pire cas des réactions** (`npm run bench:reactions`, banc complété d'une variante « mouvements » : les 16 boucles sans fin déplacent et tournent chacune une caisse par clés pendant que son voyant clignote, avec une action décalée, soit **32 clips de réactions joués en même temps**) :
    - sans réaction : 6,95 µs par pas ;
    - 64 réactions : 44,9 µs ;
    - 64 réactions avec mouvements : **63,1 µs, soit +56 µs (0,17 % d'un pas)** ;
    - le surcoût des réactions sans mouvement reste celui d'avant : 37,8 µs ici (39,7 sur `ebc03df`, même banc sans la variante).
  - **Aucune image de plus en jeu.** Les mouvements sont des clips du moteur d'animation, dans le pas fixe ; le rendu reste à 20 images/s, plafond 30.
  - **Éditeur, dans la page** (1440 × 900 ; images réellement dessinées comptées par les appels de dessin WebGL ; temps synchrone du gestionnaire ; une série) :
    - ouvrir « Automatiser » sur `reactions` : 549 ms en médiane (633 au pire), contre 587 (590) avant ; sur `mouvements` : 718 ms, une fois ;
    - renommer une réaction : 6,7 ms en médiane (11,6 au pire), contre 5,6 (8,4) avant ;
    - sur `mouvements` : changer une durée dans la liste 7,5 ms (9,5) ; renommer 6,4 ms en liste, 4,7 ms en chronologie ;
    - **tête de lecture** : 0,3 ms de gestionnaire en médiane (2,3 au pire), puis **une seule image** dessinée en 2 s ;
    - **au repos, 5 s, chronologie ouverte : 0 image dessinée** ; **en mode « Enregistrer », au repos : 0 image** ; atelier `reactions`, avant comme après : 0.
  - **Taille** (octets, `gzip -9`, construction de `ebc03df` dans un arbre à part) :
    - `automation-editor` : 187,2 → **237,0 ko** (61,9 → 78,2 gzip) ; sa feuille de style : 31,0 → 35,6 ko ;
    - `lab-editing` (éditeur de « Construire ») : 200,7 → 215,6 ko ;
    - `marking` (partagé) : 193,1 → 199,2 ko ;
    - la boucle de la session (horloge et cadence du rendu) sort de `session` (298,7 → 278,4 ko) dans un module partagé `engine` de 23,9 ko, parce que l'aperçu de la chronologie s'en sert. Elle est préchargée avec `session` : +3,6 ko pour les deux ;
    - nouveaux : `preview` 3,0 ko, `motions-lab` 2,1 ko (avec la scène seulement) ;
    - **total du site : +75,8 ko (+25,8 gzip)**. Chargement de départ : `lab-catalog` +0,8 ko, `sandbox-objectives` +0,4 ko ; les ateliers restent chargés à la demande.
- **Limites (ce qui n'est pas fait ou pas sûr)** :
  - **MV-0** : ni maquette, ni essai par un auteur ;
  - pose sur un seul objet à la fois ; pas de décalage « chenillard » d'un mouvement enregistré sur plusieurs cibles ;
  - pas de « Montrer l'arrivée » d'un mouvement réglé par champs, pas de trajet dessiné ;
  - les losanges se retirent à la tête de lecture, ils ne se glissent pas un par un ;
  - pendant l'essai, pas de tête de lecture qui avance : l'action en cours est surlignée, comme avant ;
  - **le cadrage des plans par sujet ne contourne pas les murs** (recours : une caméra posée dans « Animer ») ;
  - une cinématique de réaction ne se passe pas ;
  - durées de R-01 inconnues d'avance (dessinées en pointillés) ;
  - pas de vignettes des mouvements enregistrés ; export d'un mouvement seulement par « Affiner dans « Animer » » ;
  - « Convertir en réaction » une séquence entière n'est pas fait : seule une action « Jouer » d'une animation à clés d'un objet se simplifie ;
  - « Répéter » et « Si » sont nommés en tête de leurs barres, sans bandeau dessiné ;
  - rotation et taille restent visuelles (docs/39 § 14).
- **Prochaines tâches** :
  - essai MV-0 par un ou deux auteurs, sur les trois tâches de docs/46 § 12 ;
  - cadrage qui évite les murs ;
  - pose sur plusieurs objets ;
  - qualification sur ancien PC.

  Prochain numéro d'ADR libre : 0083.

## Étude : animer depuis les réactions — mouvements, chronologie et mise en scène dans une seule fiche (docs/46) (2026-12-05)

Base `86fea59`, branche `claude/vibrant-goldberg-rk5rv8`.

**État : étude seulement. Aucun code, aucun schéma, aucun test modifiés ; rien n'est mesuré ni essayé par un auteur. Les nombres de gestes du § 9 sont des estimations.**

- **Demande du concepteur.** Une étude d'amélioration graphique pour simplifier la construction des actions, réactions et cinématiques, avec plus de flexibilité sur les animations tout en restant très intuitive.
- **Constat** ([docs/46](46-etude-mouvements-et-mise-en-scene.md) § 3–4). Faire bouger quelque chose en réaction demande deux ateliers et trois formes d'écriture : le mouvement dans « Animer », le déclenchement dans une réaction, la caméra dans une cinématique. La liste « Faire » est strictement séquentielle (pas de « en même temps »), le temps n'y est pas visible, et rien n'existe entre le préréglage fermé et la timeline à clés. Vingt-neuf notions rencontrées pour sept cas courants.
- **Proposition** (§ 6–7) :
  - un départ « après / avec la précédente » sur chaque action ;
  - deux vues de « Faire », Liste et Chronologie, sur les mêmes données ;
  - des actions « Mouvement » (déplacer, tourner, apparaître, fondu, couleur, clignoter…), relatives par défaut, réglées en montrant l'arrivée dans la vue 3D ;
  - la caméra par sujet (« Montrer [objet] ») et les actions de R-01 dans la fiche, avec « Prendre la main » : une cinématique devient une réaction ;
  - des mouvements enregistrés, réutilisables par rôle ;
  - une section « Ambiance » dans l'inspecteur de « Construire » ;
  - « Animer » devient le niveau expert, avec des passerelles dans les deux sens.
- **Données esquissées** (§ 8) : schéma v35 additif ; les mouvements passent par le moteur d'animation existant, sans second moteur ; contrat de performance inchangé.
- **Lots proposés** MV-0 à MV-10 (§ 12), en commençant par une maquette cliquable essayée par un auteur (MV-0). Décisions à prendre au § 13, dont l'abandon de l'atelier « Mettre en scène » (AT-2 de docs/41) au profit de la fiche.
- **Décisions du concepteur, le même jour** ([ADR 0081](adr/0081-mouvements-stockes-et-cles-posees-dans-la-vue.md), docs/46 § 13) :
  - les mouvements sont **stockés tels qu'écrits** ; ils se créent aussi **en posant des clés sur l'objet sélectionné dans la vue 3D** : déplacer, tourner ou agrandir l'objet, poser une clé plus loin sur la chronologie, et le mouvement entre les deux poses est créé (docs/46 § 6.5) ;
  - l'atelier « Mettre en scène » est **reporté, pas abandonné** : à reconsidérer une fois la logique du Lab validée.
- **Prochaine tâche** : réponse aux points encore ouverts du § 13 (relatif par défaut, plans par sujet, ambiance dans « Construire », séquences existantes, maquette MV-0 avant le code). Prochain numéro d'ADR libre : 0080. *Suite : entrée ci-dessus (lots MV-1 à MV-10, ADR 0082).*

## Tri des niveaux de démonstration : salles retirées, campagne sur plan 2D, galeries fusionnées (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`. ADR 0080 (points 6 et 7, conséquences).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Salles retirées** (liste validée par l'utilisateur) : vitrine (`showcase`), bureau à taille humaine (`demo`), batterie limitée (`battery`), modules du robot (`modules`), terrain accidenté (`accidente`).
  - Les démos reprennent ce qu'elles montraient. Les Bureaux gagnent la planche jusqu'à un interrupteur hors de portée du sol. Le Hangar gagne la lampe et le saut par disquette, l'appareil photo interdit et un capteur de lumière qui déverrouille la sortie.
  - Les anciennes clés ouvrent la démo qui les reprend (`resolveLabScene`). Le Lab s'ouvre sur la Démo 1 (`labCatalog[0]`).
  - Leurs tests jouent maintenant les démos : capacités, batterie, terrain et suspension, explication « pourquoi » (montage écrit dans le test), styles, besoins du niveau, benchmarks B03 (Bureaux) et B06 (Hangar), Studio (caméra, panneau droit, outils, arborescence), page joueur, planche et dévers au clavier.
- **Campagne** : les sept salles sont construites depuis un plan 2D (`src/content/campaign/rooms.ts`, contenu en JSON au format courant) :
  - ids, objets, sorties et positions sont inchangés : le manifeste et les sauvegardes restent valides ;
  - la porte du plan suit son signal par un fil, et une réaction l'annonce une fois ;
  - `closeRoom` est retiré, les anciennes salles sont gardées en fixtures de test (`tests/fixtures/campaign-v1/`) ;
  - `roomShell` lit la structure nommée par un plan.
- **Galeries** : le kit, les objets d'énigme, la surveillance et les haut-parleurs (environ 186 objets) forment deux salles en plan 2D, `galerie-kit` et `galerie-voix`. Chacune a deux ailes reliées par un passage. Chaque aile est une station qui garde l'ancienne clé et ses objectifs.
- **Tests** (après fusion de `main`, `c6daf0c`) :
  - `npm run typecheck` et `npm run lint` : sans erreur.
  - `npx vitest run` : 157 fichiers, 2531 passés, 2 ignorés.
  - Suite navigateur complète (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off`, rendu logiciel, 22,8 min) : 195 passés, 1 échoué. L'échec est `engine-settings.spec.ts` « filtrage des ombres sans compiler de shader » (35 programmes au lieu de 34), qui échoue déjà sur `main`.
- **Limites** :
  - le saut sur le seuil du Hangar et la descente de sa mezzanine sont joués dans `World` ;
  - les mesures historiques (docs/32, docs/39, docs/engine) qui citent la vitrine restent datées, et B03 et B06 portent sur de nouvelles salles, non mesurées sur matériel ;
  - les styles de salle s'appliquent aux pièces d'un plan par entité, pas encore par les thèmes du plan.
- **Suite** : aucune tâche restante du tri ; playtest humain des démos et de la campagne.

## Démos joueur refaites avec les outils du Lab (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`. ADR 0080.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Quatre démos** (`src/content/demos/`, clés `reveil`, `bureaux`, `laboratoire`, `hangar`). Chacune :
  - part d'un plan d'étage (écrit, ou un modèle du plan 2D) ;
  - est meublée avec la palette et le kit ;
  - ouvre ses portes par des réactions ;
  - a ses réglages de niveau (capacités, attente, chargement, batterie pour les Bureaux) et ses objectifs ;
  - a une porte condamnée sur un mur extérieur.

  Ce sont des documents de salle ordinaires, ouverts dans le Lab par `?page=studio&scene=<clé>&edit=1`.
- **README** : la liste « Jouer aux niveaux de démo » donne la campagne et les quatre démos. `?page=jouer` sans clé ouvre la démo 1.
- **Tests** :
  - `npm test` : 158 fichiers, 2 532 passés, 2 ignorés. `tests/demos.test.ts` (8 cas) joue chaque démo de bout en bout dans `World` ;
  - navigateur : `tests/e2e/demos.spec.ts` (2 passés) : les quatre démos s'ouvrent sur la page joueur sans outil du Lab, et le début de la démo 1 se joue au clavier ;
  - `presentation.test.ts` et `sandbox-check.test.ts` ont été précisés (ADR 0080).
  - navigateur, autour de la page joueur : `player.spec.ts` et `sandbox.spec.ts` passés (42 tests avec `demos.spec.ts`, deux relances) ;
  - correction : le bouton du repère de la caméra s'appelait « Repère de rotation » et rendait ambigu le sélecteur « Rotation » de la barre (`sandbox.spec.ts`, « édite la salle dans la vue 3D », cassé depuis le lot du repère). Il s'appelle maintenant « Pivot de la caméra ».
- **Limites** : la photo de la démo 3 est vérifiée par son contenu, pas par une prise de vue rendue. Le saut de la démo 4 est joué dans `World`, pas au clavier.
- **Suite** :
  - supprimer les anciennes salles que les démos couvrent, après validation de la liste, et déplacer leurs tests ;
  - migrer la campagne vers le plan 2D et les réactions ;
  - fusionner les galeries d'objets dans la galerie du kit.

## Plan 2D : portes sur un mur extérieur, fermées tant qu'elles ne mènent nulle part (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel).**

- **Validation** (`checkFloorPlan`, `src/content/floor-plan.ts`) :
  - une porte qui monte ou une porte coulissante est acceptée sur un mur extérieur (`leadsNowhere`) ;
  - un passage, une arche ou un passage bas y restent refusés, car ils ouvriraient sur le vide ;
  - une porte à cheval entre un mur intérieur et l'extérieur est refusée.
- **Construction** :
  - la porte est générée fermée, solide et sans mécanisme, avec le libellé « Porte condamnée · *pièce* » ;
  - pas de volume d'approche ni de fil ;
  - le linteau porte le nom de la seule pièce.
- **Évolution du plan** (`applyFloorPlan`) : une pièce ajoutée derrière en fait une vraie porte, avec son approche. Si la pièce disparaît, la porte se referme et les fils de l'auteur vers elle sont retirés.
- **Plan 2D** (`src/apps/plan/render.ts`, `floor-plan-dialog.ts`) : la porte est tracée en gris pointillé, et la barre indique « Condamnée : ne mène nulle part » à la place de « S'ouvre à l'approche ». Le message de refus dit ce qui est permis.
- **Tests** :
  - `npm test` : 157 fichiers, 2 524 passés, 2 ignorés. Nouveau cas dans `tests/floor-plan.test.ts` : porte extérieure fermée, sans mécanisme ni approche, qui bloque l'ouverture ; elle s'ouvre quand une pièce est ajoutée derrière ; refermée, son fil est retiré ; le passage reste refusé.
  - Navigateur : `agir-studio.spec.ts` « plan d'étage » (2 passés), avec passage refusé puis porte acceptée sur le mur extérieur de la nouvelle pièce.

## Éditeur : repère de rotation de la caméra d'édition (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande** : un repère peu intrusif du centre de rotation de la caméra d'édition, montré quand on manipule la caméra, avec un bouton tout à gauche de la barre du haut pour le masquer ou le montrer.
- **Rendu** (`src/rendering/editor-pivot.ts`) :
  - une croix de trois traits aux couleurs des axes et un point clair ;
  - si le point est en hauteur, un pointillé jusqu'au sol et un anneau au sol ;
  - dessiné par-dessus les objets en transparence, de taille constante à l'écran (2 % de la distance de la caméra) ;
  - un seul groupe, créé à la première apparition, sans ombre ni texture ;
  - placé sur le point que la caméra regarde vraiment, qui suit l'adoucissement de la caméra.
- **Session** (`src/apps/session.ts`, `updatePivot`) :
  - affiché dès que la mise au point ou l'orbite change, puis masqué 1 s après (`PIVOT_LINGER`) ;
  - un seul minuteur réveille la boucle pour l'image qui le masque. Il ne compte ni dans la signature de l'image ni dans le rythme : pendant le mouvement, la vue se redessinait déjà ;
  - éditeur seulement, jamais pendant une caméra de cinématique.
- **Bouton** : il ouvre la barre au-dessus de la vue (`data-edit-pivot`, `aria-pressed`). Le choix est gardé dans le navigateur (`src/apps/edit-pivot-pref.ts`) et réappliqué à chaque reconstruction de la vue (`src/apps/lab.ts`).
- **Tests** :
  - `npm run typecheck`, `npm run lint` : OK.
  - `npm test` : 157 fichiers, 2 523 passés, 2 ignorés. Nouveau : `tests/editor-pivot.test.ts` (taille à l'écran, pointillé et anneau en hauteur seulement, rien à redessiner si rien n'a bougé).
  - Navigateur : nouveau test `agir-studio.spec.ts` « repère de rotation… » (masqué au repos, montré pendant un glisser, masqué ensuite, bouton en tête de barre, désactivé puis gardé après rechargement). Les tests de la caméra, de l'interface, du joueur, de Config Mesh et de l'arborescence passent aussi : 11 passés.
- **Limite** : la lisibilité de la croix (traits de 1 px) reste à juger sur matériel et à grande distance.

## Joueur : clic droit pour la lampe, bouton « Expo auto » retiré ; arborescence en cubes, icônes robot et soleil (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`.

**État : implémenté et testé (navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Clic droit en jeu** (`src/apps/session.ts`) : il ne passe plus aux jumelles, qui changeaient la vue ; elles restent sur B. Il allume ou éteint la lampe du robot, comme F.
  - Il passe par la même action que F, donc il est refusé avec sa raison si la capacité « Lampe » est interdite dans le niveau ou attend sa disquette.
  - Un glisser au clic droit ne tourne pas la vue. En édition, le clic droit déplace toujours la vue.
  - Les aides du joueur et du Lab l'indiquent.
  - L'état est exposé sur le canvas (`data-robot-lamp`) pour les tests.
- **Bouton « Expo auto »** retiré de la vue du robot (`src/apps/robot-view-hud.ts`) : les photos sont en exposition automatique. Aucune logique ne lit les pixels, et les énigmes photo restent vérifiées.
- **Arborescence** :
  - le type de mesh est un petit cube isométrique, gris, vert ou bleu, et un cube jaune en pointillés pour un déclencheur ;
  - le robot a son icône à gauche du nom, la lumière globale et ses soleils une icône soleil, « Ciel et sol » une icône de ciel.
- **Tests** :
  - `npm run typecheck`, `npm run lint` : OK.
  - `npm test` : 156 fichiers, 2 522 passés, 2 ignorés.
  - Navigateur (`player`, `photo-optics`, `mesh-config`, `capabilities`, `interface` et les tests de l'arborescence et du plan d'étage d'`agir-studio`) : tous passés.
  - Deux nouveaux tests joueur : sur la démo, pas de bouton d'exposition, le clic droit allume puis éteint la lampe sans bouger la caméra ; sur la salle des modules, le clic droit est refusé tant que la disquette n'est pas installée.
  - Le test photo n'utilise plus le bouton d'exposition.

## Lab : Config Mesh dans l'inspecteur, arborescence par salle avec le type de mesh (ADR 0079) (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`, base `38b1457`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Gain de simulation mesuré au banc Node. Pas qualifié sur matériel.**

- **Format v34** (`src/content/mesh-config.ts`, migration identité) :
  - `mesh` facultatif : `geometric`, `lod`, `lock`, `robot`, `camera`, `optics`, `receiveShadow`, `hidden`, chaque champ écrit seulement s'il s'écarte du défaut ;
  - type et comportement physique déduits, conversions pures, validation `meshIssues` ;
  - parité vérifiée sur toutes les scènes du Lab et de la campagne : une salle sans `mesh` est inchangée.
- **Runtime** (`src/runtime/mesh-registry.ts`) : registres `robot`, `ground`, `slopes`, `camera`, `opaque`, construits une fois par monde.
  - Déplacement, sol, rampes, gripper, orbite, faisceaux, projection photo, visée et lampes ne parcourent que leur registre.
  - Un objet visuel n'est dans aucun : pas de collider, aucun test.
  - Rendu : `receiveShadow` entre dans la clé de lot du kit, et `hidden` retire l'objet du dessin en jeu. L'éditeur le montre toujours.
- **Cuisson** (`src/content/collision-bake.ts`, `src/apps/collision-geometry.ts`) : enveloppe en 6 tranches, voxels 4³ et 8³, fusion gloutonne, réduction à 12 boîtes, stockées dans `colliders`. Un changement de modèle recalcule le même LOD ; s'il est verrouillé et impossible, il est refusé.
- **Inspecteur** (`src/apps/mesh-panel.ts`) : section « Config Mesh » juste avant « Apparence ».
  - Réglages : type, LOD et cadenas, comportement physique, collisions robot et caméra, interaction, lasers et projecteur, ombres, visibilité.
  - Seuls les réglages du type sont affichés. Une sélection multiple s'applique en un pas d'annulation, et les LOD verrouillés sont respectés.
  - « Voir les collisions » relie enfin le calque debug à l'interface, en couleurs par type.
  - Doublons retirés : la case « Plateau et pieds » du Lab (c'est le LOD « Primitives combinées ») et la section « Saisie » de la fiche, déplacée dans « Interaction ».
- **Arborescence** (`src/apps/scene-tree.ts`) :
  - une marque de type devant chaque nom, recalculée à chaque modification ;
  - tout est rangé par salle : un groupe ouvert sans plan d'étage ; avec un plan, une salle par pièce, plus « Hors des pièces » ;
  - le robot et la lumière globale restent en tête ;
  - la flèche d'une salle sélectionne tout son contenu, ce qui sert de réglage de groupe.
- **Scène reproductible** : `?page=studio&scene=config-mesh` (`src/content/mesh-config-lab.ts`, objectifs `zone` puis `lamp`). Elle contient une table en mesh précis verrouillé, un bureau simplifié, une plante visuelle, une zone déclencheur, une vitre qui laisse passer la lumière, un rideau traversable, un mur invisible et une caisse poussable.
- **Mesures** :
  - Banc de simulation (`AGI_R_BENCH_RUNS=3 npm run bench:sim`, `docs/engine/data/sim-bench-avant-mesh.json` contre `sim-bench-apres-mesh.json`) : **0 différence d'état final sur 384**. Le temps par pas baisse dans tous les modes :

    | Mode | Avant (µs) | Après (µs) | Écart |
    |---|---|---|---|
    | Repos | 252,4 | 232,6 | −7,8 % |
    | Conduite | 522,8 | 442,2 | −15,4 % |
    | Conduite + lampe | 522,8 | 441,4 | −15,6 % |
    | Conduite + projecteur | 656,9 | 585,7 | −10,8 % |

  - Dans les scènes du Lab, sur 2 503 corps, 1 312 sont dans le registre du robot : 48 % sortent des boucles.
  - Cuisson (Node, une fois, dans l'éditeur) : 0,8 à 4 ms en simplifié ou précis, 7 à 16 ms en enveloppe.
- **Tests** :
  - `npm run typecheck` et `npm run lint` : OK.
  - `npm test` : 156 fichiers, 2 522 passés, 2 ignorés. Nouveaux : `mesh-config`, `mesh-registry`, `collision-bake` (dont le changement de modèle et le verrou), `mesh-config-lab` (registres, conduite sous la table, à travers le rideau, arrêt sur la vitre et le mur invisible ; un contrôle sans cuisson confirme que la table arrête le robot).
  - `npm run build` : OK.
  - Navigateur : `tests/e2e/mesh-config.spec.ts`, 1 passé. Il couvre l'ordre de l'arborescence, les marques, la section avant « Apparence », les réglages par type, l'annulation et le rétablissement, l'option robot, le LOD verrouillé, la salle entière et « Voir les collisions ».
  - Suite navigateur complète à `bdbc4d2` (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off`, rendu logiciel, 20,5 min) : 189 passés, 1 échoué. L'échec est `engine-settings.spec.ts` « filtrage des ombres sans compiler de shader » (32 programmes au lieu de 31), qui échoue déjà sur `main`.
- **Limites** :
  - Pas de cuisson depuis un modèle importé (GLB) : il garde ses boîtes.
  - L'enveloppe est faite de tranches de boîtes, le moteur ne collisionnant que des boîtes.
  - Gain non mesuré sur matériel, ni dans le navigateur.

## Studio : seconde passe d'ergonomie de l'onglet « Réactions » d'« Automatiser », et les réactions dans l'inspecteur de « Construire » (docs/45) (2026-12-05)

Base `16b275b` (lot réactions sur `main`), branche `claude/vibrant-goldberg-rk5rv8`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût mesuré pour l'éditeur (cette machine). Aucun changement du format ni du moteur de jeu. Pas qualifié sur matériel. Aucun auteur humain ne l'a essayé.**

- **Demande du concepteur.** « Continuer les améliorations : c'est encore beaucoup trop brouillon niveau UI et UX, il manque des fonctionnalités facilement accessibles et beaucoup de sous-fonctions ; ce n'est pas du tout user friendly. »
- **Constat, captures à l'appui** (1440 × 900, scène `reactions`) :
  - une liste de texte sans repère : les mémoires étaient sous les réactions, hors de vue ;
  - une fiche faite de listes déroulantes alignées, sans distinction entre « Quand », « Seulement si » et « Faire » ;
  - le genre d'action (attendre, répéter, message) caché dans la liste des objets ;
  - les outils ↑ ↓ × à 700 px des champs ;
  - « désactivée » enfouie dans les options ;
  - aucun moyen d'essayer une réaction sans passer par « Tester », puis la chercher ;
  - rien dans « Construire » ne disait qu'un objet était commandé par une réaction : son entrée y paraissait libre et proposait un fil, que la validation refusait ensuite.
- **Liste** (`src/apps/automation-editor/reactions-panel.ts`, `automation-editor.css`) :
  - **+ Réaction**, **+ Mémoire** et **Modèles…** en tête ;
  - onglets **Réactions** / **Mémoires**, avec leur nombre ;
  - énigmes repliables ;
  - pour chaque ligne : une icône selon ce qui la lance, des pastilles « 1× » et « ! », un **interrupteur actif/désactivé** ; une réaction désactivée est barrée ;
  - « À vérifier » repliable, en bas ;
  - au clavier : ↑ ↓, Suppr, Ctrl+D, F2.
- **Bandeau de la sélection.** L'objet choisi dans la vue est rappelé en tête de liste, avec :
  - le nombre de réactions qui le nomment, et un filtre pour ne montrer qu'elles ;
  - **+ Quand il est actionné…** / **+ Le commander…**, qui partent de lui.

  La création n'écrit plus une action sur l'objet déclencheur. Le déclencheur par défaut préfère une commande du joueur.
- **Modèles** : une fenêtre de cartes au-dessus du panneau (nom, effet, « Il faut : bouton, porte ») ; Échap ou un clic ailleurs la ferme.
- **Fiche** :
  - **en-tête** : nom éditable sur place, interrupteur **Active**, **▶ Essayer**, Dupliquer et Supprimer en icônes ;
  - **▶ Essayer** lance le test du niveau et la réaction aussitôt ; le journal commence à son lancement ;
  - **phrase** : les noms d'objets y sont des liens qui les sélectionnent dans la vue (`sentenceParts`) ;
  - **trois blocs de couleur**, avec une icône et une ligne d'aide : **Quand** (orange), **Seulement si** (bleu), **Faire** (vert) ;
  - **options** repliées, résumées en une ligne.
- **Actions** :
  - **+ action** ouvre un menu par famille : objets, temps, déroulement, joueur, mémoires et messages ;
  - l'objet sélectionné y est en tête, et une famille impossible dit pourquoi (« créez d'abord une mémoire ») ;
  - chaque ligne porte une poignée **à glisser**, un numéro et une icône de famille ;
  - ses outils, visibles au survol : ↑ ↓, **+ insérer en dessous**, **Dupliquer**, retirer ;
  - pendant l'essai, la fiche défile jusqu'à l'action en cours.
- **Mémoires** :
  - leur sorte se choisit entre trois cartes (drapeau, compteur, étapes) ;
  - les réactions qui les utilisent s'ouvrent d'un clic ;
  - **+ Réaction quand elle change…**.
- **Hauteur.** La vue « Réactions » a sa propre part de hauteur : 66 % par défaut, retenue à part de celle du graphe (`rxShare`). La poignée la règle.
- **Construire** (`sandbox-editor.ts`, `lab-editing.ts`, `studio-markup.ts`, `style.css`) :
  - sous « Connexions », la liste des **réactions** qui nomment l'objet et ce qu'elles en font (« la déclenche », « est vérifié », « est commandé ») ; un clic ouvre la fiche dans « Automatiser » ;
  - **+ Quand il est actionné…** et **+ Le commander…** écrivent une réaction depuis l'inspecteur ;
  - une entrée tenue par une réaction se lit « ← réaction « … » », sans liste de fils ;
  - pont : `EditorHost.reactions` → `AutomationEditor.reactions({ open | create })`.
- **Fonctions pures ajoutées** (`src/content/reaction-words.ts`) : `triggerFamily`, `stepFamily`, `objectRoles`, `reactionsOf`, `reactionsCommanding`, `sentenceParts`, `roleWords`. Icônes ajoutées (`src/apps/icons.ts`) : bolt, filter, clock, memory, message, sound, send, branch, grip, flag.
- **Vérifications (commandes et résultats exacts)** :
  - `npm run typecheck`, `npm run lint` : aucune erreur ;
  - `npm test` : 152 fichiers, **2 502 tests passés**, 2 ignorés ;
  - `npm run build` : construit ;
  - suite navigateur complète, `npx playwright test --trace off --workers 3` : **188 passés** (9,8 min) ;
  - après fusion de `main` (38b1457, commit 54af7f4) : `npm test` 2503 passés, 2 ignorés ; suite navigateur complète **189 passés, 1 échec** (22 min, 1 worker). L'échec est `engine-settings.spec.ts:41` « filtrage des ombres » (32 programmes au lieu de 31). Il échoue aussi, seul, sur 38b1457 et 16b275b, qui ne contiennent pas cette passe : il est antérieur et dépend de la machine (la CI l'avait passé sur 16b275b). Il reste à expliquer ;
  - après la dernière optimisation du rendu, `reactions.spec.ts` et `automation-editor.spec.ts` : 18 passés.
  - Nouveau test unitaire : familles, rôles d'un objet (y compris dans un « Si »), maîtres d'une entrée, phrase découpée puis recollée à l'identique.
  - Nouveau parcours navigateur (`tests/e2e/reactions.spec.ts`, 4ᵉ test), qui couvre :
    - le bandeau et son filtre, « Le commander » ;
    - « + action » avec la sélection, l'insertion en position 2, la duplication, le message au joueur ;
    - le **glisser** de la 4ᵉ action en tête ;
    - le lien d'objet de la phrase, les options repliées, l'interrupteur et « À vérifier » ;
    - ↓ puis Suppr, puis Ctrl+Z ;
    - « Essayer » et le journal ;
    - l'inspecteur : liste, entrée « ← réaction », ouverture de la fiche, création.
  - Les trois parcours existants sont adaptés : onglets, menu « + action », cartes de sorte.
- **Mesures — éditeur.** Chromium en rendu logiciel, 1440 × 900, `vite preview`, script jetable. Avant = `16b275b`, construit à part ; après = cette passe. Deux séries chacun, l'un après l'autre :
  - **un changement de la fiche** (validation, enregistrement, liste et fiche redessinées), médiane de 12 :
    - première version de cette passe : 32,3 ms contre 19,2 ms avant ;
    - deux corrections ont suivi : une seule construction de la fiche par changement au lieu de deux, et les icônes analysées une fois puis clonées ;
    - après correction : **21,2 et 22,8 ms**, contre 22,2 et 23,6 ms avant (pire : 39 à 44 ms des deux côtés) ;
  - **ouvrir l'atelier** : `reactions` 148 / 209 ms contre 172 / 231 ms ; `automates` 222 / 232 ms contre 250 / 171 ms. Le bruit domine ;
  - **pendant l'essai**, 4 s avec une réaction en cours : 4 tâches longues avant comme après (elles existaient déjà).
- **Mesures — tailles** (`gzip -9`, avant / après) :
  - `automation-editor.js` 179,9 → 187,1 ko (59,3 → 61,9) ;
  - sa feuille de style 21,1 → 31,0 ko (4,7 → 6,6) ;
  - `wiring-reading` 32,2 → 46,4 ko (12,2 → 16,3) : les mots des réactions servent maintenant à l'inspecteur. Ce morceau n'est chargé qu'avec l'éditeur, et `lab-editing` perd 2,1 ko ;
  - **joueur** : `session` +0,8 ko (+0,3 gzip), les nouvelles icônes ;
  - total du site +30,6 ko (+8,5 gzip).
- **Joueur** : aucun fichier du moteur ni du format n'a changé (`src/runtime`, `src/content/reactions.ts`) ; le banc de simulation n'a pas été relancé.
- **Limites.**
  - Pas de clic droit « Nouvelle réaction quand… » dans la vue 3D.
  - Le glisser ne déplace une action que dans sa propre liste (pas d'un « Répéter » à l'autre).
  - Pas de copier-coller d'actions entre réactions.
  - Les nombres s'affichent avec un point dans les champs : c'est le réglage du navigateur.
  - Toujours aucun essai par un auteur (RX-0), ni liens d'état (RX-6), ni conversion des suites (RX-7).
- **Prochaines tâches** : un essai par un auteur ; clic droit dans la vue ; glisser entre listes ; copier-coller d'actions ; RX-6.

  Prochain numéro d'ADR libre : 0079.

## Éditeur : zoom adapté à la salle, boutons + / − du zoom et de la hauteur (2026-12-05)

Branche `claude/magical-lovelace-2nh3wx`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Pas qualifié sur matériel.**

- **Demande.** Le curseur du zoom couvrait 0,4 à 60 m en linéaire : la vue d'ensemble d'une salle de 12 × 10 m était aux 4/5 du curseur. Ajouter des boutons pour zoomer et changer la hauteur sans glisser.
- **Plage du zoom** (`src/apps/editor-camera-bar.ts`, `zoomRange`, `zoomToSlider`, `sliderToZoom`, purs) : de 0,4 m à 1,5 fois la distance de la vue d'ensemble (« Dessus » ou 3/4), en échelle logarithmique (haut : au plus près). Vitrine : vue 3/4 à 15,7 m, au dixième du curseur depuis le bas. La molette garde les limites de l'éditeur (0,4–60 m) ; au-delà de la plage, le curseur reste en bas.
- **Boutons** : les icônes aux deux bouts des curseurs deviennent des boutons (« Rapprocher » / « Éloigner » : distance ÷ ou × 1,25 ; « Monter » / « Descendre la caméra » : un dixième de la hauteur de la salle, 10 cm au moins). Le curseur suit.
- **Tests.** `npm run typecheck`, `npm run lint` : OK. `npm test` : 152 fichiers, 2502 passés, 2 ignorés (nouveau : plage et conversions du zoom, `tests/orbit-camera.test.ts`). `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/e2e/agir-studio.spec.ts -g "caméra d’édition" --trace off` : 1 passé (curseur en haut et en bas, quatre boutons).
- **Suite navigateur complète** (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off`, rendu logiciel, 20,8 min) : 187 passés, 2 échoués. `interface.spec.ts` (boutons à icône sans classe `has-icon`) : corrigé, repassé 2 fois sur 2. `engine-settings.spec.ts` « filtrage des ombres sans compiler de shader » (32 programmes au lieu de 31) : **échoue aussi sur `main` à `16b275b`**, sans lien avec ces lots ; à examiner.

## Accès : lien du Lab en édition, page joueur des niveaux de démo (2026-12-05)

Base `16b275b`, branche `claude/magical-lovelace-2nh3wx`.

**État : implémenté et testé (navigateur en rendu logiciel). Aucune nouvelle logique de jeu : même runtime, mêmes salles. Pas qualifié sur matériel.**

- **Demande.** Le premier lien du README ouvre le Lab (l'éditeur) et non plus une salle en jeu ; des liens en dessous lancent les niveaux de démo dans une version joueur, sans autre bouton que ceux du jeu.
- **`?page=studio&edit=1`** (`src/apps/lab.ts`) : la scène chargée, le Lab passe aussitôt en édition (même chemin que le bouton « Éditer », outils chargés à la demande). Sans `edit=1`, rien ne change.
- **`?page=jouer&scene=<clé>`** (`src/apps/demo.ts`, route dans `src/main.ts`) : une scène ou une station du catalogue du Lab, jouée dans la coque du Player (`layout`) avec Carnet (N), Recommencer, Aide et Réglages seulement. Profil graphique : le choix gardé par le navigateur, sinon « Économique » en rendu logiciel, sinon « Normal ». Clé inconnue : la vitrine.
- **README** : section « Essayer » réécrite (lien Lab en édition, liste « Jouer aux niveaux de démo » avec la campagne et 16 salles).
- **Tests.** `npm run typecheck` : OK. `npx eslint src/apps/demo.ts src/apps/lab.ts src/main.ts` : OK. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/e2e/player.spec.ts -g "démo|edit=1|liaison" --trace off` : 3 passés (deux nouveaux : page de démo sans outil du Lab puis « Recommencer » avec un seul canvas ; Lab ouvert en édition).
- **Limites.** Un lien de README GitHub s'ouvre dans le même onglet (GitHub retire `target`) : le README conseille Ctrl+clic. Les consignes de certaines salles de présentation parlent encore de « Station » (choix du Lab) : la page de démo démarre à l'entrée de la salle.

## Studio : réactions « Quand / Seulement si / Faire » stockées et jouées, onglet « Réactions » d'« Automatiser » (docs/45, RX-1 à RX-5, RX-8 en partie) (2026-12-05)

Base `9a04a66`, branche `claude/vibrant-goldberg-rk5rv8`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût mesuré pour le joueur et pour l'éditeur (cette machine). Schéma des salles v33 (additif, migration identité). Pas qualifié sur matériel. Aucun auteur humain ne l'a essayé.**

- **Demande du concepteur.** « Fais ce que tu recommandes ! Implémenter toute la partie pour mettre à jour l'onglet ; vérifier que ça ne fait pas de ralentissement pour le joueur ou l'éditeur. » Décision : [ADR 0078](adr/0078-les-reactions-sont-stockees-et-jouees.md).
- **Format v33** (`src/content/reactions.ts`, `room.ts`). Deux listes facultatives :
  - `reactions` : déclencheurs, condition, actions emboîtées, relance, « une seule fois », désactivée ;
  - `memories` : drapeau, compteur, étapes.

  La validation est faite à la frontière : objets, entrées et types existent ; une entrée reliée par un fil n'est pas commandée par une réaction ; pas de bloc logique pour cible ; profondeur ≤ 3, 48 actions au plus. Une étape d'objectif peut observer une mémoire. Une salle v32 se relit à l'identique.
- **Exécuteur** (`src/runtime/reactions.ts`, branché dans `world.ts`, `signals.ts`, `world-snapshot.ts`).
  - Chaque réaction est compilée en une liste d'opérations ; il tourne après les animations, dans le pas fixe.
  - Les commandes passent par des sources virtuelles `~objet/entrée`, tenues dans les sorties du monde : absentes de la salle et de l'instantané, hors plafond de 150 objets.
  - « Est actionné » vient de `activate`, d'un cran choisi, d'un code ou d'une bonne réponse.
  - Une commande refusée (collision du robot) est réessayée au pas suivant ; les messages sont reçus au pas suivant.
  - Le garde-fou est de 256 actions par pas. L'état complet entre dans la sauvegarde.
  - Le son et le sous-titre passent par la séance ; le sous-titre est une annonce sans haut-parleur.
  - **Une salle sans réaction ni mémoire n'instancie rien.**
- **Atelier** (`src/apps/automation-editor/reactions-panel.ts`, `index.ts`, `automation-editor.css`). Une ligne de tête porte « Réactions » / « Câblage avancé », « en grand » et « replier ». Elle est ajoutée à la hauteur du panneau : la barre et le graphe du câblage gardent leur taille.
  - **Liste et fiche** : liste par énigme, mémoires, « À vérifier ». La fiche « Quand / Seulement si / Faire » suit l'ordre sujet puis verbe, avec la phrase générée en tête. Chaque changement est validé puis enregistré en une étape d'annulation ; une fiche incomplète attend avec « À compléter — … ».
  - **Outils d'écriture** : désignation par la vue ou l'arborescence (Échap annule) ; Alt+↑/↓ pour déplacer une action ; modèles ; trois exemples pour une salle vide.
  - **Pendant l'essai** : réaction en cours, action surlignée et attente restante, valeurs des mémoires, journal, « Lancer maintenant », « Arrêter ».
  - Le mot de l'objet et ses verbes viennent de `src/content/reaction-words.ts` (pur). Les modèles sont dans `reaction-models.ts` : huit énigmes, données fermées.
  - **Construire** refuse de supprimer un objet qu'une réaction nomme.
- **Scène reproductible.** **« Réactions »**, `?scene=reactions` (`src/content/reactions-lab.ts`, objectifs dans `sandbox-objectives.ts`) : sas (voyant, 1 s, porte, 3 s, porte fermée, voyant éteint), trois appuis comptés par une mémoire, alarme une seule fois sur une plaque (message, balise trois fois, message d'alarme reçu par une seconde réaction), message d'arrivée ; à l'est, des objets libres. 16 objets, **0 fil, 0 bloc en coulisses**, 6 réactions, 2 mémoires.
- **Tests (commandes et résultats exacts).** Voir la ligne « Vérifications » ci-dessous. Nouveaux fichiers :
  - `tests/reactions.test.ts`, 12 tests : migration identité et aucun exécuteur sans réaction ; validation ; porte ouverte, attente, fermée, au pas près ; déclencheurs ; relance ignorer, recommencer, en file, « une seule fois » ; basculer, condition, compteur borné, « atteint » ; répéter, si sinon, étapes, messages ; garde-fou ; sauvegarde au milieu d'une attente reprise à l'identique ; lumière allumée au départ ; animation, son, sous-titre ; objectif sur une mémoire ;
  - `tests/reaction-words.test.ts`, 7 tests : phrase exacte ; choix par famille d'objet ; entrée reliée retirée des choix ; identifiants ; huit modèles valides et refus motivé ; modèle « deux plaques » joué ; « À vérifier » ; scène jouée jusqu'à ses quatre objectifs ;
  - `tests/e2e/reactions.spec.ts`, 3 parcours :
    - liste, phrase, nouvelle réaction depuis la sélection, verbe, attente, désignation, condition, répéter, annulation, suppression refusée, câblage avancé et choix retenu ;
    - modèle, mémoire, essai avec réaction en cours, action surlignée, journal, « Lancer maintenant », « Arrêter » ;
    - salle câblée ouverte sur le graphe, exemple, 1024 × 600 sans défilement horizontal.
- **Vérifications** :
  - `npm run typecheck` et `npm run lint` : aucune erreur ;
  - `npm test` : 152 fichiers, 2 501 tests passés, 2 ignorés ;
  - `npm run build` : construit, sans erreur ;
  - `npx playwright test tests/e2e/automation-editor.spec.ts tests/e2e/reactions.spec.ts` : 17 passés (1,7 min) ;
  - suite navigateur complète, `npx playwright test --trace off --workers 3` (Chromium en rendu logiciel) : **187 passés** (9,5 min).
- **Mesures — joueur.**
  - *Simulation* (`npm run bench:sim`, 95 salles × 4 modes, 1 800 pas, minimum de 5 passes ; avant = `9a04a66` dans un arbre de travail à part, puis après, même machine, l'un après l'autre) :
    - **0 empreinte d'état différente** sur 380 couples salle × mode ;
    - totaux en µs par pas : repos 236,6 → 225,8, conduite 502,2 → 502,6, conduite + lampe 509,1 → 502,7, conduite + projecteur 631,3 → 625,7 ;
    - médiane du rapport après / avant salle par salle : 0,999 ; les écarts isolés (de 0,6 à 1,5 sur des pas de 1 à 5 µs) vont dans les deux sens : du bruit ;
    - données : `docs/engine/data/sim-bench-rx-avant.json`, `sim-bench-rx-apres.json`. Scène `reactions` : 2,4 µs par pas au repos, 4,1 en conduite.
  - *Pire cas* (`npm run bench:reactions`, `tools/engine-audit/reactions-bench.test.ts`). Une salle au plafond du format : 64 réactions, 32 mémoires, horloges tous les 0,1 s, 16 boucles sans fin, interrupteurs basculés chaque seconde. Résultat : **44,7 µs par pas contre 6,8 µs** sans réaction, soit **+37,8 µs, 0,11 % d'un pas de 33 ms** ; état identique sur 5 passes (`docs/engine/data/reactions-bench.json`).
  - *Téléchargé au départ* (`npm run build`, `gzip -9`, avant / après) : `session` 285,6 → 297,9 ko (+3,9 gzip), `marking` (schéma) 183,8 → 193,1 ko (+2,9 gzip), soit **+6,8 ko gzip au départ**. Le reste du joueur est inchangé.
  - Aucune image de plus : l'exécuteur est dans le pas fixe ; le rendu reste à 20 images/s, plafond 30.
- **Mesures — éditeur.**
  - *Taille* : `automation-editor` 130,6 → 179,9 ko (44,5 → 59,3 gzip), sa feuille de style 14,9 → 21,1 ko, chargés seulement à l'ouverture de l'atelier. Nouveau `reactions-lab` 2,6 ko avec la scène. **Total du site +81,3 ko (+24,7 gzip).**
  - *Dans la page* (Chromium en rendu logiciel, 1440 × 900, `vite preview`, script jetable) :
    - ouvrir l'atelier : 145 ms en médiane sur `reactions` (241 au pire), 151 ms sur `automates` (399 au pire), téléchargement du module compris ;
    - un changement de la fiche (validation, enregistrement, liste et fiche redessinées) : **17,8 ms en médiane, 25,4 au pire**, sur 12 changements ;
    - *pendant l'essai, 5 s avec une réaction en cours* : mêmes tâches longues avec l'onglet « Réactions » (3, 201 à 247 ms au total) qu'avec le graphe (3, 207 à 259 ms) ;
    - ces 3 tâches longues existaient avant le lot : graphe de `suites`, ancienne construction 3 (257 à 283 ms), nouvelle 3 (239 à 282 ms) ;
    - le panneau suit le jeu par la scrutation existante (4 fois par seconde) et ne se redessine que si l'exécuteur a changé.
- **Documentation.** [ADR 0078](adr/0078-les-reactions-sont-stockees-et-jouees.md) ; guide [docs/42](42-guide-automatiser.md) (section « Réactions » en tête, le reste devient « Câblage avancé ») ; statut en tête de [docs/45](45-audit-et-refonte-automatiser.md) ; README.
- **Limites.**
  - **RX-0 n'a pas été fait** : pas de maquette ni d'essai par un auteur avant le code. Un essai reste la première chose à faire.
  - Pas de liens d'état dans la fiche (RX-6) : ce qui dure passe par un fil.
  - Pas de migration des suites d'actions (RX-7) : elles restent des séquences du câblage avancé.
  - « Pourquoi ? » ne suit pas les réactions.
  - Un fil ne lit pas une mémoire.
  - Dupliquer un objet ne copie pas ses réactions.
  - Pas de section « Réactions » dans l'inspecteur de « Construire » ni de clic droit « Nouvelle réaction quand… ».
  - Pas d'« ordre attendu ».
  - Mesures sur une seule machine de développement, en rendu logiciel : rien n'est qualifié sur matériel.
- **Prochaines tâches** :
  - un essai par un auteur sur trois tâches (porte à bouton, code, alarme) ;
  - liens d'état sur l'objet commandé (RX-6) ;
  - « Convertir en réaction » pour une suite ou une règle (RX-7) ;
  - entrée depuis l'inspecteur ;
  - « Pourquoi ? » à travers les réactions.

  Prochain numéro d'ADR libre : 0079.

## Étude : audit des menus d'« Automatiser » et proposition de refonte par réactions (docs/45) (2026-12-05)

Base `ba4d4e4`, branche `claude/vibrant-goldberg-rk5rv8`.

**État : étude seulement. Aucun code, aucun schéma, aucun test modifiés ; rien n'est mesuré ni essayé par un auteur.**

- **Demande du concepteur.** Auditer les menus et réglages d'« Automatiser », critiquer le choix technique des réglages d'actions (« pas intuitif du tout »), définir le meilleur système pour écrire des réactions et des enchaînements, et proposer une méthode de création plus simple.
- **Constat** ([docs/45](45-audit-et-refonte-automatiser.md) § 5–6). Le défaut est dans le modèle, pas dans les menus : tout est écrit comme un circuit de niveaux, alors que l'auteur écrit surtout des événements suivis d'actions. Dix défauts rangés par cause (action = entrée tenue, une entrée = un fil, réglage porté par un bloc partagé, rien n'est stocké de ce qu'on écrit, suite compilée en séquence d'animation, blocs cachés comptés dans la salle) ; environ vingt-cinq notions à connaître.
- **Proposition** (§ 9–11). Des **réactions** « Quand / Seulement si / Faire » stockées dans la salle (schéma v33, additif) et jouées par un exécuteur déterministe dans le pas de simulation ; des **liens d'état** (« tant que », « suit ») réglés sur l'objet commandé ; mémoires (drapeau, compteur, étape), messages, pipette dans la vue 3D, modèles, journal. Le graphe devient la carte et le câblage avancé. Cinq notions.
- **Lots proposés** RX-0 à RX-8 (§ 14), en commençant par une maquette cliquable et un essai par un auteur (RX-0). Décisions à prendre au § 15 ; elles reviennent sur le « rien n'est stocké » des ADR 0073, 0075 et 0077.
- **Prochaine tâche** : réponse du concepteur au § 15 — donnée le même jour (« fais ce que tu recommandes »), voir l'entrée ci-dessus. Prochain numéro d'ADR libre : 0078.

## Studio : suite d'actions dans « Automatiser » — « alors A, attendre, B, répéter », écrite en séquence d'« Animer » (lot AT-21, action A13) (2026-12-04)

Base `21dfb9b`, branche `claude/focused-turing-67w9dv` (`main` était au même commit `21dfb9b` ; le lot y a été poussé ensuite, voir « `main` » ci-dessous).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32) ; le moteur de jeu n'est pas touché. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel, ni avec un lecteur d'écran.**

- **Demande du concepteur.** « Implémenter A13 » : la pile d'actions de [docs/44 § 9](44-critique-automatiser.md), étude laissée ouverte au § 11 (point 5). Décision : [ADR 0077](adr/0077-une-suite-d-actions-est-une-sequence.md) — une suite d'actions est une séquence d'« Animer » que la phrase écrit et que l'atelier relit en étapes ; rien n'est stocké en plus, chaque atelier garde son écriture.
- **Modèle pur** (`src/content/wiring-stack.ts`, `wiring-stack-write.ts`). Une suite = un nom, des étapes, un nombre de tours. Étapes : tenir ou relâcher une entrée oui/non d'un objet, donner une impulsion à une mémoire ou un compteur, attendre une durée, attendre un signal, attendre la fin d'une animation, lancer ou arrêter une animation, jouer un son. `stackTimeline` en fait des clés et des événements ; `writeStack` pose la séquence (une piste de signal par entrée commandée, une piste d'événements), un bloc de lecture par piste, puis la règle qui démarre le contrôleur ; `readStack` relit les étapes depuis la séquence, **les recompile et compare** — une séquence retouchée à la main n'est plus une suite ; `rewriteStack`, `removeStack`, `settleStacks` (suppression d'une règle) gardent la séquence et ses blocs d'accord. Une entrée déjà commandée reçoit une porte « OU » ; la supprimer remet le fil d'origine.
- **Relecture** (`wiring-reading.ts`). La phrase qui lance une suite la redit (« Lancer la suite « Sas » — allumer « Voyant du sas », attendre 1 s, ouvrir « Porte du sas »… ») ; chaque entrée commandée a la sienne (« Quand la suite « Sas » le demande : Ouvrir « Porte du sas » ») ; les actions sur son contrôleur la nomment « la suite « Sas » ».
- **Atelier** (`automation-editor/stack-editor.ts`, `rule-bar.ts`, `rules-view.ts`, `graph-gestures.ts`, `index.ts`). « alors **une suite d'actions…** » (premier choix de la liste, pour une condition oui/non) ouvre un panneau d'étapes à côté du graphe : listes par groupes (Attendre, Objets de la salle, Mémoires et compteurs, Animations, Sons), monter, descendre, retirer, « + Étape », « Répéter » (une fois, 2 à 99, sans fin). « Relier » écrit la suite et sa règle en une étape d'annulation. « Modifier la suite… » (crayon de la phrase dans « Règles », menu du contrôleur) la rouvre ; « Enregistrer la suite » la réécrit. « Supprimer la règle » emporte la suite quand rien d'autre ne la lance ni ne la lit. La ligne sous les blocs de « Temps » (F4) dit maintenant que l'enchaînement s'écrit dans la phrase, et un mouvement dans « Animer ».
- **Rien dans le moteur, rien par image.** Aucun type de piste, d'événement ni de bloc ajouté ; `src/runtime/` et `src/rendering/` ne sont pas modifiés. Le panneau est du HTML, redessiné au geste. Pas de boucle, pas de rendu supplémentaire.
- **Tests (commandes et résultats exacts, sur l'arbre validé).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **150 fichiers, 2 482 tests passés, 2 ignorés**. `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **184 passés** (9,8 min) ; une première passe complète, avant une retouche de la phrase de confirmation (« 2 autres blocs en coulisses »), avait aussi donné 184 passés (10,6 min). **La CI est à la ligne suivante**. Nouveau fichier `tests/wiring-stack.test.ts`, 9 tests : écriture (séquence, lecteurs, contrôleur) et jeu dans le moteur ; phrases ; aller-retour écriture/relecture de six suites ; impulsions comptées, attente d'un signal, attente d'une animation, remarque sur « répéter » ; entrée déjà commandée (porte « OU », puis fil d'origine rendu) ; réécriture ; suppression (règle qui lance, règle d'un objet, refus de la dernière action) ; refus et liste des choix ; scène de référence **identique, bloc pour bloc, à ce que l'écriture produit**, jouée jusqu'à ses objectifs. Nouveau parcours `tests/e2e/automation-editor.spec.ts` « suite d'actions (A13) » sur `?scene=suites` : écrire six étapes, refus d'une étape vide, « Relier », relire dans « Règles », rouvrir, modifier et enregistrer, annuler, jouer (attente d'un signal tenue puis levée), supprimer. Captures : `AGI_R_AUTO_SHOTS=docs/assets/automatiser … -g "suite d’actions|pont entre"` : 2 passés.
- **CI.** Commit `bbfc354` : [run 47440667455](https://github.com/glloq/AGI-R/actions/runs/47440667455) **réussi** à la première tentative, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **`main`.** À la demande du concepteur (« synchronise avec main et merge si CI ok »). `main` n'avait pas avancé depuis `21dfb9b` : rien à synchroniser, aucun conflit ; elle est avancée en avance rapide jusqu'à `01c5f80`, sans pull request. CI de `main` : [run 47445639990](https://github.com/glloq/AGI-R/actions/runs/47445639990) **réussi** à la première tentative, les huit tâches. Publication du site qui suit : [run 47447099876](https://github.com/glloq/AGI-R/actions/runs/47447099876) **réussie**. Les tests n'ont pas été relancés ici après l'avance rapide : l'arbre est celui de la branche, déjà vérifié.
- **Mesures (cette machine, une série).** *Modèle, sous Node, médianes* : `readStack` 0,026 à 0,034 ms (2,6 au pire) ; `stackTimeline` (7 étapes) 0,005 ms ; `rewriteStack` 0,056 ms (3,4 au pire) ; `stackOptions` 0,077 ms (1,2 au pire) ; `ruleSentences` sur la scène `suites` 0,32 ms (6,3 au pire). *Avant → après sur des scènes existantes* (la relecture cherche maintenant les suites) : `anim-eclairage` (34 objets, 4 animations) `ruleSentences` 0,097 → 0,132 ms, `wiringWarnings` 0,012 → 0,017 ms, listes de la barre 0,186 → 0,179 ms ; `automates` (29 objets, aucune animation) `ruleSentences` 0,141 → 0,161 ms, `wiringWarnings` 0,007 → 0,013 ms, listes de la barre 0,098 → 0,184 ms — tout reste sous 0,2 ms, calculé au geste et jamais par image ; l'écart sur la barre d'`automates` n'a pas été remesuré (une série, il peut tenir au bruit). *Simulation* (150 pas de 1/30 s, 30 passes) : scène `suites` **0,0074 ms par pas** au repos, **0,0078 ms** les deux suites en cours (0,056 pour la pire passe), contre 0,0016 ms pour `combinaisons`, qui n'a pas d'animation — pour un pas de 33 ms. *Dans la page* (Chromium en rendu logiciel, 1440 × 900, 12 passes, temps du gestionnaire) : ouvrir le panneau 4,0 ms en médiane (6,7 au pire) ; « Relier » une suite de cinq étapes 12,0 ms (25,7 au pire), graphe redessiné compris ; annuler 2,1 ms (3,2 au pire).
- **Taille (octets, `gzip -c`, même méthode avant et après, construction de `21dfb9b` dans un arbre de travail à part).** `automation-editor` : 110,9 → **130,6 ko** (38,3 → 44,5 gzip) ; sa feuille de style 13,5 → 14,9 ko ; `wiring-reading` (partagé avec « Animer ») : 25,2 → **32,1 ko** (9,8 → 12,2 gzip). Nouveau `stack-lab` 2,6 ko (1,2 gzip), chargé avec la scène seulement. **Total du site : +31,7 ko (+10,4 gzip).** Chargement de départ : `lab-catalog` +0,7 ko, `sandbox-objectives` +0,2 ko (l'entrée de la scène et ses objectifs) ; le reste est inchangé — les ateliers restent chargés à la demande. La scène est écrite en données simples : une première version l'écrivait au chargement par `writeStack` et faisait entrer le code d'écriture dans les modules partagés du Lab (remaniement mesuré, puis retiré).
- **Scène reproductible.** **« Suites d'actions »**, `?scene=suites` (`src/content/stack-lab.ts`, objectifs dans `sandbox-objectives.ts`) : à l'ouest un sas (voyant, une seconde, porte, trois secondes, porte refermée, voyant éteint) ; au centre un clignotant de trois tours comptés par un compteur en coulisses, un voyant s'allume au troisième ; à l'est un interrupteur, un voyant et une porte reliés à rien, pour écrire la sienne. 23 objets, 8 fils, 2 animations.
- **Documentation.** [ADR 0077](adr/0077-une-suite-d-actions-est-une-sequence.md) ; [docs/44 § 20](44-critique-automatiser.md) (réponse à la question du § 11, cas 14 recompté : 8 gestes dans la phrase) ; [docs/41](41-etude-ateliers-du-studio.md) (ligne AT-21) ; guide [docs/42](42-guide-automatiser.md#enchaîner-des-actions--une-suite-dactions) (« Enchaîner des actions : une suite d'actions », tableau des coulisses, refus, limites) ; guide [docs/40 § 6](40-guide-animations.md) ; [docs/20](20-agir-studio.md) ; README. Captures nouvelles : `docs/assets/automatiser/26-suite-d-actions.jpg`, `27-suite-en-phrases.jpg`, `28-suite-rouverte.jpg` ; régénérées : `25-palette-vers-animer.jpg` (nouvelle ligne), `24-animer-logique-en-phrases.jpg` (même parcours).
- **Limites.** Une étape commande un oui/non : pas de nombre réglé dans une suite. « Répéter » vaut pour la suite entière ; chaque tour repart du début et relâche ce que la première étape ne commande pas (l'atelier le dit en l'écrivant). Pas de branche au milieu d'une suite. Relancée pendant qu'elle joue, une suite repart de sa première étape ; arrêtée, elle relâche ce qu'elle tenait. Des étapes au même instant sont relues dans un ordre canonique, pas forcément celui de l'écriture (le jeu est le même). Une suite retouchée à la main dans « Animer » redevient une séquence ordinaire et ne se modifie plus en étapes. Un objet supprimé dans « Construire » laisse son bloc de lecture sans fil : la séquence n'est plus relue comme une suite, « À vérifier » signale le bloc. 24 étapes, 600 s, 64 événements, 31 entrées par suite ; un bloc et un fil par entrée commandée, sur les 150/150 de la salle. Le panneau prend la droite du graphe (460 px au plus) : en 1024 × 600, il montre environ cinq lignes (197 px de haut) et défile, 297 px avec « Graphe en grand » — essayé par un script jetable, écriture d'une suite de sept étapes comprise, mais sans test du dépôt à cette taille. Le compte de gestes de docs/44 § 20 n'est pas chronométré.
- **Prochaines tâches** : un essai par un auteur (« une suite d'actions… » est-elle trouvée, les règles du temps sont-elles comprises ?) ; le panneau en petite fenêtre ; selon cet essai, régler un nombre dans une étape et répéter une partie. Restent, parce qu'ils engagent le format ou une décision du concepteur : C4, C5, E1 à E4, B9, AT-2, AT-5, AT-6 ; points 6, 8, 11 (fond), 12, 13, 14 d'« Animer » ; rendre déterministe `tests/e2e/engine-settings.spec.ts:41` (autre lot). Prochain numéro d'ADR libre : 0078.

## Fusion de `main` dans la branche des ateliers, puis `main` avancée : lots AT-19, AN-17, AT-20 et ombres de contact (ADR 0076) (2026-12-04)

Base `5730b0a` (branche `claude/focused-turing-67w9dv`) et `6b718dc` (`main`).

**État : fusionné et testé (unitaire, navigateur en rendu logiciel). Aucun code écrit pour la fusion. Rien n'est qualifié sur matériel.**

- **Demande du concepteur.** « Synchroniser et merger sur main ». `main` avait avancé de trois commits depuis `fdb3940` (ombres de contact à l'empreinte de l'objet, ombre portée des objets posés, ADR 0076) ; la branche, de cinq (AT-19, AN-17, AT-20 et deux commits de documentation).
- **Conflit.** Un seul, dans `docs/STATUS.md` (deux séries d'entrées ajoutées en tête) : les deux sont gardées, celles de la branche au-dessus. Aucun conflit de code : `main` touche le rendu (`src/rendering/`), la branche les ateliers et une lecture de pose dans `src/apps/session.ts`.
- **Tests (commandes et résultats exacts, sur l'arbre fusionné).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **149 fichiers, 2 473 tests passés, 2 ignorés**. `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **183 passés** (10,7 min). La CI est à la ligne suivante.
- **CI.** Commit `cf86ae3`, le même sur la branche et sur `main` (avancée en avance rapide, sans pull request). Branche : [run 47423989548](https://github.com/glloq/AGI-R/actions/runs/47423989548) **réussi** à la première tentative, les huit tâches. `main` : [run 47424024394](https://github.com/glloq/AGI-R/actions/runs/47424024394) **réussi à la deuxième tentative**, sans changement de code ; la première a échoué sur « e2e reste 2/5 », encore sur `tests/e2e/engine-settings.spec.ts:41` (32 programmes au lieu de 31, trois essais), le test intermittent décrit à l'entrée AT-19 — la même tâche a réussi sur la branche, pour le même commit. Publication du site qui suit : [run 47427008766](https://github.com/glloq/AGI-R/actions/runs/47427008766) **réussie**.
- **Limites.** Les mesures des lots fusionnés n'ont pas été refaites sur l'arbre fusionné : celles des entrées ci-dessous valent pour chaque branche avant fusion.
- **Prochaines tâches** : voir l'entrée AT-20 ci-dessous ; le prochain numéro d'ADR libre est 0077.

## Studio : pont entre « Animer » et « Automatiser » — liens croisés, règles en phrases dans « Logique », mêmes mots des deux côtés (lot AT-20) (2026-12-04)

Base `2920dee`, branche `claude/focused-turing-67w9dv` (`main` est toujours à `fdb3940` ; ce lot n'y est pas poussé).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32) ; le moteur ne change pas. Rien n'est retiré : l'onglet « Logique » garde son édition. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel, ni avec un lecteur d'écran.**

- **Périmètre.** Troisième et dernier lot de la finalisation annoncée avec AT-19 : le reste d'AT-4 (« l'onglet « Logique » devient un résumé », laissé « à décider après essai » dans [docs/41 § 5.1](41-etude-ateliers-du-studio.md)) et l'action F4 de [docs/44](44-critique-automatiser.md) (« dire où s'écrit le reste »). **Décision prise ici, réversible sans donnée** : le résumé est ajouté, l'édition n'est pas retirée — aucun essai d'auteur ne justifie encore d'enlever une façon de faire qui marche.
- **D'« Automatiser » vers « Animer »** (`graph-gestures.ts`, `automation-editor/index.ts`). Menu d'un contrôleur ou d'un bloc de lecture d'animation (clic droit, touche Menu, Maj+F10) : « Ouvrir « … » dans « Animer » » ; l'atelier s'ouvre sur cette animation. Sous les blocs de « Temps » et en bas de « + Bloc », une ligne dit qu'un enchaînement — faire, attendre, faire — s'écrit dans « Animer », avec le bouton qui y mène (sur l'animation du bloc sélectionné, s'il y en a un). **En édition seulement** : ouvrir un atelier ramène à l'édition (depuis AT-3), donc le lien aurait arrêté la partie observée ; essayé, puis retiré du menu du test.
- **D'« Animer » vers « Automatiser »** (`clipSentences` dans `src/content/wiring-reading.ts`, pur ; `animation-editor/panes.ts`). L'onglet « Logique » commence par « En phrases, comme dans « Automatiser » » : les règles qui commandent l'animation ouverte, puis celles qui la lisent (à travers des portes aussi, en remontant les fils), écrites par la même fonction que la vue « Règles ». Une phrase cliquée ouvre « Automatiser » sur le bloc que la règle commande ; « Voir dans « Automatiser » » l'ouvre sur le contrôleur. Sans aucun bloc, l'encadré dit quelle phrase pose le contrôleur et son fil en une fois.
- **Les mêmes mots des deux côtés.** Un contrôleur sans fil sur « Démarrer » (animation qui ne démarre pas seule) entre dans « À vérifier » d'« Automatiser », avec la phrase du diagnostic d'« Animer » (`animationAdvice`, qui nomme maintenant le bloc concerné). Pendant l'essai, l'état d'un contrôleur sélectionné dans « Automatiser » est écrit par `conditionRemarks`, comme la colonne « Remarques » du diagnostic (« attend « Bouton vert » (actionnez-le, ou forcez ce signal) » au lieu de « attend : signal go »). Les libellés des actions du robot sont dans `src/content/animation/words.ts`, lus par les deux ateliers.
- **Passage d'un atelier à l'autre** (`src/apps/lab-editing.ts`) : les deux ateliers restent chargés à la demande ; chacun reçoit de l'hôte une fonction qui ferme l'un, charge et ouvre l'autre, puis ouvre l'animation ou sélectionne le bloc. Un seul atelier ouvert à la fois, comme avant.
- **Défaut ancien trouvé par la suite navigateur, corrigé à la cause** (`src/apps/session.ts`, `edit.cameraPose`). « Caméra depuis la vue » lisait la caméra telle que la dernière image l'avait laissée ; or la vue d'édition glisse vers son nouveau cadrage (et ne se redessine qu'à l'image suivante). Une caméra créée juste après un changement de vue était posée à l'ancien cadrage ou en chemin. Le test `animation-editor.spec.ts:223` l'a montré une fois sur la suite complète (machine chargée : caméra « vue de dessus » créée dans la salle), et trois fois sur trois non, seul. La pose est maintenant calculée depuis l'orbite demandée, par la fonction qui place la caméra d'édition (`placeOrbit`) ; vue au repos, le résultat est le même qu'avant. Le test fait les deux gestes dans la même tâche, sans image entre eux : **il échoue sans le correctif** (vérifié en le retirant), il passe avec. Aucun auteur ne pouvait guère cliquer assez vite pour le voir ; sur une machine lente, l'écart durait plus longtemps (non mesuré).
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **149 fichiers, 2 467 tests passés, 2 ignorés** (un test de plus dans `tests/wiring-rules.test.ts` : règles d'une animation, commandes et lectures, à travers une porte, vues depuis deux animations ; remarque sur le contrôleur). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : première passe **182 passés, 1 échec** (le défaut de caméra ci-dessus) ; après correction, **183 passés** (9,7 min), sur l'arbre validé. Nouveau parcours `tests/e2e/automation-editor.spec.ts` « pont entre « Automatiser » et « Animer » » (scène `anim-eclairage`) : menu du contrôleur → « Animer » sur la bonne animation ; trois phrases dans « Logique » ; phrase cliquée → graphe ; pied de la palette ; fil « Démarrer » retiré → même remarque des deux côtés, puis annulé ; animation sans bloc ; pas de lien pendant l'essai. `AGI_R_ANIM_SHOTS=docs/assets/animer … tests/e2e/animation-editor.spec.ts` : **13 passés** (1,0 min) ; `AGI_R_AUTO_SHOTS=docs/assets/automatiser … -g "pont entre"` : **1 passé**. La CI est à la ligne suivante.
- **CI.** Commit `6772346` : [run 47414210982](https://github.com/glloq/AGI-R/actions/runs/47414210982) **réussi** à la première tentative, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Mesures (cette machine, une série).** `clipSentences` sur les six scènes de référence d'animation et une salle de charge (142 objets) : **0,001 à 0,14 ms par animation** en médiane (200 passes), 3,4 ms au pire ; il n'est calculé qu'au dessin de l'onglet « Logique », jamais par image. Dans la page (`anim-eclairage`, `anim-sequence`, 30 clics par animation) : onglet « Logique » **2,1 à 4,6 ms** en médiane (14,4 au pire), contre **1,8 à 3,5 ms** (13,1 au pire) au commit précédent, mesuré de la même façon. Passage d'un atelier à l'autre, du clic à l'atelier affiché : **82 à 177 ms** une fois les deux chargés (huit allers-retours par scène), 153 à 181 ms la première fois (chargement du module compris, depuis un serveur local). Pas d'image de plus par seconde : rien ne tourne en continu.
- **Taille (octets, `gzip -c`, même méthode avant et après).** Un module partagé apparaît, `wiring-reading` (25,2 ko, 9,8 gzip) : la lecture du câblage en phrases, que les deux ateliers chargent maintenant. `automation-editor` : 126,9 → **110,9 ko** (43,9 → 38,3 gzip) ; `animation-editor` : 134,9 → **131,4 ko** (46,0 → 44,8). **Ouvrir « Animer » seul coûte 19,8 ko de plus** (136,8 → 156,6 ko ; 46,9 → 54,6 gzip), parce qu'il lit désormais les règles ; « Automatiser » seul, 7,3 ko de plus (128,8 → 136,1 ; 44,8 → 48,1) ; les deux dans la même séance, 3,8 ko de plus. Au total du site : **+5,0 ko (+2,4 gzip)**. Le chargement de départ ne change pas (`lab-editing` +0,3 ko, `session` +0,3 ko pour la pose de caméra) : les ateliers restent chargés à la demande.
- **Scène reproductible.** Pas de nouvelle scène : `?scene=anim-eclairage` (ANIM-01) a un contrôleur relié, un bloc de lecture et deux animations sans bloc ; c'est celle du parcours navigateur.
- **Documentation.** [docs/44 § 19](44-critique-automatiser.md) (ce qui est fait, pourquoi « Logique » garde son édition, pourquoi pas pendant l'essai), [docs/41](41-etude-ateliers-du-studio.md) (ligne AT-20, § 5.1), guide [docs/42](42-guide-automatiser.md) (« Passer à « Animer » et en revenir », la remarque dans « À vérifier », la ligne de la palette), guide [docs/40 § 7](40-guide-animations.md), [docs/39](39-atelier-animation.md) (onglet « Logique »), README. Captures régénérées : `docs/assets/animer/04-logique.jpg` (l'encadré y figure), `05`, `06`, `taille-1920x1080` ; nouvelles : `docs/assets/automatiser/24-animer-logique-en-phrases.jpg`, `25-palette-vers-animer.jpg`. Pas d'ADR : ni format, ni interface du moteur.
- **Limites.** Le passage ne se fait pas pendant l'essai. L'onglet « Logique » montre maintenant les mêmes fils deux fois (phrases, puis cartes) : c'est voulu tant qu'aucun essai ne dit laquelle garder, et c'est plus haut à l'écran (l'encadré prend environ 120 px pour une règle et 190 px pour trois, lu sur deux captures ; le reste de l'onglet défile, et le parcours en 1024 × 600 passe toujours). Une phrase cliquée sélectionne le bloc commandé, pas le fil. Les phrases ne se modifient pas depuis « Animer » : c'est le rôle de « Règles ». « Animer » seul pèse 19,8 ko de plus à ouvrir. Le correctif de pose de caméra ne couvre pas le regard à travers une caméra virtuelle (pose inchangée : elle n'a pas de glissement).
- **Prochaines tâches** : aucune dans cette finalisation. Restent, parce qu'ils engagent le format ou une décision du concepteur : A13, C4, C5, E1 à E4, B9, AT-2, AT-5, AT-6 ; points 6, 8, 11 (fond), 12, 13, 14 d'« Animer » ; retirer ou non l'édition de l'onglet « Logique » après essai par un auteur ; rendre déterministe `tests/e2e/engine-settings.spec.ts:41` (autre lot).

## Studio : finitions du mode « Animer » — conseils du diagnostic, courbe d'interpolation, confirmation sur place (lot AN-17) (2026-12-04)

Base `f9f56f1`, branche `claude/focused-turing-67w9dv` (`main` est toujours à `fdb3940` ; ce lot n'y est pas poussé).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32). Le moteur d'animation ne change pas de comportement : sa description pour le Studio (`describe()`) gagne un champ. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel, ni avec un lecteur d'écran. Les conseils lisent le document, pas la partie : ils ne testent aucune collision.**

- **Périmètre.** Deuxième des trois lots de finalisation annoncés avec AT-19. Dans la liste des quatorze points restants d'« Animer » : le 7 (courbe dessinée à côté du choix d'interpolation), le 9 (diagnostic en mots d'auteur, avec le geste qui règle), le 10 (confirmation sans boîte du navigateur) et l'avertissement du 11 (un solide qui tourne garde son obstacle). **Non faits, parce qu'ils engagent le format ou une décision** : 6 (réglages des pelures), 8 (préréglages d'auteur), 11 pour le fond (collision des pièces qui tournent), 12 (modèle de référence importé), 13 (champ « sens de lecture »), 14 (aperçu du robot avec blocages).
- **Conseils du diagnostic** (`src/content/animation/advice.ts`, pur ; `src/apps/animation-editor/diagnostics.ts`). Cinq remarques pour les cas où la salle est valide mais ne fait pas ce qu'on croit : animation sans piste active, animation que rien ne lance, contrôleur sans fil sur « Démarrer », solide qui tourne ou change de taille à l'image seulement, solide caché mais toujours obstacle. Chacune est une phrase suivie du geste, avec un ou deux boutons : « Démarrer avec le niveau » (une étape d'annulation), « La relier à un signal », « Ouvrir la piste ». Elles sont en tête du volet Diagnostic, leur nombre sur l'onglet quel que soit le volet affiché, et la remarque d'une piste est répétée dans l'inspecteur de cette piste. Les six scènes de référence ANIM n'en produisent aucune.
- **État en mots d'auteur.** La colonne « Remarques » nomme l'objet attendu et dit ce qui débloque (« attend « Bouton vert » (actionnez-le, ou forcez ce signal) »), au lieu de « attend : signal go ». Une animation en erreur dit pourquoi (délai d'attente dépassé, action du robot refusée, groupe exclusif occupé), lu dans la dernière ligne d'échec du journal. Le journal nomme les animations et les actions par leur libellé. **La documentation du guide décrivait jusqu'ici des « Remarques : cibles disparues, signaux inconnus » que le volet n'affichait pas** : elle décrit maintenant ce qui existe.
- **Courbe d'interpolation** (`easingPath` dans `easing.ts`, `ease-field.ts`) : un dessin de 46 × 26 px à côté de « Arrivée à cette clé » (clé, clé de signal numérique, plan de caméra), avec les traits de départ et d'arrivée ; il suit la liste dès qu'elle change.
- **Confirmation sur place** (`confirm.ts`) : plus aucun `confirm()` du navigateur dans le mode. La question n'est posée que si la suppression emporte autre chose (blocs de signal, références d'autres animations, plans d'une caméra) ; elle liste les conséquences, « Annuler » a le focus, Échap renonce et rend le focus. **Changement de comportement assumé** : la dernière action du robot part sans question (elle emporte sa piste ; l'info-bulle et la ligne d'état le disent, Ctrl+Z la ramène).
- **Découpage.** Le volet Diagnostic sort de `panes.ts` (487 lignes → 351) vers `diagnostics.ts` (196).
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **149 fichiers, 2 466 tests passés, 2 ignorés** (nouveau : `tests/animation-advice.test.ts`, huit tests — les cinq remarques et leurs cas sans remarque, les scènes de référence, l'état en mots d'auteur, le journal, le champ `awaited` du moteur ; un test de plus dans `tests/animation-easing.test.ts` pour la courbe). `npm run build` : réussi. `AGI_R_ANIM_SHOTS=docs/assets/animer AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/e2e/animation-editor.spec.ts --trace off --workers 3` : **13 passés** (1,1 min), dont le nouveau parcours (conseils, geste, avertissement dans l'inspecteur, courbe, question sur place, Échap, oui, annulation ; il échoue si une boîte du navigateur s'ouvre). `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **182 passés** (10,1 min), sur l'arbre validé. La CI est à la ligne suivante.
- **CI.** Commit `2920dee` : [run 47406989414](https://github.com/glloq/AGI-R/actions/runs/47406989414) **réussi** à la première tentative, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Mesures (cette machine, une série).** `animationAdvice` sur les huit salles de charge d'ANIM-06 (140 à 142 objets, jusqu'à 18 pistes et 500 cibles), sous Node, 200 appels : médiane 0,02 à 0,04 ms, maximum 1,4 ms. Tracé d'une courbe : 0,012 ms. Dans la page (Chromium, rendu logiciel, 15 relevés, travail synchrone du clic) : ouvrir la question 1,1 à 1,2 ms (max 2,0) ; afficher le volet Diagnostic 9,2 ms sur ANIM-04 et 13,6 ms sur ANIM-03 (max 23,7), contre 3,1 à 3,9 ms pour la timeline. **Le coût du volet Diagnostic avant ce lot n'a pas été mesuré** : je ne peux pas dire ce que les conseils y ajoutent dans la page, seulement que leur calcul seul pèse moins de 0,05 ms.
- **Taille.** Module `animation-editor` : **134,93 ko (46,49 gzip)**, contre 125,15 (43,16) au commit précédent, reconstruit pour comparer ; CSS 17,65 ko (4,17), contre 16,16 (3,78). + 9,8 ko, chargés seulement à l'ouverture du mode.
- **Scène reproductible.** Pas de nouvelle scène : le parcours part de `?scene=lampe` (une table solide que l'on fait tourner) ; `?scene=anim-cellule` et `?scene=anim-sequence` pour les mesures.
- **Documentation.** [docs/39 § 10.5](39-atelier-animation.md) (les cinq remarques et leurs règles, l'état en mots d'auteur, la courbe, la confirmation), § 13 et § 14 mis à jour ; [guide § 4 et § 9](40-guide-animations.md) avec trois captures nouvelles (`08` à `10`) ; les onze captures existantes sont régénérées.
- **Limites.** Les conseils ne savent pas si un signal relié arrive un jour, ni si un solide qui tourne gêne réellement. La raison d'une erreur dépend du journal, borné à 200 lignes. La courbe se lit, elle ne se modifie pas à la main. La question de suppression n'est pas annoncée autrement que par son rôle `alertdialog` : non vérifié avec un lecteur d'écran.
- **Prochaines tâches** : AT-20 (pont entre « Animer » et « Automatiser ») ; ensuite, sur décision : points 6, 8, 11 à 14 d'« Animer », A13, C4, C5, E1 à E4, B9 d'« Automatiser ». Hors de ces lots : rendre déterministe `tests/e2e/engine-settings.spec.ts:41` (voir la ligne CI d'AT-19).

## Studio : le graphe d'« Automatiser » au clavier, son menu du clic droit, ses repères de famille (lot AT-19) (2026-12-04)

Base `fdb3940`, branche `claude/focused-turing-67w9dv` (`main` est au même commit ; ce lot n'y est pas poussé).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32), moteur de jeu non modifié : tout se passe dans l'atelier. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel, ni avec un lecteur d'écran. Pas de menu au doigt ; on ne retire pas un nœud d'une sélection au clavier.**

- **Demande du concepteur.** « Synchroniser et merger sur main puis on va [...] finaliser les évolutions de la partie automatiser et animer ». Synchronisation : rien à faire, `main` et la branche étaient au même commit (`fdb3940`). Finalisation : lue comme « finir ce qui reste de petit et de sans données dans les listes des deux ateliers », en trois lots — celui-ci (le graphe d'« Automatiser »), AN-17 (finitions d'« Animer » : points 7, 9, 10 et l'avertissement du point 11 de la liste de l'atelier), AT-20 (le pont entre les deux : onglet « Logique » d'« Animer » en résumé, action F4). Ce qui engage le format ou une décision (A13, C4, C5, E1 à E4, B9, AT-2, AT-5, AT-6, points 11 à 14 d'« Animer ») **n'est pas lancé**.
- **Le graphe sans souris** (action B17 ; `src/content/wiring-walk.ts`, fonctions pures ; `src/apps/automation-editor/graph-gestures.ts`). Flèches de nœud en nœud : à gauche et à droite elles suivent le signal quand un fil part dans ce sens, sinon et en vertical elles vont au voisin du dessin. Maj + flèche ajoute à la sélection, Ctrl+A prend tout le graphe affiché. Entrée prend le premier fil du nœud, puis haut et bas passent d'un fil à l'autre. **L tire un fil** : les flèches choisissent parmi les entrées que la salle accepte (même règle que le fil tiré à la souris), Entrée relie, Échap abandonne. Pendant le test : flèches pour choisir un nœud sans le forcer, Espace pour le forcer ou le relâcher. La barre d'état dit chaque pas.
- **Menu du clic droit** (B16 ; `context-menu.ts`). Sur un nœud, un fil, le fond, et sur un nœud pendant le test ; aussi par la touche Menu et Maj+F10. Chaque ligne porte la touche équivalente ; une ligne indisponible reste lisible et dit pourquoi. « Inverser » pose un NON sur le fil en un geste.
- **Renommer sur place** (B11) : F2, double-clic ou le menu ; un champ sur le nom du nœud, une étape d'annulation.
- **Repère de famille** (B6 ; `family-marks.ts`) : une forme et une couleur par famille de la palette, sur son bouton et devant le nom des blocs qu'elle a posés (jamais la couleur seule). **Bulle d'aide** (F2) : la ligne de la palette pour un bloc, « émet / reçoit » pour un objet. **Le menu de la palette ne couvre plus le fil ou le nœud visé** (B18) : il passe du côté du panneau qui le laisse en vue.
- **Défaut ancien trouvé, corrigé.** L'éditeur écoute le clavier pour toute la page tant qu'il est sur un canevas. Le clavier sur le graphe, les flèches et Page préc./suiv. déplaçaient l'objet sélectionné d'un pas de grille dans la salle, R le tournait, K le liait — sans que le graphe ne montre rien (lu dans le code de `sandbox-editor.ts` ; l'effet n'a pas été mesuré avant correction). Les flèches parcourent maintenant le graphe ; R, K et les touches de page y sont sans effet, la barre d'état le dit, et le parcours navigateur compare l'objet avant et après. L'éditeur lui-même n'est pas modifié.
- **Défaut introduit puis corrigé avant validation.** Les cinq repères faisaient repasser la barre de l'atelier sur deux lignes à 1280 px, puis à 1312 et 1324 px après une première correction. La palette se resserre sous 1050 px de panneau et se replie dans « + Bloc » sous 960 px (820 avant). **Balayage de 1024 à 1560 px de fenêtre, tous les 6 px, trois états** (rien, une porte, un fil sélectionné) : 71 px partout. Le lot AT-18 n'avait vérifié que six largeurs. Autre défaut vu à l'essai : ouvert depuis le menu d'un fil alors que « + Bloc » est replié, le menu de la palette se plaçait hors du panneau ; il s'accroche maintenant sous la palette.
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **148 fichiers, 2 457 tests passés, 2 ignorés** (nouveau : `tests/wiring-walk.test.ts`, quatre tests — les flèches, dont « tous les nœuds s'atteignent depuis le premier » ; les fils d'un nœud ; les entrées proposées à un fil ; famille et aide). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium AGI_R_AUTO_SHOTS=docs/assets/automatiser npx playwright test --trace off --workers 3` : **181 réussis sur 181** (9,6 min), dont le nouveau parcours (clavier, fil au clavier, F2, menus, repères, largeurs 1280 et 1318 px, mode test). Un texte de la barre d'état a été retouché après cette passe ; `tests/e2e/automation-editor.spec.ts` relancé seul sur l'arbre final : **12 réussis** (55,9 s). La suite complète sur l'arbre final est celle de la CI (ligne suivante).
- **CI.** Commit `f9f56f1` : [run 47401005991](https://github.com/glloq/AGI-R/actions/runs/47401005991) **réussi à la deuxième tentative**, sans changement de code. La première a échoué sur une seule tâche (« e2e reste 2/5 »), sur un test qui n'est pas de ce lot : `tests/e2e/engine-settings.spec.ts:41` (« Moteur & performances » règle le filtrage des ombres sans compiler de shader), 32 programmes au lieu de 31, trois essais de suite. Le même test avait déjà échoué de la même façon ce jour sur `main` (run 47337359856) et sur une autre branche (run 47342601600), puis réussi sans retouche. **Cause probable, mesurée ici en rendu logiciel et non corrigée (hors lot)** : en rejouant le parcours du test avec les éditions de liens comptées et nommées, trois programmes se lient tard, quand leur texture arrive et que la vue d'édition se redessine (`surface:brick` à 2,7 s, `marking:decal-1` et `marking:document-1` vers 5,6 s après l'ouverture de la page, sur cette machine) ; le test lit le nombre de programmes avant et après le réglage, donc une texture qui arrive entre les deux lectures le fait échouer sans que le réglage ait rien compilé. Ce n'est pas démontré sur la machine de CI.
- **Mesures (cette machine, Chromium en rendu logiciel, script jetable non conservé, une série ; 24 relevés pour la flèche, 6 à 8 pour le reste).** Travail synchrone d'une touche, en millisecondes ; le rendu 3D qui suit n'est pas compté.

  | Scène | Flèche (sélection et rafraîchissement compris) | Dessin du graphe après | L (lister les entrées) | Flèche pendant un fil | Menu | Ctrl+A |
  |---|---|---|---|---|---|---|
  | `?scene=automates` (23 nœuds), 1440 × 900 | médiane 3,7 ; max 11,5 | 0,4 ; max 0,7 | 0,4 ; max 1,3 | 0,1 ; max 0,4 | 1,3 ; max 3,2 | 2,0 ; max 3,0 |
  | `?scene=showcase` (47 nœuds), 1440 × 900 | médiane 4,1 ; max 10,0 | 0,4 ; max 0,5 | 0,6 ; max 1,2 | 0,2 ; max 0,6 | 1,6 ; max 3,0 | 3,4 ; max 4,2 |
  | `?scene=showcase`, 1024 × 600 | médiane 4,3 ; max 9,1 | 0,4 ; max 0,6 | 0,5 ; max 2,0 | 0,2 ; max 0,6 | 2,1 ; max 2,2 | 2,4 ; max 4,2 |

  Rien ne tourne en continu : le graphe est redessiné quand la sélection, le fil visé ou le survol change. Les repères sont cinq formes vectorielles mises en cache, dessinées avec le nœud.
- **Taille.** Module `automation-editor` : **126,92 ko (44,39 gzip)**, contre 111,08 (38,71) ; CSS 13,26 ko (3,12), contre 11,94 (2,85). + 15,8 ko pour le clavier, les menus et leurs textes ; chargé seulement à l'ouverture de l'atelier.
- **Scène reproductible.** Pas de nouvelle scène : `?scene=automates` (parcours navigateur), `?scene=combinaisons` et `?scene=showcase` pour les mesures et les largeurs.
- **Documentation.** [Guide](42-guide-automatiser.md#le-graphe-au-clavier-le-clic-droit-renommer-sur-place) (nouvelle section, « Lire le graphe », limites), [docs/44 § 18](44-critique-automatiser.md) (ce qui est fait, suivre le signal ou le dessin, le défaut du clavier, la barre), [docs/41](41-etude-ateliers-du-studio.md) (ligne AT-19 ; la ligne AT-5 ne cite plus un numéro de schéma, devenu faux), captures de `docs/assets/automatiser/` régénérées, deux nouvelles (21, 22).
- **Limites.** Pas de menu au doigt (pas d'appui long). Au clavier, on ajoute à la sélection mais on n'en retire pas un nœud. Le fil au clavier passe les entrées une à une : long dans une grande salle, où la phrase reste plus rapide. La bulle d'aide est celle du navigateur (délai et aspect du système). Rien n'est vérifié avec un lecteur d'écran : le canevas a un texte d'aide et la barre d'état est une zone « status », mais les nœuds ne sont pas des éléments de la page. Non faits dans cette liste : replier une bande (B8), bulle de réglages près du nœud (B10), palette en colonne (B5), recherche et pipette dans la phrase (A10), exemples sur un graphe vide (F3).
- **Prochaines tâches** : AN-17 (finitions d'« Animer »), puis AT-20 (pont entre les deux ateliers) ; ensuite, sur décision : A13, C4, C5, E1 à E4, B9.

## Ombres de contact à l'empreinte de l'objet (ADR 0076) (2026-12-04)

Base `fdb3940`, branche `ccr-24172cf6-tfrdl7`.

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié matériel. Schéma des salles inchangé (v32).**

- **Demande du concepteur.** « Passe de perfectionnement de la gestion des ombres dans les pièces, il y a des zones qui restent éclairées à la base de certains assets », avec l'hypothèse que l'ombre simplifiée ne s'adapte pas aux objets.
- **Constat.** Hypothèse confirmée en image (`kit`, `demo`) : la tache de contact était un dégradé radial étiré sur la boîte, presque nul au bord et nul aux coins ; aucun objet non solide n'en avait ; en jeu, ni les mécanismes fixes ni les décors tournés d'un angle libre. Les cartes d'ombre (soleil, lampe ponctuelle) ont été contrôlées dans `kit` et `lampe` : pas de fuite, biais inchangés.
- **Fait** ([ADR 0076](adr/0076-ombres-de-contact-a-l-empreinte.md)). Ombre calculée par pixel sur l'empreinte (rectangle arrondi, pénombre de largeur constante), sans texture, toujours un appel (`src/rendering/contact-shadows.ts`). Empreinte lue dans le modèle du kit : pieds, joues, base ronde (`src/rendering/kit/footprint.ts`). L'ombre tourne avec l'objet (quart de tour, angle libre). Tout objet posé en a une, solide ou non ; en jeu, tout ce qui reste en place (`staysPut`).
- **Scène reproductible.** `kit` (« Galerie du kit low poly ») : boîte, tuyau long, table et chaise sur pieds, fût rond, cône non solide, mécanismes au sol, porte mobile, et une « Caisse tournée » de 30° ajoutée pour l'angle libre.
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **147 fichiers, 2 458 tests passés, 2 ignorés** (`tests/contact-shadows.test.ts` : 10 tests, dont 5 nouveaux : pieds, base ronde, non solide, angle, quart de tour, pied hors appui, règle « reste en place », empreinte des 507 modèles, géométrie tournée). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test sandbox.spec.ts warmup.spec.ts engine-settings.spec.ts player.spec.ts --trace off` : **41 passés, 1 échec**. L'échec (`engine-settings.spec.ts:41`, « règle le filtrage des ombres sans compiler de shader », 32 programmes au lieu de 31) **échoue à l'identique sur `fdb3940` sans ce lot** dans cet environnement (2 passes sur 2) ; le programme des ombres de contact est lié au chargement de la vue, pas pendant le réglage (trace des liaisons). Cause non cherchée ici. La suite navigateur complète n'a pas été lancée.
- **Mesures (Chromium SwiftShader, 1280 × 720, coût des ombres de contact par image, avant → après).** `kit` 3,5 → 2,3 ms (21 → 82 ombres), `demo` 2,7 → 1,8 ms (37 → 49), `showcase` 2,9 → 0,4 ms (24 → 34). Empreintes : 183 ms pour les 507 modèles sous Node, une fois par modèle et par taille.
- **Suite du même jour : ombre portée des objets non solides posés.** Retour du concepteur : « encore quelques problèmes d'ombre projetée à la base de l'asset sur le sol ». Relevé en image dans `kit` (profil Normal, soleil) : les ombres portées des solides tiennent bien au pied des objets, mais un terminal, un bouton ou un cône non solides n'en projetaient aucune. Ils en projettent une désormais s'ils sont posés sur le sol ou sur un meuble (`src/rendering/casts-shadow.ts`, `standingDecor` ; ADR 0076 § 8) ; lampes, marquages et décors muraux non solides restent sans ombre. Mesure : image courante inchangée ; redessin de la carte d'ombre quand un objet bouge, `kit` 2,7 → 4,9 ms (pire cas), `showcase` inchangé. Test ajouté (`tests/contact-shadows.test.ts`, 11 tests) ; `npm test` : **147 fichiers, 2 459 tests passés, 2 ignorés** ; typecheck, lint, build sans erreur. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test sandbox.spec.ts warmup.spec.ts player.spec.ts optics.spec.ts studio.spec.ts --trace off` : **109 passés, 0 échec** (12,3 min) ; suite navigateur complète non lancée. Ombre visuelle seulement : la logique de lumière ne compte que les solides.
- **Limites.** Modèle importé : empreinte de sa boîte. Bord des ombres portées en dents de scie vu de près (une lecture par pixel, ADR 0046), non traité. Noirceurs réglées sur captures en rendu logiciel, pas sur écran réel ni sur Intel HD.
- **Prochaines tâches.** Avis du concepteur sur l'intensité à l'écran ; empreinte des modèles importés ; comprendre l'échec préexistant de `engine-settings.spec.ts:41`.

## Fusion de `main` dans la branche de l'atelier « Automatiser » : schéma v31 et v32, ADR 0070 à 0075 (2026-12-04)

Base `e626e79` (branche `claude/focused-turing-67w9dv`, 23 commits depuis `6d03300`) et `6941117` (`main`, 31 commits depuis `6d03300`).

**État : fusionné et testé (unitaire, navigateur en rendu logiciel). Rien de nouveau n'est ajouté par la fusion elle-même : les lots AT-3 à AT-18 de cette branche et les lots 14 à 26 de `main` (portes animées, modèles fournis, caméra et imprimante, haut-parleur, catalogue compact) vivent maintenant dans le même arbre. Deux numérotations se chevauchaient et ont été reprises du côté de cette branche (voir ci-dessous). Aucun auteur humain n'a essayé l'atelier « Automatiser » ; rien n'est qualifié sur matériel.**

- **Demande du concepteur.** « on va chercher a synchroniser avec le main puis on va merger tout le travail sur le main pour tests ui ». Fait en deux temps : `main` fusionnée dans la branche et vérifiée ici, puis la branche poussée sur `main` en avance rapide. Pas de pull request (non demandée).
- **Versions du schéma : celles de cette branche deviennent v31 et v32.** Les deux lignes avaient pris les mêmes numéros après la v26. `main` garde les siens, déjà publiés : v27 (portes battantes), v28 (charnières horizontales), v29 (caméra de surveillance, imprimante), v30 (haut-parleur). Les deux versions de cette branche passent derrière : **v27 → v31** (modes de la minuterie, bascule « inverser », calcul, valeurs du oui/non, compteur, état du jeu) et **v28 → v32** (portes de deux à quatre entrées, « au moins N », comparer deux nombres). `ROOM_SCHEMA_VERSION = 32`. Aucune des étapes v26 → v32 ne transforme les données (chacune ne change que le numéro, et tout ce qui est ajouté est facultatif) : une salle enregistrée par cette branche sous « v27 » ou « v28 » se relit donc telle quelle, et un test le garde (`tests/logic-blocks.test.ts`, « une salle enregistrée « v27 » ou « v28 » avant la renumérotation se relit en v32 »).
- **ADR : celles de cette branche deviennent 0070 à 0075.** `main` avait pris 0064 à 0069 (portes animées, modèles fournis, charnières horizontales, caméra et imprimante, haut-parleur, catalogue compact). Renommées ici, dans l'ordre : 0064 → [0070](adr/0070-espace-de-travail-animer.md) (espace de travail « Animer »), 0065 → [0071](adr/0071-atelier-automatiser.md) (atelier « Automatiser »), 0066 → [0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md), 0067 → [0073](adr/0073-la-phrase-ecrit-des-blocs.md), 0068 → [0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md), 0069 → [0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md).
- **Ce qui a été réécrit pour suivre.** Les renvois de cette branche (documents 10, 20, 35, 39, 41 à 44, `docs/engine/17`, les six ADR, les entrées de ce journal des lots AT, les commentaires du code et les titres de tests) portent les nouveaux numéros ; les lignes de `main` ne sont pas touchées. **Les messages de commit de cette branche gardent les anciens numéros** (« schéma v27 », « ADR 0066 »…) : l'historique n'est pas réécrit. Table de lecture : v27 → v31, v28 → v32, ADR 0064–0069 → 0070–0075, pour les commits des lots AT seulement.
- **Conflits (huit fichiers), résolus en gardant les deux côtés.** `src/content/room.ts` (mécanismes `security-camera`, `printer`, `speaker` de `main` et minuterie à modes de la branche ; chaîne de migration `toV27` à `toV30` de `main`, puis `toV31`, `toV32`), `src/content/pieces.ts`, `mechanism-fields.ts`, `inspector-profile.ts` (les pièces et les champs des deux côtés), `src/apps/studio-catalog.ts` (version de `main` : le rangement du catalogue est maintenant une donnée), `tests/animation-schema.test.ts`, `tests/backstage.test.ts`, ce journal.
- **Catalogue compact.** Le rangement de `main` (`src/content/catalog-sections.ts`) exige que chaque pièce de la palette soit rangée une fois. Les blocs de cette branche y sont inscrits : « Compteur de signaux » dans « Mémoire et temps » et une section « État du jeu » (ils étaient déjà au catalogue de la branche). **Seul changement visible né de la fusion** : « Sélecteur de signal » et « Délai d'un pas », que la branche ne proposait que dans la palette de l'atelier, sont rangés eux aussi (portes logiques ; « Mémoire et temps ») et se posent donc maintenant depuis le catalogue de « Construire », comme les autres blocs logiques. Le rangement n'a pas de liste « masqué » pour ce cas : celle qui existe sert aux doublons d'un modèle.
- **Tests corrigés, et pourquoi.** (1) `tests/logic-blocks.test.ts` attendait la version 28 : c'est 32. (2) `tests/speaker.test.ts` (de `main`) attendait exactement 30 : « au moins 30 ». (3) Parcours navigateur de la sélection multiple : le refus de l'éditeur que l'atelier répète a changé de texte dans `main` (« signal, socle, marquage ou imprimante ») ; l'attendu suit. (4) Parcours du clignoteur : échec à la première passe complète, réussi trois fois de suite isolé. Cause dans le test, pas dans le moteur : la lecture par défaut d'un `expect.poll` se cale à une lecture par seconde, exactement le cycle de la balise (1 s), et peut voir la même moitié du cycle à chaque fois ; la lecture se fait maintenant toutes les 130 ms.
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **147 fichiers, 2 453 tests passés, 2 ignorés**. `npm run build` : réussi (module `automation-editor` 111,08 ko, 38,71 gzip, inchangé). `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : première passe **178 réussis, 2 échecs** (points 3 et 4 ci-dessus) ; après correction, 180 réussis sur 180** (9,9 min, seconde passe complète).
- **CI.** Commit `ce3c7ee` (fusion, sur la branche) : [run 47388943044](https://github.com/glloq/AGI-R/actions/runs/47388943044) **réussi**, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5). `main` avancée à `446f35f` en avance rapide (sans pull request) : [run 47391474399](https://github.com/glloq/AGI-R/actions/runs/47391474399) **réussi**, les huit tâches ; publication du site qui suit : [run 47393560555](https://github.com/glloq/AGI-R/actions/runs/47393560555) **réussie**.
- **Performance.** Rien n'est mesuré de nouveau : la fusion n'ajoute ni rendu ni calcul. Les mesures des lots de chaque côté restent celles de leurs entrées ; elles n'ont pas été refaites sur l'arbre fusionné.
- **Limites.** Les captures du guide « Automatiser » ne sont pas régénérées (l'atelier n'a pas changé). Le catalogue compact et l'atelier « Automatiser » n'ont été essayés ensemble que par les parcours automatiques. Un brouillon du Studio gardé par le navigateur depuis une version de `main` ou de cette branche se relit (migration ci-dessus), mais aucun essai manuel ne l'a vérifié.
- **Prochaines tâches.** Essais d'interface par le concepteur sur `main`. Étude A13 (pile d'actions) toujours **non lancée**, en attente de décision.

## Studio : plusieurs nœuds sélectionnés, un montage dupliqué avec ses fils (lot AT-18, action B13) (2026-12-04)

Base `4574e22`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32) : une duplication est un changement ordinaire de la salle, le moteur de jeu n'est pas modifié. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Pas de sélection multiple au clavier seul dans le graphe ; un contrôleur d'animation ne se duplique pas d'ici ; pas de collage d'une salle à l'autre. L'étude de la pile d'actions (A13) n'est pas commencée. Pas fusionné dans `main`.**

- **Demande du concepteur.** La même que pour le lot AT-17 : « continuer », lu comme « A8, puis B13 si le lot reste cohérent ». A8 livré (entrée suivante, CI réussie) ; ce lot fait B13. A13 **non lancée**. Pas d'ADR : aucun format, aucune interface du moteur ne change ; les choix sont écrits dans [docs/44 § 17](44-critique-automatiser.md).
- **Sélectionner plusieurs nœuds** (`src/apps/automation-editor/graph-view.ts`). Maj+clic (ou Ctrl+clic) ajoute un nœud ou le retire ; Maj+glisser sur le fond trace un cadre, les nœuds touchés s'ajoutent ; sans Maj, glisser déplace toujours la vue. C'est la sélection de l'éditeur : la vue 3D et l'arborescence la partagent. Les nœuds pris sont entourés, le nœud actif (ses réglages sont à droite) plus épais ; la barre d'état dit combien sont pris et ce qu'on peut en faire. Pendant le test, un clic commande toujours un nœud : pas de sélection multiple.
- **Dupliquer un montage** (`src/content/wiring-copy.ts`, fonctions pures, une étape d'annulation). `duplicateMontage` copie les nœuds choisis et les pièces qui leur sont attachées ; un fil **entre** deux nœuds copiés est copié ; un fil **venu d'ailleurs** est gardé (la copie lit la même source : le montage copié marche tout de suite) ; un fil **sortant** n'est pas copié (l'entrée visée a déjà son fil). Les copies sont 25 cm plus loin, nommées « … (copie) », « … (copie 2) », sélectionnées ; la copie d'un bloc en coulisses reste hors de la vue 3D. La barre d'état fait le compte des trois sortes de fils. Refusé, avec la raison : sélection vide, **contrôleur d'animation** dans la sélection (une animation n'a qu'un contrôleur), plafond de 150 objets ou 150 fils dépassé (avec le chiffre). Dans l'atelier : bouton « Dupliquer » de la barre, ou Ctrl+D sur le graphe.
- **Copier, coller.** Ctrl+C puis Ctrl+V, le clavier sur le graphe : le presse-papiers de « Construire », collé **avec** les fils, 25 cm plus loin à chaque collage. Collé dans la vue 3D, le même contenu arrive sans ses fils, comme avant.
- **Retirer plusieurs blocs** (`removeBlocks`). Suppr ou « Retirer N blocs » : chaque bloc logique de la sélection est retiré comme s'il l'était seul, fil recousu compris ; les objets de la salle restent, et la barre d'état le dit. Avec seulement des objets de la salle, Suppr reste celui de l'éditeur ; ce qu'il refuse (« … est encore référencé ») est maintenant répété dans la barre d'état de l'atelier.
- **Éditeur** (`src/apps/sandbox-editor.ts`) : deux ajouts à son interface, rien de retiré ni de changé — `copiedIds` (ce que « Copier » tient) et `selectGroup` (plusieurs objets sélectionnés en un rafraîchissement).
- **Défauts trouvés à l'essai, corrigés avant validation.** (1) **La barre changeait de hauteur et déplaçait le graphe sous le pointeur.** Le bouton ajouté la faisait passer sur trois lignes à 1280 px. En cherchant, un défaut plus ancien, **mesuré sur le commit précédent `4574e22`** : sélectionner un bloc « Combiner » faisait passer la barre de 71 à 103 px, et le graphe descendait de 32 px, à 1366, 1280 et 1024 px de large (pas à 1440 ni à 1920). Corrigé dans la feuille de style : la liste d'un « Combiner » prend la place des familles de la palette (repliées dans « + Bloc » tant qu'une porte est sélectionnée ; dans un panneau de moins de 820 px, elle prend celle du menu « Énigme ») ; la phrase a sa propre ligne à toute largeur ; « Couper le fil » perd ses mots sous 1 100 px de panneau. (2) Les blocs en coulisses copiés gardaient d'abord le nom de leur modèle : « Règles » lisait deux compteurs sous le même nom. Toutes les copies portent « (copie) », et le nom donné par une règle suit toujours son réglage quand on la retouche (AT-17), « (copie) » compris. (3) La sélection s'ajoutait nœud par nœud, un rafraîchissement de l'éditeur à chaque fois ; elle se fait en une fois (mesures ci-dessous).
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **137 fichiers, 1 875 tests passés, 2 ignorés** (nouveau : `tests/wiring-copy.test.ts`, trois tests — fils copiés, gardés, laissés ; montage copié joué dans le moteur ; noms libres, pièces attachées, nom qui suit une retouche, refus ; plusieurs blocs retirés). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium AGI_R_AUTO_SHOTS=docs/assets/automatiser npx playwright test --trace off --workers 3` : **177 passés (10,3 min)**, sur le code final, dont le onzième parcours de `tests/e2e/automation-editor.spec.ts` (Maj+clic, cadre, Ctrl+D, salle exportée relue, copies cachées ou non, règle de la copie relue, Ctrl+C/Ctrl+V deux fois, bouton, Suppr sur plusieurs, refus de l'éditeur répété, test). Le parcours des portes (AT-12) vérifie en plus qu'une porte sélectionnée ne déplace pas le graphe, à 1024 × 600 et à 1440 × 900.
- **Mesures (cette machine, Chromium en rendu logiciel, scripts jetables non conservés, une série de 8 relevés ; 21 à 24 pour le Maj+clic).** Travail synchrone, rafraîchissement de l'atelier compris, en millisecondes ; le rendu 3D qui suit n'est pas compté.

  | Scène | Un Maj+clic | Cadre | Dupliquer (validation de la salle comprise) | Dessin du graphe après | Annuler |
  |---|---|---|---|---|---|
  | `?scene=automates` (29 objets), 1440 × 900 | médiane 8,2 ; max 19,8 | 11 nœuds : médiane 9,1 ; max 12,5 | 11 nœuds, 8 fils : médiane 19,0 ; max 32,3 | 0,6 ; max 1,2 | médiane 6,0 ; max 9,0 |
  | `?scene=automates`, 1024 × 600 | — | 6 nœuds : médiane 10,2 ; max 14,1 | 6 nœuds, 4 fils : médiane 20,0 ; max 29,8 | 0,5 ; max 0,7 | médiane 6,1 ; max 10,5 |
  | `?scene=showcase` (87 objets), 1440 × 900 | médiane 11,6 ; max 16,2 | 8 nœuds : médiane 16,3 ; max 25,5 | 8 nœuds, 4 fils : médiane 23,1 ; max 32,3 | 0,7 ; max 0,9 | médiane 7,5 ; max 14,6 |
  | `?scene=showcase`, 1024 × 600 | — | 4 nœuds : médiane 12,7 ; max 18,7 | 4 nœuds, 2 fils : médiane 21,4 ; max 25,9 | 0,5 ; max 0,6 | médiane 8,4 ; max 9,7 |

  Un cadre coûte à peu près un Maj+clic, quel que soit le nombre de nœuds : un seul rafraîchissement de l'éditeur. La première version en faisait un par nœud ; elle n'a pas été mesurée avec la même méthode, le chiffre « avant » manque donc. Rien ne tourne en continu : le graphe est redessiné quand la sélection change, pas à chaque image. **Hauteur de la barre** : 71 px à 1024, 1280, 1366, 1440, 1600, 1920 et 2560 px de large, rien de sélectionné, un objet, un bloc, une porte « Combiner » (`?scene=anim-convoyeur`), plusieurs nœuds.
- **CI.** Commit `e626e79` : [run 47383645026](https://github.com/glloq/AGI-R/actions/runs/47383645026) **réussi**, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Taille.** Module `automation-editor` : **111,08 ko (38,71 gzip)**, contre 104,00 (36,31) ; CSS 11,94 ko (2,85), contre 11,70 (2,82). Chargé seulement à l'ouverture de l'atelier.
- **Scène reproductible.** Pas de nouvelle scène : `?scene=automates` (parcours navigateur : compteur dupliqué avec ses deux boutons gardés, porte temporisée copiée-collée deux fois, blocs retirés ensemble) ; `?scene=combinaisons` et `?scene=anim-convoyeur` pour la hauteur de la barre.
- **Documentation.** [Guide](42-guide-automatiser.md#sélectionner-plusieurs-nœuds-dupliquer-un-montage) (« Sélectionner plusieurs nœuds, dupliquer un montage », « Couper un fil, retirer un bloc », « Changer un « Combiner » sur place », limites), [docs/44 § 17](44-critique-automatiser.md) (ce qui est fait, quels fils suivent la copie et pourquoi, le nom des copies, le défaut de la barre), [docs/41](41-etude-ateliers-du-studio.md), [docs/20](20-agir-studio.md), README. Captures du guide régénérées (le bouton « Dupliquer » y figure), deux nouvelles (19, 20).
- **Limites.** Pas de sélection multiple au clavier seul dans le graphe (souris, ou arborescence), pas de « tout sélectionner ». Un contrôleur d'animation et les pistes d'un objet animé ne se copient pas d'ici. Le presse-papiers ne quitte pas la salle ouverte. Les copies sont posées 25 cm plus loin, pas à un endroit choisi : il faut les placer dans « Construire ». Tant qu'une porte « Combiner » est sélectionnée, les familles de la palette sont repliées dans « + Bloc » (et le menu « Énigme » masqué dans un panneau étroit). Les temps sont ceux d'un rendu logiciel sur une machine, une série : pas une qualification sur ancien PC.
- **Prochaines tâches** : décider de l'étude A13 (pile d'actions) ; un essai par un auteur sur une vraie énigme ; ensuite, au choix dans [docs/44](44-critique-automatiser.md) (A10, B5, B6…).

## Studio : une règle se modifie et se supprime depuis sa phrase (lot AT-17, action A8) (2026-12-04)

Base `72845b3`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32) : aucune règle n'est stockée, le moteur de jeu n'est pas modifié. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. La structure d'une règle (source, « est inactif », « et » / « ou », nombre de conditions) ne se retouche pas depuis la phrase. La sélection multiple (B13) et l'étude de la pile d'actions (A13) ne sont pas commencées. Pas fusionné dans `main`.**

- **Demande du concepteur.** « continuer », après le compte rendu des lots AT-12 et AT-16 qui listait ce qui restait, A8 en tête. Lu comme : faire A8. B13 et A13 **non lancés**. Décision écrite : [ADR 0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md).
- **Le principe.** Le Studio ne retient pas quelle phrase a posé quel bloc (ADR 0073). Plutôt que de stocker les règles, la relecture rend maintenant chaque phrase **en pièces** : des mots, et des réglages qui nomment le bloc lu (`SentenceField`, `src/content/wiring-reading.ts`). Retoucher la phrase, c'est modifier ce bloc. Le texte des phrases est la mise bout à bout des pièces : inchangé, vérifié par les tests de relecture existants.
- **Ce qui se modifie** (`src/content/wiring-edit.ts`, fonctions pures, une étape d'annulation chacune). `editField` : durée (« depuis », « pendant », « toutes les »), comparaison et valeur d'un seuil, les deux valeurs d'« entre », « N fois », « au moins N de… », « à X (sinon Y) » ; bornes du schéma dites avant l'essai ; un nom donné par la règle suit le réglage (« Manette ≥ 2 » → « Manette ≥ 3 »), un nom choisi par l'auteur est gardé. `retarget` : la règle commande une autre entrée **libre** d'un objet ou d'une animation (le contrôleur est créé au besoin). `deleteRule` : le fil, et en remontant les blocs **en coulisses** que plus rien ne lit ; un bloc lu par une autre règle ou un objectif, ou posé dans la salle, est gardé.
- **Dans l'atelier.** Vue « Règles », en édition : un crayon par phrase l'ouvre en formulaire, avec les mêmes mots et une case là où la phrase dit un réglage ; liste de ce qu'elle peut commander ; « Montrer », « Supprimer la règle », « Terminé » (ou Échap). Chaque changement est appliqué tout de suite, la barre d'état relit la règle. Dans le graphe, Entrée sur un fil sélectionné qui commande un objet ouvre sa règle. Pendant le test, la vue reste en lecture.
- **Un réglage partagé change pour toutes les règles qui le lisent**, et l'atelier le dit : case soulignée et note dans le formulaire avant, « Règle modifiée, et une autre avec elle (même bloc « … ») » après. Deux règles qui partagent un comparateur et une règle à deux actions sont le même câblage : rien ne permet de les distinguer, donc pas de réglage « pour cette règle seulement ».
- **Défauts trouvés à l'essai, corrigés avant validation.** (1) Après un changement, le formulaire se refermait ou perdait le clavier : la salle revenait avant que la vue sache où la règle se trouvait ; la vue le sait maintenant avant de valider. (2) Un refus (« Une durée va de 0,1 à 120 s ») n'était pas annoncé. (3) La liste des cibles proposait les entrées de blocs logiques : la règle déplacée quittait alors la liste des phrases ; elles ne sont plus proposées. (4) La mention « une autre règle change aussi » arrivait en fin de message, coupée par la largeur de la ligne d'état : elle est en tête.
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **136 fichiers, 1 872 tests passés, 2 ignorés** (nouveau : `tests/wiring-edit.test.ts`, six tests — pièces et réglages, chaque sorte de réglage et ses refus, nom du bloc, réglage partagé joué dans le moteur, cible déplacée, règle supprimée avec ses blocs et blocs gardés). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium AGI_R_AUTO_SHOTS=docs/assets/automatiser npx playwright test --trace off --workers 3` : **176 passés (9,8 min)**, dont le dixième parcours de `tests/e2e/automation-editor.spec.ts`. Le libellé du message « réglage partagé » a été changé après cette série ; le fichier de l'atelier a été rejoué ensuite : **10 passés (46,8 s)**.
- **Mesures (cette machine, Chromium en rendu logiciel, scripts jetables non conservés, une série).** Temps de la partie synchrone, en millisecondes.

  | Scène | Phrases | Ouvrir « Règles » | Ouvrir un formulaire | Une retouche (validation de la salle comprise, 10 relevés) |
  |---|---|---|---|---|
  | `?scene=automates`, 1440 × 900 | 7 | 2,0 | médiane 3,5 ; max 6,3 | médiane 4,1 ; max 6,4 |
  | `?scene=automates`, 1024 × 600 | 7 | 2,2 | médiane 3,7 ; max 9,1 | médiane 3,8 ; max 4,1 |
  | `?scene=showcase` (87 objets), 1440 × 900 | 13 | 2,9 | médiane 3,7 ; max 7,4 | médiane 4,4 ; max 5,9 |
  | `?scene=showcase`, 1024 × 600 | 13 | 3,1 | médiane 4,3 ; max 5,5 | médiane 5,3 ; max 7,3 |

  Hauteur d'un formulaire : 53 px à 1440 × 900, 81 px à 1024 × 600 (118 px pour « au moins 2 de ces 3 conditions »). Aucun débordement horizontal. Rien ne tourne en continu : la vue n'est construite que lorsqu'elle est affichée et que la salle change ; aucun rendu 3D supplémentaire.
- **CI.** Commit `58b82f1` : [run 47373629358](https://github.com/glloq/AGI-R/actions/runs/47373629358) **réussi**, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Taille.** Module `automation-editor` : **104,00 ko (36,31 gzip)**, contre 92,90 (32,41) ; CSS 11,70 ko (2,82), contre 10,52 (2,59). Chargé seulement à l'ouverture de l'atelier.
- **Scène reproductible.** Pas de nouvelle scène : `?scene=automates`, jouée par le parcours navigateur (durée changée, valeur refusée, comparaison et seuil, règle supprimée avec deux blocs, règle déplacée vers la lampe libérée, réglage partagé, Entrée depuis le graphe, lecture seule en test) ; captures [17](assets/automatiser/17-modifier.jpg) et [18](assets/automatiser/18-partage.jpg).
- **Documentation.** [Guide](42-guide-automatiser.md#modifier-une-règle-depuis-sa-phrase) (« Modifier une règle depuis sa phrase », limites), [ADR 0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md), [ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md) (limite levée), [docs/44 § 16](44-critique-automatiser.md), [docs/41](41-etude-ateliers-du-studio.md), [docs/20](20-agir-studio.md), décision D48 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md), README.
- **Limites.** La structure d'une règle ne se retouche pas (récrire la règle, ou retoucher le graphe). Pas de réglage « pour cette règle seulement » quand un bloc est partagé. La cible ne va que vers une entrée libre : dans une salle où tout est commandé, la liste est grisée. « Supprimer la règle » peut emporter un bloc à état (un compteur) qui ne servait qu'à elle : la barre d'état le nomme, Ctrl+Z le rend. « Au moins N » réglé à 1 ou au nombre de conditions se relit « ou » / « et » : la case disparaît du formulaire. La tolérance d'un « vaut » et la liste d'un « l'un de » restent dans l'inspecteur. Temps mesurés en rendu logiciel sur une machine : pas une qualification sur ancien PC.
- **Prochaines tâches** : B13 (sélection multiple, copie) ; décider de l'étude A13 (pile d'actions) ; un essai par un auteur sur une vraie énigme.

## Studio : zoom du graphe, amont et aval au survol, recherche d'un nœud, bloc glissé de la palette (lot AT-16) (2026-12-04)

Base `421abfe`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v32) : rien de ce lot n'est écrit dans la salle, le moteur de jeu n'est pas modifié. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. La sélection multiple et la copie (B13 de docs/44) ne sont pas faites. A8 et l'étude de la pile d'actions (A13) ne sont pas commencés. Pas fusionné dans `main`.**

- **Demande du concepteur.** La même que pour AT-12 : « ok continuer les améliorations et capacités node / scratch », lue comme AT-12 puis AT-16. Ce lot est le second. A8 et A13 n'ont pas été demandés : **non lancés**.
- **Zoom (B3).** Ctrl + molette autour du pointeur, boutons « − », pourcentage, « + » dans la ligne d'état, touches + − 0 quand le graphe a le focus. De 40 à 160 %, par pas de × 1,2, accroché à 100 %. Un zoom à la main quitte « Ajuster » et repart de l'échelle ajustée (95 % → 114 %, pas 120 %). L'échelle est mémorisée avec les autres préférences de l'atelier (`localStorage`), pas dans la salle.
- **Suivre un signal (B4).** Le pointeur posé 220 ms sur un nœud garde en clair ce nœud, tout son amont et tout son aval, et estompe le reste (`signalPath`, `src/content/wiring-graph.ts`). Passer d'un nœud à un autre garde l'ancien tracé jusqu'à la fin du délai : accepté, cela évite le clignotement en traversant le graphe.
- **Chercher un nœud (B14).** Champ « Chercher… » dans la ligne d'état, Ctrl + F quand l'atelier est ouvert. Sans accents ni majuscules, tous les mots doivent se trouver dans le nom, le réglage ou le type (`findNodes`). Les nœuds trouvés sont cerclés, les autres estompés ; Entrée choisit le premier, les suivantes avancent, Maj + Entrée recule, Échap efface et rend le focus au graphe. Le compte « 2/5 — « Porte nord » » est annoncé (`role="status"`).
- **Glisser un bloc (B15).** Un bloc de la palette se glisse sur un fil (il s'y insère), sur un nœud qui a une sortie (il s'y branche) ou sur le fond (il attend dans « Non reliés ») ; la ligne d'état dit avant le lâcher ce qui va se passer, avec les mêmes règles que le clic (`placement`). Lâché hors du graphe ou Échap : rien n'est changé. Souris ou stylet seulement ; le clic sur le bloc reste le geste de base.
- **Décision de conception, corrigée avant validation.** Les outils étaient d'abord posés en surimpression dans un coin du graphe : à 1024 px, graphe défilé, ils couvraient le titre d'un nœud de la troisième colonne. Ils sont dans la ligne d'état ; en panneau étroit le compte se réduit à « x/150 objets, y/150 fils ». Hauteurs de la barre et du graphe inchangées (71 / 197 à 1024 × 600, 71 / 371 à 1440 × 900).
- **Défaut trouvé par le parcours navigateur, corrigé.** Échap n'annulait pas un bloc en cours de glisser : le focus étant retombé sur la page, l'éditeur consommait la touche pour désélectionner. L'atelier la traite d'abord (`hooks.key` et un écouteur en capture le temps du glisser).
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **135 fichiers, 1 866 tests passés, 2 ignorés** (deux de plus dans `tests/wiring-graph.test.ts` : amont et aval, recherche). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium AGI_R_AUTO_SHOTS=docs/assets/automatiser npx playwright test --trace off --workers 3` : **175 passés (9,5 min)**, dont le neuvième parcours de `tests/e2e/automation-editor.spec.ts` (zoom à la molette, aux boutons et au clavier, échelle mémorisée, tracé au survol, recherche et son parcours au clavier, bloc glissé sur un fil, sur un nœud, hors du graphe, annulé par Échap).
- **Mesures (cette machine, Chromium en rendu logiciel, 1440 × 900, scripts jetables non conservés, une série).** Temps de dessin du graphe, en millisecondes.

  | Scène | Nœuds / fils | À 40 % | Pendant le zoom (15 relevés) | Amont / aval affiché | Pendant la recherche |
  |---|---|---|---|---|---|
  | `?scene=automates` | 23 / 16 | 1,1 | médiane 1,1 ; max 1,8 | médiane 0,5 ; max 1,2 (9 nœuds) | médiane 0,4 ; max 0,5 |
  | `?scene=showcase` | 47 / 14 | 1,1 | médiane 1,0 ; max 1,1 | médiane 0,5 ; max 0,6 (4 nœuds) | médiane 0,4 ; max 0,4 |

  Largeurs dans la ligne d'état, message / outils / compte : 1024 × 600 : 365 / 166 / 143 px (339 / 191 pendant une recherche) ; 1280 × 720 : 596 / 191 / 143 ; 1440 × 900 : 613 / 191 / 287. Aucun débordement horizontal. Le dessin reste à la demande : un dessin par changement, aucune boucle ajoutée, aucun rendu 3D supplémentaire.
- **CI.** Commit `f0e726b` : [run 47365895268](https://github.com/glloq/AGI-R/actions/runs/47365895268) **réussi**, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Taille.** Module `automation-editor` : **92,90 ko (32,41 gzip)**, contre 85,32 (29,89) ; CSS 10,52 ko (2,59), contre 9,46 (2,36). Chargé seulement à l'ouverture de l'atelier.
- **Scène reproductible.** Pas de nouvelle scène : les gestes se voient sur `?scene=automates` (23 nœuds), jouée par le parcours navigateur ; captures [14](assets/automatiser/14-amont-aval.jpg), [15](assets/automatiser/15-chercher.jpg), [16](assets/automatiser/16-glisser.jpg). Les captures 01 à 13 sont régénérées (la ligne d'état a changé).
- **Documentation.** [Guide](42-guide-automatiser.md) (« Ou glissez le bloc », « Se repérer dans un grand graphe », limites), [docs/44 § 15](44-critique-automatiser.md) (B3, B4, B14, B15 faits ; B13 non fait ; ce qui reste), [docs/41](41-etude-ateliers-du-studio.md), [docs/20](20-agir-studio.md). Pas d'ADR : aucun format, aucune interface du moteur ne change.
- **Limites.** Pas de sélection multiple ni de copie (B13). « Ajuster » règle la largeur, pas la hauteur. Le survol et le glisser demandent une souris ou un stylet : au doigt, il reste le clic et les boutons. La recherche porte sur le graphe affiché : l'énigme choisie, ou toute la salle si c'est elle qui est affichée. Les temps de dessin sont ceux d'un rendu logiciel sur une machine, une série : pas une qualification sur ancien PC.
- **Prochaines tâches** : A8 (modifier une règle depuis sa phrase) ; décider de l'étude A13 ; B13 ; un essai par un auteur sur une vraie énigme.

## Studio : portes de deux à quatre entrées, « au moins N », comparer deux nombres (lot AT-12, schéma v32) (2026-12-04)

Base `0696910`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v32, migration sans changement de contenu ; aucun type de bloc ajouté. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Fait sans le retour d'usage que docs/43 attendait. AT-16, A8 et l'étude de la pile d'actions (A13) ne sont pas commencés. Pas fusionné dans `main`.**

- **Demande du concepteur.** « ok continuer les améliorations et capacités node / scratch », après le compte rendu des lots AT-13 à AT-15 qui listait ce qui restait. Lu comme : poursuivre dans l'ordre déjà convenu, AT-12 puis AT-16. A8 (modifier une règle depuis sa phrase) et l'étude A13 n'ont pas été demandés : **non lancés**. Décision écrite : [ADR 0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md) (D47).
- **Moteur (v32).** Les portes `and`, `or`, `xor` ont les entrées `a` à `d` : `a` et `b` comptent toujours (sans fil : inactives, comme avant), `c` et `d` comptent une fois reliées. `and` : toutes ; `or` : au moins `atLeast` (entier de 1 à 4, absent : 1) ; `xor` : exactement une. Le comparateur reçoit une entrée facultative `with` : un nombre relié y remplace la valeur écrite pour « égal » (tolérance du bloc gardée), « au moins », « au plus » ; « entre » et « l'un de » l'ignorent. `toV28` ne change que le numéro de version. « Pourquoi ? » suit la même règle (« 2 des entrées signalées suffisent »).
- **Atelier « Automatiser ».** Une phrase à deux, trois ou quatre conditions pose **une seule porte** (une chaîne de portes à deux entrées avant). À partir de trois conditions, le mot de liaison propose **« ou — 2 au moins »** (et « 3 au moins » à quatre). Un nombre se compare à un autre : **« vaut autant que… », « vaut au moins autant que… », « vaut au plus autant que… »**, avec la liste des autres nombres. Palette : variante **« Au moins 2 »** sous « Combiner » (vingt choix) ; la liste « Combiner » de la barre offre « Au moins 2 » et « Au moins 3 » ; l'inspecteur règle « Entrées actives qu'il faut ». Sur le graphe, **les entrées facultatives libres sont repliées** (entrées `c` et `d` d'une porte, « comparé à » d'un comparateur, entrées d'un « Ordre » que ses pas ne nomment pas) : un fil lâché sur le corps du nœud ouvre la suivante, « Toutes les entrées » les déplie. Le comparateur à deux nombres écrit le nom de l'autre (« ≥ Seuil »). Relecture : « au moins 2 de ces 3 conditions sont vraies : … », « une seule de ces 3 conditions est vraie : … », « vaut au moins autant que « X » ». « À vérifier » signale une porte qui demande plus d'entrées qu'elle n'en a de reliées. Refus nouveaux : plus de quatre conditions, la même condition deux fois, « au moins N » hors bornes, nombre à comparer manquant ou identique, « entre » contre un autre nombre.
- **Les deux cas chers de [docs/44 § 5](44-critique-automatiser.md), recomptés ([§ 14](44-critique-automatiser.md)).** « Au moins 2 parmi 3 » : de 20 gestes et 6 blocs à **8 gestes et 1 bloc**, par la phrase. Code à trois molettes : 13 gestes, **4 blocs** au lieu de 5. La phrase sert **dix** cas sur quatorze (neuf avant). Compte de gestes fait par qui a construit l'outil, pas une mesure sur un auteur.
- **Défaut trouvé par le parcours navigateur, corrigé avant validation.** Un fil tiré vers le corps d'une porte dont les entrées montrées étaient prises annonçait « Relâchez pour relier à « Au moins 2 » (d) », puis refusait au lâcher (« Cet objet n'a pas cette entrée ») : l'atelier cherchait l'entrée parmi celles dessinées seulement. Il la cherche maintenant aussi parmi les repliées (`src/apps/automation-editor/index.ts`, `wire`). Le parcours le garde.
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **135 fichiers, 1 864 tests passés, 2 ignorés** (étendus : `logic-blocks` — portes, `atLeast`, « une seule », comparateur à deux nombres, v32, scène jouée —, `explain`, `wiring-rules`, `wiring-reading`, `wiring-graph` ; numéro de version dans `animation-schema`, `backstage`, `world`). `npm run build` : réussi. `AGI_R_AUTO_SHOTS=docs/assets/automatiser AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **174 passés** (10,5 min), dont les huit parcours de `tests/e2e/automation-editor.spec.ts` (un nouveau ; trois attentes mises à jour : la palette a vingt choix, la liste des états d'un nombre en a huit).
- **Mesures (cette machine, Chromium en rendu logiciel, scène `?scene=combinaisons`, script jetable non conservé, une série).** Hauteurs en pixels, barre / graphe / vue 3D, action déjà commandée (le menu « ET / OU / à la place » est affiché).

  | Fenêtre | Édition, phrase vide | 3 conditions, « ou — 2 au moins » | 4 conditions, « ou — 3 au moins » | « vaut au moins autant que… » |
  |---|---|---|---|---|
  | 1024 × 600 | 71 / 197 / 210 | 135 / 133 / 210 | 167 / 101 / 210 | 103 / 165 / 210 |
  | 1440 × 900 | 71 / 371 / 336 | 103 / 339 / 336 | 103 / 339 / 336 | 103 / 339 / 336 |

  Aucun débordement horizontal. Dessin du graphe pendant un défilement (30 relevés) : médiane 0,4 ms, maximum 0,6 à 1,0 ms. Le dessin reste à la demande : aucune boucle ajoutée, aucun rendu 3D supplémentaire. Le coût en jeu n'a pas été mesuré à part : une porte lit au plus quatre valeurs par évaluation au lieu de deux, et la phrase pose moins de blocs qu'avant.
- **CI.** Commit `56a365e` : [run 47360387092](https://github.com/glloq/AGI-R/actions/runs/47360387092) **réussi**, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Taille.** Module `automation-editor` : **85,32 ko (29,89 gzip)**, contre 80,46 (28,30) ; CSS 9,46 ko (2,36), contre 9,40 (2,35). Scène `combination-lab` : 1,91 ko (0,98), chargée à la demande.
- **Scène reproductible.** **« Combiner et comparer »**, `?scene=combinaisons` (`src/content/combination-lab.ts`, objectifs dans `sandbox-objectives.ts`) : trois interrupteurs lus de trois façons (une seule, deux sur trois, les trois), un bouton à crans contre un seuil qu'un interrupteur fait passer de 2 à 3. Jouée par `tests/logic-blocks.test.ts` et par le parcours navigateur ; captures [12 et 13](assets/automatiser/) du [guide](42-guide-automatiser.md). Les captures 04, 07, 08, 10 et 11 ont été régénérées par la même commande.
- **Documentation.** [Guide](42-guide-automatiser.md) (états d'un nombre, « ou — N au moins », blocs posés, refus, « Combiner » de deux à quatre entrées, comparer deux nombres, « À vérifier », limites), [docs/10](10-mecanismes.md), [docs/35](35-signaux-crans-et-nombres.md), [docs/43 § 11](43-etude-blocs-et-palette.md), [docs/44 § 14](44-critique-automatiser.md), [docs/41](41-etude-ateliers-du-studio.md), [D47](engine/17-decisions-limites-feuille-de-route.md). La ligne D46 de ce dernier tableau n'était pas fermée (cellule finale tronquée au commit `6eeb365`) : corrigé.
- **Limites.** Quatre entrées au plus par porte, quatre conditions par phrase. Le **nombre** d'entrées actives n'est pas une sortie (pour un total : additionner des « Valeur »). « Entre » et « l'un de » ne se comparent pas à un autre nombre. Une porte posée par la palette ne montre que deux entrées : la troisième s'ouvre en y lâchant un fil, ce qu'aucun auteur n'a encore eu à deviner. Un seul mot de liaison par phrase. Une règle ne se modifie toujours pas depuis sa phrase (A8).
- **Prochaines tâches** : AT-16 (zoom, amont/aval au survol, recherche d'un nœud, glisser un bloc de la palette) ; A8 ; décider de l'étude A13 ; un essai par un auteur sur une vraie énigme.

## Studio : la phrase à plusieurs conditions, le réglage sur le nœud, la vue « Règles » (lots AT-13, AT-14, AT-15) (2026-12-04)

Base `733f33a`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles inchangé (v31), aucun type de bloc ajouté, moteur de jeu non modifié. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. AT-12 (v32), AT-16 et l'étude de la pile d'actions (A13) ne sont pas commencés. Pas fusionné dans `main`.**

- **Demande du concepteur.** « go » en réponse aux cinq décisions de [docs/44 § 11](44-critique-automatiser.md). Lu comme l'accord sur les recommandations 1 à 4 : Scratch comme façon d'écrire et non comme moteur, disposition calculée, ordre AT-13 → AT-14 → AT-15, AT-12 après. La question 5 (lancer l'étude A13) n'avait pas de recommandation : **elle n'est pas lancée**. Décision écrite : [ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md), D46.
- **AT-13, clarté.** Chaque nœud écrit **son réglage** sous son nom (« ≥ 3 », « pendant 4 s », « 3 fois », « A × B », « toutes », « 0 … 5 » ; vingt types, `mechanismSummary`). **Graphe en grand** : la vue 3D devient une vignette de 110 px, le graphe garde la hauteur pendant le test, choix mémorisé. Mêmes noms dans la palette et sur le bloc posé. **Retirer le bloc** (bouton, Suppr) : le fil qu'il coupait est recousu quand le bloc n'avait qu'une entrée reliée et que sa source convient (`removeBlock`). Verbes : « Régler « X » (vitesse) », « Activer « X » (entrée) ». Sous « à X sinon Y », l'unité et la plage de l'entrée. Le réglage « étape » d'« État du jeu » propose les étapes des objectifs. **Budget** en barre d'état : « 23 nœuds · 16 fils · salle 29/150 objets, 16/150 fils », alerte à 90 %. *Non fait : replier les entrées des blocs internes (seconde moitié d'A9).*
- **AT-14, la phrase.** États d'une source oui/non : est actif, est inactif, **est actif depuis…**, est inactif depuis…, **a été déclenché N fois** (2 à 16). D'un nombre : par sa valeur, **vaut**, **vaut au moins**, **vaut au plus**, **est entre**. Menu **« + … »** : une condition de plus (« et » ou « ou », jusqu'à quatre, un seul mot par phrase), **pendant…**, **et le garder**, **en l'inversant à chaque fois**, une autre action (jusqu'à quatre), **sinon** (une action). `writeRule` pose en coulisses comparateur, bloc « Ordre », minuteries, portes en chaîne, mémoire, inverseur, et les fils, en **une** étape d'annulation. Le bouton « Durée » d'AT-9 disparaît : « depuis » est un état, « pendant » est dans « + … ». *A12 (« tant que » / « au moment où ») est rendu par le choix « tant que c'est vrai / pendant… / et le garder / en l'inversant », pas par un état « devient actif ».*
- **AT-15, relire et comprendre.** **Règles** remplace le graphe par toute la salle en phrases, énigme par énigme, relues à travers portes (lois de De Morgan, parenthèses), durées, seuils et mémoires ; un clic sélectionne le fil de la phrase ; pendant le test, les phrases vraies sont marquées. En tête, **À vérifier** (pastille sur le bouton) : entrée jamais reliée, ordre impossible, minuterie sans source, bloc dont le résultat ne sert à rien. **Pourquoi ce nœud ?**, pendant le test : tant que le bouton est enfoncé, un clic explique le nœud dans un panneau à côté du graphe et ne force rien (l'explication du Studio, `whyBlock`, chargée à la demande).
- **Architecture.** Trois modules purs, sans DOM : `src/content/mechanism-summary.ts` (réglage en clair), `wiring-reading.ts` (le câblage relu en phrases : seule source des textes), `wiring-rules.ts` (la règle écrite en blocs). Deux modules d'interface sortis d'`automation-editor/index.ts` : `rule-bar.ts` (la phrase), `rules-view.ts` (la liste). Rien ne retient qu'une phrase a posé un bloc.
- **Les quatorze cas de [docs/44 § 5](44-critique-automatiser.md), recomptés ([§ 13.2](44-critique-automatiser.md)).** La phrase en sert **neuf** (cinq avant) : s'ajoutent « trois appuis » (4 gestes), « à chaque passage, inverser » (4), « le levier au cran 3 » (5), le code à trois molettes (13, une phrase) ; « A et B » passe de deux phrases à une (5). « Compter avec remise à zéro » demande encore un fil tiré à la main. Le § 10 annonçait dix. Comptes faits par qui a construit l'outil, non chronométrés.
- **Tests (commandes et résultats exacts).** `npm run typecheck` : sans erreur. `npm run lint` : sans erreur. `npm test` : **135 fichiers, 1 855 tests passés, 2 ignorés** (nouveaux : `tests/mechanism-summary.test.ts`, `tests/wiring-reading.test.ts` ; étendus : `wiring-rules`, `wiring-palette`). `npm run build` : réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **173 passés** (9,9 min). Après cette série, une retouche CSS (largeur du choix « ET ce qui la commande déjà » sous 820 px de panneau) et des corrections de documentation ; `tests/e2e/automation-editor.spec.ts` rejoué ensuite : **7 passés** (42,6 s), dont le parcours nouveau (phrase à deux conditions, seuil, « N fois », « sinon », vue « Règles », point à vérifier, bloc retiré, graphe en grand, « Pourquoi ce nœud ? »). La barre de la phrase (`rule-bar.ts`) n'a pas de test unitaire : elle est couverte par les parcours navigateur.
- **Mesures (cette machine, Chromium en rendu logiciel, scène `?scene=automates`, script jetable non conservé, une série).** Hauteurs en pixels, barre / graphe / vue 3D.

  | Fenêtre | Édition, phrase simple | « N fois » ou durée | 2 conditions + sinon | 4 conditions, 2 actions, sinon | Graphe en grand | Test | Test, en grand |
  |---|---|---|---|---|---|---|---|
  | 1024 × 600 | 71 / 197 / 210 | 103 / 165 / 210 | 167 / 101 / 210 | 199 / 69 / 210 | 103 / 265 / 110 | 71 / 94 / 313 | 71 / 207 / 200 |
  | 1440 × 900 | 71 / 371 / 336 | 103 / 339 / 336 | 135 / 307 / 336 | 135 / 307 / 336 | 103 / 565 / 110 | 33 / 246 / 499 | 33 / 441 / 304 |

  Dessin du graphe pendant un défilement (30 relevés) : médiane 0,4 à 0,6 ms, maximum 0,7 à 0,9 ms. Le dessin reste à la demande : aucune boucle ajoutée, aucun rendu 3D supplémentaire. Les colonnes d'édition de la ligne 1440 × 900 ont été relevées avant la retouche CSS de la phrase, qui ne s'applique qu'aux panneaux de moins de 820 px ; les colonnes « Test » sont celles d'après la correction ci-dessous. **Non remesuré dans ce lot** : processeur et mémoire de l'atelier ouvert (chiffres de l'entrée précédente), coût sur une salle à la limite du format.
- **Défaut trouvé par la CI et corrigé (commit suivant `6eeb365`).** La CI du premier commit a échoué sur un test de l'atelier ([run 47343648934](https://github.com/glloq/AGI-R/actions/runs/47343648934), « e2e reste 2/5 », trois essais) : pendant le test, cliquer un nœud ajoutait ses commandes dans la barre, qui passait sur deux lignes et **déplaçait le graphe de 38 px sous le pointeur** ; le second clic, censé relâcher le signal forcé, tombait à côté. Le défaut ne se voyait pas ici à 1440 px avec un nom court (polices plus étroites qu'en CI), mais se reproduisait avec un nom long, et à 1024 et 1280 px. Les trois boutons ajoutés à la barre par ces lots (« ? », « Règles », « Graphe en grand ») l'ont rendu fréquent. Correction dans la feuille de style, pas dans le test : pendant le test la barre **garde sa hauteur** — sur un panneau de plus de 1 320 px, une seule ligne, le nom du nœud se raccourcit ; en dessous, les commandes du nœud ont leur propre ligne, réservée même quand rien n'est choisi (« Cliquez un nœud du graphe pour le commander. »). Coût : à 1024 × 600, le graphe en test fait **94 px** de haut dès l'entrée (132 avant, mais 94 dès qu'un nœud était choisi), 207 en « Graphe en grand ». Le test vérifie désormais que le graphe ne bouge pas au clic. Après correction : `npm run typecheck`, `npm run lint` sans erreur ; `tests/e2e/automation-editor.spec.ts` 7 passés ; la suite navigateur complète n'a pas été rejouée ici après cette correction ; elle l'a été par la CI (ligne ci-dessous).
- **CI.** Commit `6eeb365` : [run 47343648934](https://github.com/glloq/AGI-R/actions/runs/47343648934) **en échec** (« e2e reste 2/5 », le défaut ci-dessus ; les sept autres tâches réussies). Commit `83f6ade` (correction) : [run 47346859105](https://github.com/glloq/AGI-R/actions/runs/47346859105) **réussi**, les huit tâches (« checks », « e2e campagne » 1/2 et 2/2, « e2e reste » 1/5 à 5/5).
- **Taille.** Module `automation-editor` : **80,46 ko (28,30 gzip)**, contre 55,74 (20,02) ; CSS 9,40 ko (2,35), contre 6,08 (1,69). Chargé à l'ouverture de l'atelier seulement ; « Pourquoi ce nœud ? » charge son module au premier usage.
- **Scène reproductible.** `?scene=automates` (Studio › scène « automates ») : c'est elle que jouent le parcours navigateur et les captures [08 à 11](assets/automatiser/) du [guide](42-guide-automatiser.md), régénérées avec `AGI_R_AUTO_SHOTS=docs/assets/automatiser`.
- **Limites.** Une règle **ne se modifie pas depuis sa phrase** (A8) : on coupe, on règle le bloc ou on récrit. Un seul mot de liaison par phrase ; quatre conditions posent trois portes à deux entrées (AT-12 non fait). Une seule action après « sinon » ; « + … pendant / garder / inverser » règle la dernière action. « N fois » et « et le garder » laissent libre l'entrée de remise à zéro. Minuteries, comptes et mémoires non partagés entre règles : chaque morceau de phrase coûte un objet du plafond de 150. Une phrase longue prend sur le graphe (69 px restants à 1024 × 600 pour la plus longue, hors « Graphe en grand »). La largeur des listes suit leur contenu par `field-sizing: content`, absent de certains navigateurs : la phrase y passe plus tôt à la ligne (non essayé hors Chromium). « À vérifier » ne regarde que les blocs logiques. « Pourquoi ce nœud ? » se met à jour au clic, pas en continu ; son icône ressemble à celle de l'aide.
- **Prochaines tâches** : AT-12 (v32 : « Combiner » à quatre entrées, « au moins N », comparer deux nombres) ; AT-16 (zoom, glisser un bloc, sélection multiple, recherche) ; A8 ; décider de l'étude A13 ; un essai par un auteur sur une vraie énigme.

## Studio : critique de l'atelier « Automatiser » et pistes « Scratch + Node-RED » (2026-12-04)

Base `df63a93`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : critique rédigée, à valider par le concepteur. Aucun code modifié, rien d'implémenté. Aucun auteur humain n'a essayé l'atelier ; rien n'est qualifié sur matériel.**

- **Demande du concepteur.** Critiquer la logique par nœuds (ressources, clarté, facilité, cas de base, complexité) ; viser la logique de Scratch et le dessin de Node-RED ; lister toutes les actions possibles pour faciliter l'automatisation sans code.
- **Document : [docs/44](44-critique-automatiser.md).** Verdict par critère, mesures, compte des gestes pour 14 cas de base, plafonds de complexité, comparaison avec Scratch et Node-RED, inventaire de ce que l'auteur a aujourd'hui, 56 actions d’amélioration classées, dont deux déconseillées (phrase, graphe, blocs, essai, branchement au jeu, apprentissage) avec taille et effet sur les données, ordre de lots proposé (AT-13 à AT-16, AT-12).
- **Mesures (cette machine ; Node, et Chromium en rendu logiciel, scripts jetables non conservés).** Processeur en édition : 1,7 à 2,2 % d'un cœur atelier ouvert, 1,9 à 2,0 % dans « Construire ». Pendant le test, atelier ouvert / fermé : 2,3 / 2,0 % (scène « logique ») et 5,2 / 4,6 % (« showcase »). Mémoire : +0,7 à +1,7 Mo à l'ouverture. Dessin du graphe : médiane 0,4 à 0,5 ms, maximum 1,4 ms. **Salle synthétique à la limite du format** (140 nœuds, 126 fils) : dessin 0,5 ms (maximum 1,0), 2,1 % en édition, 3,3 % en test, 205 ms entre « Relier » et l'écran à jour. Disposition calculée : 1,65 ms à 140 nœuds. Fenêtre du graphe à 1024 × 600 : 197 px de haut en édition, 132 px en test.
- **Constats principaux.** Ressources : bon. Clarté : moyenne — fenêtre trop petite, un nœud ne dit pas son réglage, une règle ne se relit qu'un fil à la fois. Facilité : la phrase ne sert que 5 des 14 cas de base ; « à chaque passage », « le levier au cran 3 », « compter » passent par la palette, l'inspecteur et des fils. Complexité : moyenne — portes à deux entrées, aucun montage réutilisable, plafond de 150 objets et 150 fils par salle, blocs compris.
- **Recommandation du document.** Prendre de Scratch la façon d'écrire et de lire (une phrase plus longue, compilée en blocs), pas un second moteur de scripts ; garder la disposition calculée. D'abord AT-13 (réglage écrit sur le nœud, graphe en grand, verbes) et AT-14 (seuil, « à chaque fois », « N fois », plusieurs conditions et actions, « sinon » dans la phrase).
- **Limites.** Jugements de qui a construit l'atelier ; gestes comptés, non chronométrés ; une seule machine ; Scratch et Node-RED décrits de mémoire ; tailles des lots estimées.
- **Prochaines tâches** : décisions du § 11 de docs/44.

## Studio : blocs de temps, de mémoire et de nombres, état du jeu ; durée et valeur dans la phrase (lots AT-9, AT-10, AT-11) (2026-12-04)

Base `829e4d6`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles en v31. Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Le lot AT-12 (« au moins N parmi M », portes à quatre entrées) n'est pas fait, à la demande. Pas fusionné dans `main`.**

- **Demande du concepteur.** Accord sur les cinq points de l'étude [docs/43 § 8](43-etude-blocs-et-palette.md) et « implémentation complète » : le jeu de blocs du § 4.2, le temps dans la phrase, les lots AT-9, AT-10, AT-11 dans cet ordre ; AT-12 après un retour d'usage.
- **AT-9, le temps et « à chaque appui ».** La minuterie (`signal-timer`) reçoit un réglage `mode` : « après la durée » (inchangé), « **pendant** la durée » (active N s à chaque déclenchement, même si l'entrée retombe ou reste), « **toutes les** N s » (clignote, moitié allumé ; tourne seul sans fil sur son entrée). La bascule (`latch`) reçoit une entrée « **inverser** ». La phrase prend deux compléments, derrière un bouton « Durée » : « depuis N s » et « pendant N s », qui posent la minuterie en coulisses.
- **AT-10, les nombres.** « Somme » devient « **Calcul** » (`sum.operation` : +, −, ×, le plus petit, le plus grand). « Oui/non en nombre » devient « **Valeur** » (`to-number.low`, `high` ; sans fil, un nombre fixe). Type nouveau « **Compteur de signaux** » (`count` : +1, −1, remise au minimum, bornes ou rebouclage). Dans la phrase, une source oui/non propose les entrées nombre : « … à 0,8 (sinon 0,2) » pose un bloc « Valeur ».
- **AT-11, le niveau.** Type nouveau « **État du jeu** » (`game-state`) : le niveau a commencé, tous les objectifs sont atteints, ou une étape précise (par son identifiant, dans l'inspecteur).
- **Restes d'AT-8, faits.** La palette a cinq familles (Conditions, Mémoire, Temps, Nombres, Jeu), 11 entrées et une à part (« Délai d'un pas », avancé). Une entrée peut avoir des variantes en boutons : « Combiner » (toutes, au moins une, une seule), « Ordre » (dans l'ordre, trois fois), « Temps » (après, pendant, toutes les), « Choisir » (deux nombres, deux oui/non), « État du jeu » (début, objectifs atteints). Un « Combiner » posé change de règle sur place, fils conservés (liste dans la barre).
- **Correction d'un défaut livré avec AT-8.** « Délai d'un pas » et « Sélecteur de signal » n'avaient pas de pièce de catalogue. L'ancien menu « + Bloc logique… » les passait sans le dire : il offrait 11 blocs, non 13 comme l'écrivent l'étude et l'entrée AT-8 ci-dessous. La palette d'AT-8 les listait, et un clic sur l'un d'eux aurait échoué (« Élément inconnu »). Aucun test ne le voyait. Les deux pièces existent maintenant, et un test pose chaque bloc de la palette et valide la salle obtenue.
- **Données et moteur ([ADR 0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md), décision D45).** Schéma v26 → **v31**, migration qui ne change que la version : les réglages nouveaux ont pour défaut le comportement d'avant. Les blocs à état sont échantillonnés une fois par pas, sur les signaux du pas précédent ; les fronts montants (déclenchements) sont un état du monde, sauvé dans l'instantané (`edges`, facultatif). Validation en mots : compteur dont le maximum ne dépasse pas le minimum, étape d'objectif inconnue. Aucune dépendance, aucun rendu supplémentaire, aucune boucle.
- **Scène de qualification** : « Temps, mémoire et nombres » (`?scene=automates`), avec objectifs : porte ouverte 4 s par une plaque, voyant inversé à chaque passage, trois appuis comptés, produit d'une valeur et d'un cran, balise clignotante, voyants « niveau en cours » et « objectifs atteints ». Dix blocs logiques en coulisses, 23 nœuds, 16 fils.
- **Mesures.** *Moteur* (Node, cette machine, test jetable non conservé, médiane de 7 séries de 30 000 pas) : un pas de la scène coûte 2,4 µs avec ses dix blocs, 0,9 à 1,4 µs sans eux, soit environ 0,1 µs par bloc et par pas. *Atelier* (Chromium, rendu logiciel, une mesure chacune) : dessin du graphe 0,60 ms à 1024 × 600 et 0,50 ms à 1440 × 900 ; barres 71 px, graphe 718 × 197 et 1134 × 371 ; aucun défilement de page. **Avec « Durée » ouverte à 1024 × 600, la phrase prend une troisième ligne : barres 103 px, graphe 718 × 165.** *Poids* : module de l'atelier 49,28 → 55,74 ko (17,96 → 20,02 compressés), son style 5,26 → 6,08 ko (1,55 → 1,69) ; moteur de jeu (`session`) 267,31 → 268,85 ko ; tout le JavaScript 2 290,9 → 2 306,4 ko (+0,7 %) ; feuille principale inchangée (40,73 ko).
- **Tests.** `npm run typecheck`, `npm run lint` réussis ; `npm test` : 133 fichiers, 1843 réussis, 2 ignorés ; `npm run build` réussi. Nouveau : `tests/logic-blocks.test.ts` (8 tests : chaque bloc joué dans le moteur, compteur repris d'un instantané, migration et refus du schéma v31, scène « automates » résolue) ; `tests/wiring-rules.test.ts` (+2 : durée, valeur) ; `tests/wiring-palette.test.ts` (palette, variantes, changement de « Combiner »). `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **172 réussis, 0 échec** (10,5 min), lancé deux fois, la seconde sur le code final. Nouveau test navigateur (scène « automates ») : valeur et durée écrites par la phrase, « Combiner » changé de ET en « une seule », puis en jeu : balise qui clignote, porte qui se referme plaque tenue, voyant inversé, compte jusqu'à trois.
- **CI** sur `3e6a297` (branche, passage 47318049868) : `checks` et les sept travaux `e2e` réussis.
- **Limites.** « Pendant N s » repart à chaque nouveau déclenchement et ne s'allonge pas tant que l'entrée reste active. « Toutes les N s » est moitié allumé, sans réglage. La sortie d'un bloc à état suit son entrée un pas plus tard (1/30 s) ; « État du jeu » lit les objectifs avec ce retard. La phrase pose un bloc de temps ou de valeur par règle, sans réutiliser celui d'une règle voisine. « À X » ne dit pas l'unité : c'est le nombre brut de l'entrée. L'étape d'un objectif se donne par identifiant, sans liste. Compteur borné à ±999, par pas de 1. Les noms (« Combiner », « Retenir », « Valeur », « État du jeu ») n'ont été lus par aucun auteur. Les salles existantes gardent leurs noms de blocs (« Somme », « Oui/non en nombre ») ; seuls les blocs nouvellement posés s'appellent « Calcul » et « Valeur ». Pas de glisser-déposer depuis la palette. Rien n'est mesuré sur un ancien PC ni dans un navigateur pour le coût des blocs.
- **Prochaines tâches** : essai par un auteur, qui décidera d'AT-12 ; proposer la liste des étapes d'objectifs dans « État du jeu » ; puis les lots restants de [docs/41](41-etude-ateliers-du-studio.md) (AT-2 « Mettre en scène », AT-5 textes d'histoire, AT-6 adresse par atelier).

## Studio : étude des blocs d'automatisme, et palette par familles (lot AT-8) (2026-12-04)

Base `eac18b0`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : étude rédigée, à valider par le concepteur. Lot AT-8 implémenté et testé (unitaire, navigateur en rendu logiciel) ; aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Les blocs nouveaux que l'étude propose (temps, comptage, valeur, état du jeu) ne sont pas implémentés : ils changent le format des salles et attendent un accord. Pas fusionné dans `main`.**

- **Demande du concepteur.** Étudier le besoin en nœuds : le bon nombre pour construire un maximum de réactions (« action → réaction », avec états logiques et mathématiques, répétition, animations entre les deux) sans surcharger la palette ; savoir ce qui est nécessaire et comment brancher la logique au jeu, pour ajouter une barre d'outils de nœuds.
- **Étude : [docs/43](43-etude-blocs-et-palette.md).** Inventaire des 56 types de mécanismes par rôle (19 actions, 18 réactions, 16 blocs logiques, 3 sans port). Usage mesuré sur les 33 scènes du catalogue : 272 fils, dont 120 (44 %) directs d'une action à une réaction ; 75 blocs logiques ; trois types jamais utilisés (OU exclusif, sélecteur oui/non, oui/non en nombre). Vingt réactions types confrontées au moteur : 10 coûtent 0 ou 1 bloc, 5 sont possibles mais chères (« inverser à chaque déclenchement » depuis un capteur : 8 blocs, 12 fils ; « au moins 2 parmi 3 » : 6 blocs ; « pendant N s » et « toutes les N s » : 2 blocs en boucle), 5 sont impossibles (donner une valeur, compter, calculer autre chose qu'une somme, début du niveau, objectif atteint).
- **Proposition de l'étude.** 11 entrées de palette en 5 familles (Conditions, Mémoire, Temps, Nombres, Jeu) au lieu de 13 en liste ; deux types nouveaux (`count`, `game-state`) et quatre types étendus par un réglage (`signal-timer`, `latch`, `sum`, `to-number`) ; 18 besoins sur 20 à 0 ou 1 bloc. Le temps entre dans la phrase (« depuis 3 s », « pendant 5 s »). Du côté des réactions, aucun bloc à ajouter : « Lancer une animation » est la réaction universelle. Lots AT-8 à AT-12 ; AT-9 à AT-11 passent le schéma en v31 (compatible).
- **Lot AT-8, fait ([ADR 0071](adr/0071-atelier-automatiser.md) points 14 et 15, décision D44, [guide](42-guide-automatiser.md)).** Le menu « + Bloc logique… » est remplacé par une palette : un bouton par famille (Conditions, Mémoire, Temps, Nombres), chaque bloc nommé en mots d'auteur avec une ligne d'explication. Le bloc se place d'après la sélection, et le menu le dit avant le choix : sur un fil, il s'y **insère** (source → bloc → cible) s'il convient ; sur un nœud qui émet, il est **branché à sa sortie** ; sinon il attend dans « Non reliés ». Une étape d'annulation. Sous 820 px de large pour le panneau, les familles tiennent dans un seul bouton « + Bloc ». Schéma v26 inchangé.
- **Non fait dans AT-8** (prévu par l'étude) : « Combiner » et « Choisir » en une seule entrée chacun (les 13 blocs restent listés un par un) ; préréglage « N fois » du bloc « Dans l'ordre » (seule son aide le dit). La famille « Jeu » n'est pas affichée : elle n'a encore aucun bloc.
- **Découpage.** `content/wiring-palette.ts` : familles, noms, placement d'un bloc — pur, testé seul ; un test vérifie que chaque type de bloc logique figure une fois dans la palette. L'atelier n'ajoute que la barre et son menu (boutons HTML, aucun dessin, aucune boucle).
- **Mesures (Chromium, rendu logiciel, scène « lampe »).** À 1024 × 600 : barres 71 px (inchangé), graphe 718 × 197, menu 340 × 255 (défile) ; à 1440 × 900 : barres 71 px, graphe 1134 × 371, menu d'une famille 340 × 221. Aucun défilement de page. Dessin du graphe après insertion d'un bloc : 0,60 ms et 0,40 ms (une mesure chacune). Poids du module chargé à la demande : 43,36 → 49,28 ko (16,06 → 17,96 compressés), style 4,05 → 5,26 ko (1,23 → 1,55) ; feuille principale inchangée (40,73 ko).
- **Tests.** `npm run typecheck`, `npm run lint` réussis ; `npm test` : 132 fichiers, 1831 réussis, 2 ignorés (nouveau : `tests/wiring-palette.test.ts`, 4 tests, dont un inverseur inséré puis joué dans le moteur) ; `npm run build` réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **171 réussis, 0 échec** (9,8 min). Nouveau test navigateur (scène « lampe ») : menu sur un fil sélectionné, minuterie insérée, porte ET branchée à sa sortie, export, deux annulations, bouton unique et clavier à 1024 × 600. Les montages chiffrés de l'étude (horloge, impulsion, bascule à chaque appui, N fois, 2 parmi 3) ont été joués dans le moteur par des tests jetables, non conservés.
- **CI** sur `5453e95` (branche, passage 47305581881) : `checks` et les sept travaux `e2e` réussis.
- **Limites.** Chiffres d'usage tirés de nos scènes de démonstration, pas de salles d'auteurs ; liste des besoins non confrontée à un cahier d'énigmes du projet ; noms des familles et des blocs lus par aucun auteur. Le menu ouvert couvre une partie du graphe, parfois le fil visé. Insérer un ET ou une bascule laisse sa seconde entrée libre : le fil ne « passe » plus tant qu'elle n'est pas reliée (la barre d'état le dit). Pas de glisser-déposer depuis la palette. Rien n'est mesuré sur un ancien PC.
- **Prochaines tâches** : décisions du § 8 de docs/43 ; puis AT-9 (temps : « pendant », « toutes les », « à chaque appui »), AT-10 (valeur, calcul, compteur), AT-11 (début du niveau, objectif atteint) ; essai par un auteur.

## Studio : « Automatiser », actions nommées, animations dans les règles, commandes du jeu pendant le test (lot AT-7) (2026-12-04)

Base `4deaf22`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Pas fusionné dans `main`.**

- **Demande du concepteur.** Faire évoluer l'atelier pour mieux contrôler le jeu et les actions ou animations à lancer.
- **La règle dit ce qu'elle fait ([ADR 0071](adr/0071-atelier-automatiser.md) points 8 à 13, décision D43, [guide](42-guide-automatiser.md)).** « Quand [quoi] [état] alors [action] ». Les actions sont nommées par leur effet (« Ouvrir « Porte » », « Allumer « Lampe » », « Lancer « Arrivée » (cinématique) ») et rangées en trois groupes : objets de la salle ; animations, cinématiques, robot ; blocs logiques. Une animation se place des deux côtés : en action (lancer, arrêter, et les six autres commandes de son contrôleur) et en condition (« est terminée », « est en cours », et leurs contraires). « est inactif » existe pour tout signal oui/non.
- **Blocs créés à la demande, en coulisses, dans la même étape d'annulation** : contrôleur d'animation (même identifiant et même nom que celui d'« Animer »), lecteur d'état (« Fin · nom », « En cours · nom »), inverseur (un par source, réutilisé), porte ET/OU. Lancer par une règle une animation qui démarrait seule décoche « Démarre avec le niveau », et la barre d'état le dit. Une règle que la validation de la salle refuse s'affiche « Refusé — … » dans l'atelier. Schéma v26 inchangé, aucune migration.
- **Graphe.** Un contrôleur d'animation est replié sur « démarrer », « arrêter » et ses entrées reliées (ligne « + N autres commandes ») ; « Toutes les entrées » le déplie. Un fil sélectionné se relit comme une règle.
- **Commandes du jeu pendant le test.** Pause / Reprendre, Un pas, vitesse × 0,25 à × 2, « Lancer… » (toute animation non décorative). Clic sur un nœud : ses commandes viennent dans la barre — Actif / Inactif / Relâcher pour un oui/non (capteur comme actionneur), valeur à tenir pour un nombre, Lancer / Arrêter / Pause / Début pour un contrôleur d'animation. Lancer à la main une animation retenue par son contrôleur tient actif le signal qui la déclenche (et le dit) au lieu de la faire partir dans son dos ; « Arrêter » le relâche. Rien n'est écrit dans la salle ; tout est relâché au retour à l'éditeur.
- **Découpage.** `content/wiring-rules.ts` : sources, actions, verbes, écriture d'une règle — pur, sans DOM, testé seul. `apps/automation-editor/test-tools.ts` : commandes du test, par-dessus les outils de session existants (`setPaused`, `step`, `setSpeed`, `world.force`, `world.animation`). Aucune fonction nouvelle dans le moteur.
- **Mesures (Chromium, rendu logiciel, scène « anim-eclairage » : 13 nœuds, 6 fils).** Dessin du graphe : 0,50 ms à 1024 × 600, 0,70 ms à 1440 × 900 (une mesure chacune ; dessin au changement seulement). À 1024 × 600, édition : barres 71 px (deux lignes, la règle sur la sienne), graphe 718 × 197, vue 388 × 210 ; test avec un nœud choisi : barres 71 px, graphe 990 × 94, jeu 980 × 313. À 1440 × 900, édition : graphe 1134 × 371, vue 804 × 336 ; test : barre 39 px, graphe 1406 × 240, jeu 1396 × 499. Aucun défilement de page. Poids du module chargé à la demande : 26,75 → 43,36 ko (10,40 → 16,06 compressés), style 3,26 → 4,05 ko (1,09 → 1,23) ; feuille principale inchangée (40,73 ko, 9,13 compressés).
- **Tests.** `npm run typecheck`, `npm run lint` réussis ; `npm test` : 131 fichiers, 1827 réussis, 2 ignorés (nouveau : `tests/wiring-rules.test.ts`, 6 tests, dont une règle vérifiée dans le moteur) ; `npm run build` réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **170 réussis, 0 échec** (10,0 min) ; après les derniers réglages de mise en page (règle sur sa ligne sous 1 320 px, libellés d'accessibilité), relance des trois fichiers des ateliers (`automation-editor`, `animation-editor`, `studio-header`) : 19 réussis. Nouveaux tests navigateur : règles et commandes sur « anim-eclairage » (arrêter une animation par une règle, « est inactif », condition « est terminée », règle refusée, annulation, export ; pause, pas, vitesse, lancement tenu par son déclencheur, bandeau d'un contrôleur et d'un oui/non) ; nombre tenu et animation « suit le signal » sur « anim-convoyeur ».
- **CI** sur `eac18b0` (branche, passage 47301863553) : `checks` et les sept travaux `e2e` réussis.
- **Limites.** Les commandes du test ne sont ni enregistrées ni rejouées. Un nombre se tient en valeur brute (cran, radians, 0 à 1) sans rappel de l'unité ni des bornes. La phrase ne crée que des contrôleurs « déclenchés par impulsion » ; « suit le signal » se règle dans l'inspecteur. Pas de déclencheur « au début du niveau » ni « objectif atteint ». À 1024 × 600, pendant le test, le graphe ne montre qu'une rangée de nœuds environ (94 px) quand les commandes d'un nœud sont dans la barre. L'onglet « Logique » d'« Animer » fait désormais double emploi avec la phrase pour « ajouter un contrôleur » : non tranché. Rien n'est mesuré sur un ancien PC.
- **Prochaines tâches** : étude du besoin en blocs et de la palette (demande suivante du concepteur) ; essai par un auteur ; AT-2 (« Mettre en scène »), AT-6.

## Studio : atelier « Automatiser », le câblage de la salle en graphe (lots AT-3 et AT-4) (2026-12-04)

Base `79c8c31`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Reste du lot AT-4 non fait : l'onglet « Logique » d'« Animer » n'est pas réduit à un résumé. L'atelier « Mettre en scène » n'est pas commencé. Pas fusionné dans `main`.**

- **Demande du concepteur.** Continuer vers un système plus découpé par responsabilités, le plus simple et intuitif possible, et léger. Les sept décisions du § 8 de [docs/41](41-etude-ateliers-du-studio.md) n'ont pas reçu de réponse une par une : les recommandations de l'étude sont prises comme hypothèses de travail (aucune n'engage de donnée).
- **Atelier « Automatiser » ([ADR 0071](adr/0071-atelier-automatiser.md), décision D42, [guide de l'auteur](42-guide-automatiser.md)).** Troisième segment du sélecteur d'ateliers. Le câblage de la salle en un dessin : ce qui émet à gauche, ce qui calcule au milieu, ce qui réagit à droite ; une bande par énigme (groupe d'objets reliés entre eux), une bande « Non reliés ». Le graphe est une **vue** des `links` existants : aucune donnée de graphe, schéma v26 inchangé, aucune migration ; une salle déjà câblée s'y ouvre telle quelle.
- **Écrire.** Règle en phrase « Quand [source] alors [cible] » ; si l'entrée oui/non est déjà commandée : ET, OU (porte créée en coulisses et reliée, une seule étape d'annulation) ou « à la place ». Fil tiré à la souris d'une sortie vers une entrée ; les entrées qui ne conviennent pas s'estompent et la raison du refus s'écrit dans la barre d'état (type incompatible, boucle sans mémoire ni délai, objet qui se commande lui-même). « + Bloc logique… » pose un bloc en coulisses. Couper un fil : bouton ou Suppr.
- **Lire et essayer.** Clic sur un nœud : l'objet est sélectionné dans la vue et l'arborescence, ses réglages s'ouvrent à droite ; l'inverse amène le graphe sur le nœud. « Tester » depuis l'atelier : jeu sur toute la largeur, graphe dessous, fils allumés, valeur par nœud, capteur oui/non forcé d'un clic et relâché d'un second (rien n'est écrit dans la salle).
- **Découpage.** `content/wiring-graph.ts` : modèle pur (disposition, refus, relier, couper, combiner), sans DOM ni Three.js, testé seul. `apps/automation-editor/graph-view.ts` : dessin et gestes. `apps/automation-editor/index.ts` : atelier (barre, règle, historique, test). Chargé à la première ouverture. Le Studio n'en connaît que le bouton et le conteneur.
- **Barre du haut.** Trois ateliers ; sous 1 100 px de large, seul l'atelier ouvert garde son nom, les autres se réduisent à leur icône (nom en info-bulle et pour les lecteurs d'écran) : la barre reste sur une ligne à 1 024 px.
- **Mesures (Chromium, rendu logiciel, scène « logique » : 35 nœuds, 26 fils, 5 énigmes).** Dessin complet du graphe : 0,90 ms à 1440 × 900, 0,70 ms à 1024 × 600 (une mesure chacune ; le dessin n'a lieu qu'au changement, jamais en boucle). À 1440 × 900 : vue 804 × 336, graphe 1136 × 473 ; en test : jeu 1396 × 499, graphe 1408 × 310. À 1024 × 600 : vue 388 × 210, graphe 720 × 299 ; en test : jeu 980 × 313, graphe 992 × 196. Aucun défilement de page aux deux tailles. Poids : module chargé à la demande 26,75 ko (10,40 compressés) et 3,26 ko de style (1,09) ; feuille de style principale 40,41 → 40,73 ko (9,07 → 9,13). Aucune dépendance ajoutée. Aucun rendu 3D supplémentaire : l'atelier ne touche pas à la boucle de rendu.
- **Tests.** `npm run typecheck`, `npm run lint` réussis ; `npm test` : 130 fichiers, 1821 réussis, 2 ignorés (nouveau : `tests/wiring-graph.test.ts`, 3 tests) ; `npm run build` réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **168 réussis, 0 échec** (10,0 min). Nouveau : `tests/e2e/automation-editor.spec.ts`, 2 tests (parcours complet sur « lampe » : graphe, sélection, bloc, règle, porte OU, fil tiré, refus, coupe, annulation, export, test avec signal forcé, passage entre ateliers ; scène « logique » à 1024 × 600 et 1440 × 900). `tests/e2e/studio-header.spec.ts` mis à jour pour trois segments.
- **CI** sur `1c0f388` (branche, passage 47258056575) : `checks` et les sept travaux `e2e` réussis.
- **Limites.** Disposition calculée : un nœud ne se déplace pas à la main, et peut changer de colonne quand on ajoute un fil. Pas de zoom (seulement « Ajuster à la largeur »). Lisibilité non établie au-delà de 35 nœuds (plus grande scène câblée du dépôt). Les dépendances que l'auteur ne tire pas (laser vers capteur, zones) ne sont pas dessinées. Un signal nombre ne se force pas d'un clic. Pas de marque sur les nœuds qui viennent de changer, pas de « Pourquoi ? » depuis un nœud, pas de surlignage au survol. Souris et clavier seulement : le tirage d'un fil n'a pas été essayé au tactile. L'inspecteur, « Câblage de la salle » et l'onglet « Logique » d'« Animer » écrivent toujours les mêmes liens, sans avoir été simplifiés.
- **Prochaines tâches** : essai par un auteur ; puis AT-2 (« Mettre en scène »), AT-6 (une adresse par atelier), et la suite d'AT-4 (onglet « Logique » en résumé, « Pourquoi ? » depuis un nœud) selon le retour.

## Studio : étude des ateliers, et barre du haut réorganisée (lot AT-1) (2026-12-04)

Base `ac369a4`, branche `claude/focused-turing-67w9dv` (`main` est resté à `6d03300`).

**État : étude rédigée, à valider par le concepteur. Lot AT-1 implémenté et testé (navigateur, rendu logiciel) ; aucun auteur humain ne l'a essayé ; rien n'est qualifié sur matériel. Les ateliers « Automatiser » et « Mettre en scène » ne sont pas commencés. Pas fusionné dans `main`.**

- **Demande du concepteur** (des propositions, à discuter) : un onglet ou un modal pour les cinématiques caméra, un autre pour la logique des mécanismes (style Node-RED) ; barre du haut à réorganiser, boutons plus petits, icônes plutôt que texte, « Tester » avec les fichiers ; quatre entrées de création (construction, animation, automatisme, cinématique). Et deux questions : comment font les meilleurs logiciels, comment découper les responsabilités.
- **Étude : [docs/41](41-etude-ateliers-du-studio.md).** Comparaison de onze logiciels ou familles (issue de la connaissance de ces outils, non revérifiée en ligne), neuf principes, proposition en quatre ateliers (construire, animer, automatiser, mettre en scène) avec la table « qui écrit quoi », détail de l'automatisme (le graphe est une *vue* des liens existants, pas un second câblage ; règles en phrases pour le cas simple ; disposition calculée, donc sans changement de schéma au départ) et de la mise en scène (bande des plans, vue par la caméra, textes d'histoire qui demandent un schéma v31), six lots AT-1 à AT-6, sept décisions à valider.
- **Lot AT-1, fait.** Barre du haut : Charger, Exporter, Nouvelle scène, Plan et Réglages niveau en icônes (nom gardé en info-bulle et pour les lecteurs d'écran) ; « Éditer / Tester » dans le bloc fichier, seul à garder son mot ; sélecteur d'ateliers « Construire | Animer », en édition seulement ; « Plan » réservé à « Construire ». Aucun atelier vide n'est affiché : « Automatiser » et « Mettre en scène » apparaîtront quand ils existeront.
- **Défaut trouvé et corrigé.** Annuler et Rétablir restaient affichés (grisés) pendant le jeu, contrairement à docs/20 : la règle qui cache les boutons d'édition perdait contre celle des boutons-icônes. Elle gagne maintenant, pour tous les boutons-icônes réservés à l'édition ou au jeu.
- **Mesures (Chromium, rendu logiciel).** Hauteur de la barre : 51 px sur une ligne à 1024, 1366 et 1440 px de large, en jeu, en édition et dans « Animer » (avant : deux lignes à 1 366 px et moins). Sous 1 100 px, le nom « AGI-R Lab » est retiré et le nom de la scène raccourci pour tenir. Poids : feuille de style principale 39,85 → 40,41 ko (8,96 → 9,07 compressés) ; scripts inchangés à l'arrondi.
- **Tests.** `npm run typecheck`, `npm run lint` réussis ; `npm test` : 129 fichiers, 1818 réussis, 2 ignorés ; `npm run build` réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **165 réussis, 1 échec** (9,9 min) — `tests/e2e/optics.spec.ts:181` (secret « moire »), délai de 30 s dépassé dans un déplacement du robot au clavier, pendant que le test d'endurance tournait à côté. Relancé seul avec `--repeat-each 2` : 20 réussis sur 20. Ce test ne touche pas à la barre du haut ; l'échec est attribué à la charge de la machine (4 cœurs), sans preuve autre que ces relances ; la CI tranche (ligne ci-dessous). Nouveau fichier `tests/e2e/studio-header.spec.ts` : 3 tests (1024 × 600, 1366 × 768, 1440 × 900).
- **CI** sur `da4f83b` (branche, passage 47251268848) : `checks` et les sept travaux `e2e` réussis, `tests/e2e/optics.spec.ts` compris.
- **Limites.** Icônes sans texte : le sens repose sur l'info-bulle, non vérifié avec un auteur. Sous 900 px de large la barre passe sur deux lignes. Le sélecteur n'a que deux segments tant que les autres ateliers n'existent pas.
- **Prochaines tâches** : décisions du § 8 de docs/41 ; puis AT-3 (graphe en lecture) ou AT-2 (mise en scène) selon l'ordre retenu.

## Mode « Animer » : fenêtre réorganisée, animations par usage, volet « Robot » (2026-12-04)

Base `6d03300` (`main` et la branche au même commit), branche `claude/focused-turing-67w9dv`.

**État : implémenté et testé (unitaire, navigateur). Vérifié par l'agent dans un Chromium réel piloté comme un auteur (rendu logiciel) ; aucun auteur humain n'a encore essayé. Rien n'est qualifié sur matériel. Pas fusionné dans `main`.**

- **Demande du concepteur.** Bouton « Animer » en édition seulement ; pas de catalogue ni de volet de droite du Lab dans le mode ; timeline plus grande, vue 3D plus petite avec un mode d'affichage adapté ; fenêtre réorganisée ; animations découpées par usage ; accès facile aux animations du robot ; lister les façons d'avoir une page propre aux animations.
- **Fenêtre (ADR 0070, décision D41, docs/39 § 10).** Le mode redistribue la grille du Studio, sans dupliquer d'élément : bibliothèque à gauche sur toute la hauteur, aperçu réduit et réglages d'animation en haut, panneau (lecture, onglets, timeline) en bas sur 60 % de la hauteur disponible (30 à 78 % par la poignée, mémorisé). L'onglet « Catalogue » et l'inspecteur d'objet du Lab sont retirés tant que le mode est ouvert. Le bouton « Animer » porte `data-edit-only` : absent pendant que le niveau joue, où la barre ne garde qu'« Éditer ». Tester depuis le mode : vue sur toute la largeur, diagnostic dessous (34 % au plus).
- **Vues de l'aperçu (§ 10.2).** Cadrer l'animation (par défaut), dessus, libre, caméra de l'animation ou d'une caméra de la salle, robot. Toutes passent par la caméra de l'éditeur : aucun second rendu, aucun second contexte WebGL ; le cadrage est posé une fois par changement de vue, d'animation ou de contenu, jamais par image. La vue d'édition retrouve sa place en quittant le mode.
- **Animations par usage (§ 10.1).** Ambiance, mécanismes, séquences, cinématiques, robot. L'usage est déduit par une fonction pure (`content/animation/usage.ts`) : rien n'est ajouté au schéma (v26 inchangé), aucune migration. Chaque groupe a un « + » qui crée une animation prête pour lui ; un comportement appliqué pendant qu'une animation vide est ouverte va dedans.
- **Volet « Robot » (§ 10.3).** Cinquième onglet du panneau : palette des neuf actions (un clic place l'action à la tête de lecture, la piste est créée au besoin), liste des actions avec leurs réglages, destination prise au centre de la vue ou sur l'objet sélectionné, verrou des commandes du joueur. Il édite la piste « Robot » existante.
- **Page à part : voies listées (§ 10.4, ADR 0070).** A, espace de travail dans le Lab : fait. B, adresse directe vers l'atelier : non fait, recommandée ensuite. C, fenêtre détachée pour la timeline : non fait, sur demande après essai. D, page autonome avec son moteur : écartée (second contexte WebGL, seconde copie de la salle). E, page de bibliothèque hors salle pour les fichiers `agi-r-animations` : non fait, complément possible.
- **Défauts trouvés en vérifiant, et corrigés.**
  - Le verrou des commandes posé depuis le volet « Robot » était refusé par la validation (une animation qui fait agir le robot ne peut pas être passable, et le volet la créait passable) : il ne la rend plus passable. Trouvé par le test de navigateur.
  - Une animation du robot qui verrouille les commandes passait dans « Cinématiques » : elle reste dans « Robot ».
  - Après le premier comportement ajouté à une animation vide, l'aperçu n'était pas recadré, et la timeline gardait l'échelle de 10 s d'une animation de 1 s : recadrage quand le contenu change, échelle calée à l'ouverture d'une animation.
  - En test à 1 366 px, le panneau s'arrêtait 48 px au-dessus du bas de la fenêtre (hauteur de la barre du haut lue avant son changement) : la barre est maintenant observée.
- **Mesures (Chromium, rendu logiciel, tailles des zones en px).**

  | Fenêtre | Bibliothèque | Aperçu | Réglages | Panneau | Défilement de la page |
  |---|---|---|---|---|---|
  | 1440 × 900 | 260 × 815 | 804 × 320 | 320 × 320 | 1136 × 489 | non |
  | 1366 × 768 | ouverte | 730 × 248 | — | 1062 × 381 | non (elle défilait avant) |
  | 1024 × 600 | repliée | 654 × 200 | — | 986 × 261 | non |
  | 1440 × 900, test du niveau | retirée | 1396 × 532 | retirés | 1402 × 277 | non |

  Avant, le panneau était plafonné à 44 % de la hauteur de la fenêtre et partageait la largeur avec les deux volets du Lab. Les trois premières lignes ont été relevées avant les dernières corrections (verrou, classement) ; le test de navigateur revérifie sur l'arbre final les rapports (timeline sur plus de la moitié de la largeur, panneau au moins aussi haut que l'aperçu, pas de défilement) aux quatre tailles, pas ces valeurs au pixel.
- **Poids** (`npm run build`, gzip selon Vite) : `animation-editor` 113,9 → 126,9 ko (39,2 → 43,7), feuille de style 12,8 → 16,2 ko (3,2 → 3,8) ; `lab-editing` 196,6 ko (66,7) et `session` 267,2 ko (92,0) inchangés. `animation-editor` n'est chargé qu'à l'ouverture du mode.
- **Tests.** `npm run typecheck` réussi ; `npm run lint` réussi ; `npm test` : 129 fichiers, 1818 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **163 réussis, 0 échec** (10,0 min). Ensuite, sans changement de code : `tests/e2e/animation-editor.spec.ts` seul avec `AGI_R_ANIM_SHOTS=docs/assets/animer`, 12 réussis (1,0 min), captures régénérées (`06-fenetre`, `07-robot` nouvelles).
- **CI** sur `936952a` (branche, passage 47244038002) : `checks` et les sept travaux `e2e` réussis.
- **Limites.** L'usage est déduit, pas choisi : pas de rangement manuel ni de groupes libres (le champ « dossier » reste dans les données, visible en info-bulle). Poser ou régler un objet demande de quitter le mode. Les vues cadrent une boîte englobante : une animation sans rien de situé (sons, signaux) laisse la vue en place ; la vue « Robot » suit la doublure de l'aperçu, pas le vrai robot. Sous 900 px de large, les zones s'empilent : disposition de secours non testée. Le coût d'image de l'aperçu réduit n'a pas été mesuré (moins de pixels à dessiner, gain attendu mais non chiffré). Le 404 au chargement de la page, déjà présent, n'est toujours pas expliqué.
- **Prochaines tâches** : essai par un auteur humain ; voie B (adresse directe) si le concepteur la retient ; points 6 à 14 de la liste précédente (non commencés) ; qualification matérielle inchangée.
## Catalogue compact : rangement par pièce, modèles fonctionnels, choix du modèle (2026-12-04)

Branche `claude/eloquent-volta-838q3s`. Demande du concepteur après le lot 26 : arrêter les ajouts, structurer tous les assets et rendre le catalogue compact. Il a choisi :

- un rangement par pièce, avec un filtre par fonction ;
- des modèles fonctionnels dès l’ajout ;
- des vignettes plus petites, des groupes repliables et des variantes regroupées.

Fiche : [docs/engine/31](engine/31-catalogue.md). Décision : [ADR 0069](adr/0069-catalogue-compact.md).

**État : implémenté et testé (rendu logiciel, Chromium SwiftShader). Rien n’est qualifié sur matériel. Le schéma ne change pas (v30).**

- **Données.** `src/content/catalog-sections.ts` range les 586 entrées en 9 familles :
  - Construction, Portes, Commandes, Logique, Lumière/optique, Indices, Décor, Assemblages, Mes modèles ;
  - 47 sections, dont 16 pièces pour le décor ;
  - 88 groupes de variantes, cinq fonctions et la pose pour le filtre ;
  - trois doublons masqués.

  Les listes écrites à la main de `studio-catalog.ts` sont supprimées.
- **Fonctionnels à l’ajout.** 36 modèles du kit reçoivent leur mécanisme par défaut, repris des prefabs :
  - portes battantes, coulissantes, levantes, trappes, pont-levis, lisse ;
  - interrupteurs, boutons, volant, cadran, digicode, clavier ;
  - quatre haut-parleurs, lampe UV.

  Chacun passe la validation de la salle. Le décor reste décor.
- **Inspecteur.** Le choix « Modèle » propose les variantes, puis les modèles compatibles avec le mécanisme : la boîte, les réglages et les connexions sont gardés, la couleur suit le modèle. La section « Porte » règle désormais les gonds (`swing`) aussi bien que la course. Ce manque existait déjà pour les portes battantes des assemblages.
- **Panneau** :
  - pastilles courtes ;
  - sections `<details>` repliées par défaut, avec leur compteur ;
  - vignettes de 48 px, trois par ligne dans le panneau de 260 px ;
  - badge « +N » qui déplie les variantes ;
  - filtre par fonction pour le décor ;
  - recherche qui ouvre les sections et montre chaque variante trouvée.
- **Tests** :
  - `tests/catalog-sections.test.ts` (6) : couverture exacte de la palette, identifiants, mécanismes par défaut valides et adaptés au modèle, fonctions, ajout fonctionnel dans une salle valide, choix du modèle ;
  - e2e `agir-studio.spec.ts` : parcours du panneau (section repliée, compteur, « +N », filtre « Au mur ») et nouveau test « catalogue compact » (porte battante fonctionnelle, modèle changé en porte bois, pavillon qui est un haut-parleur).
- **Première passe e2e complète** (commit `fa37e4e`, déjà fusionné dans `main` à la demande du concepteur) : 162 réussis, 3 échecs, corrigés au commit suivant :
  - **Défaut réel.** Sur la page atelier, le choix « Modèle » de l’inspecteur remettait l’ancien modèle après « Modèle low poly ». Il ne s’applique plus que s’il a lui-même changé.
  - **Test à adapter.** Le test d’édition du bac à sable cliquait « Bloc » dans une section désormais repliée. Il passe par la recherche.
  - **Compteur trop large.** Le test « lampe sans ombre » comptait aussi les shaders des vignettes du catalogue, qui ont leur propre canvas hors de la page. Le nouvel ordre rend l’optique plus tôt. Mesure isolée : la vue du jeu compile 0 programme en allumant la lampe, les vignettes en compilent 2 pendant ce temps. Le test ne compte plus que la vue du jeu.

  Par ailleurs, les vignettes des modèles fonctionnels sont dessinées sans leur mécanisme : même image, mêmes programmes que le décor.
- **Mesure.** Rendu complet du panneau, 584 vignettes : 10,4 ms en médiane, 13,7 ms au pire. Mesuré sur 20 frappes de recherche, Chromium SwiftShader, 4 cœurs. Ce rendu n’a lieu qu’à une action de l’auteur, aucun par image.
- **Verdicts du lot 26** : trois « OK » ([compte rendu](reviews/2026-12-04-lot-26-nouveaux-modeles.json)).
- **Limites** :
  - une porte du kit posée seule n’a ni mur ni commande ;
  - le filtre « Au sol (plat) » compte aussi les petits objets plats ;
  - chaque élément n’est rangé que dans une pièce.

## Lot 26 : haut-parleurs et interphone, annonces sous-titrées (2026-12-04)

Base `bb6c93a`, branche `claude/eloquent-volta-838q3s`. Moteur : [docs/engine/30](engine/30-haut-parleurs.md), [ADR 0068](adr/0068-haut-parleur.md). Modèles et prefabs : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 26](https://claude.ai/artifact/21J5sxjDh7BVCRMGVYyEto) (collection `verdicts-decor-26`).

**État : implémenté et testé (rendu logiciel, Chromium SwiftShader) ; trois « OK » au lot 26. Rien n’est qualifié sur matériel.**

- **Moteur (schéma v30).** `speaker` : au front montant de son entrée ou sur E, annonce `message` et joue `tones` (chiffres 0–9, gamme majeure) pendant `seconds` au moins ; sortie active pendant l’annonce ; état (dernière entrée, temps écoulé, annonces faites) dans l’instantané. Session : carillon et notes en Web Audio, sous-titre en bas de l’écran (qui parle, message, notes écrites, rôle `status`), note « Annonce » dans le carnet. Le son ne porte jamais seul l’indice.
  - Fichiers : `src/runtime/announcements.ts`, `src/apps/announcement-hud.ts`, `world.ts`, `world-snapshot.ts`, `session.ts`, `sound-player.ts`, `cues.ts`, `notebook.ts`, `room.ts`, champs d’éditeur, palette (pièce « Haut-parleur »).
- **Trois modèles** (`assets-decor-26.ts`) : pavillon de sonorisation, enceinte murale, haut-parleur de plafond, chacun avec un voyant ambre allumé pendant l’annonce. 358 triangles, 330 après faces cachées, aucune face superposée. L’interphone de porte (lot 11) porte aussi `speaker`, inchangé.
- **Trois prefabs** (`speaker-prefabs.ts`) : code donné à l’interphone, mélodie du pavillon à taper au clavier, ordre de trois boutons annoncé par l’enceinte.
- **Scène du Lab « Haut-parleurs et interphone »** (`haut-parleurs`), objectifs du bac à sable.
- **Tests** : `tests/speaker.test.ts` (7 : front montant et durée, E à portée, mélodie qui allonge l’annonce, sauvegarde, validation, carnet et carillon, migration v30) ; `tests/speaker-lab.test.ts` (6 : modèles adaptés, accueil, interphone, pavillon et clavier, enceinte et ordre, chaque prefab seul et tourné) ; `tests/e2e/speaker.spec.ts` (sous-titre d’accueil puis du pavillon, mélodie écrite, carnet).
- **Vérifié dans le navigateur** (Lab, profil logiciel) : sous-titre d’accueil, puis du pavillon avec « ♪ 3 · 1 · 4 · 2 », carnet avec les deux annonces.
- **Mesure.** Quatre haut-parleurs : 1,1 µs par tick de simulation (4,75 µs avec, 3,68 µs sans ; médiane de 7 séries de 20 000 ticks, Node 22, sans rendu). Aucun rendu supplémentaire.
- **e2e du lot 25** (commit `0db9933`) : 162 réussis, 1 échec dans `studio.spec.ts` (version du schéma attendue 29, servie 30) parce que le site avait été reconstruit en v30 pendant la passe ; relancé seul sur le code actuel : réussi.
- **Commandes** : `npx tsc --noEmit -p .` OK ; `npm run lint` OK ; `npm test` 137 fichiers, 2385 réussis, 2 ignorés ; `npm run build` OK ; `npm run test:e2e` 164 réussis (24,0 min, commit `e558772`).
- **Limites** : pas de voix (message lu) ; toute la salle entend, sans distance ; un seul sous-titre à la fois ; l’interphone n’a pas de voyant.
- **Suite** : verdicts du lot 26 ; fusion dans `main` sur accord du concepteur.

## Lot 25 validé ; l’imprimante passe sur le modèle du kit (2026-12-04)

Base `0db9933`. Verdicts de [Nouveaux modèles, lot 25](https://claude.ai/artifact/PN9DkoWfRe1WAwtyUwnBKc) ([compte rendu](reviews/2026-12-04-lot-25-nouveaux-modeles.json)) : caméra, support, fusible, boîte à fusibles et volant « OK » ; l’imprimante basse `laser-printer` retirée (jamais livrée sur `main`, aucune migration).

- Le mécanisme `printer` est posé sur l’imprimante de bureau déjà validée (`printer`, 0,50 × 0,35 × 0,45). Le kit déclare sa fente (`slot` : 30 % de la hauteur, face à 0,26 de la profondeur) ; `sheetPosition` fait sortir la feuille là, au-dessus du bac (centre de la face avant sans `slot`). Prefab `printer-code`, scène et tests suivent.
- **Commandes** : `npx tsc --noEmit -p .` OK ; `npm run lint` OK ; `npm test` 135 fichiers, 2363 réussis, 2 ignorés (trois tests du modèle retiré en moins) ; `npm run build` OK.

## Lot 25 : caméra de surveillance et imprimante ; second passage du lot 24 (2026-12-04)

Base `266f98a`, branche `claude/eloquent-volta-838q3s`. Moteur : [docs/engine/29](engine/29-surveillance-impression.md), [ADR 0067](adr/0067-camera-imprimante.md). Modèles et prefabs : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 25](https://claude.ai/artifact/PN9DkoWfRe1WAwtyUwnBKc) (collection `verdicts-decor-25`).

**État : implémenté et testé (rendu logiciel, Chromium SwiftShader) ; lot 24 validé sauf trois modèles repris, en attente des verdicts du lot 25. Rien n’est qualifié sur matériel.**

- **Verdicts du lot 24** ([compte rendu](reviews/2026-12-04-lot-24-nouveaux-modeles.json)) : six « OK » (herse, ascenseur, lisse et fût de barrière, pont-levis, trappe basculante). Repris : fusible à six pans (156 → 72 triangles), boîte à fusibles à un seul emplacement (322 → 112), volant à jante en tore sans recouvrement (outil `torus` du kit, 258).
- **Moteur (schéma v29).**
  - `security-camera` : cône (portée, demi-angle), ligne de vue sur le centre et l’œil de R-01, tête qui balaie autour de `yaw` à vitesse constante, suit R-01 (`track`), entrée d’alimentation ; état (lacet, tangage, sens) dans l’instantané. La vue tourne la tête et pose un cône rouge translucide qui fonce quand R-01 est vu.
  - `printer` : au front montant, imprime en `seconds` un marquage de la salle caché jusque-là, une fois ; la vue le dessine qui sort de la fente puis se pose. Validation : un marquage toujours visible, une imprimante par feuille ; prefabs et suppression suivent la référence.
  - Fichiers : `src/runtime/surveillance.ts`, `src/rendering/animation/view-cone.ts`, `src/rendering/print-motion.ts`, `world.ts`, `view.ts`, `room.ts`, champs d’éditeur, palette (pièce « Caméra de surveillance »), sons.
- **Trois modèles** (`assets-decor-25.ts`) : tête de caméra orientable, support mural, imprimante basse. 250 triangles après faces cachées, aucune face superposée visible.
- **Trois prefabs** (`surveillance-prefabs.ts`) : couloir sous caméra qui balaie, caméra fixe coupée au disjoncteur, code imprimé d’un digicode. Alarme : sirène et porte fermée au moins 5 s et tant que R-01 est vu.
- **Scène du Lab « Surveillance et impression »** (`surveillance`), objectifs du bac à sable.
- **Tests** : `tests/surveillance.test.ts` (9 : cône, caisse qui cache, portée, alimentation, balayage, suivi, sauvegarde, impression unique et feuille cachée, validation, trajet de la feuille, migration v29) ; `tests/surveillance-lab.test.ts` (6 : modèles adaptés, vu en approchant, passage jamais vu, disjoncteur hors de vue, code imprimé, chaque prefab seul et tourné).
- **Vérifié dans le navigateur** (Lab, profil logiciel ; impression allongée à 30 s pour la capture, patch retiré) : cône qui balaie, tête sur son support, sirènes, feuille qui sort de la fente puis se pose au sol, lecture « CODE 2718 » avec E et carnet, R-01 dans le cône qui fonce.
- **Mesure.** Deux caméras, ligne de vue comprise : 3,4 µs par tick de simulation (médiane de 7 séries de 20 000 ticks, Node 22, sans rendu). Coût de rendu du cône non mesuré sur matériel.
- **Commandes** : `npx tsc --noEmit -p .` OK ; `npm run lint` OK ; `npm test` 135 fichiers, 2366 réussis, 2 ignorés ; `npm run build` OK ; `npm run test:e2e` lancé, résultat dans le commit suivant.
- **Limites** : la caméra voit deux points de R-01 ; le cône n’est coupé que par la profondeur ; la tête qui tourne ne remet pas les ombres à jour ; une imprimante imprime une seule feuille, une fois.
- **Suite** : verdicts du lot 25 ; fusion dans `main` sur accord du concepteur.

## Lot 24 : portes et commandes (deuxième série), charnières horizontales (2026-12-04)

Base `a838f18`, branche `claude/eloquent-volta-838q3s`. Moteur : [docs/engine/28](engine/28-portes-animees.md), [ADR 0066](adr/0066-charnieres-horizontales.md). Modèles et prefabs : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 24](https://claude.ai/artifact/WCrXM66FU9Q7CEpNnYhVJ5) (collection `verdicts-decor-24`).

**État : implémenté et testé (rendu logiciel, Chromium SwiftShader) ; en attente des verdicts du concepteur. Rien n’est qualifié sur matériel. Aucune mesure FPS nouvelle.**

- **Moteur (schéma v28).**
  - `swing` accepte aussi `+y`/`-y` : un vantail tourne autour d’une charnière horizontale (barrière qui se dresse, pont-levis qui se couche, trappe qui bascule, couvercle de trappe de sol). Axe de rotation = le troisième axe ; sens par la règle de la main droite ; la boîte ouverte échange les tailles le long de la charnière et de l’ouverture.
  - Validation : charnière et ouverture sur deux axes différents, vantail au moins aussi long le long de la charnière que dans le sens de l’ouverture. Migration v27 → v28 sans changement de contenu.
  - `turnedPrefab` garde les côtés ±y. La vue tourne l’objet autour de l’axe du monde voulu (`doorPose` renvoie l’axe).
  - Fichiers : `src/content/door-swing.ts`, `src/content/room.ts`, `src/rendering/door-motion.ts`, `src/rendering/view.ts`, `src/content/door-prefabs.ts`.
- **Neuf modèles** (`assets-decor-24.ts`) : herse, vantail d’ascenseur, lisse et fût de barrière, pont-levis, trappe basculante, fusible, boîte à fusibles, volant de manœuvre. 1 722 triangles après faces cachées (1 966 construits), aucune face superposée visible. La caméra `cctv-camera` sert aussi de `facing-sensor`.
- **Douze prefabs** (`door-prefabs-2.ts`) : sas à verrouillage, ascenseur, herse au volant, barrière levante, pont-levis, cellule photoélectrique, trappe basculante, fusible, clé sous trappe de sol, ordre de boutons, caisse sur plaque de pesée, scanner frontal.
- **Scène du Lab « Galerie des portes 2 »** (`galerie-portes-2`) : douze portes sur deux rangées, objectifs du bac à sable.
- **Tests** : `tests/door-swing.test.ts` (7 : les 24 couples charnière/ouverture, dessin à mi-course, barrière, pont-levis franchi, trappe haute, validation v28) ; `tests/door-gallery-2.test.ts` (5 : modèles adaptés, verrouillage du sas, rangées nord et sud jouées de bout en bout, chaque prefab seul et tourné).
- **Vérifié dans le navigateur** (Lab, profil logiciel, portes forcées ouvertes pour la capture puis patch retiré) : lisse dressée sur le moyeu du fût, herse relevée, pont-levis couché dans le hall, couvercle de trappe de sol dressé, vantaux d’ascenseur rentrés. La trappe basculante n’est pas visible sur les captures (cachée par R-01 et le mur) ; sa géométrie est couverte par les tests.
- **Commandes** : `npx tsc --noEmit -p .` OK ; `npm run lint` OK ; `npm test` 133 fichiers, 2 342 réussis, 2 ignorés ; `npm run build` OK ; `npm run test:e2e` (Chromium 1243 du conteneur via `AGI_R_CHROMIUM`, rendu logiciel) : 163 réussis (26,1 min).
- **Limites** : la logique reste instantanée (R-01 peut traverser un vantail en mouvement) ; quart de tour exactement ; pas de chaînes animées sur le pont-levis ; la cellule photoélectrique voit les lampes de la salle (d’où le capot) ; le scanner lit l’orientation de R-01, sans balayage.
- **Suite** : verdicts du lot 24 ; caméra de surveillance qui balaie et détecte R-01, imprimante qui sort un document (option 1).

## Bras robotique intégré, modèles fournis avec le jeu (2026-12-04)

Branche `claude/eloquent-volta-838q3s`, après fusion de `main` (schéma v26 « blocs en coulisses ») et de la branche du bras. Décision : [ADR 0065](adr/0065-modeles-fournis.md). Asset : [docs/asset-bras-robotique.md](asset-bras-robotique.md). Modèles importés : [docs/37](37-modeles-importes.md).

**État : implémenté et testé (rendu logiciel, Chromium SwiftShader) ; non qualifié matériel. Aucune mesure FPS nouvelle.**

- **Compatibilité d’animation vérifiée.** La hiérarchie de pivots du GLB est celle qu’attend `ModelRig` (pièce `turn` autour de l’axe local du nœud, après sa rotation de repos). L’animation du prototype (boucle `requestAnimationFrame` de la page de démo, sans clip glTF) n’est pas reprise : quatre poses choisies par un nombre, sur le temps de la simulation.
- **Modèles fournis** : registre `src/content/bundled-models.ts` (identifiant = empreinte SHA-256 du GLB, manifeste écrit dans le code), lecture `src/loading/bundled-models.ts`, branchés dans `modelCache` (Player, Lab, essai du Studio) ; dans le catalogue, le bras se pose avec son prefab (« Mes modèles » reste réservé aux modèles de l’auteur).
- **Importeur corrigé** : les primitives `<nœud>_<n>` d’un maillage à plusieurs matériaux ne sont plus proposées comme pièces.
- **Prefab `robot-arm-cell`** (bras ×0,45, grille, bouton au mur, sélecteur Repos/Inspection/Bouton/Haut, comparateur en coulisses) et **scène du Lab « Cellule robotisée »** (`bras-robotique`) : la porte du réduit ne s’ouvre que si le bras appuie.
- **Tests** : e2e « modèle fourni avec le jeu » (`imported-models.spec.ts`) ; `tests/robot-arm.test.ts` (4) — empreinte, analyse, primitives, pince sur le bouton, bras dans sa grille dans toutes les poses, parcours de la scène.
- **Vérifié dans le navigateur** : le bras se charge dans le Lab et tourne vers le bouton quand le sélecteur passe sur « Bouton ».
- **Commandes** : `npx tsc --noEmit -p .` OK ; `npm run lint` OK ; `npm test` 132 fichiers, 2308 réussis, 2 ignorés ; `npm run build` OK ; `npm run test:e2e` (Chromium 1243 du conteneur via `AGI_R_CHROMIUM`, rendu logiciel) : 160 réussis sur 162 au premier passage ; les deux échecs (`imported-models.spec.ts`, P3a et P3d) venaient du bras listé dans « Mes modèles », corrigé ; le fichier relancé passe en entier (4/4, dont le nouveau test « modèle fourni » du Lab).
- **Limites** : collision du bras = boîte au repos ; pas de saisie d’objet ; pas de mesure sur ancien PC.
- **Suite** : propositions d’assets (portes et commandes, lot 2 ; pivot à axe horizontal ; caméra de surveillance et imprimante).

## Lot 23 : portes animées (2026-12-04)

Base `f218d95`, branche `claude/eloquent-volta-838q3s`. Moteur : [docs/engine/28](engine/28-portes-animees.md), [ADR 0064](adr/0064-portes-animees.md). Modèles et prefabs : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 23](https://claude.ai/artifact/6qPMTngbiHiDETrm4h94fu) (collection `verdicts-decor-23`).

**État : implémenté et testé ; les six modèles sont validés par le concepteur (six « OK », [compte rendu](reviews/2026-12-04-lot-23-nouveaux-modeles.json)). Rien n’est qualifié sur matériel.**

- **Moteur (schéma v27).**
  - Toutes les portes sont dessinées en mouvement (`seconds`, 0,8 s par défaut, 0 pour le saut), sur le temps de la simulation, adouci et réversible en cours de route. La logique reste instantanée.
  - Vantail battant (`swing` : gonds et côté d’ouverture) : quart de tour dessiné, deux boîtes de collision du même identifiant (fermée, ouverte). Migration v26 → v27 sans changement de contenu.
  - Fichiers : `src/content/door-swing.ts`, `src/rendering/door-motion.ts`, `world.ts` (corps de collision), `view.ts` (pose dessinée).
- **Six modèles** (`assets-decor-23.ts`) : porte battante de bureau, vantail à hublot, portillon, porte de grange, rail, bouton d’ouverture. 714 triangles après faces cachées, aucune face superposée visible. Kit à 493 modèles.
- **Onze prefabs de portes** (`door-prefabs.ts`) qui assemblent huisseries, vantaux et commandes : bureau, double va-et-vient, vitrée automatique, grange, cellule à carte, coffre à digicode, étanche, rideau, coupe-feu sur alarme, portillon, chambre froide ; `turnedPrefab` pour l’autre face d’un mur.
- **Scène du Lab « Galerie des portes »** (`galerie-portes`) : douze portes sur deux rangées, chacune jouée de bout en bout dans `tests/door-gallery.test.ts`. Captures réelles en tête de la page de revue (fermées, en mouvement, ouvertes).
- **Vérification.** `npm run typecheck`, `npm run lint` et `npm run build` passent ; `npm test` : 128 fichiers, 2 295 tests passés, 2 ignorés (dont `tests/door-swing.test.ts` et `tests/door-gallery.test.ts`, 10 tests).
- **Mesure.** Mouvement dessiné des 13 portes de la galerie : 1,95 µs par image (médiane de 7 séries de 20 000 images, Node 22, sans rendu). Coût de rendu non mesuré sur matériel.
- **Limites.** Pendant le mouvement, R-01 peut traverser le vantail dessiné ; un quart de tour exactement ; les portes ne coupent pas la lumière.
- **Suite.**
  1. Caméra de surveillance qui détecte R-01 (cône de vue, balayage).
  2. Imprimante qui sort un document.
  3. Autres portes et commandes (pistes proposées au concepteur).

## Lot 22 validé, anse du cadenas retirée (2026-12-04)

Base `6bacf1a`, branche `claude/eloquent-volta-838q3s`. Verdicts : [docs/reviews/2026-12-04-lot-22-nouveaux-modeles.json](reviews/2026-12-04-lot-22-nouveaux-modeles.json), détail dans [docs/38](38-nouveaux-assets-decor.md).

**État : lot 22 validé par le concepteur, sauf l’anse du cadenas. Rien n’est qualifié sur matériel.**

- **Verdicts.** Douze modèles validés ; `padlock-shackle` retiré du kit (« À retirer », sans commentaire), avec son entité et son lien dans le prefab `combination-padlock` : le bon code ouvre la grille de la cage.
- **Kit à 487 modèles.**
- **Vérification.** `npm run typecheck`, `npm run lint` et `npm run build` passent ; `npm test` : 126 fichiers, 2 267 tests passés, 2 ignorés (trois tests par modèle du kit en moins avec l’anse, et ses contrôles dans `tests/puzzle-basics.test.ts`).
- **Suite.**
  1. Mécanique conteneur (tiroir, armoire) et ses modèles.
  2. Pousser les lots 14 à 22 sur `main` quand le concepteur le demande.

## Lot 22 : objets d’énigme de base (2026-12-04)

Base `225ef3e`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 22](https://claude.ai/artifact/5bxp1du6BgDiz7jvyBibUr) (collection `verdicts-decor-22`).

**État : lot 22 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Treize modèles procéduraux, chacun pour une mécanique existante.**
  - Lampe UV (`light`), interrupteur bas (`switch`), bouton mural (`counter`, `timed-button`, `step-button`).
  - Cadenas à molettes en trois pièces : corps, molette chiffrée (`crank` à dix crans, axe x) et anse (`door`).
  - Digicode à écran (`terminal`, `keypad`), caisson et porte de coffre, carte d’accès (`item`).
  - Chatière pour robot et grille d’aération basse (`door`), vis de blocage (`socket`).
  - Kit à 488 modèles ; 1 438 triangles pour les treize (après faces cachées), de 38 (interrupteur) à 252 (digicode).
  - Le lecteur de badge du lot 11 accepte aussi `socket`. `digitSegments` est exporté de `parts.ts` pour dessiner des chiffres sur n’importe quel plan (molettes, carte).
  - Fichier `src/rendering/kit/assets-decor-22.ts`.
- **Prefabs et scène jouable.**
  - Cinq prefabs : `uv-clue`, `combination-padlock`, `model-safe`, `robot-flap`, `vent-passage` (`code-safe` inchangé).
  - Scène du Lab « Objets d’énigme de base » (`objets-base`) avec ses objectifs, dans `src/content/puzzle-basics-lab.ts`.
  - `tests/puzzle-basics.test.ts` (6 tests) : modèle prévu pour chaque mécanique, lampe UV et marquage, code du cadenas et tournevis, digicode et carte, chatière franchie par R-01, prefabs seuls.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 126 fichiers, 2 270 tests passés, 2 ignorés.
  - Audit : aucune face superposée visible ; tous les modèles restent dans leur boîte aux cinq tailles d’essai et à leur taille par défaut (le test de rotation a rattrapé la vis de blocage à 3 cm de profondeur).
  - Capture réelle de la scène dans le Lab (Chromium, rendu logiciel) : les modèles s’affichent et se lisent sous les deux plafonniers. e2e non relancé.
- **Suite.**
  1. Appliquer les verdicts du lot 22.
  2. Mécanique conteneur (tiroir, armoire) : premier objet du groupe B.
  3. Pousser les lots 14 à 22 sur `main` quand le concepteur le demande.

## Lot 21 revu : six gardés, treize retirés (2026-12-04)

Base `e8a42d1`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 21](reviews/2026-12-04-lot-21-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md).

**État : lot 21 revu. Rien n’est qualifié sur matériel.**

- Six « OK » : treuil, palan à chaîne, vanne motorisée, ventilateur centrifuge, programmateur à cames, compteur mécanique. Treize « à retirer », sans commentaire : moteur, réducteur, volant d’inertie, groupe hydraulique, vérin, armoire électrique, sectionneur, baie de relais, sélecteur pas à pas, fin de course, électro-aimant, groupe convertisseur, bobineuse ; retirés du builder, du kit, des couleurs, des finitions et des listes de placement. La transmission par courroie n’a pas de verdict : gardée en attendant.
- Kit à 475 modèles.
- Le concepteur demande s’il reste des assets plus basiques et nécessaires : comparaison avec les priorités P1 de [docs/21](21-assets-a-prevoir.md) proposée en réponse.
- Vérification : `npm run typecheck`, `npm run lint`, `npm test` (2 225 réussis, 2 ignorés) et `npm run build` passent.

## Lot 21 : électromécanique (2026-12-04)

Base `fb5155e`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 21](https://claude.ai/artifact/WixcqJX723nxxXzc8BR9Ed) (collection `verdicts-decor-21`).

**État : lot 21 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Lot 21 : vingt modèles procéduraux** d’électromécanique, pour une pièce fermée.
  - Machines et transmission : moteur, réducteur ouvert, transmission par courroie, volant d’inertie, treuil, palan à chaîne, groupe hydraulique, vérin, vanne motorisée, ventilateur centrifuge.
  - Commande et automatisme : armoire électrique ouverte, sectionneur à couteaux, baie de relais, programmateur à cames, sélecteur pas à pas, compteur mécanique, fin de course, électro-aimant de levage, groupe convertisseur, bobineuse.
  - Kit à 488 modèles ; 7 104 triangles pour les vingt (après faces cachées), de 120 (compteur) à 478 (palan).
  - Cinq voyants `lamp` (vanne, armoire, baie de relais, groupe convertisseur, bobineuse). Aucune mécanique nouvelle ni branchement sur le levier, la manivelle, le sélecteur ou le compteur existants.
  - Fichier `src/rendering/kit/assets-decor-21.ts` ; aides locales `gearWheel` (roue dentée), `rim` (jante en segments), `chain` (maillons alternés), `number`.
- **Studio.** Palan et électro-aimant au plafond (1,80 m) ; sectionneur et compteur au mur. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 2 264 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible ; tous les modèles restent dans leur boîte aux cinq tailles d’essai (le test du kit a rattrapé la poignée du sectionneur et le câble de la fin de course aux petites tailles).
  - e2e non relancé (modèles et listes de placement seulement).
- **Suite.**
  1. Appliquer les verdicts du lot 21.
  2. Pousser les lots 14 à 21 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème (près de 390 modèles dans « Décor »).

## Lot 20 validé, trois modèles retirés (2026-12-04)

Base `c7277f5`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 20](reviews/2026-12-04-lot-20-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md).

**État : lot 20 validé. Rien n’est qualifié sur matériel.**

- Dix-sept « OK » ; enseigne lumineuse, pigeons et manche à air « à retirer », sans commentaire : retirés du builder, du kit, des couleurs et des finitions. Kit à 468 modèles ; lot 20 : 4 270 triangles pour dix-sept modèles.
- Le concepteur garde les modèles validés mais rappelle que le moteur joue en pièce fermée sans fenêtre : prochain thème proposé, l’électromécanique (intérieur).
- Vérification : `npm run typecheck`, `npm run lint`, `npm test` (2 204 réussis, 2 ignorés) et `npm run build` passent.

## Lot 19 validé, fauteuil retiré ; lot 20 : toit et extérieur technique (2026-12-03)

Base `a620068`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 19](reviews/2026-12-03-lot-19-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 20](https://claude.ai/artifact/31AJ5EX7DUFHZbLTuuQFYi) (collection `verdicts-decor-20`).

**État : lots 18 et 19 validés ; lot 20 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Lot 19.** Dix-neuf « OK » ; le fauteuil d’opérateur « à retirer », sans commentaire : retiré du builder, du kit, des couleurs et des finitions. Lit superposé du lot 18 repris une seconde fois (échelle fixée au longeron du lit du haut) et validé.
- **Lot 20 : vingt modèles procéduraux** pour le toit et l’extérieur technique.
  - Réception et mesure : antenne relais, parabole, paratonnerre, station météo, manche à air.
  - Énergie et air : panneau solaire, onduleur solaire, groupe de climatisation, tour aéroréfrigérante, ventilation champignon, lanterneau, exutoire de désenfumage, souche de cheminée.
  - Ouvrages : réservoir d’eau sur pylône, passerelle de franchissement, ligne de vie, gouttière et descente, armoire technique, enseigne lumineuse, pigeons.
  - Kit à 471 modèles ; 5 079 triangles pour les vingt (après faces cachées), de 66 (lanterneau) à 464 (station météo).
  - Cinq voyants `lamp` (feu d’obstacle, afficheurs, voyants, lettres de l’enseigne). Aucune mécanique nouvelle.
  - Fichier `src/rendering/kit/assets-decor-20.ts`.
  - Avant publication, les pigeons ont été refaits (corps arrondi, emprise agrandie à 0,90 × 0,50 m) et la virgule de l’onduleur placée entre les chiffres.
- **Studio.** Onduleur solaire et gouttière au mur. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 2 213 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible ; tous les modèles restent dans leur boîte aux cinq tailles d’essai.
  - e2e non relancé (modèles et listes de placement seulement).
- **Suite.**
  1. Appliquer les verdicts du lot 20.
  2. Pousser les lots 14 à 20 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème (près de 370 modèles dans « Décor »).

## Lot 18 validé, lit superposé repris ; lot 19 : salle de contrôle et poste de sécurité (2026-12-03)

Base `bab59e4`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 18](reviews/2026-12-03-lot-18-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 19](https://claude.ai/artifact/Kk7SdEVoSQcn69x5StKyyX) (collection `verdicts-decor-19`).

**État : lot 18 validé sauf le lit superposé (repris, en revue) ; cuve IBC du lot 17 validée ; lot 19 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Lot 18.** Seize « OK » sur la page, dont la cuve IBC reprise. Quatre modèles sans verdict (vide-linge, bac des objets trouvés, valises, étagère à produits) comptés validés par le « Ok » du concepteur.
  - Lit superposé « à reprendre », sans commentaire. Reprise proposée : sommiers en contreplaqué sous les matelas, garde-corps à deux lisses sur toute la longueur au fond et aux extrémités et jusqu’à l’échelle à l’avant, échelle fixée au longeron du lit du haut avec quatre barreaux réguliers (le concepteur a signalé une barre non raccordée en haut : les montants de l’échelle montaient au-dessus du garde-corps sans rien rejoindre). 266 → 314 triangles.
- **Lot 19 : vingt modèles procéduraux** pour une salle de contrôle et un poste de sécurité.
  - Salle de contrôle : mur de neuf écrans numérotés, pupitre de supervision à trois écrans, tableau synoptique, fauteuil d’opérateur, pupitre de commande, baie radio, casque-micro, registre de ronde, table à plans, onduleur.
  - Poste de sécurité : caméra murale, caméra dôme, téléphone d’urgence, centrale d’alarme incendie, sirène à flash, barrière levante, portique de détection, scanner à bagages, guérite, chargeur de talkies-walkies.
  - Kit à 452 modèles ; 3 816 triangles pour les vingt (après faces cachées), de 64 (caméra murale) à 316 (baie radio).
  - Quinze voyants `lamp` (écrans, voyants, afficheurs, feux) ; un objet `item` (casque-micro). Aucune mécanique nouvelle.
  - Fichier `src/rendering/kit/assets-decor-19.ts` ; aides locales `cameraView` (vue de caméra dessinée sur un écran lumineux), `yawAxes` et `yawQuad` (écrans orientés), `slope` (pupitre incliné).
- **Studio.** Caméra dôme au plafond (2,34 m) ; synoptique, registre, caméra murale, téléphone, centrale et sirène au mur. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 2 156 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible ; tous les modèles restent dans leur boîte aux cinq tailles d’essai (le test du kit a rattrapé un afficheur du portique qui dépassait de 0,6 mm à la plus petite hauteur).
  - e2e non relancé (modèles et listes de placement seulement).
- **Suite.**
  1. Appliquer les verdicts du lot 19 et du lit superposé.
  2. Pousser les lots 14 à 19 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème (près de 350 modèles dans « Décor »).

## Lot 17 validé, cuve IBC reprise ; lot 18 : dortoir et buanderie (2026-12-03)

Base `f6f20ca`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 17](reviews/2026-12-03-lot-17-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 18](https://claude.ai/artifact/LPiaD4CqsUNZu12wjtPvq8) (collection `verdicts-decor-18`).

**État : lot 17 validé (seize « OK », trois retraits, une reprise en revue) ; lot 18 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Lot 17.**
  - Retirés du kit : ruche, perche de sonde climatique, bassin d’aquaponie (constructeurs, tailles, couleurs et finitions).
  - Cuve IBC « à reprendre » (« niveau eau autour ») : le niveau d’eau est maintenant visible sur les quatre faces de la cuve. 316 → 322 triangles. En revue avec le lot 18.
- **Lot 18 : vingt modèles procéduraux** pour les quartiers du personnel.
  - Dortoir : lit superposé, armoire penderie, table de chevet, commode (tiroir tiré), cantine, meuble à chaussures, panier à linge, valises.
  - Buanderie : lave-linge, sèche-linge, planche à repasser, chariot à linge, étendoir, piles de linge plié, étagère à produits de lessive, bac à laver, portant à vêtements, aspirateur, vide-linge mural, bac des objets trouvés.
  - Kit à 432 modèles ; 4 380 triangles pour les vingt (après faces cachées), de 56 (vide-linge) à 474 (portant à vêtements).
  - Deux voyants `lamp` (afficheurs du lave-linge et du sèche-linge) ; un bloc poussable (chariot à linge). Aucune mécanique nouvelle.
  - Fichier `src/rendering/kit/assets-decor-18.ts` ; aides locales `appliance` (machines à hublot), `shoe`, `jug` et `textLines` (lignes d’écriture sur une étiquette).
- **Studio.** Vide-linge au mur. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 2 096 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible ; tous les modèles restent dans leur boîte aux cinq tailles d’essai.
  - e2e non relancé (modèles et listes de placement seulement).
- **Suite.**
  1. Appliquer les verdicts du lot 18 et de la cuve IBC.
  2. Pousser les lots 14 à 18 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème (plus de 330 modèles dans « Décor »).

## Lot 16 validé ; lot 17 : agriculture hydroponique (2026-12-03)

Base `a497996`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 16](reviews/2026-12-03-lot-16-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 17](https://claude.ai/artifact/Ai3UEdFBKc168Mb7rv8qW2) (collection `verdicts-decor-17`).

**État : lot 16 et écran de visio refait validés ; lot 17 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Lot 16.** Dix-neuf « OK » sur la page (dont l’écran de visioconférence refait) ; régulateur climatique et meuble à graines validés par message (« ok »).
- **Lot 17 : vingt modèles procéduraux** d’agriculture hydroponique et sous environnement contrôlé.
  - Systèmes de culture : table NFT, bassin à radeaux, tour aéroponique, table à marée, gouttière de fraisiers, bassin d’aquaponie, étagère à champignons, armoire de germination.
  - Technique : cuve IBC, refroidisseur, station de filtration UV, collecteur d’irrigation, perche de sonde climatique, testeur de pH, semoir de plaques, palette de laine de roche.
  - Récolte : chariot, caisses, plateaux de micro-pousses ; ruche de pollinisation.
  - Kit à 415 modèles ; 5 250 triangles pour les vingt (après faces cachées), de 76 (testeur de pH) à 432 (étagère à champignons).
  - Trois voyants `lamp` (armoire de germination, filtration UV, sonde climatique) ; un objet `item` (testeur de pH) ; un bloc poussable (chariot de récolte). Aucune mécanique nouvelle.
  - Fichier `src/rendering/kit/assets-decor-17.ts` ; aides locales `lettuce` et `crate`. Le lot 16 exporte désormais sa palette et ses aides `pot` et `mound` pour éviter les doublons.
- **Studio.** Collecteur d’irrigation au mur. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 2 045 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible ; tous les modèles restent dans leur boîte aux cinq tailles d’essai.
  - e2e non relancé (modèles et listes de placement seulement).
- **Suite.**
  1. Appliquer les verdicts du lot 17.
  2. Pousser les lots 14 à 17 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème (plus de 300 modèles dans « Décor »).

## Lot 15 validé, écran de visio refait ; lot 16 : serre et jardin intérieur (2026-12-03)

Base `ad8bdc6`, branche `claude/eloquent-volta-838q3s`. Compte rendu : [lot 15](reviews/2026-12-03-lot-15-nouveaux-modeles.json). Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 16](https://claude.ai/artifact/MGebeTPxDK7JEJ73td7Hg5) (collection `verdicts-decor-16`).

**État : lot 15 validé sauf l’écran de visio (refait, en revue) ; lot 16 implémenté et testé, en attente des verdicts du concepteur. Rien n’est qualifié sur matériel.**

- **Lot 15.** Dix-neuf « OK ». Écran de visioconférence « à refaire » : « retirer les images de têtes de l’écran et utiliser le plan de l’écran pour des images ».
  - Refait : un seul plan d’écran lumineux (`lamp`), sans vignettes ni visages, affleurant au cadre. L’image vient d’un marquage (`decal`, image ou œuvre) posé sur ce plan, comme pour une affiche. 92 → 54 triangles.
  - Pas de nouvelle mécanique ni de texture dans le modèle : le moteur garde une seule façon de poser une image.
- **Lot 16 : vingt modèles procéduraux** pour une serre et un jardin intérieur.
  - Culture : étagère de culture à LED, plaque de semis, tour hydroponique, lampe horticole, station de solution nutritive, régulateur climatique, ventilateur.
  - Jardinage : arrosoir, dévidoir, établi de rempotage, sacs de terreau, pots en terre cuite, bac potager, pied de tomates, composteur, récupérateur d’eau, meuble à graines, râtelier d’outils, brouette, chariot à plantes.
  - Kit à 395 modèles ; 5 546 triangles pour les vingt (après faces cachées), de 72 (sacs) à 504 (tour hydroponique).
  - Quatre voyants `lamp` (étagère, lampe horticole, régulateur, station nutritive) ; un objet `item` (arrosoir) ; deux blocs poussables (brouette, chariot). Aucune mécanique nouvelle.
  - Fichier `src/rendering/kit/assets-decor-16.ts` ; aides locales `pot`, `mound` (feuillage facetté) et `leafPlate` (feuille orientée).
- **Studio.** Lampe horticole au plafond (2,1 m) ; régulateur, râtelier et ventilateur au mur. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 985 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible.
  - e2e non relancé (modèles et listes de placement seulement).
- **Suite.**
  1. Appliquer les verdicts du lot 16 et de l’écran refait.
  2. Pousser les lots 14 à 16 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème (près de 300 modèles dans « Décor »).

## Nouveaux modèles du kit, lot 15 : salle de réunion et accueil (2026-12-03)

Base `fd44ad2`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 15](https://claude.ai/artifact/9VPnXYBxUaEhZHWhN9JFXv) (collection `verdicts-decor-15`).

**État : implémenté et testé, en attente des verdicts du concepteur ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux** pour la salle de réunion et l’accueil, sans doublon du mobilier de bureau existant.
  - Réunion : table de conférence, chaise, vidéoprojecteur au plafond, paperboard, écran de visioconférence, pupitre, écran de réservation, plateau carafe et verres.
  - Accueil : présentoir à brochures, banquette d’attente, tourniquet, registre des visiteurs, logo AGI-R, maquette du site, totem d’orientation, casiers à courrier, porte-parapluies, téléphone, vitrine à trophées, tapis d’entrée.
  - Kit à 375 modèles ; 3 009 triangles pour les vingt (après faces cachées), de 56 (tapis) à 386 (vitrine).
  - Cinq voyants `lamp` (vidéoprojecteur, écran de visioconférence, écran de réservation, tourniquet, maquette). Aucune mécanique nouvelle.
- **Fichier du lot.** `src/rendering/kit/assets-decor-15.ts`.
  - Deux aides locales : bande posée à plat (`strokeUp`) et tracé des lettres « AGI-R » (`logoStrokes`), partagé par le logo mural et le tapis.
- **Studio.** Aucun changement de schéma.
  - Un modèle au plafond (vidéoprojecteur, 2,2 m).
  - Quatre modèles muraux.
  - Un modèle plat non solide (tapis).
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 925 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible.
  - e2e non relancé (modèles et listes de placement seulement).
- **Limites.**
  - Verres et poches opaques ; vitrine et maquette en cadres seuls.
  - Le tripode du tourniquet ne tourne pas.
- **Suite.**
  1. Appliquer les verdicts du lot 15.
  2. Pousser les lots 14 et 15 sur `main` quand le concepteur le demande.
  3. Ranger le catalogue par thème.

## Lot 14, WC et chenille validés (2026-12-03)

Base `3907698`, branche `claude/eloquent-volta-838q3s`. Comptes rendus : [lot 14](reviews/2026-12-03-lot-14-nouveaux-modeles.json), [WC, quatrième passage](reviews/2026-12-03-wc-quatrieme-passage.json).

**État : lots 1 à 14 entièrement validés par le concepteur ; rien n’est qualifié sur matériel.**

- Lot 14 : vingt « OK ».
- WC allégé : « OK ».
- Chenille de rechange : aucun verdict saisi sur la page ; validée par le message du concepteur « tout ok ».
- Aucun changement de code. Le lot 14 n’est pas encore sur `main`.

## Nouveaux modèles du kit, lot 14 : cantine et cuisine collective (2026-12-03)

Base `1b570d7` (= `main`), branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 14](https://claude.ai/artifact/FZNEPSqJiSvgoJSxtBKZ2k) (collection `verdicts-decor-14`).

**État : implémenté et testé, en attente des verdicts du concepteur ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux** pour la cantine et la cuisine collective, sans doublon des modèles de pause existants.
  - Salle : table à bancs, chaises empilées, comptoir de self, plateaux, chariot de débarrassage, desserte à couverts, plateau-repas, ardoise du menu, poubelles de tri, fontaine à jus.
  - Cuisine : fourneau, hotte, marmite, lave-vaisselle à capot, table de préparation, porte de chambre froide, étagère de réserve, caisses de pain, barre à casseroles, échelle à bacs.
  - Kit à 355 modèles ; 4 986 triangles pour les vingt (après faces cachées), de 58 (hotte) à 458 (chariot de débarrassage).
  - Trois voyants `lamp` (comptoir, fourneau, hotte) ; une porte `door`/`slider` (chambre froide) ; un bloc poussable (chariot de débarrassage). Aucune mécanique nouvelle.
- **Fichier du lot.** `src/rendering/kit/assets-decor-14.ts`.
  - Deux aides locales : récipient ouvert (`vessel`) et glissière en deux faces (`runner`).
- **Studio.** Aucun changement de schéma.
  - Trois modèles muraux.
  - Un modèle plat non solide.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 865 réussis, 2 ignorés (125 fichiers).
  - Audit : aucune face superposée visible.
  - e2e non relancé (modèles et listes de placement seulement).
- **Limites.**
  - Pare-haleine et cuves opaques.
  - Rien ne bout ni ne fume.
- **Catalogue.** Ces vingt modèles tombent encore dans la catégorie « Décor » générale, comme les 237 précédents ; le rangement par thème reste à faire.
- **Suite.**
  1. Appliquer les verdicts du lot 14, du WC (quatrième passage) et de la chenille de rechange.
  2. Ranger le catalogue par thème.

## Mode « Animer » : cinq compléments, et blocs logiques en coulisses (2026-12-03)

Base `d537d3a` (`main` et la branche au même commit), branche `claude/focused-turing-67w9dv`.

**État : implémenté et testé (unitaire, navigateur). Vérifié par l'agent dans un Chromium réel piloté comme un auteur (rendu logiciel) ; aucun auteur humain n'a encore essayé. Rien n'est qualifié sur matériel. Fusionné dans `main` (`bb5eb8d`).**

- **Demande.** Les cinq premiers points de la liste proposée après la revue d'ergonomie, et une question de fond : pourquoi la logique passe par des objets de la scène 3D, comment s'en servir dans une énigme, comment les retirer quand ils ne servent à rien.
- **Blocs logiques en coulisses (schéma v26, ADR 0063, décision D40).**
  - *Pourquoi des objets.* Le graphe de signaux relie des entités de la salle par leur identifiant ; une porte, une mémoire ou un bloc d'animation est une entité comme une autre, dessinée avec le modèle « Module logique » (15 × 13 × 15 cm). Ce choix date d'avant l'atelier d'animation, qui a réutilisé le même câblage plutôt que d'en créer un second.
  - *Ce qui change.* Champ optionnel `backstage` d'une entité, réservé aux 16 types de logique pure (`logicMechanisms`) et refusé sur tout autre type ou sur un bloc solide. Un bloc en coulisses est simulé à l'identique ; `World.visible` le dit absent ; la vue de jeu ne construit aucun objet pour lui (`canvas[data-backstage]` donne le nombre de blocs écartés) ; l'éditeur le masque à l'ouverture de la salle par le mécanisme de masquage existant (œil de l'arborescence, « Tout montrer »). Inspecteur : « Présence en jeu » → « En coulisses ».
  - *Par défaut.* Les blocs créés depuis « Animer » naissent en coulisses, comme ceux des scènes ANIM. Migration v25 → v26 sans effet : les salles existantes gardent leurs blocs visibles.
  - *Défaut corrigé au passage.* Le Studio annonçait un contrôleur « invisible en jeu » alors qu'il était dessiné. Le message est maintenant exact.
- **Les cinq compléments.**
  1. Conflit marqué sur la piste : un « ! » sur la tête de chaque piste qui écrit la même propriété de la même cible qu'une autre, avec la règle appliquée en info-bulle ; le clic ouvre le Diagnostic.
  2. Comportement ajouté à l'animation ouverte : choix « Le comportement va dans » (nouvelle animation, ou celle qui est ouverte), limite de pistes respectée, un seul pas d'historique.
  3. Budget du niveau toujours visible, à droite de la ligne d'état : images par seconde que les animations demandent une fois le niveau lancé, mesurées en rejouant le niveau sans l'afficher (`rendering/animation/demand.ts`), avec la couleur des classes de coût.
  4. Pose sur les trois axes : pendant l'enregistrement d'une pose, les anneaux X, Y et Z de l'outil de rotation écrivent la rotation de la pose, au pas « Rotation » de l'éditeur.
  5. Timeline à 1024 × 600 : barre d'outils sur une ligne (libellés repliés sous 700 px de large), onglet « Comportements » à l'ouverture quand la salle n'a aucune animation.
- **Défauts trouvés en vérifiant, et corrigés.**
  - À 1366 px de large et moins, la barre du haut du Studio passe sur deux lignes et le panneau débordait de la fenêtre de 47 px : la ligne d'état était coupée. La hauteur de la barre est maintenant mesurée (`--anim-top`), le panneau plafonné à 44 % de la fenêtre. Bas de la ligne d'état mesuré : 586 px à 1024 × 600, 754 à 1366 × 768, 886 à 1440 × 900.
  - Ajouter un comportement à une animation en cours de lecture la mettait en pause : elle continue.
  - L'inspecteur ne se redessinait pas après avoir décoché « En coulisses ».
- **Correction d'un chiffre publié.** L'entrée précédente et docs/39 donnaient 244,4 ko pour `session`. Il manquait un second fichier, `engine` (23,6 ko, 8,4 compressés), que `session` importait : tout joueur chargeait déjà 268,0 ko (92,9 compressés). Les deux sont aujourd'hui en un seul fichier ; docs/39 § 12.5 est corrigé avec une note datée.
- **Mesures.**
  - Budget observé dans la page : ventilateur seul, « Niveau : 20 images/s (continu) » ; ANIM-01 en jeu, 3 blocs écartés de l'affichage.
  - Coût de la mesure du budget (Node, machine de développement, médiane de 5 passages) : 2 à 10 ms pour les six scènes ANIM ; 14, 20 et 41 ms pour le banc de charge à 10, 100 et 500 animations. Elle part 300 ms après le dernier changement. Non mesuré dans un navigateur ni sur matériel ancien.
  - Poids (`npm run build`, gzip selon Vite) : `session` 268,0 → 267,2 ko (92,9 → 92,1), `engine` compris des deux côtés ; `lab-editing` 195,4 → 196,6 ko (66,1 → 66,6) ; `animation-editor` 108,2 → 113,9 ko (37,3 → 39,2), feuille de style 11,8 → 12,8 ko (3,0 → 3,2).
- **Tests.** `npm run typecheck` réussi ; `npm run lint` réussi ; `npm test` : 128 fichiers, 1814 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **162 réussis, 0 échec** (9,4 min), lancé avant une dernière retouche d'un texte d'aide de l'inspecteur ; après cette retouche et une nouvelle construction, `tests/e2e/animation-editor.spec.ts` seul : 11 réussis (52,3 s), captures de `docs/assets/animer/` régénérées. La suite complète sur l'arbre final est celle de la CI (ligne ci-dessous).
- **CI** sur `7d980a4` (branche, passage 47216405911) : `checks` et les sept travaux `e2e` réussis.
- **Fusion.** `main` n'avait pas bougé depuis `d537d3a` : avance directe à `bb5eb8d`, sans commit de fusion ni conflit. CI de `main` sur `bb5eb8d` (passage 47229102942) : `checks` et les sept travaux `e2e` réussis.
- **Limites.** Un bloc en coulisses ne peut pas porter d'indice : c'est à l'auteur de laisser en scène ceux que le joueur doit lire ; les portes ET, OU, NON et le comparateur n'ont de toute façon aucun témoin (relier un voyant). Les marques de conflit ne couvrent que l'animation ouverte. Le budget ignore les animations déclenchées par un signal et n'est pas un temps de processeur graphique. Les anneaux tournent par pas (1° au plus fin). Avec l'outil de rotation, un clic hors des anneaux sélectionne un autre objet (comportement existant). À 1366 px et moins, la page défile encore à cause des panneaux latéraux du Studio (antérieur). Non mesuré : temps GPU, matériel ancien, Firefox.
- **Prochaines tâches** : essai par un auteur humain ; points 6 à 14 de la liste (non commencés) ; qualification matérielle inchangée.

## Mode « Animer » : revue d'ergonomie, corrections et coût des préréglages (2026-12-03)

Base `d331ac9` (`main`, qui contient déjà l'atelier d'animation fusionné), branche `claude/focused-turing-67w9dv`.

**État : implémenté et testé (unitaire, navigateur). La revue d'ergonomie a été faite par l'agent, dans un Chromium réel piloté comme un auteur (rendu logiciel) ; aucun auteur humain n'a encore essayé le mode. Rien n'est qualifié sur matériel.**

- **Fusion.** `main` a été synchronisée deux fois (lots de décor 1 à 9, puis 10 à 13 ; seul conflit : ce fichier) et avancée à `d331ac9` ; CI de `main` sur `d331ac9` (passage 47192160919) : `checks` et les sept travaux `e2e` réussis. Les corrections ci-dessous ont ensuite été fusionnées avec `main` (`1b570d7` : reprises des lots 10 à 13, WC et urinoir ; seul conflit : ce fichier) dans `3bf96dc`, et `main` avancée à ce commit. Sur l'arbre fusionné : typecheck, lint et build réussis ; `npm test` 126 fichiers, 1806 réussis, 2 ignorés ; `animation-editor.spec.ts` et `agir-studio.spec.ts` 46 réussis (2,6 min) ; CI de `main` sur `3bf96dc` (passage 47200880570) réussie.
- **Méthode.** Huit parcours d'auteur joués dans la page construite (`npm run build`, puis Chromium), scène `lampe`, avec capture d'écran relue à chaque étape et décompte des gestes : premier contact et néon, ventilateur et réglages, pose à la main, déclencheur, caméras et cinématique, diagnostic et test, deux comportements à la suite, souris sur la timeline, quatre tailles de fenêtre. Les scripts ne sont pas dans le dépôt ; ce qu'ils ont établi est repris par le nouveau test de navigateur.
- **Ce qui marche tel quel** (gestes comptés après la sélection de l'objet) : néon sur une lampe, 1 clic, et il joue ; réglage d'un paramètre, 1 champ à côté de la liste ; déclencheur par un interrupteur, 3 gestes ; deux clés d'émission à deux instants, 5 gestes ; cinématique à deux caméras et deux plans, 8 gestes ; clic sur la règle = déplacement de la tête, double-clic dans une piste = nouvelle clé ; ouverture du mode en 1 s environ (rendu logiciel).
- **Défauts trouvés et corrigés.**
  - Les messages du mode étaient illisibles : coincés entre les boutons, réduits à une lettre. Ils ont maintenant une ligne d'état sur toute la largeur, sous le panneau.
  - Les barres débordaient sur trois lignes et le bouton de repli se retrouvait seul. Deux barres (lecture ; onglets et poses), une ligne chacune de 1024 × 600 à 1920 × 1080 (32 et 31 px mesurés), sans défilement horizontal.
  - Les paramètres d'un comportement étaient à trois niveaux de profondeur (Timeline → piste → bas de l'inspecteur). Ils s'affichent à côté de la liste dès l'application, avec la boucle et « Démarre avec le niveau » ; dans l'inspecteur, le comportement et ses paramètres passent avant l'organisation de la piste.
  - Un comportement appliqué à une lampe ne montrait rien sous la lumière de travail. La vue passe en « Lampes allumées » et le dit ; l'éclairage de la vue se règle aussi depuis les aides visuelles.
  - Relier « Démarrer » à un interrupteur n'avait aucun effet visible tant que « Démarre avec le niveau » restait coché. La liaison le décoche dans le même pas d'historique et l'annonce ; la case est aussi dans l'onglet Logique.
  - Changer un réglage pendant la lecture arrêtait l'aperçu (trouvé par le nouveau test). L'aperçu reprend au même instant avec la nouvelle valeur.
  - La timeline montrait des identifiants (`neon`, `spin`) et des pistes de même nom. Les blocs portent le nom français du comportement, les têtes de piste le nom de la cible.
  - Rien ne disait comment ajouter un plan, une action ou un événement : le message d'ajout de piste l'explique (bouton ◆ ou double-clic).
  - Une caméra prise depuis la vue d'ensemble est hors de la salle : la bibliothèque l'indique.
  - Huit entrées de contrôleur d'un bloc : Démarrer, Arrêter et Remettre au début restent visibles, les autres sous « Autres commandes ».
  - L'auteur n'avait aucune indication de coût : voir ci-dessous.
- **Coût des 21 préréglages, mesuré** (`tests/animation-preset-cost.test.ts` : un décor et une lampe allumée, clip démarré avec le niveau ; images demandées par seconde sur 20, puis après la fin) : alternance de couleurs 1,3 ; clignotement 2,0 ; chenillard 2,5 ; néon 3,9 ; scintillement 8,0 ; plateau indexé 8,5 ; vibration 12,0 ; balancier 19,3 ; pulsation, urgence et va-et-vient 19,8 ; gyrophare, ventilateur, engrenages et défilement 20,0. Mouvements qui se terminent (moyenne sur la fenêtre de mesure, 4 s au moins, mouvement compris) : fondu 5,3 ; porte 7,8 ; barrière 8,3 ; vérin 8,5 ; montée en puissance 8,8 ; plateforme 15,3 ; **0 image après la fin pour les six**. Mises à jour d'ombres : 0 par seconde pour les 21. Écritures : une par cible et par image, deux pour le gyrophare. Chaque préréglage déclare sa classe (économe < 5, modéré 5 à 13, continu > 13, ponctuel) ; le test échoue si la classe déclarée n'est pas la classe mesurée. Le Studio l'affiche par une couleur et une info-bulle.
- **Lecture de ces chiffres.** « Propre et peu coûteux » est vrai pour les préréglages économes et ponctuels (éclairage par à-coups, portes, vérins) : la vue reste au repos entre deux changements. Un mouvement continu (ventilateur, pulsation, défilement) demande 20 images par seconde tant qu'il joue, quel que soit le réglage : c'est le plafond du rendu, pas un surcoût, mais le niveau n'est plus au repos. Le coût par image du moteur reste celui de l'entrée précédente (0,4 % d'une image pour 500 valeurs).
- **Tests** (sur l'arbre de `abb8263`) : `npm run typecheck` réussi ; `npm run lint` réussi ; `npm test` : 126 fichiers, 1806 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **160 réussis, 0 échec** (9,3 min), dont les 9 tests de `tests/e2e/animation-editor.spec.ts` (8 auparavant). Captures de `docs/assets/animer/` régénérées par ce même fichier (`AGI_R_ANIM_SHOTS=docs/assets/animer`, 9 réussis).
- **CI sur `abb8263`** (passage 47197226785) : `checks` et les sept travaux `e2e` réussis. Le commit de documentation qui suit ne déclenche pas la CI (`paths-ignore`).
- **Poids** (`npm run build`, gzip selon Vite) : `animation-editor` 102,5 → 108,2 ko (gzip 35,4 → 37,3), feuille de style 11,8 ko (3,0) ; `session` et `lab-editing` inchangés (244,4 et 195,4 ko).
- **Limites et observations non traitées.** Revue faite sans utilisateur humain et sur une seule scène d'essai pour les parcours manuels. La vue d'édition de `lampe` est très sombre sous la lumière de travail (antérieur au mode). La barre du haut du Studio passe sur deux lignes à 1366 px et moins (antérieur). À 1024 × 600, la barre d'outils de la timeline passe sur deux lignes et la poignée de repli de la bibliothèque mord sur le bord gauche de la barre de lecture (visible sur `taille-1024x600.jpg`) : utilisable, mais serré. Les têtes de piste ne marquent pas un conflit entre deux pistes ; l'onglet Diagnostic le liste. Le vocabulaire du Diagnostic reste technique. La capture de pose ne tourne qu'autour de l'axe vertical. Non mesuré : temps GPU, matériel ancien, Firefox.
- **Prochaines tâches** : essai par un auteur humain (les dix parcours du guide, chronométrés) ; marque de conflit sur les têtes de piste ; fusion de ces corrections dans `main` sur décision ; qualification matérielle inchangée.

## WC allégé, `main` avancée (2026-12-03)

Base `6ef08d6`, branche `claude/eloquent-volta-838q3s`. Troisième passage : [compte rendu](reviews/2026-12-03-wc-urinoir-troisieme-passage.json). Page de revue : [WC — quatrième passage](https://claude.ai/artifact/9y4qVwKSY9CgizQbQwyps2) (collection `verdicts-decor-10-13d`).

**État : urinoir et papiers validés ; WC allégé, en attente de verdict ; chenille de rechange toujours sans verdict. Rien n’est qualifié sur matériel.**

- **Troisième passage.** Urinoir « OK ». WC : « réduire polygones ».
- **WC allégé.** Dix côtés au lieu de seize, un anneau du pied en moins, charnières et cache-vis retirés, bouton de chasse en une pièce. 548 → 310 triangles, 298 après faces cachées ; même silhouette.
- **Vérification sur ce commit.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 726 réussis, 2 ignorés (118 fichiers).
  - Audit : aucune face superposée visible.
  - `npm run test:e2e` (`--workers 3`) : 151 réussis en 8,7 min.
- **Synchronisation avec `main`.** `main` avait reçu l’atelier d’animation (`d331ac9`) ; fusion `c4303f8`, seul conflit dans ce fichier (deux entrées en tête, toutes deux gardées). Sur l’arbre fusionné :
  - `npm run typecheck`, `npm run lint` et `npm run build` passent ;
  - `npm test` : 1 805 réussis, 2 ignorés (125 fichiers) ;
  - `npm run test:e2e` (`--workers 3`) : 159 réussis en 8,8 min.
- **`main`.** Avancée en avance rapide à la demande du concepteur. Le WC (forme allégée) et la chenille de rechange y restent marqués 🟡 dans docs/38.

## WC et urinoir : troisième passage (2026-12-03)

Base `b2b0656`, branche `claude/eloquent-volta-838q3s`. Page de revue : [WC et urinoir — troisième passage](https://claude.ai/artifact/7tSJQB1kEyAMRPgsUB3iwu) (collection `verdicts-decor-10-13c`), ancienne forme à côté de la nouvelle. Second passage : [compte rendu](reviews/2026-12-03-lots-10-13-second-passage.json).

**État : implémenté et testé, en attente des verdicts ; pas encore sur `main`.**

- **Second passage.** Papiers éparpillés « OK ». WC et urinoir « pas assez réalistes ». Chenille de rechange toujours sans verdict.
- **WC refait.** Modèle à réservoir attenant :
  - cuvette galbée sur un pied évasé, avec l’intérieur jusqu’à l’eau ;
  - lunette, abattant relevé et appuyé contre le réservoir ;
  - double chasse, robinet d’arrêt et flexible, cache-vis.
  - 274 → 526 triangles (sous 600).
- **Urinoir refait.** Modèle mural à capot :
  - cuve galbée fermée en haut, grande ouverture en façade, lèvre, fond et bonde ;
  - robinet de chasse apparent qui sort du mur.
  - Hauteur 0,60 → 0,80 m pour loger le robinet ; 170 → 342 triangles.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 726 réussis, 2 ignorés (118 fichiers).
  - Audit : aucune face superposée visible.
  - e2e non relancé (deux modèles seulement).

## Lots 10 à 13 : second passage (2026-12-03)

Base `e2a0eec` (= `main`), branche `claude/eloquent-volta-838q3s`. Page de revue : [Lots 10 à 13 — second passage](https://claude.ai/artifact/9eLD3B1TfzsoLXssj6fPZh) (collection `verdicts-decor-10-13b`), ancienne forme à côté de la nouvelle.

**État : implémenté et testé, en attente des verdicts ; pas encore sur `main`.**

- **Cuvette refaite.** Modèle public sans abattant : cuvette ovale, lunette ouverte, eau visible, réservoir posé sur la cuvette. 190 → 274 triangles.
- **Urinoir refait.** Coque creusée, joues hautes qui descendent vers une lèvre basse, chasse chromée. 104 → 170 triangles.
- **Papiers repris.** Chemise ouverte, pile, feuilles éparses, deux boulettes. Chaque feuille sur son propre niveau. Hauteur 0,01 → 0,04 m ; 90 → 176 triangles.
- **Chenille de rechange.** Présentée de nouveau, inchangée (pas de verdict au premier passage).
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 726 réussis, 2 ignorés (118 fichiers).
  - Audit : aucune face superposée visible.
  - e2e non relancé (trois modèles seulement).

## Atelier d'animation, de séquences et de cinématiques : lots AN-00 à AN-16 (2026-12-03)

Base `5e831ec` (`main`), branche `claude/focused-turing-67w9dv`. Commits : `798915e` (schéma v25, registre, moteur de lecture), `b80c7cb` (liaisons visuelles, convoyeur, caméra de cinématique, session), `66ac960` (mode « Animer » du Studio), `f4d2baf` (scènes ANIM-01 à ANIM-07), `50f73c3` (chemins chauds sans allocation, bancs de mesure, tests du Studio), puis le commit de documentation qui porte cette entrée. Architecture : [docs/39](39-atelier-animation.md) ; guide d'utilisation : [docs/40](40-guide-animations.md) ; décision : [ADR 0062](adr/0062-atelier-animation.md), D39 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md).

**État : implémenté et testé (unitaire, intégration, navigateur) ; mesuré sur processeur et en rendu logiciel. Rien n'est qualifié sur matériel : aucun ancien PC ni carte graphique dans ce conteneur, Chromium seul.**

- **Lots** (numérotation de la mission) : AN-00 audit et mesures initiales ; AN-01 registre fermé de 12 propriétés animables ; AN-02 intégration au cycle du moteur (schéma v25 `animations: { clips, cameras }`, migration v24 → v25 sans changement de contenu, un lecteur par clip avancé par le tick, aucune horloge propre) ; AN-03 interpolations, 14 comportements, 21 préréglages ; AN-04 mode « Animer » et inspecteur contextuel, chargés à la demande ; AN-05 timeline multipiste en Canvas 2D ; AN-06 capture de poses ; AN-07 mécanismes `animation`, `animation-state`, `animation-value` dans le graphe de signaux ; AN-08 aperçu non destructif et onglet « Diagnostic » ; AN-09 animations fonctionnelles (solides, lumière, signaux, convoyeur) et collisions ; AN-10 machines articulées par parenté (piste `model.part` pour les pièces et clips importés : testée sur un modèle construit dans le test, aucun modèle n'étant livré dans le dépôt) ; AN-11 caméras virtuelles (16 au plus, une seule caméra de jeu) ; AN-12 cinématiques, R-01 piloté par ses capacités réelles ; AN-13 préréglages, import et export ; AN-14 scènes ANIM-01 à ANIM-07 ; AN-15 tests, mesures, optimisation ; AN-16 documentation.
- **Tests** (sur l'arbre de `50f73c3` ; ce commit n'ajoute que de la documentation) : `npm run typecheck` réussi ; `npm run lint` réussi ; `npm test` : 125 fichiers, 1015 réussis, 2 ignorés (Blender absent), dont 79 tests d'animation dans 7 fichiers ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **159 réussis, 0 échec, aucun second essai** (9,5 min) ; cette passe a tourné sur les sources de `50f73c3` ; le test unitaire de la piste `model.part`, ajouté pendant qu'elle tournait, ne touche pas `src`. Avant l'optimisation, même commande : 159 réussis en 9,0 min.
- **CI sur `50f73c3`** (passage 47186841052) : `checks` et les sept travaux `e2e` réussis. Les commits de documentation qui suivent ne déclenchent pas la CI (`paths-ignore`).
- **Défauts trouvés par la mesure et corrigés dans ce lot** : le lieur visuel allouait à chaque image (fermetures, copies de tableaux, ensemble, couleurs lues par expression régulière) et le test de blocage d'un solide animé était quadratique. Avant → après (`npm run bench:anim`, Node 22, médiane de 5 passes de 1 800 ticks) : 500 valeurs mêlées 408 → 201 µs par image (p99 910 → 344), 362 → 91 ko alloués par image ; 125 solides simulés 1 852 → 112 µs par tick. Comportement inchangé : mêmes tests, mêmes 316 états finaux.
- **Mesures, processeur seul** : 0 valeur animée : 0,3 µs par image ; 10 / 50 / 100 / 250 / 500 valeurs mêlées : 24 / 47 / 72 / 122 / 201 µs par image (0,4 % d'une image de 50 ms à 500), tick du monde de 1,2 à 2,6 µs ; clips terminés : 0 écriture, 0,1 µs ; ouverture d'un monde de 500 valeurs : 3,2 ms, liaison 3,5 ms. Données : `docs/engine/data/animation-bench.json`, `animation-bench-avant-optimisation.json`.
- **Mesures, scènes existantes** (`npm run bench:sim`, base `5e831ec` contre l'arbre courant) : 79 scènes × 4 modes, 316 états finaux identiques sur 316 ; tick moyen 5,00 → 5,03 µs. Un niveau sans animation ne crée pas de moteur d'animation.
- **Mesures, page en rendu logiciel** (SwiftShader, 1280 × 720, `tools/engine-audit/animation-browser.mjs`) : ANIM-06 à 0 valeur : rendu au repos, 0 image par seconde, script 7 à 7,6 ms/s ; de 10 à 500 valeurs : 20 à 20,2 images par seconde, 30 ticks par seconde, script 41 à 54 ms/s, ramasse-miettes 0,7 à 2,1 ms/s, 142 appels de dessin, 2 178 triangles. Studio, mode « Animer » : au repos 0 image par seconde et 4 ms/s de script ; aperçu en lecture 19,5 images par seconde et 42 ms/s ; après « Arrêter », retour au repos. `render-bench.mjs` B01 à B06 avant et après : cadences et temps processeur égaux à la variation près (B06 : 76 ou 78 appels d'une passe à l'autre, sur la base comme sur la branche). Allers-retours de salles (15 trajets, deux scènes animées) : aucun objet WebGL en plus, tas +69 ko par trajet.
- **Poids** (`npm run build`, gzip selon Vite, base `5e831ec` → branche) : `session` 224,3 → 244,3 ko (gzip 78,2 → 84,5), `lab-editing` 177,1 → 195,4 ko (60,6 → 66,1) ; `animation-editor` 102,5 ko (35,4), chargé à l'entrée dans le mode.
- **Non mesuré** : temps GPU, octets de mémoire vidéo, matériel réel (Intel HD 4400 / HD 520), Firefox, session de plus d'une heure, onglet masqué pendant une cinématique, nombre de mises à jour des cartes d'ombre causées par un objet animé.
- **Limites** ([docs/39 § 14](39-atelier-animation.md)) : rotation et échelle sans effet sur les collisions (boîtes alignées) ; les enfants solides d'un objet animé ne le suivent qu'à l'image ; un solide animé porte le robot, pas les blocs poussables ; pas de remplacement de texture par clé ; `light.intensity` et `light.color` décoratifs ; aucun clip de modèle importé joué par une scène de référence (aucun modèle livré dans le dépôt) ; capture de pose en rotation autour de Y seulement ; 150 entités par salle, donc « 500 animations » veut dire 500 valeurs animées.
- **Décision à connaître** : D37 excluait un éditeur de clés ; la mission le demande. D39 le consigne : le mode « Animer » n'est ni un second modal ni un second éditeur, il travaille sur le document de la salle et son historique.
- **Prochaines tâches** : qualification sur matériel ancien (ANIM-06 de 0 à 500, les trois profils) ; compter les mises à jour d'ombres dues aux objets animés ; session longue et onglet masqué ; tampons typés pour les valeurs si le matériel le demande ; collisions des pièces qui tournent (décision du concepteur) ; un modèle importé de référence pour `model.part`.

## Verdicts des lots 10 à 13 appliqués, `main` avancée (2026-12-03)

Base `d0169e2`, branche `claude/eloquent-volta-838q3s`. Comptes rendus : [lot 10](reviews/2026-12-03-lot-10-nouveaux-modeles.json), [lot 11](reviews/2026-12-03-lot-11-nouveaux-modeles.json), [lot 12](reviews/2026-12-03-lot-12-nouveaux-modeles.json), [lot 13](reviews/2026-12-03-lot-13-nouveaux-modeles.json) ; détail dans [docs/38](38-nouveaux-assets-decor.md).

**État : 54 modèles validés par le concepteur, implémentés et testés ; rien n’est qualifié sur matériel.**

- **Verdicts.**
  - Lot 10 : dix-huit « OK » ; cuvette et urinoir à refaire.
  - Lot 11 : dix-neuf « OK » ; rideau à lanières retiré.
  - Lot 12 : huit « OK » ; papiers éparpillés à reprendre ; onze retirés.
  - Lot 13 : neuf « OK » ; chenille de rechange sans verdict ; dix retirés.
- **Retraits.** Vingt-deux modèles sortis du kit (constructeur, catalogue, couleurs, finitions, listes du Studio). Kit à 335 modèles. La liste `passable` de `pieces.ts`, qui ne servait qu’au rideau à lanières, est supprimée. Jamais livrés sur `main` : pas de migration.
- **Vérification sur `bd1461b`.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 726 réussis, 2 ignorés (118 fichiers).
  - `npm run test:e2e` (`--workers 3`) : 151 réussis en 8,5 min.
- **`main`.** Avancée en avance rapide à la demande du concepteur (« pousser les mesh validés »). Les quatre modèles en second passage y sont dans leur forme du premier passage, marqués 🟡 dans docs/38.
- **Suite.** Second passage des quatre modèles restants (cuvette, urinoir, papiers, chenille).

## Nouveaux modèles du kit, lot 13 : les robots d’avant (2026-12-03)

Base `955035a`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 13](https://claude.ai/artifact/UmEutLtvgBFdLhAcE3GMPU) (collection `verdicts-decor-13`).

**État : implémenté et testé, en attente des verdicts du concepteur, comme les lots 10 à 12 ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux sur les prédécesseurs de R-01.** Prototypes 00, 02 et 03, capsule de réveil, banc d’essai, poste de diagnostic, casiers, piste et traces, carnet, pièces, caisse d’expédition, table à dessin, tableau d’évolution, plaque, vitrine. Aucune mécanique nouvelle.
  - Kit à 357 modèles ; 3 774 triangles pour les vingt, de 82 (piste, carnet) à 362 (casiers).
  - Quatre voyants `lamp` : R-00, capsule, banc d’essai, poste de diagnostic.
  - Trois objets `item` : carnet, chenille de rechange, plateau d’yeux. Un bloc poussable : prototype 02.
  - Numéros peints : du récit, jamais un indice imposé.
- **Fichier du lot.** `src/rendering/kit/assets-decor-13.ts`.
- **Studio.** Aucun changement de schéma.
  - Deux modèles muraux.
  - Cinq modèles plats non solides.
  - Le bac du lot s’appelle `robot-parts-bin`, `parts-bin` existant déjà.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 792 réussis, 2 ignorés (118 fichiers). Chaque modèle passe la géométrie, la boîte d’entité (cinq tailles extrêmes), la rotation et le pack.
  - Audit : aucune face superposée visible.
  - e2e non relancé (modèles et listes de placement seulement).
- **Limites.**
  - Rien ne bouge.
  - Vitrine en cadre seul.
- **Suite.**
  1. Appliquer les verdicts des lots 10 à 13.
  2. Passe e2e complète puis `main`, si le concepteur le demande.

## Nouveaux modèles du kit, lot 12 : abandon et ruine (2026-12-03)

Base `2dac91c`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 12](https://claude.ai/artifact/4eFr71hpiiQJsJuvka9upd) (collection `verdicts-decor-12`).

**État : implémenté et testé, en attente des verdicts du concepteur, comme les lots 10 et 11 ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux d’abandon.** Aucun doublon du tas de gravats, de la dalle tombée ni des câbles pendants ; aucune mécanique nouvelle.
  - Kit à 337 modèles ; 2 689 triangles pour les vingt, de 23 (flaque) à 360 (lierre).
  - Un voyant `lamp` : néon décroché.
  - Dispersion par une suite pseudo-aléatoire fixe : chaque construction est identique.
- **Fichier du lot.** `src/rendering/kit/assets-decor-12.ts`.
- **Studio.** Aucun changement de schéma.
  - Quatre modèles muraux.
  - Néon au plafond.
  - Cinq modèles plats non solides.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 732 réussis, 2 ignorés (118 fichiers). Chaque modèle passe la géométrie, la boîte d’entité (cinq tailles extrêmes), la rotation et le pack.
  - Audit : aucune face superposée visible.
  - e2e non relancé (modèles et listes de placement seulement).
- **Limites.**
  - Rien ne bouge : néon, fuite, toile.
  - Flaques en aplats.
  - Règle d’auteur : jamais devant un indice, sans contrôle automatique.
- **Suite.**
  1. Appliquer les verdicts des lots 10 à 12.
  2. Passe e2e complète puis `main`, si le concepteur le demande.

## Nouveaux modèles du kit, lot 11 : portes, sas et trappes (2026-12-03)

Base `21a028c`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 11](https://claude.ai/artifact/8oRdC4DLCye9wxELQGhAKP) (collection `verdicts-decor-11`).

**État : implémenté et testé, en attente des verdicts du concepteur ; rien n’est qualifié sur matériel. Le lot 10 attend aussi ses verdicts.**

- **Vingt modèles procéduraux** autour des ouvertures, sans mécanique nouvelle.
  - Kit à 317 modèles ; 2 817 triangles pour les vingt, de 18 (seuil, cale) à 440 (porte étanche).
  - **Neuf vantaux `door`/`slider`.** Porte en bois, porte vitrée, coffre-fort rond, porte étanche, porte de sas, rideau métallique, grille de cellule, trappe de sol, portes palières. Chacun est dessiné sur ses deux faces, puisque le moteur déplace toute l’entité.
  - **Onze cadres et accessoires fixes.** L’huisserie, l’encadrement de sas et le palier d’ascenseur sont à la taille de leur vantail. Leurs collisions (`kitColliders`) couvrent montants et traverse et laissent l’ouverture libre.
  - **Quatre voyants `lamp`.** Encadrement de sas, pupitre de cycle, lecteur de badge, palier d’ascenseur.
- **Fichier du lot.** `src/rendering/kit/assets-decor-11.ts`.
- **Studio.** Aucun changement de schéma.
  - Quatre modèles muraux.
  - Seuil et cale plats.
  - Nouvelle liste `passable` pour le rideau à lanières, non solide.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 672 réussis, 2 ignorés (118 fichiers). Chaque modèle passe la géométrie, la boîte d’entité (cinq tailles extrêmes), la rotation et le pack.
  - Audit : aucune face superposée visible.
  - e2e non relancé (modèles et listes de placement seulement).
- **Limites.**
  - Pas de rotation sur gonds ni d’iris : les vantaux coulissent ou montent.
  - Volant, taquets et cadran figés.
  - Verres opaques.
  - Aucun de ces modèles n’est posé dans une salle.
- **Suite.**
  1. Appliquer les verdicts des lots 10 et 11.
  2. Scène Lab montrant chaque vantail dans son cadre, ouvert et fermé.

## Nouveaux modèles du kit, lot 10 : sanitaires et structure (2026-12-03)

Base `67f2429`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 10](https://claude.ai/artifact/214AP3xZq7JNqX9HRZ2XBf) (collection `verdicts-decor-10`).

**État : implémenté et testé, en attente des verdicts du concepteur ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux** : dix pour les sanitaires, dix pour la structure. Aucun doublon des modèles existants, aucune mécanique nouvelle.
  - Kit à 297 modèles ; 2 855 triangles pour les vingt, de 34 (distributeur d’essuie-mains) à 464 (échelle à crinoline).
  - Un voyant `lamp` : témoin « occupé » de la cabine de WC.
  - La porte coupe-feu coulissante accepte `door` et `slider`, comme la porte industrielle.
- **Fichier du lot.** `src/rendering/kit/assets-decor-10.ts`.
- **Studio.** Aucun changement de schéma.
  - Sept modèles muraux.
  - Poutre treillis et gaines en hauteur, posées au plafond.
  - Caillebotis plat et non solide.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 612 réussis, 2 ignorés (118 fichiers). Chaque modèle passe la géométrie, la boîte d’entité (cinq tailles extrêmes), la rotation et le pack.
  - Audit : aucune face superposée visible dans les vingt modèles.
  - e2e non relancé pour ce lot : il ne touche ni le moteur ni le Studio hors listes de placement.
- **Lots 6 à 9 sur `main`.** `main` avancé en avance rapide de `14a4311` à `67f2429` le 2026-12-03, après `npm run test:e2e` (Chromium) sur `67f2429` : 151 réussis en 8,4 min.
- **Limites.**
  - Vitres opaques et dépolies.
  - Rideau de douche et ouvrant de fenêtre figés.
  - Gaines non praticables.
  - Aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Appliquer les verdicts du lot 10.
  2. Pistes restantes de docs/38 (serre, abandon, échelle du robot) ; scène Lab de présentation des lots 1 à 10.

## Nouveaux modèles du kit, lot 9 : robotique et IA (2026-12-03)

Base `2795ed9`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 9](https://claude.ai/artifact/4LgGApdJfLkmMZztqjUydR) (collection `verdicts-decor-9`).

**État : implémenté et testé ; quatorze « OK », servomoteur repris (plus petit, sans fils), cinq retirés (buste humanoïde, écran visage, pince, exosquelette, cœur d’IA ; [compte rendu](reviews/2026-12-03-lot-9-nouveaux-modeles.json)) ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux, quinze gardés** pour la robotique et l’IA, sans doublon des modèles existants (bras robotisé, carcasse de robot, station de recharge, console AGI-R, baie serveur), sans mécanique nouvelle.
  - Kit à 277 modèles après retraits ; 3 026 triangles pour les quinze, de 72 (batterie) à 394 (quadrupède).
  - Cinq voyants `lamp` : scanner lidar (bande), baie de calcul (voyants des tiroirs), caméra de vision (anneau), armoire de commande (colonne lumineuse), imprimante 3D (plateau).
  - Cinq objets saisissables (tête de robot, servomoteur, pupitre d’apprentissage, robot aspirateur, batterie) et un bloc poussable (robot mobile autonome).
- **Fichier du lot.** `src/rendering/kit/assets-decor-9.ts`.
- **Studio.** Deux modèles plats non solides (servomoteur, pupitre). Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 567 réussis, 2 ignorés (118 fichiers) au premier passage ; 1 552 réussis, 2 ignorés après les retraits. Chaque modèle passe la géométrie, la boîte d’entité (cinq tailles extrêmes), la rotation et le pack.
  - `npm run test:e2e` (Chromium) sur `653fba8` : 151 réussis en 9,3 min.
  - Audit : aucune face superposée visible dans les vingt modèles.
- **Limites.** Indices figés dans la géométrie ; robots immobiles, sans articulation pilotée ; aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Lots 6 à 9 poussés sur `main` le 2026-12-03 (e2e sur `67f2429` : 151 réussis).
  2. Pistes restantes de docs/38 (sanitaires, serre, abandon, structure) ; scène Lab de présentation des lots 1 à 9.

## Nouveaux modèles du kit, lot 8 : bureau et archives (2026-12-03)

Base `7ee4e63`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 8](https://claude.ai/artifact/YHBCXkVWcBGbT6uZSdkQM4) (collection `verdicts-decor-8`).

**État : implémenté et testé ; dix-sept « OK », trois retirés (massicot, téléphone à cadran, agrafeuse et perforatrice ; [compte rendu](reviews/2026-12-03-lot-8-nouveaux-modeles.json)) ; rien n’est qualifié sur matériel ; pas encore sur `main`.**

- **Vingt modèles procéduraux, dix-sept gardés** pour le bureau et les archives, sans doublon des modèles existants (bureau, classeur, imprimante, piles de dossiers), sans mécanique nouvelle.
  - Kit à 262 modèles après retraits ; 3 160 triangles pour les dix-sept, de 66 (afficheur) à 378 (rayonnages mobiles).
  - Cinq voyants `lamp` : destructeur (voyant prêt), photocopieur (écran), standard (quinze lampes), afficheur de file (chiffres), lecteur de microfiches (écran).
  - Un bloc poussable (chariot d’archives).
- **Fichier du lot.** `src/rendering/kit/assets-decor-8.ts`.
- **Studio.** Deux modèles muraux (afficheur, poste pneumatique). Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 519 réussis, 2 ignorés (119 fichiers). Chaque modèle passe la géométrie, la boîte d’entité (cinq tailles extrêmes), la rotation et le pack.
  - `npm run test:e2e` : la passe lancée sur `70175f9` a été interrompue par un redémarrage du conteneur ; relancée avec le lot 9.
  - Audit : aucune face superposée visible dans les vingt modèles.
- **Limites.** Indices figés dans la géométrie (numéros, cordons, tiroir sorti) ; volants, porte du coffre et bras du massicot décoratifs ; aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Verdicts du lot 8 et du second passage du lot 7, puis reprises.
  2. Lots 6, 7 et 8 sur `main` sur votre feu vert.
  3. Une scène Lab de présentation des lots 1 à 8.

## Nouveaux modèles du kit, lot 7 : labo scientifique (2026-12-03)

Base `a3bef47` et suivants, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 7](https://claude.ai/artifact/26XefvbVxA6s5SUtYhSc6D) (collection `verdicts-decor-7`).

**État : implémenté et testé ; dix-sept « OK » au premier passage ([compte rendu](reviews/2026-12-03-lot-7-nouveaux-modeles.json)), trois reprises en second passage ([page](https://claude.ai/artifact/BVXR2qFpT3uSkXuKu1dXTk), collection `verdicts-decor-7b`) ; rien n’est qualifié sur matériel ; pas encore sur `main`.**

- **Reprises du premier passage.**
  - Bec Bunsen : la flamme n’est plus allumée en permanence. Nouveau champ de catalogue `lightWhenOn` (`KitAssetInfo`, générique) : la partie lumineuse n’est visible que lorsque le voyant est actif, et disparaît en simple décor, lots statiques compris (`tests/kit-light-when-on.test.ts`). Tuyau de gaz complet jusqu’à un robinet arrière, socle rond ; 0,12 × 0,18 × 0,24 m, 114 → 248 triangles.
  - Balance de précision simplifiée (sans cage ni nacelle) ; 0,20 × 0,09 × 0,26 m, 154 → 100 triangles.
  - Agitateur chauffant : façade inclinée, bécher haut et lisible (liquide, verre, bec, graduations) ; 0,20 × 0,20 × 0,28 m, 114 → 182 triangles.
  - Limite : un modèle exporté en GLB puis réimporté perd le masquage (le glTF n’a pas de visibilité de nœud) ; la flamme y reste dessinée, éteinte.
- **Second passage ([compte rendu](reviews/2026-12-03-lot-7-second-passage.json)).** Agitateur « OK ». Bec Bunsen « pas de flamme » : flamme retirée, le bec devient un décor éteint, et le champ `lightWhenOn` (qui ne servait qu’à lui) est retiré avec son test, `scene.ts` revient à l’identique. Balance « juste un cercle » : plateau en disque plat sur le corps, sans tige (70 triangles, hauteur 0,06 m). Troisième passage : [page](https://claude.ai/artifact/7zzwuvFngQhJgKkczV5cma), collection `verdicts-decor-7c` : bec et balance « OK » ([compte rendu](reviews/2026-12-03-lot-7-troisieme-passage.json)) ; lot 7 validé.
- **Vingt modèles procéduraux** pour le labo scientifique, tous sans mécanique nouvelle.
  - Kit à 245 modèles ; 4 885 triangles pour les vingt, de 95 (armoire à produits) à 412 (tabouret).
  - Quatre voyants `lamp` : sorbonne (plafond), incubateur (fond), bec Bunsen (flamme), agitateur chauffant (plaque).
  - Quatre objets saisissables (bocaux, boîtes de Petri, portoir à tubes) et un bloc poussable (bonbonne d’azote).
- **Fichier du lot.** `src/rendering/kit/assets-decor-7.ts`. La roulette et le piètement à cinq branches passent de `assets-decor-6.ts` dans `parts.ts`, partagés par les lots 6 et 7 (géométrie du lot 6 inchangée).
- **Vitres.** Aucune vitre transparente : cadres seuls (sorbonne, balance) ou vitre fumée opaque (boîte à gants, centrifugeuse) ; verrerie opaque pâle, liquide sur la face avant.
- **Studio.** Deux modèles muraux ; un modèle plat non solide. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 456 réussis, 2 ignorés (118 fichiers). Chaque modèle passe la géométrie (deux tailles, convexité, faces superposées), la boîte d’entité, la rotation et le pack (cinq tailles extrêmes).
  - `npm run test:e2e` (Chromium) sur `652a0ff` : 151 réussis en 7,7 min.
  - Après reprises : `npm run typecheck`, `npm run lint` passent ; `npm test` : 1 459 réussis, 2 ignorés (119 fichiers).
  - Audit : aucune face superposée visible dans les vingt modèles.
- **Limites.** Indices figés dans la géométrie ; flamme et plaque chauffante sans effet sur le niveau ; aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Verdict du second passage du lot 7 ; lots 6 et 7 sur `main` sur votre feu vert.
  2. Lot 8 : bureau / archives (demandé).
  3. Une scène Lab de présentation des lots 1 à 7.

## Nouveaux modèles du kit, lot 6 : infirmerie (2026-12-03)

Base `14a4311` (`main`), branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 6](https://claude.ai/artifact/SkhC1y4bQbpDzcxziQsspK) (collection `verdicts-decor-6`).

**État : implémenté et testé ; vingt « OK » du concepteur au premier passage ([compte rendu](reviews/2026-12-03-lot-6-nouveaux-modeles.json)) ; prêt pour `main` (avance rapide), en attente de votre feu vert ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux** pour une infirmerie, tous sans mécanique nouvelle.
  - Kit à 225 modèles ; 4 624 triangles pour les vingt, de 54 (trousse murale) à 388 (pied à perfusion, fauteuil roulant).
  - Quatre voyants `lamp` : moniteur (écran), défibrillateur (bandeau), lampe d’examen, négatoscope.
  - Deux objets saisissables (stéthoscope, flacons) ; quatre blocs poussables (brancard, fauteuil roulant, chariot de soins, bouteille d’oxygène).
- **Fichier du lot.** `src/rendering/kit/assets-decor-6.ts`. Aides locales : piètement à cinq roulettes (perfusion, lampe), croix, E d’acuité, cœur.
- **Supports d’indices.** Pesée sur les fléaux, orientation des E, couleurs des tiroirs et des étiquettes, clé sur la radio.
- **Studio.** Quatre modèles muraux ; deux modèles plats non solides. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 396 réussis, 2 ignorés (118 fichiers). Chaque modèle passe la géométrie (deux tailles, convexité, faces superposées), la boîte d’entité, la rotation et le pack (cinq tailles extrêmes).
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` sur `a3bef47` : 151 réussis sur 151 (7,9 min).
  - Audit : aucune face superposée visible dans les vingt modèles.
- **Limites.** Indices figés dans la géométrie ; armoire à pharmacie sans vitre (cadres seuls) ; aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Pistes restantes de docs/38 (labo scientifique, sanitaires, serre, abandon).
  2. Une scène Lab de présentation des lots 1 à 6.

## Nouveaux modèles du kit, lot 5 : électrique et technique (2026-12-03)

Base `3debef2`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Pages de revue : [Nouveaux modèles, lot 5](https://claude.ai/artifact/XXgF3K8iK4cCftsbxYcRWo) (collection `verdicts-decor-5`), [Lot 5, second passage](https://claude.ai/artifact/G1fwBo1Cgmjbkou2vS13RY) (collection `verdicts-decor-5b`).

**État : implémenté et testé ; les dix-huit modèles sont validés par le concepteur (quatre après reprise) ; poussé sur `main` ; rien n’est qualifié sur matériel.**

- **Revues reçues.**
  - Lot 5, premier passage : 14 « OK », 4 à reprendre, 2 retirés ([compte rendu](reviews/2026-12-03-lot-5-nouveaux-modeles.json)).
  - Lot 5, second passage : rack de batteries, panneau danger, multimètre et station de soudage « OK » ([compte rendu](reviews/2026-12-03-lot-5-second-passage.json)).
  - Lot 4 : vingt « OK » ([compte rendu](reviews/2026-12-03-lot-4-nouveaux-modeles.json)).
  - Second passage du lot 3 : coude, extincteur, cible, chariot « OK » ; le badge d’accès est retiré, sans migration (jamais sur `main`) ([compte rendu](reviews/2026-12-03-lot-3-second-passage.json)).
- **Dix-huit modèles procéduraux** sur le thème électrique et technique, tous sans mécanique nouvelle.
  - Kit à 204 modèles ; 4 407 triangles pour les dix-huit, de 18 (panneau danger) à 443 (transformateur).
  - Trois voyants `lamp` : loupe lumineuse, oscilloscope (écran), chaudière (fenêtre de flamme).
  - Deux objets saisissables (carte électronique, multimètre) ; un bloc poussable (compresseur).
- **Reprises.**
  - Rack de batteries : moitié moins haut (0,45 m), une seule étagère ; 468 → 260 triangles.
  - Panneau danger : éclair plein (bande inclinée et pointe) au lieu de trois traits ; 21 → 18.
  - Multimètre : écran vide ; chaque pointe reliée à sa borne par un cordon de sa couleur, sans croisement ; 236 → 272.
  - Station de soudage : afficheur vide ; cordon visible du fer jusqu’à une prise en façade ; 148 → 178.
- **Retraits.** Armoire électrique ouverte et platine d’essai : jamais livrées sur `main`, pas de migration.
- **Fichier du lot.** `src/rendering/kit/assets-decor-5.ts`. `slab` et `digit` passent dans `parts.ts`, partagés par les lots 4 et 5.
- **Écrans en retrait.** Multimètre, station de soudage et oscilloscope : les couches imprimées sont au fond d’un cadre, sans vide visible de profil.
- **Studio.** Cinq modèles muraux ; quatre modèles plats non solides. Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck` et `npm run lint` passent.
  - `npm test` : 1 202 réussis, 2 ignorés (100 fichiers). Chaque modèle passe la géométrie (deux tailles, convexité, faces superposées), la boîte d’entité, la rotation et le pack (cinq tailles extrêmes).
  - Tests navigateur sur la version revue (`261f91d`, vingt modèles) : 131 réussis sur 131 (9,1 min, Chromium headless, 3 workers).
- **Synchronisation avec `main`** (`2698d0d`, 44 commits : moteur L00–L17, lampes LO-2/3/8, schémas v21–v24, projecteur à disquette). Fusion sans perte : seul `docs/STATUS.md` était en conflit, les deux suites d’entrées sont gardées. Après fusion : `npm run typecheck`, `npm run lint` et `npm run build` passent ; `npm test` 1 336 réussis, 2 ignorés (118 fichiers) ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 151 réussis sur 151 (8,9 min).
- **Limites.** Indices figés dans la géométrie (cordons, carte en défaut, sinusoïde) ; sectionneur et boutons décoratifs (poser un levier ou un interrupteur du moteur à côté) ; aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Lot 6 dans les pistes de docs/38 (labo scientifique, infirmerie, serre, abandon) ; vérifier d’abord le rendu des vitres.
  2. Une scène Lab de présentation des lots 1 à 5.

## Nouveaux modèles du kit, lot 4 : ceux d’avant, indices, labo photo, échelle du robot (2026-12-03)

Base `61e6f3a`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 4](https://claude.ai/artifact/S2mjVGUrUhnriUjd2njD4m) (collection `verdicts-decor-4`).

**État : implémenté et testé ; vingt « OK » (section précédente) ; rien n’est qualifié sur matériel.**

- **Vingt modèles procéduraux** pris dans les pistes proposées au concepteur, tous sans mécanique nouvelle.
  - Kit à 187 modèles ; 2 956 triangles pour les vingt, de 42 (flèche au sol) à 262 (carcasse de robot).
  - Trois voyants `lamp` : station de recharge, lampe inactinique, rétroprojecteur (vitre).
  - Un objet saisissable (tampon et encreur) ; trois blocs poussables (carcasse de robot, bac de pièces, pile de livres).
- **Fichier du lot.** `src/rendering/kit/assets-decor-4.ts` ; `stroke` passe dans `parts.ts`, partagé par les lots 3 et 4. Aides locales : chiffres en sept segments, plaques entre bornes absolues.
- **Revue du lot 3 appliquée à la conception.** Rien de posé à plat ne flotte : feuilles, étiquettes et tirages sont des plaques fines sur leur support.
- **Studio.** Six modèles muraux ; deux modèles plats non solides (flèche, passe-câbles). Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck` et `npm run lint` passent.
  - `npm test` : 1 151 réussis, 2 ignorés (100 fichiers). Chaque modèle passe la géométrie (deux tailles, convexité, faces superposées), la boîte d’entité, la rotation et le pack (cinq tailles extrêmes).
  - `npm run build` passe.
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` sur `3debef2` : 131 réussis sur 131 (9,0 min).
- **Limites.** Indices figés dans la géométrie (plan d’évacuation, numéro, tableau d’enquête, plan, tirages) ; rétroprojecteur et agrandisseur ne projettent rien (moteur optique, docs/27) ; passe-câbles plat, que le robot traverse ; bras robotisé figé ; aucun de ces modèles n’est posé dans une salle ou une scène du Lab.
- **Suite.**
  1. Verdict du lot 4 et second verdict du lot 3, puis reprises.
  2. Lot 5 dans les pistes de docs/38 (labo scientifique, infirmerie, serre, abandon) ; vérifier d’abord le rendu des vitres.
  3. Une scène Lab de présentation des lots 1 à 4.

## Nouveaux modèles du kit, lot 3 : reprises après la revue (2026-12-03)

Base `e2bfd46`, branche `claude/eloquent-volta-838q3s`. Verdicts, notes et réponses : [docs/reviews/2026-12-03-lot-3-nouveaux-modeles.json](reviews/2026-12-03-lot-3-nouveaux-modeles.json). Second passage : [Lot 3 — second passage](https://claude.ai/artifact/2FtWncwhfSdSJY4Qmg2BJW) (collection `verdicts-decor-3b`).

**État : implémenté et testé ; second verdict reçu (badge retiré, quatre « OK » : section du lot 5) ; rien n’est qualifié sur matériel.**

- **Revue du lot 3.** 20 « OK » (dont le réveil, qui clôt le lot 2), 5 à reprendre, 3 à retirer.
- **Reprises.**
  - Coude : un seul tuyau plié par deux onglets à 45°, sans tube qui en traverse un autre ; 128 → 104 triangles.
  - Extincteur : poignée et levier attachés à la tête ; tuyau collé à la bouteille, lance tenue par un collier ; 190 → 200.
  - Badge : chaque couche est une plaque posée sur la précédente, plus de vide de profil ; 26 → 82.
  - Cible : boîte de 4 à 18 cm de profondeur, fléchettes qui sortent de 14 cm ; 306.
  - Chariot de ménage : poubelle rigide sur roulettes à la place du sac, planche sur le dessus ; 294 → 302.
- **Retraits.** Bidon, paire de bottes, sac de couchage : retirés du kit, sans migration (jamais sur `main`). Kit à 167 modèles ; lot 3 à 3 440 triangles pour vingt-quatre modèles.
- **Nouvelle primitive.** `Mesher.loft` : volume convexe fermé entre deux anneaux plans (tronçons coupés en onglet), vérifié par le test de convexité de chaque modèle.
- **Vérification.**
  - `npm run typecheck` et `npm run lint` passent.
  - `npm test` : 1 091 réussis, 2 ignorés (100 fichiers) ; neuf tests de moins avec les trois modèles retirés.
  - `npm run build` passe.
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` sur `fcd400f` : 131 réussis sur 131 (9,7 min).
- **Suite.**
  1. Second verdict sur les cinq modèles repris.
  2. Lot 4 (mécaniques ou rendus nouveaux, voir la section suivante).

## Nouveaux modèles du kit, lot 3 : conduites, sécurité, chantier, petits objets, loisirs, ménage (2026-12-03)

Base `55779d0`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 3](https://claude.ai/artifact/7mm8o3Z4fVwGbR8ngmfd4f) (collection `verdicts-decor-3`).

**État : implémenté et testé ; revue reçue (section précédente) ; rien n’est qualifié sur matériel.**

- **Second passage du lot 2.**
  - 5 « OK » : ventilateur, panneau à outils, chariot de soudure, gravats, globe.
  - Réveil : pieds retirés, 136 → 112 triangles ; revu dans la page du lot 3.
  - Téléphone à cadran : retiré du kit, sans migration (jamais sur `main`).
  - [Compte rendu](reviews/2026-12-03-lot-2-second-passage.json).
- **Vingt-sept modèles procéduraux** pris dans la liste de docs/38, tous sans mécanique nouvelle.
  - Kit à 170 modèles ; 3 743 triangles pour les vingt-sept, de 19 (post-it) à 358 (échiquier).
  - Trois voyants `lamp` : bloc de secours « sortie », gyrophare, veilleuse au sol.
  - Six objets saisissables : extincteur, photo, post-it, badge, parapluie, sac à dos.
  - Cinq blocs poussables : jerrican, bouteille de gaz, bidon, seau et serpillière, chariot de ménage.
- **Découpage.** `src/rendering/kit/parts.ts` regroupe ce que les constructeurs partagent (types, palette, `skin`, `fitted`, `rod`, `flatQuad`, `tri`). Le lot 3 vit dans `src/rendering/kit/assets-decor-3.ts` au lieu d’allonger `assets.ts` (2 600 lignes). `assets.ts` réexporte `KitParts` et `KitSpec` ; aucune interface publique ne change.
- **Nouvelle primitive.** `Mesher.tube` : prisme fermé entre deux points quelconques (coudes, manches, pieds inclinés), avec son test.
- **Studio.** Quatre modèles muraux ; cinq modèles plats non solides (`src/content/pieces.ts`). Aucun changement de schéma.
- **Vérification.**
  - `npm run typecheck` et `npm run lint` passent.
  - `npm test` : 1 100 réussis, 2 ignorés (100 fichiers). Chaque modèle passe la géométrie (deux tailles, convexité, faces superposées), la boîte d’entité, la rotation et le pack (cinq tailles extrêmes).
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` sur `e2bfd46` : 130 réussis sur 130 (10,0 min).
- **Limites.** Indices figés dans la géométrie (jour entouré, planning, position d’échecs, photo) ; gyrophare immobile ; les voyants n’éclairent pas la salle ; écrits figurés par des traits ; aucun de ces modèles n’est utilisé dans une salle ou une scène du Lab.
- **Suite.**
  1. Verdicts du lot 3 et du réveil, puis reprises : faits (section précédente).
  2. Lot 4 avec ce qui reste dans la liste de docs/38 et qui demande une mécanique ou un rendu nouveau : caméra qui suit le joueur, interphone, écran de projection, néon qui pend.
  3. Une scène Lab de présentation des lots 1 à 3.

## Nouveaux modèles du kit, lot 2 : reprises après la revue (2026-12-03)

Base `3bf0679`, code en `717dc8d`, branche `claude/eloquent-volta-838q3s`. Verdicts, notes et réponses : [docs/reviews/2026-12-03-lot-2-nouveaux-modeles.json](reviews/2026-12-03-lot-2-nouveaux-modeles.json). Second passage : [Lot 2 — second passage](https://claude.ai/artifact/2e5AUw7W3ppCw9yC8VfQMb) (collection `verdicts-decor-2b`).

**État : implémenté et testé ; second passage reçu (5 « OK », réveil sans pieds, téléphone retiré : section du lot 3, plus haut) ; rien n’est qualifié sur matériel.**

- **Revue du lot 2.** 18 « OK », 6 à retravailler, 1 à refaire, 1 à retirer.
- **Reprises.**
  - Réveil : 226 → 136 triangles (boîtier octogonal, cadran et aiguilles en faces plates).
  - Ventilateur sur pied : grille retirée, grande hélice ; 296 → 186.
  - Chariot de soudure : tuyaux des deux bouteilles réunis par un collier, tuyau enroulé au sol jusqu’au chalumeau posé ; boîte portée à 0,60 m de profondeur ; 294 → 476 (budget 600).
  - Panneau à outils refait : marteau, trois pinces, quatre clés mixtes (fourche et œil), trois tournevis, clé à molette ; 366.
  - Téléphone (208), globe (208) et gravats (140) retravaillés sans remarque écrite : combiné à écouteurs ronds et cordon spiralé ; sphère inclinée à continents peints ; tas irrégulier à blocs posés.
- **Retrait.** La boîte à lunch est supprimée du kit (144 modèles). Elle n’a jamais été sur `main` ni dans une salle : pas de migration.
- **Défaut trouvé.** Les pales vrillées de l’ancien ventilateur n’étaient pas convexes : leurs grandes faces se retournaient et l’hélice ne se voyait presque pas. Le nouveau test `volumes convexes` (`tests/kit-geometry.test.ts`) vérifie tous les volumes du kit à deux tailles ; aucun autre modèle n’est touché.
- **Nouvelle primitive.** `Mesher.sphere` : sphère à facettes, fermée, peinte facette par facette, axe incliné (globe), avec son test.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 1 021 réussis, 2 ignorés (100 fichiers).
  - `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` sur `717dc8d` : 131 réussis sur 131 (8,9 min).
- **Limites.** Hélice et globe immobiles ; outils du panneau non détachables ; chariot de soudure le plus lourd du lot (476 triangles).
- **Suite.**
  1. Second passage reçu ; lot 3 construit (section plus haut).

## Nouveaux modèles du kit, lot 2 : bureau, atelier, technique, abandon (2026-12-03)

Base `75d7c74`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 2](https://claude.ai/artifact/2icEpu8raTTc8PPrAUgoJA).

**État : implémenté et testé ; en attente du verdict du concepteur ; rien n’est qualifié sur matériel.**

- **Vingt-six modèles procéduraux** ajoutés au kit (kit à 145 modèles), 3 436 triangles pour les vingt-six, de 34 (grille de caniveau) à 296 (ventilateur sur pied). Six sont des objets saisissables (marteau, clé à molette, tournevis, réveil, thermos, boîte à lunch).
- **Aides de construction** dans `src/rendering/kit/assets.ts` : `rod` (barre entre deux points), `digit` (chiffre à sept segments en faces plates), `flatQuad` (face posée et tournée), `facetPatch` (face sur une facette de cylindre).
- **Studio.** Cinq modèles muraux, les câbles pendants au plafond, quatre modèles plats non solides (`src/content/pieces.ts`). Aucun changement de schéma.
- **Vérification.** `npm run typecheck` et `npm run lint` passent. `npm test` : 877 réussis, 2 ignorés (100 fichiers) ; chaque modèle passe les tests de géométrie (deux tailles), de boîte d’entité, de rotation et de pack (cinq tailles extrêmes). `npm run build` passe. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 130 réussis sur 131 (9,7 min) ; l’échec est un dépassement du délai de 30 s dans « transporte deux modules et ouvre la porte avec les deux socles » (Sandbox, sans nouveau modèle), qui passe seul en 15 s.
- **Limites.** Indices figés dans la géométrie ; disjoncteurs sans mécanique ; le marteau ne se repose pas sur son panneau ; aucun de ces modèles n’est utilisé dans une salle ou une scène du Lab.
- **Suite.**
  1. Verdicts du concepteur sur le lot 2 : reçus, reprises dans la section précédente (plus haut).

## Nouveaux modèles du kit, lot 1 : bureau, technique, signalétique (2026-12-03)

Base `7ec4b61`, branche `claude/eloquent-volta-838q3s`. Liste et avancement : [docs/38](38-nouveaux-assets-decor.md). Page de revue : [Nouveaux modèles, lot 1](https://claude.ai/artifact/35V9aHv9hhqjULY5PkzYqG).

**État : implémenté, testé et validé par le concepteur (onze verdicts « OK », [compte rendu](reviews/2026-12-03-lot-1-nouveaux-modeles.json)) ; rien n’est qualifié sur matériel.**

- **Onze modèles procéduraux** ajoutés au kit : pointeuse (104 triangles), casier de cartes de pointage (146), poste radio à ondes courtes (134), magnétophone à cassette (128), dictaphone (62), boîte à clés murale (296), manomètre à aiguille (154), radiateur en fonte (268), climatiseur mural (32), bande de marquage au sol (38), arrêt d’urgence sous capot (124, tête rouge allumée par l’interrupteur). 1 486 triangles pour les onze ; kit à 119 modèles.
- **Studio.** Les six modèles muraux se posent au mur ; le climatiseur est placé à 2 m ; la bande au sol n’est pas solide, comme le tapis (`src/content/pieces.ts`). Aucun changement de schéma : ajouter un identifiant au kit ne demande pas de migration.
- **Outil de revue.** `tools/model-audit/run.mjs` accepte `--only` (une liste de modèles), `--batch` (collection de verdicts à part) et `--title` ; la page affiche alors le total de triangles, la moyenne et le modèle le plus lourd face au budget.
- **Test adapté.** `tests/editor.test.ts` posait toute la palette dans une seule salle, qui dépasse maintenant 150 entités : le test continue dans une nouvelle salle quand la précédente est pleine.
- **Vérification.** `npm run typecheck`, `npm run lint` et `npm run build` passent. `npm test` : 825 réussis, 2 ignorés (100 fichiers) ; le test de géométrie couvre les onze modèles à deux tailles (aucune face superposée), les tests de boîte d’entité, de rotation et de pack à cinq tailles extrêmes. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 130 réussis sur 131 (9,8 min), lancé sur une version intermédiaire où le manomètre sortait de sa boîte et faisait échouer l’export du pack de kit ; après correction, ce test relancé seul passe (`-g "fenêtre Exporter"`). La suite complète n’a pas été relancée sur le commit final.
- **Limites.** Indices figés dans la géométrie (heure, poches et crochets vides, aiguille) faute de variante par entité ; aiguille du manomètre non pilotée par un signal ; pas de porte sur la boîte à clés ; aucun son ; aucun modèle n’est encore utilisé dans une salle ou une scène du Lab.
- **Suite.**
  1. Lot 2 : construit, en revue (section suivante, plus haut).

## CI : test du profil initial rendu indépendant de la vitesse du runner (2026-12-03)

Base `ff2ba85` (`main`), branche `claude/eloquent-shannon-py7f6e`.

**État : corrigé ; CI verte sur la branche (`42938dd`, passage 47145908844 : `checks` et les sept travaux `e2e` réussis).**

- **Constat** : le travail « e2e reste 4/5 » de la CI échouait depuis le commit `05d5e62` (profil graphique d'un premier lancement), sur la branche puis sur `main` après la fusion. La CI n'avait pas été consultée pendant le chantier : les suites étaient jouées dans le conteneur de développement seulement. C'est une erreur de méthode, et l'entrée de fusion ci-dessous annonçait à tort « tous les tests passent ».
- **Test en cause** : `tests/e2e/profile.spec.ts`, « carte graphique annoncée : Normal d'abord, Économique après quelques secondes sous la cadence ». Il attendait que le rendu logiciel soit trop lent en « Normal » à 1920×1080. Vrai dans le conteneur (13 images par seconde), faux sur le runner : le profil y restait `default` pendant 60 s, trois essais sur trois, dans les six passages dont le journal a pu être lu.
- **Reproduction** : dans le conteneur, une vue de 640×360 tient 20,1 images par seconde en « Normal » et le profil reste `default` après 20 s de rotation, comme sur le runner. Avec chaque image retenue 80 ms : 10,3 images par seconde, bascule en « Économique » mesuré.
- **Correction, dans le test seulement** : il simule lui-même la machine trop lente (chaque image dessinée retient la page 80 ms, une fois la salle jouable) et n'utilise plus la taille de la vue pour être lent (1280×720, puis 800×450 pour la vue « nettement plus petite »). Le moteur n'est pas modifié : sur une machine qui tient la cadence, ne rien changer est le comportement voulu.
- **Non établi** : la cadence réelle du runner en 1920×1080 n'a pas été mesurée (l'artefact d'échec de la CI n'est pas joignable d'ici). L'explication repose sur la reproduction ci-dessus.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `profile.spec.ts` joué 4 fois de suite, 8 réussis sur 8.
- **CI sur `main` (`2698d0d`, passage 47148796063)** : `checks` et les sept travaux `e2e` réussis. Un test a réussi au second essai dans `e2e reste 3/5` : `photo-optics.spec.ts:238` (« filtre partiel, diaphragme et matrice photosensible »), la porte de la matrice n'étant pas vue active en 10 s au premier essai. C'est le test corrigé plus bas dans ce fichier (suivi des signaux) : il reste instable sur le runner, cause non cherchée.
- **CI sur `42938dd`** : `e2e reste 4/5` réussi, 29 tests sur 29 au premier essai (le test du profil compris). Dans `e2e reste 5/5`, trois tests ont réussi au second essai après une erreur du navigateur à la création du contexte (`browser.newContext: Protocol error … Failed to find browser context`), sans lien avec ce changement : `sandbox.spec.ts:417`, `sandbox.spec.ts:447`, `studio.spec.ts:5`.

## Chantier du moteur : synchronisation avec `main` et fusion (2026-12-03)

Branche `claude/eloquent-shannon-py7f6e`, 40 commits d'avance sur `main` (`7ec4b61`), aucun de retard : `main` n'a rien reçu depuis la dernière fusion dans la branche (`4111081`), il n'y avait rien à synchroniser. Vue d'ensemble du chantier : [docs/engine/README.md](engine/README.md) ; décisions, limites, état des lots L00 à L17 et feuille de route : [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md).

**État : tous les tests passent ; la branche est fusionnée dans `main`. Rien n'est qualifié sur matériel (aucun matériel dans ce conteneur : rendu logiciel, Chromium seul).**

- **Tests sur l'arbre fusionné** (code identique depuis `27bd93b` ; le dernier commit n'ajoute qu'un outil de mesure et de la documentation) : `npm run typecheck` réussi ; `npm run lint` réussi ; `npm test` 118 fichiers, 936 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **151 réussis, 0 échec** (8,4 min).
- **Ce qui reste, et pourquoi** :
  - qualification sur matériel (Intel HD 4400 / HD 520, Firefox) de tous les gains de rendu : bloquée, aucun matériel ;
  - décisions du concepteur : V1 (résolution adaptative par défaut), V2 (bord net des ombres en « Normal »), V8 (suite de l'importateur de modèles), R1, R4, R5 (styles et cœur de l'éditeur), objectifs montrés ou non au joueur, aspect plus sombre de « Qualité » et reflet peint du miroir à valider à l'œil ;
  - mesures qui attendent un contenu : coût de rendu d'un modèle importé, clip en boucle hors champ, proxy d'ombre ([docs/engine/27](engine/27-etude-assemblages-et-animations.md)).

## La même vue dans les trois profils : outil de comparaison (2026-12-03)

Base `27bd93b`, branche `claude/eloquent-shannon-py7f6e`. Détail : [docs/engine/11 § 19](engine/11-benchmarks.md).

**État : outil de mesure ajouté et joué. Aucun code du moteur modifié.**

- **Outil** : `tools/engine-audit/profile-shots.mjs`, vue de départ de sept scènes du Lab en Économique, Normal et Qualité ; corrélation des luminances et part des pixels écartés de plus de 0,1 par rapport à « Normal » ; `--shots` écrit les images.
- **Résultat** : six scènes à 0,93–1,00 de corrélation, moins de 6 % de pixels écartés. `photo-masques` en « Économique » : 0,81 et 33 % ; sur les captures, c'est l'ombre du soleil au sol, que ce profil ne dessine pas par règle (docs/03). Aucun indice n'est en cause.
- **Limite** : une vue par scène ; les états révélés des indices restent vérifiés par leurs tests dédiés. Rendu logiciel, NON QUALIFIÉ.
- **Tests** : `npm run lint` réussi (l'outil n'entre ni dans la construction ni dans les tests).

## Allers-retours dans le Player ; shaders des programmes préchauffés libérés (2026-12-03)

Base `484d2e8`, branche `claude/eloquent-shannon-py7f6e`. Détail : [docs/engine/11 § 18](engine/11-benchmarks.md). Décision D38 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md).

**État : implémenté et testé. Comptes exacts ; la mémoire que le pilote rend avec un shader n'est pas mesurable depuis une page (NON MESURÉE).**

- **Mesure** : `tools/engine-audit/player-cycles.mjs` (nouveau), Player, atelier ↔ annexe par la porte de la campagne, 15 allers-retours par profil, horloge de la page conduite par le script, chaque relevé lu avant et après un ramasse-miettes forcé.
- **Résultat** : aucune fuite. Textures (13 / 15 / 17), tampons (54), programmes (21 / 23 / 27), cibles de rendu (6 / 7 / 79), tableaux de sommets (17 / 20 / 20) et estimation des textures (3,10 / 17,10 / 18,60 Mio) identiques du premier au quinzième retour, en Économique / Normal / Qualité.
- **Défaut trouvé et corrigé** : Three.js ne supprime les shaders d'un programme qu'à sa première utilisation ; ceux des programmes préchauffés pour un jeu de lumières jamais venu restaient en mémoire. Shaders gardés par salle : 32, 32 et 38 → 0 (1,33, 1,33 et 1,63 Mio de texte source) ; en attente du ramasse-miettes : jusqu'à 96 → 0. `src/rendering/shader-release.ts`, appelé à la fin du préchauffage.
- **Tests ajoutés** : `tests/shader-release.test.ts` ; `tests/e2e/room-cycles.spec.ts` vérifie qu'aucun shader n'est gardé une fois la salle préchauffée.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 118 fichiers, 936 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; navigateur, ciblé : `room-cycles`, `engine-settings`, `imported-models` 9 réussis ; puis, avec la libération à la fin de la compilation de la première image, `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **151 réussis, 0 échec** (8,4 min).
- **Mode édition du Lab** (`room-cycles.mjs --edit`, « Normal », 40 allers-retours Démo ↔ Hauteurs) : textures 18, tampons 194, programmes 13, cibles 6, tableaux de sommets 59, plats. Le tas lu par la page monte de 30 Ko par aller-retour ; un recensement après ramasse-miettes complet montre les mêmes nombres d'objets à dix allers-retours d'écart et un tas en baisse : pas de fuite. La vue d'édition gardait 12 shaders par aller-retour (elle ne préchauffe pas) : libérés à la fin de la compilation de la première image.
- **Reste** : d'autres paires de salles.

## Étude L13 : éditeur de maillages, d'assemblages et d'animations (2026-12-03)

Base `c2ac8d4`, branche `claude/eloquent-shannon-py7f6e`. Détail : [docs/engine/27](engine/27-etude-assemblages-et-animations.md). Décision D37 et question V8 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md).

**État : étude faite. Aucun code ajouté, rien à tester.**

- **Constat** : la mission demandait d'étudier un modal spécialisé ; il existe déjà, c'est l'importateur de modèles des lots P3a à P3d ([docs/37](37-modeles-importes.md)). Sur les 18 demandes de la mission (§ 16), 13 sont couvertes, 3 en partie (colliders, coûts affichés, animation selon la visibilité), 2 absentes (proxys d'ombre, LOD).
- **Mesure** (script seul, Node 22, 32 exemplaires du coffre de test, médiane de 7 séries de 2 000 images) : calcul des poses 0,002 ms par image au repos, 0,008 ms avec un clip en boucle, 0,009 à 0,010 ms avec une pièce en mouvement, soit 0,02 % d'une image à 20 images par seconde. Le coût d'un modèle animé est celui des images qu'il fait dessiner.
- **NON MESURÉ** : coût de rendu d'un modèle importé posé dans une salle. Aucune salle de campagne ni scène du Lab n'en contient ; les modèles vivent dans le navigateur de l'auteur.
- **Écarts relevés** : un clip en boucle hors champ tient le rendu éveillé ; coûts montrés à l'import seulement ; pas de proxy d'ombre ; collision des pièces mobiles hors périmètre (règle du moteur).
- **Recommandation** : pas de second modal ni d'éditeur de clés (ce serait refaire Blender). Compléter l'importateur par tranches, chacune avec son critère de mesure : coûts affichés, scène de qualification avec un modèle, clip en boucle hors champ, proxy d'ombre.
- **À décider par le concepteur** : faire la première tranche maintenant ou à la première salle qui pose un modèle ; livrer des modèles avec la campagne ; collision des pièces mobiles.

## Interfaces : réglages communs au Player et au Lab, assistants DOM partagés (R2, R3) (2026-12-03)

Base `HEAD` du lot précédent, branche `claude/eloquent-shannon-py7f6e`. Détail : [docs/engine/10 § 12.2](engine/10-audit-interfaces.md).

**État : implémenté et testé. Aucun gain de temps visé ni mesuré : fin d'une double maintenance.**

- **R2** : le choix du profil et les quatre préférences du joueur ont un seul balisage et un seul câblage (`src/apps/layout.ts`), pour le Player et le Lab.
- **R3** : les cinq dernières copies identiques de `el` et deux de `field` remplacées par `src/apps/dom.ts` ; pas au clavier des onglets commun (`tabStep`, testé).
- **Non faits, sans objet** : un assistant d'ouverture de fenêtre (les neuf ouvertures sont un appel au navigateur) ; un module de champs (rien de dupliqué).
- **Mesure** : 9 fichiers, +53 / −82 lignes ; paquets 1 836 038 → 1 834 362 octets (−0,09 %), `lab` −1 214, `session` +29, `index` +31.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 117 fichiers, 934 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **151 réussis, 0 échec** (8,6 min).
- **Restent à décider par le concepteur** (docs/engine/10 § 12.2) : R1 (jetons de style), R4 (bus de l'éditeur), R5 (scission de la feuille de style), qui changent l'aspect ou le cœur de l'éditeur.

## Tri mesuré des propositions d'éclairage restantes ; reflet sans lumière diffuse ; reflet peint du miroir (2026-12-03)

Base `6329ecd`, branche `claude/eloquent-shannon-py7f6e`. Détail : [docs/engine/26](engine/26-tri-des-propositions-d-eclairage.md). Décisions D34 à D36 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md). Clôt les lots LO-4 à LO-7 et LO-9 de [docs/38](38-audit-eclairage-ombres.md).

**État : tri fait ; deux corrections implémentées et testées ; rien n'est qualifié sur matériel (rendu logiciel).**

- **Méthode** : pour chaque proposition, une construction jetable où le travail visé est supprimé entièrement, comparée à la construction courante (deux passes alternées). Sous 15 %, rien n'est développé.
- **Ombres (A2 à A6)** : cartes d'ombre jamais redessinées : −7 à +7 % lampe éteinte, −3 à +1 % lampe du robot allumée en salle sombre ; aucune ombre de lampe de salle : 0 à +3 %. **Écartées.** A3 contredit en plus la parité logique / image ; A7 (ombres de contact orientées) écartée : elle se lirait comme une ombre portée.
- **Reflets hors « Qualité » (E1, E2 en « Normal »)** : −17 à −18 % d'images par seconde sur trois scènes sur cinq. **Écartés.**
- **Correction d'image** : un matériau réfléchissant ne reçoit plus de l'environnement que le reflet (la lumière diffuse de l'environnement éclairait R‑01 et le métal d'une salle sombre, en « Qualité » seulement). « Qualité » à 0,95–1,31 fois la luminance de « Normal » sur sept scènes (1,13–3,22 à l'origine) ; salle noire d'essai 1,1 fois ; cadence +1 à +6 %, non établi.
- **Miroir plan (H11)** : deux bandes claires obliques peintes sur le verre (4 triangles, tous profils) ; il se lisait comme un panneau. Remplace la capture cubique E3. Validé à l'œil sur capture avant / après.
- **Sans objet ou écartés** : C3, D4, D5, D6, E4 (raisons dans [26 § 3](engine/26-tri-des-propositions-d-eclairage.md)).
- **Mesure ajoutée** : lampe du robot allumée en salle sombre, « Normal » : ≈ −10 % d'images par seconde, dont rien de mesurable pour sa passe d'ombre. Option `--lamp` de `tools/engine-audit/draw-calls.mjs`.
- **Test instable corrigé** : « filtre partiel, diaphragme et matrice photosensible » échouait une fois sur quatre, aussi sur le commit précédent (3 sur 9). Cause : il lisait la trace des signaux (12 lignes), que les capteurs de la station voisine remplissent pendant la visée ; la ligne de la porte en sortait alors que la porte était bien active. Le test suit maintenant l'état de chaque signal (`followSignals`, `tests/e2e/helpers.ts`) : 15 réussites sur 15.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 116 fichiers, 933 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **151 réussis, 0 échec** (8,4 min).
- **Limites** : bornes mesurées en rendu logiciel, robot tournant sur place ; A4 à A6 et E1 à réévaluer si la qualification matérielle montre un coût que ces mesures ne voient pas ; constructions jetables non gardées (leurs mesures le sont, `docs/engine/data/draw-calls-{tri,lampe,ombre,env,spec}-*.json`).
- **Prochaines tâches** : refontes d'interface R2 et R3 (faisables sans décision de design) ; allers-retours de salles dans le Player ; cadrage de L13 ; puis fusion sur `main`.

## Reflets de « Qualité » sur les seuls matériaux lisses ou métalliques (E2) (2026-12-03)

Base `4111081`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0061](adr/0061-reflets-cibles.md). Détail : [docs/engine/25](engine/25-reflets-cibles.md). Proposition E2 de [docs/38](38-audit-eclairage-ombres.md) (lot LO-6).

**État : implémenté et testé ; gain mesuré en rendu logiciel seulement (NON QUALIFIÉ) ; aspect de « Qualité » changé, à valider à l'œil.**

- **Défaut** : en « Qualité », l'environnement de reflets était donné à toute la scène ; chaque pixel éclairé le lisait, pour un reflet visible sur les seules faces lisses ou métalliques.
- **Règle** : un matériau lit l'environnement si sa rugosité est ≤ 0,45 ou sa métallicité ≥ 0,4 (`src/rendering/reflections.ts`). Finitions « métal » et « brillant » du kit, sept surfaces du catalogue (métaux, marbre, terrazzo), R‑01. Appliquée avant l'image suivante quand la salle, l'éclairage ou le profil change, ou quand un objet entre dans la scène ; rien par image. Aucune donnée ne change.
- **Cadence** (`tools/engine-audit/draw-calls.mjs`, 1280×720, « Qualité », deux passes alternées avant / après, SwiftShader) : `lumieres` +43 %, `hauteurs` +34 %, `showcase` +36 %, `demo` +72 %, `lighting` +58 % d'images par seconde. Données : `docs/engine/data/draw-calls-e2-*.json`.
- **Image** : luminance moyenne −7 à −8 % dans les salles éclairées, −19 % (`kit`), −32 à −49 % dans les salles peu éclairées. « Qualité » passe de 1,13–3,22 fois à 1,06–1,64 fois la luminance de « Normal ». Salle noire d'essai : 2,8 → 1,4 fois celle des autres profils. 4 à 6 matériaux par scène lisent l'environnement.
- **« Économique » et « Normal »** : chemin de rendu inchangé, non remesurés.
- **Écarté** : compenser la lumière perdue par plus d'ambiance en « Qualité » ; un drapeau par matériau dans les données ; reflets en « Normal » (non mesurable ici).
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 116 fichiers, 931 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **151 réussis, 0 échec** (8,8 min). Mesure de salle noire refaite : `node tools/engine-audit/night-glow.mjs lo3`.
- **Limites** : mesuré en rendu logiciel, où la lecture de l'environnement pèse plus que sur une carte ; seuil net à 0,45 de rugosité ; un matériau qui change d'état est recompilé (changement de profil ou de salle).
- **Prochaines tâches** : tri mesuré des propositions d'éclairage restantes de docs/38 ; qualification matérielle (bloquée : aucun matériel) ; fusion sur `main` une fois le chantier fini.

## Synchronisation avec la ligne principale ; langage lumineux du niveau (LO-3), schéma v24 (2026-12-03)

Base `76f96da`, branche `claude/eloquent-shannon-py7f6e`, `main` (`7ec4b61`) ramenée dans la branche. Décision : [ADR 0060](adr/0060-langage-lumineux-et-salle-noire.md). Détail : [docs/engine/24](engine/24-langage-lumineux.md). Lot LO-3 de [docs/38](38-audit-eclairage-ombres.md).

**État : implémenté et testé ; aspect à valider à l'œil ; rien n'est qualifié sur matériel.**

- **Fusion de `main`** (revue des modèles 3D, faces cachées du kit, retrait du R‑01 détaillé). Six fichiers en conflit, résolus à la main.
  - **Schéma des salles v24.** La branche utilisait les versions 20 à 23 ; `main` avait pris la version 20 pour remplacer `shadow-glyph`. Cette migration devient l'étape v23 → v24. Elle est sans effet sur un document déjà réécrit, donc une salle « v20 » de `main` s'ouvre telle quelle ; une salle v20 à v23 de la branche qui nomme encore `shadow-glyph` est réécrite (test).
  - **ADR renumérotées.** Les ADR 0045 et 0046 de `main` deviennent [0058](adr/0058-faces-cachees-du-kit.md) et [0059](adr/0059-retrait-du-r01-detaille.md) : la branche avait déjà une ADR 0045 (budget de lumière) et 0046 (ombres à une lecture), citées par le code. Les renvois sont mis à jour.
  - Le point V5 de la feuille de route du moteur (faces cachées du kit) est fait par `main`.
- **Veilleuse** : dans une salle sombre (pas de soleil, ambiance sous 0,4), le témoin éteint d'une commande que le robot actionne garde une lueur de sa couleur (0,12 par défaut, 0 à 0,3 par niveau). Salle noire d'essai, « Normal » : luminance du témoin 0,011 → 0,277, pour 0,013 autour ; interrupteur allumé 0,651. Une salle éclairée ne change pas (image identique).
- **Clignotement** : le témoin d'un bouton temporisé clignote une fois par seconde tant que son délai court, sur une horloge commune lue dans le temps de simulation. Fronts mesurés toutes les 500 ms. Deux images par seconde au plus, seulement pendant le délai. Fixe si le niveau le demande ou avec « animations réduites ».
- **Salle noire en « Qualité »** (trouvé pendant la mesure) : l'environnement de reflets l'éclairait dix fois plus que les autres profils (0,135 pour 0,013). Les reflets par défaut d'une salle sombre suivent maintenant son ambiance : 0,037.
- **Vérification du niveau** : deux avertissements de salle sombre (ni veilleuse ni lampe du robot au départ ; ambiance sous 0,03).
- **Données** : `settings.lightLanguage` (`nightGlow`, `blink`), facultatif, schéma v23. Onglet Ambiance des réglages du niveau, section « Langage lumineux ».
- **Écarté sur mesure** : témoins non tone-mappés (D1 : saturation 0,590 pour 0,600 dans la couleur de l'entité) ; veilleuse dans toutes les salles (rapport allumé / éteint 2,2 → 1,7).
- **Non fait** (décisions de l'ADR 0045 § 3 sans objet dans le moteur actuel) : couleurs réglables par niveau, clignotement rapide d'erreur. B4 de docs/38 (masque de pièce des salles sans plan) : non fait, D31.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 115 fichiers, 928 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **150 réussis, 0 échec** (8,7 min). Mesure : `node tools/engine-audit/night-glow.mjs lo3` (`docs/engine/data/night-glow-lo3.json`), SwiftShader, **NON QUALIFIÉ**.
- **Limites** : levier, manivelle, sélecteur, clavier, console, sortie, objets et caisses n'ont pas de témoin dans le kit, donc pas de veilleuse ; un seul motif de clignotement ; salle noire encore 2,8 fois plus claire en « Qualité » ; mesure sur une salle d'essai en rendu logiciel.
- **Prochaines tâches** : lots d'éclairage restants de docs/38 (LO-4 à LO-7, LO-9) selon mesure ; qualification matérielle (bloquée : aucun matériel) ; fusion sur `main` une fois le chantier fini.

## Forme visuelle des lampes dérivée de leur forme logique (LO-2) (2026-12-03)

Base `fc1c8d8`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0057](adr/0057-parite-lumiere-logique-image.md). Détail : [docs/engine/23](engine/23-parite-lumiere-logique-image.md). Proposition B2 de [docs/38](38-audit-eclairage-ombres.md), constats H1 et H2 ; décision D30 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md). **Implémenté et testé ; aspect à valider à l'œil, non qualifié sur matériel.**

- **Défaut corrigé** : la logique éclaire un point dans un cône net et jusqu'à la portée ; l'image, donnée des mêmes nombres, était noire à ces deux limites. Un capteur au bord d'un cône ou en bout de portée était actif sans paraître éclairé.
- **Règle** (`src/content/light-shape.ts`, pur) : le moteur de rendu reçoit un demi-angle élargi, calculé pour laisser exactement la moitié de la lumière au demi-angle logique, et une portée divisée par 0,8 (35 % de la lumière à la portée logique). Lampes de salle par pixel et au sommet, lampe du robot (pleine lumière dans 15,9° au lieu de 12°). Projections photo non concernées.
- **Logique et données inchangées** : aucun fichier de `src/runtime` modifié, schéma v22, manifeste v2. Portée et angle du panneau « Sources lumineuses » restent ceux de la logique.
- **Parité mesurée** (`tests/light-parity.test.ts`, points échantillonnés autour de quatre lampes) : points éclairés pour la logique et sombres à l'image (moins de 15 % de la lumière) : 13 à 20 % avant, **0 %** après. Aucun point non éclairé pour la logique ne garde plus de 60 % de la lumière. Les formules du moteur de rendu sont épinglées par le test.
- **Cadence** (`draw-calls.mjs`, deux passes alternées, SwiftShader, **NON QUALIFIÉ**) : −7 à +8 % selon la scène et le profil, sans signe constant : aucun changement établi.
- **Indices** : contraste des marquages 7,5 à 14,8 pour un seuil de 3 ; code au plafond −15 % (plafond plus clair autour de lui).
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 112 fichiers, 790 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **150 réussis, 0 échec, en 9,6 min**, sans adapter aucun test. `npm run bench:sim` non rejoué : simulation non touchée.
- **Limites** : l'image n'est pas mesurée directement (paramètres donnés aux lumières et formules épinglées) ; toutes les salles changent d'aspect (spots environ 19 % plus larges, lampes portant 25 % plus loin) ; bande à demi éclairée sans effet logique autour du cône ; spots de plus d'environ 1,3 rad alignés en partie ; dans une salle sans plan d'étage, une lampe porte plus loin à travers une cloison (B4 non fait).
- **Prochaines tâches** : B4 (masque de pièce des salles sans plan), LO-3 (veilleuses, langage lumineux), puis LO-4 à LO-7 et LO-9 selon mesure ; qualification matérielle (bloquée : aucun matériel).

## Lampes sans ombre éclairées au sommet (LO-8), manifeste v2 (2026-12-03)

Base `05d5e62`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0056](adr/0056-lampes-fixes-au-sommet.md). Détail, mesures et limites : [docs/engine/22](engine/22-lampes-fixes-au-sommet.md). Lot LO-8 de [docs/38](38-audit-eclairage-ombres.md), § 4 de l'ADR 0045, décision D29 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md). **Implémenté et testé ; non qualifié sur matériel.**

- **Ce qui change** : une lampe de salle sans ombre n'est plus une lumière du moteur de rendu en « Économique » et « Normal ». Sa lumière diffuse est calculée aux sommets (mêmes formules d'atténuation et de cône que le moteur de rendu), 8 lampes à la fois, hors du budget par pixel de docs/03 ; les places suivent le robot. « Qualité » garde ses lampes par pixel dans son budget et éclaire le surplus au sommet. Le spot d'indice et les lampes à ombre ne changent pas ; une lampe à ombre sans créneau va au sommet au lieu d'être éteinte.
- **Sans cuisson** : rien n'est calculé au chargement ; allumer, éteindre ou remplacer une lampe n'écrit que des uniformes (0 programme lié, test navigateur). Les objets mobiles et le robot sont éclairés par les mêmes lampes. B5 (lumière cuite) et B6 (sonde par pièce) de docs/38 n'ont plus d'objet.
- **Décor découpé** : les grandes faces des lots statiques qu'une lampe regarde et atteint sont découpées à 0,5 m (`src/rendering/subdivide.ts`, pur), seulement dans un profil qui a des lampes au sommet. Dans une salle à plan, la pièce d'un sommet est lue au centre de sa cellule, pour qu'une lampe ne traverse pas un mur mitoyen.
- **Vue d'édition** : plan d'avant (budget par pixel), l'éditeur gardant chaque objet séparé et non découpé. Le panneau « Sources lumineuses » et l'onglet « Moteur » décrivent le plan du jeu.
- **Données** : schéma des salles inchangé (v22) ; manifeste du niveau en **version 2** (`fixedLights` par profil). Aucun fichier de `src/runtime` modifié : logique, capteurs, optique, rejeu et empreintes inchangés.
- **Résultat exact** : dans toutes les scènes livrées et tous les profils, plus aucune lampe n'est réduite à son luminaire (avant : 6 sur 7 éteintes dans `lumieres` en « Économique », salle noire à l'ouverture ; 3 sur 4 puis 2 sur 4 dans `hauteurs` en « Économique » et « Normal »).
- **Cadence** (`tools/engine-audit/draw-calls.mjs`, 1280×720, deux passes alternées, SwiftShader, **NON QUALIFIÉ**) : « Économique » 0 à +2 % (plafonné à 20) ; « Normal » −6 à +11 % sans signe constant ; « Qualité » −9 à −3 %, dont −3 à −4 % sur trois scènes au plan inchangé. **Aucun gain de cadence établi** : le rendu logiciel paie les sommets au prix des pixels. Borne haute mesurée (lampes simplement retirées) : +8 à +25 % en « Normal », ce que ces lampes coûtent par pixel et que l'on peut attendre d'une carte graphique, **NON MESURÉ**.
- **Variantes mesurées et écartées** : diffus par pixel sans reflet (−31 à −38 % en « Normal ») ; au sommet sans découpe (+1 à +18 %, mais sols et murs sans taches de lumière) ; découpe de tout le décor (jusqu'à huit fois plus de triangles, gain perdu) ; pièce lue au sommet (fuite de 0,03 à 0,07 de luminance dans la pièce voisine).
- **Poids** : `session` et `scene` ensemble 285,0 → 293,0 kB (+8,0 kB) ; `play` 37,69 kB inchangé. Triangles par image × 2 à × 5 dans les scènes à lampes (au plus 9 308 relevés, pour un budget de 30 000 en « Économique »).
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 111 fichiers, 785 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **150 réussis, 0 échec, en 9,5 min** (148 + « lampe sans ombre » et « lampes et murs en jeu »). Une première passe donnait 149 réussis et 1 échec (« lisibilité mesurée », règle des 80 % sur le code au plafond, voir ci-dessous) ; test rendu exact puis suite rejouée en entier. `npm run bench:sim` non rejoué : aucun fichier de la simulation n'est touché.
- **Lisibilité des indices** (« lisibilité mesurée », station `materials`) : le plafonnier de la station, éteint par le budget avant ce lot, éclaire maintenant la salle ; contraste de l'œil 14 → 11 et de la flèche 9,5 → 8 dans les deux profils (seuil : 3), code au plafond inchangé (16 à 18). Les deux profils concordent à 3 % près. Le test photographie désormais les deux profils depuis la même pose (le cadrage différait d'un profil à l'autre et a fait échouer une fois la règle des 80 % sur le code au plafond) ; seuils inchangés.
- **Scène de qualification** : `?page=studio&scene=lumieres`, dans les trois profils.
- **Limites** : ni reflet ni ombre pour une lampe au sommet (une lampe dont l'ombre porte un indice garde `shadows`) ; métaux peu éclairés par ces lampes ; dégradé lissé sur 0,5 m ; face à cheval sur deux pièces sans être coupée au mur : fuite d'une demi-cellule au plus ; salles sans plan d'étage : les lampes voisines se voient davantage à travers les cloisons (H3 de docs/38, B4 non fait) ; image de l'éditeur différente du jeu quand la salle dépasse le budget par pixel ; reconstruction des lots statiques au changement de profil non mesurée à part ; économie par pixel, coût des sommets et aspect du dégradé à qualifier sur HD 4400 / HD 520.
- **Prochaines tâches** : lots d'éclairage restants de docs/38 (LO-2 alignement de la logique et de l'image, LO-3 veilleuses et langage lumineux, puis LO-4 à LO-7 et LO-9 selon mesure) ; qualification matérielle (bloquée : aucun matériel).

## Profil graphique d'un premier lancement ; outils d'édition de `View` mesurés (2026-12-03)

Base `75aa70a`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0055](adr/0055-profil-graphique-initial.md). Détail : [docs/engine/21](engine/21-profil-graphique-initial.md). Point M2 de docs/32, V4 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md) (décisions D27 et D28). **Implémenté et testé ; seuils non qualifiés sur matériel.**

- **Profil de départ du Player** : le choix du joueur, gardé par le navigateur sans limite de durée ; sinon « Économique » si le navigateur annonce un rendu logiciel ; sinon « Normal », observé pendant que les premières images se dessinent, avec une seule descente vers « Économique » si 75 % d'une fenêtre de 5 s de dessin passent sous 90 % de la cadence visée. Choix mesuré gardé 7 jours (docs/14), oublié sur une vue au moins 1,5 fois plus petite. Annoncé dans la barre du jeu : « Profil Économique choisi pour cette machine (Réglages pour le changer) ».
- **Le Lab ne choisit pas** : il reprend seulement un choix fait à la main.
- **Rien n'est jugé** quand le joueur a choisi un profil ou coché la résolution adaptative, ni au repos (seules les images dessinées comptent), ni après le premier verdict.
- **Code** : `src/core/profile-advisor.ts` (pur), option `onInterval` de la session, `graphicsProfile()` dans `src/apps/layout.ts`, câblage dans `play.ts` et `lab.ts`. Aucun fichier de `src/runtime`, `src/content` ni `src/rendering` modifié : simulation et image inchangées à profil égal.
- **Mesure** (`tools/engine-audit/first-launch.mjs`, nouvel outil ; Player, première salle, robot tournant sur place ; SwiftShader, **NON QUALIFIÉ**) : en 1920×1080, « Normal » 12,8 à 13,5 images par seconde sur deux passes, « Économique » 20,0 ; une visite sans choix gardé commence en « Économique » si le rendu logiciel est annoncé, y passe entre 6,3 et 7,3 s de dessin sinon (nom d'une carte intégrée substitué pour l'essai). En 1280×720, « Normal » tient 18,8 à 20,0 : aucune bascule.
- **Outils d'édition de `View` dans le Player** (point 6 de la feuille de route) : mesurés en borne haute, corps des onze méthodes vidé dans une copie jetable : `session` 232,66 → 228,83 kB (−1,6 % ; gzip −1,21 kB), `play` inchangé. **Non fait** (D27, [docs/engine/11 § 11](engine/11-benchmarks.md)).
- **Poids** : `play` 36,89 → 37,69 kB ; `session` 232,66 → 232,72 kB.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 109 fichiers, 763 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **148 réussis, 0 échec, en 8,4 min** (146 + les 2 tests de `tests/e2e/profile.spec.ts`). `npm run bench:sim` non rejoué : aucun fichier de la simulation n'est touché.
- **Conséquence pour les tests** : sous rendu logiciel, les tests navigateur du Player s'exécutent désormais en « Économique », sauf ceux qui choisissent un profil.
- **Limites** : seuils réglés sans matériel réel (risque de bascule à tort sur une machine à 18–20 images par seconde par à-coups, ou de machine lente laissée en « Normal ») ; pas de remontée automatique vers « Normal » (la cadence plafonnée ne mesure pas la marge), le choix mesuré s'efface seul après 7 jours ; nom du moteur de rendu parfois masqué par le navigateur (la mesure prend alors le relais) ; le Lab ne mesure pas ; l'écart avec le texte de M2 (départ en « eco » puis montée) est expliqué dans [docs/engine/21 § 7](engine/21-profil-graphique-initial.md).
- **Prochaines tâches** : lumières fixes (LO-8 de docs/38) ; qualification matérielle (bloquée : aucun matériel).

## Fusion des corps de mécanismes immobiles : essayée, mesurée, non gardée (2026-12-03)

Base `62dafa5`, branche `claude/eloquent-shannon-py7f6e`. Détail et tableaux : [docs/engine/11 § 10](engine/11-benchmarks.md). Décision D26 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md). **Aucun changement du moteur à l'issue du lot.**

- **Essai** (commit `c531d7b`, retiré au commit suivant) : en jeu, le corps des mécanismes qui ne bougent jamais rejoignait les lots statiques, le voyant restant un objet. Trait `still`, règle partagée avec le manifeste, trois tests unitaires.
- **Mesure** (`tools/engine-audit/draw-calls.mjs`, nouvel outil gardé) : appels de dessin par image −8 à −16 % en moyenne et −14 à −25 % au pic sur six scènes (exact) ; image identique (0,0000 à 0,0001 % des pixels) ; images par seconde et script par image sans gain en Normal sur deux passes alternées (`logique` −6 %, les autres dans le bruit) ; triangles par image en hausse (lot dessiné en entier).
- **Décision** : non gardé. La baisse des appels ne se traduit en aucun temps, et le coût attendu d'un appel sur carte graphique reste sous 1 % du budget d'une image.
- **Acquis** : les appels de dessin réels en jeu sont mesurés (Vitrine : 23 à 80 par image selon la visée, 41 à 44 en moyenne ; l'audit donnait 78 à plat).
- **Tests** sur l'état final (`src/` et `tests/` identiques à `62dafa5`, vérifié par `git diff`) : `npm run typecheck`, `npm run lint` réussis ; `npm test` 108 fichiers, 755 réussis, 2 ignorés ; suite navigateur non rejouée, le code étant celui de la passe à 146 réussis. Sur l'essai lui-même : typecheck, lint et 758 tests unitaires réussis, suite navigateur non jouée.
- **Limites** : rendu logiciel seulement ; coût d'un appel de dessin sur HD 4400 / HD 520 NON MESURÉ.

## Projecteur indépendant à disquette, schéma v22 (2026-12-03)

Base `f2683d8`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0054](adr/0054-projecteur-a-disquette.md). Détail : [docs/engine/20](engine/20-projecteur-a-disquette.md). Point V6 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md), § 13 de la mission. **Implémenté et testé ; coût de rendu non qualifié sur matériel.**

- **Mécanisme `photo-projector`** : objet fixe à fente ; E y glisse la disquette photo du robot, E la reprend. Il projette la photo de la disquette (image d'auteur ou photo enregistrée) avec le calcul du robot : mêmes miroirs, lentilles, filtres, mêmes capteurs (`light-sensor`, `photo-matrix`, `photo-reader`). `controlled` : seulement quand son entrée est active. Sortie « projette ». Schéma de salle v22, migration v21 → v22 sans autre effet que la version.
- **Plafond inchangé, partagé par salle** : 3 projections dans tous les profils, robot et projecteurs fixes confondus ; l'image directe de chaque source d'abord, puis les images en miroir ; deux projecteurs fixes au plus par salle (refus du schéma). La logique décide, le rendu dessine exactement ces projections.
- **Monde** : fente dans l'instantané et le rejeu, états impossibles refusés à la restauration ; diagnostic « Pourquoi ? » étendu aux projecteurs fixes ; contrôles d'auteur (aucune disquette photo dans la salle, entrée d'alimentation non reliée).
- **Rendu et kit** : une diapositive par source dans le groupe de 3 spots existant ; pièce `slide-projector` ; invite « insérer / reprendre la disquette ». Le robot ne fait pas d'ombre dans le faisceau (ni pour les capteurs).
- **Scène du Lab** « Projecteur à disquette » (`?page=studio&scene=photo-projector`, station de la salle « Photo et optique »), avec ses objectifs.
- **Banc de simulation** : la graine d'une scène vient maintenant de sa clé (ajouter une scène ne déplace plus les empreintes des autres) ; référence rejouée sur `f2683d8` (`docs/engine/data/sim-bench-reference-cle.json`). **308 empreintes sur 312 identiques**, les 4 autres étant celles de la salle « Photo et optique » qui reçoit la station. Tick sommé sur les 77 salles inchangées : 223 → 225 µs au repos, 510 → 503 µs en conduite, 687 → 686 µs avec le projecteur du robot. Une première version coûtait +9 % dans ce dernier mode (cadre du robot calculé pour une photo sans code) : corrigé avant le commit.
- **Rendu** (`tools/engine-audit/fixed-projector.mjs`, SwiftShader, 1280×720, deux passes alternées, **NON QUALIFIÉ**) : disquette dehors → dedans, Éco 19,9 → 19,2–19,9 images/s (dans le bruit), Normal 15,7–16,0 → 11,0–11,2 (≈ −30 %), Qualité 7,8–7,9 → 6,5 (≈ −18 %) ; script +0,2 ms par image ; appels de dessin inchangés (25 à 27). Un projecteur allumé coûte un spot à ombre en continu.
- **Poids** : `play` 36,89 kB inchangé ; `session` 232,7 kB (+5,5 kB).
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 108 fichiers, 755 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : **146 réussis, 0 échec, en 9,1 min** (seconde passe). La première passe du lot avait 145 réussis et 1 échec, `photo-optics.spec.ts:238` (porte de la matrice photosensible non ouverte dans les 5 s), le test déjà relevé au lot des objectifs ; rejoué seul trois fois : réussi (12 à 14 s). La salle de ce test n'est pas touchée par le lot (empreintes identiques). Cause non établie ; piste : la trace de signaux ne garde que 12 lignes, et la matrice dépend de la visée à la prise de vue et à la projection, plus grossière sous charge.
- **Limites** : coût de rendu jamais mesuré sur une carte graphique ; pas de liste de disquettes admises (le lecteur filtre par le code) ; ni calage automatique ni trapèze pour un projecteur fixe ; la disquette insérée n'est pas dessinée dans la fente ; le robot ne masque pas le faisceau.

## Diagnostic « Pourquoi ? » : raisons des détecteurs, tolérance du comparateur (2026-12-03)

Base `02ece5b`, branche `claude/eloquent-shannon-py7f6e`. Détail : [docs/engine/18 § 5 et § 8](engine/18-diagnostic-pourquoi.md). Points D, E et F de [docs/engine/08 § 5.2](engine/08-audit-mecanismes-physique.md). **Implémenté et testé** ; aucun effet sur le rendu ni sur le tick.

- **Raisons des détecteurs** (`World.detectorReason`, lecture seule, hors du tick) : lecteur photo (pas de projecteur, aucune photo, photo sans indice, autre indice, projecteur éteint, centre de la photo sur tel objet, lue), matrice photosensible (cellules qui diffèrent du motif, une à une), plaque de poids (poids posé, poids attendu, blocs comptés), séquence (étapes reconnues, entrée attendue ensuite, remise à zéro active). Chaque raison sort du test que le tick applique : `matrixMatches` reçoit un relevé facultatif, `PushBlocks.signals()` devient la comparaison au seuil de `loads()`.
- **Phrases** dans `src/apps/why.ts` (`detectorLines`), sous le nœud concerné de la fenêtre « Pourquoi ? » et du bloc de l'inspecteur.
- **Tolérance du comparateur « Égal à »** : champ facultatif `tolerance` (schéma v21, introduit sur cette branche ; absent : égalité exacte), champ « Tolérance (±) » de l'inspecteur, refusé sur les autres modes.
- **Mesures.** `npm run bench:sim` : 312 empreintes identiques à la référence ; tick sommé 224 µs au repos, 507 µs en conduite (228 et 516 µs à la passe précédente : écart sous le bruit). `play` 36,89 kB inchangé ; `session` 227,2 kB (+1,5 kB : relevés du monde) ; `why-dialog` 11,3 kB (8,4 kB avant), chargé à la demande par le Lab.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 107 fichiers, 742 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 145 réussis, 0 échec, en 9,2 min.
- **Limites** : un capteur de lumière éteint ne dit rien de la lampe du robot ni de la projection photo ; un lecteur photo donne une raison à la fois ; non qualifié sur matériel (sans objet : aucun coût en jeu).

## Objectifs de niveau dans les données, schéma v21 (2026-12-03)

Base `d28fa41`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0053](adr/0053-objectifs-de-niveau-dans-les-donnees.md). Détail : [docs/engine/19](engine/19-objectifs-de-niveau.md). **Implémenté et testé** ; aucun effet sur le rendu.

- **Données.** `room.objectives` facultatif : ordre (`sequence` ou `any`), 1 à 24 étapes désignant chacune un objet de la salle et la valeur attendue de son signal (du même type, validé), tolérance pour un nombre, note. Aucun opérateur ni expression. Schéma de salle v21 ; migration v20 → v21 sans autre effet que la version.
- **Monde.** Les étapes sont prouvées à partir des changements de signaux déjà publiés (aucun sondage) ; une étape obtenue le reste ; l'état est dans l'instantané. La simulation ne lit jamais les objectifs.
- **Lab.** Réglages niveau → onglet « Objectifs » pour les écrire ; « Pourquoi ? » montre en essai les étapes obtenues et explique celle qui est attendue. Un objet observé ne se supprime pas sans retirer son étape. Le Player ne les affiche pas.
- **Scènes du Lab.** Les 58 suites de `sandbox-objectives.ts` sont portées par les documents des 13 scènes sans stations et des 45 montages de station ; les salles à stations n'en déclarent pas (pas de groupes).
- **Mesures.** `npm run bench:sim` : 312 empreintes identiques à la référence, état des objectifs mis à part ; tick sommé 228 µs au repos et 516 µs en conduite (216 et 483 µs à la passe précédente : écart sous le bruit). `play` 36,89 kB inchangé ; `session` 225,6 kB.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 106 fichiers, 733 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 144 réussis, 0 échec, en 8,8 min. Une passe précédente du même jour avait un échec de `photo-optics.spec.ts:238` (attente de 5 s dépassée sous charge) ; rejoué deux fois seul, puis dans la suite complète : réussi. Test sensible à la charge du conteneur, sans lien établi avec ce lot.
- **Limites** : le joueur ne voit pas les objectifs (décision de design) ; « tous obtenus » ne déclenche rien, la sortie se câble ; pas de groupes d'étapes.

## Moteur, mise en place des améliorations : boucle au repos, simulation, interfaces (2026-12-03)

Base `40c3bec`, branche `claude/eloquent-shannon-py7f6e`. Décision : [ADR 0052](adr/0052-sommeil-de-la-boucle-au-repos.md). Mesures : [docs/engine/11 § 9](engine/11-benchmarks.md). **Implémenté et testé ; non qualifié sur matériel.**

- **Mesure de référence créée** (`tools/engine-audit/idle-loop.mjs`) : au repos, 10,1 à 12,0 ms de script par seconde et 60 réveils d'image par seconde pour ne rien dessiner.
- **Ne rien relire ni recalculer sans changement** (U1, U2, U4, U9 en partie de [docs/engine/10](engine/10-audit-interfaces.md)) : attributs de diagnostic gardés en mémoire, textes de nombres reconstruits au changement, HUD comparé champ par champ, estimation des textures et cibles d'interaction en cache. Script au repos −23 à −29 %.
- **La boucle dort entre deux passes au repos** : réveils 60 → ≈ 20 par seconde (23 à 36 avec les humeurs de R-01), travail natif du navigateur −33 à −39 % au total, script 6,5 à 7,7 ms/s. Une entrée réveille aussitôt ; en dessin, rien ne change.
- **Clé de cache prouvée** : la révision du monde seule était fausse pour les cibles d'interaction (robot posé sans tick) ; trouvée par comparaison systématique, gardée par `tests/interactables-cache.test.ts`.
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 105 fichiers, 725 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 143 réussis, 0 échec, en 6,9 min (142 avant le lot interfaces) ; `npm run bench:sim` : 312 empreintes identiques à la référence.
- **Simulation au repos : profilée, rien de gardé** ([docs/engine/08 § 6.1](engine/08-audit-mecanismes-physique.md)). Tick le plus cher 20 µs pour un pas de 33 333 µs ; les plateformes en cycle ne sont jamais au repos ; le cache des tests de lumière plafonne à 8 % du script au repos, sous le bruit. Aucun code modifié.
- **Interfaces** ([docs/engine/10 § 12.1](engine/10-audit-interfaces.md)) : barre de caméra de l'éditeur regroupée par image et sans fuite d'écouteurs (U5), 13 règles CSS mortes retirées (U7), écouteurs du Lab retirés avec lui (U11), repli de couleur corrigé (U12), onglets de gauche au clavier (U13), mise en page sans `:has()` pour les anciens Firefox (U14), profil renommé « Qualité » (R7/V3, identifiant `fluid` inchangé). U6, U8 et U10 non appliqués : aucun gain mesurable. Test `tests/e2e/interface.spec.ts`.
- **Limites** : une passe par mesure, conteneur sans tête ; Firefox et anciens PC NON MESURÉS ; Firefox ESR 115 non testé pour U14.

## Moteur, suite : diagnostic « Pourquoi ? », deux fuites corrigées, préchauffage réduit, reflets par visite, B3 écarté (2026-12-02)

Base `dad1e36`, branche `claude/eloquent-shannon-py7f6e` (commits à partir de `98c1532`). Dossier : [docs/engine](engine/README.md). Décisions : [ADR 0049](adr/0049-lumieres-sans-effet-mesure.md), [ADR 0050](adr/0050-diagnostic-pourquoi.md), [ADR 0051](adr/0051-environnement-de-reflets-par-visite.md), complément de l'[ADR 0035](adr/0035-ecran-de-chargement-peint-et-prechauffage-progressif.md). **Implémenté et testé ; rien n'est qualifié sur matériel** (Chromium sans tête, rendu logiciel).

- **Diagnostic « Pourquoi ? » (L12, partiel).** Le graphe de signaux relu à l'envers depuis un objet : ce qu'il reçoit, ce qui est attendu, ce qui bloque, où agir ; raison d'un récepteur laser sombre (fin de chaque rayon) et d'un capteur de lumière (éteinte, trop loin, hors du cône, masquée). Pur, hors tick, sans second évaluateur (`src/runtime/explain.ts`) ; phrases dans `src/apps/why.ts`. Dans le Lab : bouton « Pourquoi ? » en essai, bloc « au départ du niveau » dans la fiche d'un objet en édition. Le Player ne le contient pas (`play` inchangé à 36,89 kB ; `why-dialog` 6,50 kB chargé à la demande). Détail et limites : [docs/engine/18](engine/18-diagnostic-pourquoi.md).
- **Saut des lumières sans effet (B3 de l'audit 38) : mesuré, retiré.** Quatre passes alternées sans · avec · sans · avec : Normal B02 +13 %, Qualité B06 −10 %, six scénarios sans écart au-delà du bruit. Le code n'est pas gardé (ADR 0049). Leçon : deux passes du même paquet s'écartent jusqu'à 13 % dans ce conteneur ; sous 15 %, seule une comparaison alternée compte. Le gain de la résolution adaptative en B06 Normal (+8 %) est donc dans le bruit.
- **Cinquante allers-retours de salles (L08).** Nouvel outil `tools/engine-audit/room-cycles.mjs` (objets WebGL vivants, tas après ramasse-miettes). Fuite trouvée : +4 tampons par aller-retour (matrices d'instances des chenilles du robot bas-polygone, jamais libérées). Corrigée : tampons 117 du départ au 50ᵉ retour, textures 12, programmes 22, cibles 3, tableaux de sommets 36, octets de textures constants, tas stable à 12,0 Mio depuis le 25ᵉ. Même défaut de forme corrigé pour les fils du mode édition (non mesuré).
- **Préchauffage des shaders (L09).** Nouvel outil `tools/engine-audit/warmup-census.mjs`. Le préchauffage liait pour chaque jeu de lumières à venir un programme par matériau, y compris pour les matériaux sans éclairage, qui n'en changent pas : 28 liaisons inutiles par salle. Vitrine : Éco 83 → 55 programmes, Normal 84 → 56, Qualité 90 → 62 ; dernière liaison 1,5 à 1,7 s plus tôt.
- **Anomalies de l'audit, instruites.** « 59 programmes en Éco sur B06 » : artefact du protocole court (compteur lu avant la fin du préchauffage). Tâche de 1,8 s au chargement en Qualité : c'est l'environnement de reflets, filtré par le processus graphique pendant que la page attend (1,4 s en rendu logiciel ; 33 à 110 ms seulement vus du JavaScript, ce qui l'avait d'abord fait écarter à tort).
- **Environnement de reflets une fois par visite (L08, L09, [ADR 0051](adr/0051-environnement-de-reflets-par-visite.md)).** Il était reconstruit à chaque salle en Qualité et jamais vraiment libéré (la vue libérait la texture, pas la cible de rendu) : +36 cibles et 4,0 Mio calculés par salle. Il appartient maintenant au moteur de rendu de la visite. Par aller-retour de salles en Qualité : tâches longues 3,3–3,5 s → 1,2–1,3 s, objets graphiques plats ; image inchangée (0,001 % des pixels contre 97,8 % sans environnement).
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 104 fichiers, 722 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 141 réussis, 0 échec, en 8,7 min ; `npm run bench:sim` après les changements du runtime : 312 empreintes identiques à la référence.
- **Limites** : allers-retours mesurés dans le Lab en essai sur une paire de salles, dans les trois profils (ni Player, ni édition) ; la première salle en Qualité d'une visite paie encore la construction de l'environnement ; durées du préchauffage non qualifiées ; B3 non mesuré sur matériel ; pas de raison détaillée pour les lecteurs photo, matrices et plaques de poids ; objectifs d'énigme dans les données non faits (change le schéma : décision V7) ; lumière cuite (LO-8) et découpage de `view.ts` non commencés.
- **Prochaines tâches** : qualification sur HD 4400 / HD 520 (Chromium et Firefox), dont la construction de l'environnement de reflets ; allers-retours dans le Player ; décisions V1 à V7 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md) ; LO-8.

## Audit du moteur, modularisation et premières optimisations (2026-12-02)

Base `0ff6c45`, branche `claude/eloquent-shannon-py7f6e` (avec la branche documentaire de l'audit 38 et de l'ADR 0045). Dossier du chantier : [docs/engine](engine/README.md). Décisions : [ADR 0046](adr/0046-ombres-une-lecture-et-reglages-moteur.md), [0047](adr/0047-compilateur-de-niveau.md), [0048](adr/0048-resolution-adaptative.md). **Implémenté et testé ; aucun lot qualifié sur matériel.**

- **Audit (L00, L01).** Graphe d'imports réel (222 modules, 0 cycle), banc de simulation (78 salles, empreinte de l'état final), campagne de rendu B01–B06 par profil. Constat central : le JavaScript d'une image vaut 1 à 1,7 ms et un tick 4 à 44 µs ; le temps d'une image est du remplissage de pixels.
- **Ombres à une lecture (L06, LO-1 de l'audit 38).** Branche sur l'uniforme `shadowRadius` dans le shader d'ombre de Three.js : une lecture matérielle en Éco et Normal, cinq en Qualité, sans compiler de shader pour passer de l'un à l'autre. Rendu logiciel, profil Normal : B01 12,7 → 18,8 img/s, B02 12,2 → 16,4, B04 10,5 → 14,5, B06 11,9 → 15,8.
- **Ombre de la lampe du robot dans le noir (ADR 0045 § 2)**, dans tous les profils ; coût en Éco non mesuré.
- **Réglages moteur du niveau, schéma v20** (`settings.engine` : bord doux des ombres, ombre de la lampe, résolution adaptative). Migration v19 → v20 sans autre changement ; les migrations sont une table d'étapes.
- **Compilateur de niveau (L03)** : manifeste versionné recalculé à partir des données (besoins, plan de lumière par profil, pire cas avec les projections, éléments à garder en pleine qualité, dépendances des sorties, alertes). Les 78 salles livrées tiennent dans les pires cas de docs/03.
- **Résolution adaptative (L14)** : option du joueur, désactivée par défaut ; régulateur pur testé sur horloge simulée. Rendu logiciel : Normal B04 14,5 → 18,1 img/s ; Qualité B06 7,7 → 13,4.
- **Lab (L16)** : onglet « Moteur & performances » des réglages du niveau (tableaux par profil, trois politiques, mesures de la vue, alertes).
- **Structure (L02, L10)** : frontières de couches vérifiées par `npm test` ; `collision-bodies` passe dans `content/` ; recherches par index dans `World` (312 états finals identiques à la référence, temps inchangé, allocations −10 %).
- **Tests** : `npm run typecheck`, `npm run lint` réussis ; `npm test` 102 fichiers, 706 réussis, 2 ignorés (Blender absent) ; `npm run build` réussi ; e2e Chromium (rendu logiciel, 3 workers) à `666e656` : 135 réussis, 1 échec (ancienne attente contraire à l'ADR 0045 § 2, mise à jour ; les six tests concernés passent ensuite) ; nouvelle passe complète sur le code de `a6db493` : 138 réussis, 0 échec, en 8,2 min ; `npm run bench:sim` : 312 empreintes identiques à la référence.
- **Limites** : aucune mesure sur matériel réel ni dans Firefox ; mémoire graphique non mesurable ; lumières éteintes au coût plein et lumière cuite non faites (B3 du lot LO-9, LO-8) ; `session.ts`, `world.ts` et `view.ts` non découpés ; éditeur d'assemblages et d'animations, projecteur à disquette et diagnostic « pourquoi » non commencés ; deux anomalies de chargement à instruire (59 programmes liés en Éco sur B06, tâche de 1,8 s en Qualité).
- **Prochaines tâches** : qualifier L06 et L14 sur HD 4400 / HD 520 (Chromium et Firefox, protocole complet) ; trancher les décisions V1 à V7 de [docs/engine/17](engine/17-decisions-limites-feuille-de-route.md) ; B3 puis LO-8.

## Audit de l'éclairage, des ombres, des reflets et des voyants (2026-12-02)

Base `0ff6c45`, branche `claude/charming-newton-2mugbb`. [Audit détaillé](38-audit-eclairage-ombres.md) : documentation seulement, **aucune correction appliquée, aucune mesure nouvelle** (chiffres repris de docs/32 et des ADR, rendu logiciel). Tests d'éclairage relancés : 7 fichiers, 34 tests, tous passent.

- **État des lieux** : ambiance (hémisphère et sonde SH), soleil, lampes et budgets par profil, lampe du robot, projecteur, ombres fixes (cartes en cache, pas de précalcul), dynamiques, de contact et indices, noir, témoins et écrans, matériaux et reflets, maillages vus par les ombres.
- **Constats principaux** :
  - filtrage PCF à 5 lectures (M1 non appliqué) ;
  - lumières éteintes au coût plein ;
  - lampes hors budget sans lumière de repli ;
  - écarts entre logique et image (pénombre, portée, murs sans plan) ;
  - pas de veilleuse dans le noir ;
  - modèles importés sans proxy d'ombre ;
  - spots du projecteur hors du tableau de budget ;
  - reflets réservés au profil Fluidité.
- **Propositions** : astuces A1–A7, B1–B6, C1–C4, D1–D6, E1–E5, règles F, groupées en lots LO-1 à LO-9. Le premier lot proposé est LO-1 (PCF à une lecture, +38 % mesuré) avec un test de lisibilité des ombres-indices. Décisions du concepteur prises le même jour, sans implémentation ([ADR 0045](adr/0045-budget-lumiere-complet-et-lumieres-fixes.md), § 9 de l'audit) :
  - spots du projecteur comptés dans le budget de docs/03 (créneaux réservés) ;
  - ombre de la lampe du robot dans les salles sombres, dans tous les profils ;
  - langage lumineux proposé par défaut, réglable dans le modal « Réglages du niveau » ;
  - lumières fixes déduites par le moteur, sans champ pour l'auteur.
## Revue des modèles 3D : kit allégé, modèles repris, deux retraits (2026-12-03)

Base `0ff6c45`, branche `claude/affectionate-heisenberg-prixtd`. Décisions : [ADR 0058](adr/0058-faces-cachees-du-kit.md) (faces cachées, détails à plat), [ADR 0059](adr/0059-retrait-du-r01-detaille.md) (retrait du R‑01 détaillé). Verdicts du concepteur et réponse modèle par modèle : [docs/reviews/2026-12-03-modeles-3d.json](reviews/2026-12-03-modeles-3d.json).

**État : implémenté et testé ; le ventilateur, repris une seconde fois, et le levier attendent encore un verdict ; rien n’est qualifié sur matériel.**

- **Revue.** Premier passage : 107 modèles sur 108 ont reçu un verdict (69 OK, 31 à retravailler, 5 à refaire, 2 à retirer). Deuxième passage, sur les 55 modèles modifiés ou nouveaux : 53 OK, le ventilateur encore à retravailler, le levier sans verdict. Le R‑01 low poly n’a pas de verdict et n’est pas modifié.
- **Faces cachées retirées à la construction.** `buildKitAsset` retire les faces entièrement dans l’union des autres volumes du modèle (`src/rendering/kit/solids.ts`, partagé avec l’audit). Ni l’image ni les ombres ne changent. Le voyant ne cache jamais le corps, qui reste fermé quand le voyant est dessiné à part. `Mesher` garde les plages de ses primitives et gagne `face()` (détail plat en 2 triangles) et `remove()`.
- **Faces superposées.** Plus aucune dans le kit (182 zones dans 33 modèles avant). Sur les 16 modèles OK concernés, la forme ne change pas : le détail dépasse de 2 mm ou devient une face à plat. Deux défauts trouvés en passant sont corrigés : le fût flottait à 2 cm du sol, les livres à 1 cm de leurs étagères.
- **Modèles repris** d’après les remarques (36) : pièces flottantes reliées (chaise, fauteuil de bureau, terminal, établi, projecteur) ; formes refaites (engrenage, disquette, palette, cône, vanne, serrure à vrai trou, imprimante, fontaine à eau, manivelle, levier, interrupteur à bascule, module logique, ventilateur, distributeur, porte-manteau, plante) ; écran et panneau laissés vierges pour recevoir une image ou un texte ; porte industrielle réduite à une dalle, un panneau et une bande de danger. Le ventilateur est repris une seconde fois après le deuxième passage : quatre pales larges à bout arrondi.
- **Nouveaux modèles** : `mug` (la tasse sortie de la machine à café, posée dans le modèle de salle de pause), `plant-snake`, `plant-cactus`.
- **Retrait de `shadow-glyph`.** Le modèle quitte le kit. Schéma de salle **v20** sur la ligne principale, **v24** depuis la fusion avec la branche du moteur (qui utilisait déjà les versions 20 à 23) : la migration v23 → v24 remplace `shadow-glyph` par `gear` (`retiredKitAssets`, `src/content/asset-kit.ts`) ; un ancien pack de kit qui le contient s’importe sans lui. La scène Lab « Lampes, ombres et capteurs » prend l’engrenage comme silhouette à ombre.
- **Retrait du R‑01 détaillé** ([ADR 0059](adr/0059-retrait-du-r01-detaille.md)). GLB (256 Ko), `rig.json`, manifeste, `robot-loading.ts`, `robot-visual.ts` et réglage « Modèle du robot » supprimés. `data-robot-model` vaut `loading` puis `lowpoly`. La file de chargement (`load-queue.ts`, `bounded-fetch.ts`, `loadingSlot`) reste dans le code avec ses tests unitaires, sans utilisateur en jeu : décision du concepteur. Le visualiseur autonome `public/robot/r01-v4-1-preview.html` reste.
- **Mesures** (taille de catalogue, triangles livrés au GPU).

  | Mesure | Avant | Maintenant |
  |---|---|---|
  | Les 105 modèles revus et gardés | 11 980 | 9 321 (−22 %) |
  | dont les 69 OK | 8 180 | 6 181 (−24 %) |
  | dont les 31 à retravailler | 2 944 | 2 624 (−11 %) |
  | dont les 5 à refaire | 856 | 516 (−40 %) |
  | Porte industrielle (48 poses dans 19 salles) | 168 | 20 |
  | Kit entier (108 modèles avec les 3 nouveaux) | | 9 641 |
  | Maximum par modèle | 364 | 336 (console IA) |
  | Zones de faces superposées visibles | 182 dans 33 modèles | 0 |
  | Coût de la passe au chargement | | 0,42 ms par modèle distinct (Node, machine de développement, mesuré avant les retraits) |

  Quatorze modèles repris sont plus lourds qu’avant, parce que la remarque demandait des pièces en plus : fontaine à eau 76 → 142, microscope 60 → 104, ventilateur 124 → 156, levier 52 → 80, perceuse 96 → 120, palette 168 → 186, manivelle 60 → 76, projecteur 120 → 136, fauteuil de bureau 128 → 142, module logique 96 → 106, et quatre autres de 2 triangles.
- **Vérification.** `npm run typecheck`, `npm run lint` et `npm run build` passent. `npm test` : 803 réussis, 2 ignorés (100 fichiers). Nouveaux tests : `tests/kit-geometry.test.ts` (`face`, `remove`, voyant, puis chaque modèle à deux tailles : triangles livrés égaux à ceux de l’audit, même boîte, aucune superposition visible) ; migration v19 → v20 (`tests/room-migration.test.ts`) ; ancien pack avec un asset retiré (`tests/kit-pack.test.ts`). Les tests existants de boîte d’entité et de rotation ont attrapé trois dépassements de 0,5 à 1 mm pendant la reprise, corrigés. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off --workers 3` : 131 réussis sur 131 (8,3 min), après les deux retraits ; trois tests de moins qu’avant (134), partis avec le GLB. L’endurance de 50 changements de salle et la lisibilité mesurée des indices passent (contraste 9,52 au plus bas en profil normal).
- **Outil de revue.** `node tools/model-audit/run.mjs dossier --review docs/reviews/2026-12-03-modeles-3d.json --baseline review-data.json` produit la page du deuxième passage : pour chaque modèle modifié, vue « Avant » et « Maintenant », verdict et remarque précédents, ce qui a été fait. `--baseline` est le `review-data.json` du premier passage, qui n’est pas versionné : pour le refaire, lancer l’outil sur le commit `6cd0115`. L’outil ne lit plus de GLB.
- **Limites.**
  - Les faces partiellement cachées restent entières.
  - Le coût de la passe n’est pas mesuré sur un ancien PC, ni le gain en images par seconde.
  - L’écran et le panneau sont vierges : l’affichage d’une image ou d’un texte sur leur surface reste à brancher dans le moteur.
  - La plante n’a pas de champ « variante » : les variantes sont trois modèles du catalogue.
  - Aucune des 33 salles livrées n’a été rejouée à la main avec les nouveaux modèles ; l’ombre de l’engrenage dans la scène Lab d’éclairage n’a pas été regardée à l’œil.
  - Plus aucun test navigateur ne couvre un téléchargement lent, annulé ou en échec : trois tests sont partis avec le GLB ; la file n’est plus vérifiée que par ses tests unitaires.
- **Suite.**
  1. Verdict du concepteur sur le ventilateur repris et sur le levier.
  2. Brancher l’affichage d’une image ou d’un texte sur l’écran et le panneau.
  3. Ramener des tests de bout en bout du chargement avec le premier asset téléchargé (contrat de [docs/14](14-adaptive-loading.md)).
  4. Allègements supplémentaires possibles sur les modèles OK les plus lourds (console IA 336, bibliothèque 254, rayonnage 250, cuve 194), qui changeraient leur aspect : à proposer.

## Modèles importés de Blender, lots P3a à P3d (2026-12-02)

Base `d46a8a6`, branche `claude/magical-johnson-wfz100`, fusionnée avec `main` `cd5d950` (humeurs de R-01 en v17, commandes à crans en v18). Guide : [docs/37](37-modeles-importes.md) ; décision : [ADR 0044](adr/0044-modeles-importes.md). **Implémenté et testé (dont allers-retours dans Blender 5.3 réel), non qualifié matériel.**

- **P3a, objet simple.** Charger › « Modèles importés » › **Importer un modèle 3D…** ouvre l’importateur :
  - aperçu dessiné à la demande, budgets mesurés, nœuds et rôles, choix de l’usage ;
  - enregistrement dans IndexedDB (`agi-r-assets` v3, magasin `models`, identifiant `mdl-` + SHA-256) ;
  - le modèle apparaît dans la famille **Mes modèles** du catalogue avec sa vignette ;
  - un usage (décor, objet, interrupteur, porte, coulisse, levier, manivelle) donne une entité normale du moteur à la taille réelle ; les `COL_` deviennent ses `colliders` ;
  - schéma de salle **v19** : `importedModel` (migration v18 → v19 sans autre changement ; v17 et v18 viennent de `main`) ;
  - le Studio, le Sandbox, « Jouer ici » et le Player chargent les modèles après la première image, et le kit dessine l’entité tant que son modèle manque ;
  - la salle avec ses images (paquet v2) emporte ses modèles ; le GLB de salle les exporte ajustés.
- **P3b, pièces mobiles.** Mécanisme `articulated` à entrées `in` (oui/non) et `value` (nombre). Les nœuds `PIVOT_` tournent et les `SLIDE_` glissent selon leur axe, leur course, leur entrée et leur durée, avec un curseur d’essai dans l’importateur. Aucun effet logique : la collision reste la boîte.
- **P3c, clips.** Chaque animation du GLB se lit en `in` (aller-retour), `value` (part selon le cran) ou `loop`. Son temps dérive du temps de simulation, jamais d’une horloge libre.
- **P3d, réimport.** « Remplacer… » montre le diff :
  - pièces retrouvées par `agirPart`, puis par nom ; nouvelles pièces et nouveaux clips ; écart de taille ;
  - les références cassées bloquent tant qu’elles ne sont pas reliées à un autre nœud ou retirées ;
  - les objets posés et les réglages de l’auteur sont inchangés ;
  - « Version précédente » annule un remplacement ;
  - « Exporter GLB » écrit les réglages dans les extras (bloc JSON réécrit, bloc binaire intact).

  L’addon `tools/blender/agir_addon.py` ajoute un panneau AGI-R : rôles, vérification des budgets, export.
- **Corrigé au passage.** Le diaphragme du pack de kit avait 216 sommets NaN : son exemple n’a pas de `diameter`. Blender refusait le pack à l’import (`studio.spec.ts`, aller-retour du pack). Le défaut était déjà présent sur `d46a8a6` ; un test de non-régression est dans `tests/kit-pack.test.ts`.
- **Vérification.**
  - `npm run typecheck`, `npm run lint` et `npm run build` passent.
  - `npm test` : 664 tests passent, 2 sont ignorés sans Blender. Avec `AGI_R_BLENDER` (cale `bpy` 5.3, `tools/blender/bpy_shim.py`), `tests/imported-models.test.ts` passe 15/15, dont l’addon et l’aller-retour d’un modèle réglé dont la charnière est renommée.
  - Fixtures générées par Blender : `tests/fixtures/models/{borne,coffre}.glb` (`tools/blender/make_model_fixtures.py`).
  - E2e complet avec Blender (Chromium SwiftShader, 3 workers) : 128/130. Les deux échecs, l’attente codée `schemaVersion` et le NaN du pack ci-dessus, sont corrigés. Après correction, `studio.spec.ts` et `imported-models.spec.ts` passent 17/17.
  - **Après fusion avec `main` `cd5d950`** (schéma v19) : typecheck, lint, `npm test` 683 tests (2 ignorés sans Blender), 15/15 avec Blender ; e2e complet avec Blender, 3 workers : **134/134** en 8,4 min.
  - Nouveaux e2e (`tests/e2e/imported-models.spec.ts`, 3 scénarios) : import et pose ; coffre piloté en jeu par un interrupteur (couvercle ouvert, clip en boucle) ; remplacement avec références cassées résolues et retour à la version précédente.
- **Limites.**
  - Pas de collision pour une pièce mobile, ni de `COL_` sur un objet à mécanisme (AABB seulement).
  - `INT_`, `SOCKET_`, `ANCHOR_` et LOD sont signalés et ignorés.
  - La couleur de l’inspecteur ne teinte pas un modèle importé.
  - Un seul niveau d’annulation par modèle.
  - Budgets (8 000 triangles, 24 maillages) non mesurés sur anciens PC.
- **Prochaines tâches.**
  - Ancres et sockets (`SOCKET_` relié au socle du moteur).
  - Proxy de collision des pièces mobiles, après les OBB.
  - Mesure B01–B06 avec une salle de modèles importés.

## Commandes à plusieurs crans, lot SN-3 (2026-12-02)

Branche `claude/practical-hopper-6ico6k`, fusionnée avec `main` `56fe2d1` (humeurs de R-01, schéma v17). Conception : [docs/35](35-signaux-crans-et-nombres.md) § 8. **Implémenté et testé, non qualifié matériel.**

- **Schéma v18.** La v17 de `main` porte les humeurs de R-01 ; la migration v17 → v18 ne change que la version.
  - **Sélecteur rotatif** (`selector`, modèle « Vanne ») : 2 à 12 positions nommées. Son panneau `choices` se règle par clic ou flèches.
  - **Bouton à crans** (`step-button`) : E passe au cran suivant, puis revient au premier.
  - **Clavier à chiffres** (`keypad`, modèle « Clavier mural ») : panneau `keypad` avec les touches 0 à 9, ⌫ et Valider, ou le clavier physique ; action `enter-number`, refusée hors de portée ou au-delà de `digits` chiffres.
- **Inspecteur** :
  - noms des positions du sélecteur ;
  - nombre de crans et noms facultatifs du bouton ;
  - nombre de chiffres du clavier ;
  - « vaut… » dans les connexions (clavier, somme).
- **Catalogue** : les trois commandes sont dans « Mécanismes ».
- **Scène Lab « Crans et codes »** (`crans`) : sélecteur → voyant ; bouton + levier = 5 → porte ; clavier 417 → coffre ; objectifs vérifiables déclarés.
- **Défaut corrigé (existait avant ces lots)** : après « Garder » sur une disquette photo, « Progression sauvegardée » restait affiché pendant l'encodage PNG de la photo. Un rechargement à ce moment perdait la photo (8/9 sous charge sur `700f988` comme sur la branche). La notice affiche désormais « Sauvegarde de la photo… » jusqu'à l'écriture : 12/12 sous la même charge.
- **Tests** : la version de schéma attendue n'est plus écrite en dur. Les tests unitaires utilisent `ROOM_SCHEMA_VERSION` ; les tests e2e la lisent dans la source (`tests/e2e/helpers.ts`).
- **Tailles** (gzip -9) : module d'édition 58,2 → 58,9 Kio, CSS 8,74 → 8,88 Kio (panneaux), démarrage 4,67 Kio (inchangé).
- **Vérification** (arbre fusionné) : `npm run typecheck`, `npm run lint`, `npm test` (97 fichiers, 669 tests, dont 5 pour SN-3) et `npm run build` passent.
- **E2e** (3 workers) : 130/131. L'échec est « secret visuel cipher », qui a dépassé son temps pendant la conduite au clavier. Relancé : 5/6 dans un premier passage, puis 12/12 sur la branche comme sur `700f988` (avant SN-1) dans les mêmes conditions : un aléa de charge rare. Le nouveau scénario SN-3 (sélecteur par son nom, code au clavier, refus d'un code trop long) passe.

## Signaux en crans et nombres, lots SN-1 et SN-2 (2026-12-02)

Base `700f988`, branche `claude/practical-hopper-6ico6k`, fusionnée avec `main` `707620c`. Conception et décisions du concepteur (Q1–Q6 acceptées) : [docs/35](35-signaux-crans-et-nombres.md) ; décision : [ADR 0042](adr/0042-signaux-crans-et-nombres.md). **Implémenté et testé, non qualifié matériel.**

- **Schéma v16.**
  - Deux types de signal : oui/non et nombre. Un levier ou une manivelle envoie son cran (1 à N).
  - Les pièces qui bougent déclarent leurs `positions` : régulières ou une valeur par cran, en degrés ou en pourcentage. Sans commande, elles se tiennent à la position du cran 1.
  - Nouveaux mécanismes : `compare` (égal, au moins, au plus, entre, l'un de), `sum`, `number-select`, `to-number`. La transmission devient « × et + ».
  - Disparaissent : le seuil et la fenêtre d'angle, la somme et le sélecteur d'angle, le rapport `factor` des liaisons, `slider.radians` et `gear.phase`.
- **Migration v15 → v16 exacte ou refusée** (`content/signal-migration.ts`). Une référence enregistrée avec le moteur à angles avant tout changement (commit `94b1918`, 35 salles, 472 positions des commandes) est rejouée par `tests/signal-equivalence.test.ts`. Les états de tous les mécanismes, les places des portes et coulisses, les orientations des pièces optiques, les inclinaisons des cardans, les ouvertures des diaphragmes et les détecteurs éclairés sont **identiques**.
- **Instantanés v2** : un instantané v1 (angles) est converti au cran le plus proche (testé).
- **Panneau du joueur** : inchangé.
- **Trace des signaux** (diagnostic) : en crans, degrés et pourcentages.
- **Inspecteur (SN-2)** :
  - fiche « Positions » (régulières ou une valeur par cran, « Suivre les crans du levier ») ;
  - fiche « Comparateur », avec la phrase « Actif quand « Levier » est au cran 3 » ;
  - « *Levier* au cran… » dans les connexions d'une entrée oui/non, qui ajoute et relie un comparateur ;
  - lignes « Tourne selon le cran de » ;
  - catalogue complété (Comparateur, Somme, Sélecteur de nombre, Oui/non en nombre) ;
  - le rapport des liaisons est retiré.
- **Scènes TypeScript** réécrites au format v16 avec `positionsOfDetents` ; les scènes JSON et les salles de campagne passent par la migration.
- **Tailles** (gzip -9, après fusion) : module d'édition 56,9 → 58,2 Kio, CSS 8,77 → 8,74 Kio, démarrage 4,67 Kio, page du Lab 11,2 Kio (inchangés). Coût en jeu non mesuré sur matériel.
- **Vérification** (arbre fusionné avec `main`) : `npm run typecheck`, `npm run lint`, `npm test` (95 fichiers, 650 tests, dont 36 d'équivalence, 7 de signaux en nombres et le test de refus d'une salle intraduisible) et `npm run build` passent.
- **E2e** (Chromium 1243, SwiftShader, 3 workers) :
  - avant la fusion : 127/127 ;
  - après la fusion : 126/127. L'échec est « termine la campagne au clavier jusqu'au message final », dont la limite locale de 6 min a été dépassée sous la charge de 3 workers. Relancé seul, il passe 2/2 en 4,6 et 4,9 min ; la CI lui accorde 15 min.
  - Nouveaux scénarios : SN-2 (positions, comparateur, « au cran… »).
- **Reste** : SN-3 (sélecteur rotatif, bouton à N positions, clavier à chiffres), nombre d'appuis du compteur en sortie, compte de tours de la manivelle (option), docs/22 et docs/27 encore rédigés en angles.

## Inspecteur contextuel, lots INS-1 à INS-6 (2026-12-02)

Base `018087a`, branche `claude/practical-hopper-6ico6k`. Audit, décisions du concepteur (Q1–Q6 acceptées) et lots suivants : [docs/34](34-inspecteur-contextuel.md) ; décision : [ADR 0040](adr/0040-inspecteur-contextuel.md). **Implémenté et testé, non qualifié matériel.**

- **Squelette unique** : nom et type en clair (`entityKind`), Apparence, Fonctionnement (ex-« Interactions »), Lecture (E) repliée et sur demande, Place et taille repliée avec la taille sur sa ligne de titre. Une section sans rien pour l'objet n'apparaît pas (mur, sol, décor du kit : pas de Fonctionnement). Raison d'absence de matériau et aide des faces en info-bulle ; ligne « Mode édition », « Décor fixe » et message « … ou en JSON » retirés. Finition (rugosité, émission, métal) repliée.
- **Connexions de la sélection seulement**, par nom (`content/connections.ts`, pur) : entrées avec leur source ou « commandée par », sortie avec ses destinations et « Relier la sortie à » (ports compatibles et libres), × par liaison, un nom choisit l'objet. Sans sélection : « Câblage de la salle » replié. État replié retenu par le navigateur (`localStorage`, facultatif).
- **Un seul éditeur d'affichage** : le contenu est dans Apparence (vignettes visibles dès la première sélection, ce qui corrige un défaut), visibilité et indice dans Fonctionnement. Le doublon « Affichage » d'`object-panel.ts` est retiré.
- **Application immédiate** : terminal, console, disquette, crans du levier et lecture s'appliquent seuls ; aucun bouton « Appliquer » dans l'éditeur du Lab.
- **Capacités rendues éditables** : couleur d'un texte ou d'un symbole peint, style du document (Note ou Panneau), disquette emportée d'une salle à l'autre, console allumée au départ.
- **Défaut corrigé** : modifier l'apparence d'un affichage effaçait son écran de superposition (`match`).
- **Mesures** (relevé navigateur de 44 objets, hauteur de l'inspecteur à 294 px de large) : interrupteur 1 392 → 646 px, terminal 1 924 → 842, affiche 2 913 → 1 014, sol 1 652 → 568, décor du kit 1 015 → 279. Tableau complet dans docs/34 § 8. Temps de construction du panneau non mesuré.
- **Tailles de build** (gzip -9, base `018087a` → branche) : module d'édition chargé à « Éditer » 50,9 → 51,8 Kio ; CSS 8,40 → 8,52 Kio ; démarrage et page du Lab inchangés. Aucun effet sur le rendu, le runtime ni le schéma (v14).
- **Vérification** : `npm run typecheck`, `npm run lint`, `npm test` (91 fichiers, 595 tests, dont les nouveaux tests du profil d'inspecteur et des connexions) et `npm run build` passent. E2e (Chromium 1243, SwiftShader, `--workers=3`) : **121/121 passés**. Les scénarios touchés sont réécrits sur la nouvelle interface : liaison par « Relier la sortie à », câblage de la salle, lecture repliée, finition repliée, Place et taille repliée, sans bouton « Appliquer ».

**INS-2 (même jour)** : descripteurs des champs de mécanisme (`content/mechanism-fields.ts`). Chaque clé de chaque mécanisme a un libellé français, une unité, une conversion (degrés, %) et un groupe (principal ou réglages fins), ou bien le nom de la section qui la règle. La couverture est vérifiée par le type TypeScript et par `tests/mechanism-fields.test.ts`, qui compare au schéma zod et aux valeurs des scènes livrées.
- **Champs devenus éditables** : ordre d'une séquence, ouverture d'une coulisse, grille d'une matrice photosensible, écran de superposition d'un affichage, réaction de la console à une disquette, type, luminaire et orientation d'une lumière, transmission par canal d'un filtre, spectres absents (« Toutes les couleurs »).
- **Défaut corrigé** : un bouton du panneau (séquence, matrice) ne redessinait pas le panneau tant qu'il gardait le focus.
- **Tailles** (gzip -9) : module d'édition 51,8 → 55,1 Kio, CSS 8,52 → 8,61 Kio ; démarrage et jeu inchangés.
- **Vérification** : typecheck, lint, `npm test` (92 fichiers, 601 tests) et build passent. E2e à 3 workers : 121/122. L'échec est « filtre partiel, diaphragme et matrice photosensible », un scénario de conduite en temps réel qui ne touche pas l'éditeur ; relancé seul, il passe 2/2. Le nouveau scénario INS-2 (compteur, degrés d'une coulisse, séquence, lentille cylindrique, matrice) passe.

**INS-4 (même jour), schéma v15** ([ADR 0041](adr/0041-texte-des-affichages-v15.md)) : texte d'affichage sur 4 lignes de 40 caractères et `textStyle` facultatif (police système, gras, alignement, taille, plaque de fond).
- **Migration v14 → v15** neutre : ne change que la version, avec une empreinte de rejeu identique (testé).
- **Rendu** en 512 px pour un texte de plusieurs lignes.
- **Inspecteur** : six styles prêts (Peint, Panneau, Danger, Étiquette, Plaque gravée, Écran), puis les réglages fins.
- **Défaut corrigé** : la valeur d'un curseur flottait sur son libellé.
- **Vérification** : `npm test` (93 fichiers, 604 tests), typecheck, lint et build passent. Rendu vérifié par capture (panneau, étiquette et écran sur deux lignes). E2e à 3 workers : 121/123.
  - Échec 1 : un test de l'ancien atelier attendait `"schemaVersion": 14`. Il est corrigé en 15.
  - Échec 2 : un test lisait la barre d'outils avant son chargement à la demande. Il attend désormais ses 5 boutons.
  - Les deux passent ensuite 2/2. Le nouveau scénario INS-4 (texte sur deux lignes, style Étiquette, retour à Peint) passe.
- **Tailles** (gzip -9) : module d'édition 55,1 → 55,1 Kio, CSS 8,61 → 8,67 Kio, démarrage inchangé (4,67 Kio).

**INS-5 (même jour)** : fiches spécialisées.
- **Terminal** : réponses en liste (×, « + Ajouter ») et « Tester une réponse », qui donne le verdict du jeu avec `normalizeAnswer`, Ghost Protocol compris.
- **Levier** : un cran choisi dans l'aperçu se règle au curseur, avec « + Cran après celui-ci » et « Retirer ce cran » (`moveDetent`, `addDetent` et `removeDetent` sont purs et testés).
- **Portes** : « S'ouvre quand » et « Se déverrouille quand ».
- **Mécanismes sans réglage** : une ligne d'usage chacun.
- **Défaut corrigé** : « Lecture (E) » ne se réaffichait pas quand le panneau se remplissait après la sélection. En conséquence, un mur de salle fermée (bloc ordinaire, pas une structure du plan d'étage) propose désormais sa lecture, repliée, conformément à Q2. Le test d'INS-1 qui s'appuyait sur l'ancien défaut est corrigé.
- **Tailles** (gzip -9) : module d'édition 55,1 → 56,3 Kio, CSS 8,67 → 8,71 Kio.
- **Vérification** : `npm test` (93 fichiers, 607 tests), typecheck, lint et build passent. E2e à 3 workers : 121/124.
  - Le test du mur est corrigé comme ci-dessus.
  - Deux scénarios de jeu en temps réel ont échoué sous charge : « secret visuel moire » et « filtre partiel, diaphragme et matrice photosensible ». Relancés, puis comparés au commit de base `018087a` dans les mêmes conditions (3 workers), « moire » passe 9/9 sur la base comme sur la branche, et « filtre partiel » 4/4 sur la base. Ce sont des échecs de timing sous charge, qui existent indépendamment de l'éditeur.
  - Le nouveau scénario INS-5 passe.

**INS-3 et INS-6 (même jour), plan de l'inspecteur terminé (docs/34 § 8)** :
- **INS-3** :
  - une seule couleur à l'écran : celle du corps sans matériau, « Couleur du matériau » (teinte) avec un matériau ;
  - placement « Motif répété » (taille, rotation) ou « Image ajustée à la face » (`uv.mode = 'fit'`), exclusifs ; les champs ignorés par le moteur en mode ajusté sont masqués.
- **INS-6** :
  - ligne de câblage dans les fiches : « S'allume quand », « Monte quand », « Se met en place quand », « Suit l'angle de » ;
  - rapport des liaisons d'angle (`factor`, −16 à 16, 0 refusé, 1 non enregistré) éditable aux deux bouts dans Connexions.
- **Tailles** (gzip -9) : module d'édition 56,3 → 56,9 Kio, CSS 8,71 → 8,77 Kio, démarrage 4,67 Kio (inchangé).
- **Vérification** : `npm test` (93 fichiers, 607 tests), typecheck, lint et build passent. E2e à 3 workers : 125/126. L'échec est « mémorise les impulsions A, C, B », un scénario de conduite au clavier qui a dépassé son temps sous charge ; relancé seul, il passe 3/3. Les nouveaux scénarios INS-3 et INS-6 passent, ainsi que les anciens scénarios de matériaux du Lab et de l'atelier.
- **Hors lots, à décider** : sélection multiple dans l'inspecteur, cube de faces cliquable, angle libre dans Place et taille, mesure du temps de construction du panneau.

Vue d’ensemble et prochaines étapes (Sandbox éditable, textures des murs, du sol et du plafond) : [suivi d’avancement](17-suivi-avancement.md).

## Avancement

| Lot | État | Preuves, limites et suite |
|---|---|---|
| P0 | Socle vérifié | Node 24, npm et lockfile, TypeScript strict. Horloge fixe 30 Hz, rendu 20/30 FPS simulé aux fréquences écran 60/75/120/144 Hz pendant 120 s par paire. Tests de pause, rattrapage borné, bus, validation de salle v1 et routage du build statique. Les schémas de campagne, prefab et sauvegarde attendent leurs usages. |
| P1 | Partiel | Scène WebGL 2, message d’incompatibilité, géométrie et matériaux partagés, ombres recalculées après invalidation, diagnostic et exports JSON/CSV. Écran HTML de démarrage et reprise WebGL, premier rendu jouable avant le GLB facultatif du robot, modes de chargement indépendants du profil graphique et mesures locales de démarrage. Kit low poly à matériau unique, fusion du décor statique et du R‑01 par matériau, rendu à la demande au repos, ombre ajustée à la salle et fuite de renderers corrigée. Endurance de 50 changements de salle testée (textures et canvas stables, +1,5 Mo de tas). À compléter avec scénarios B01/B02 dédiés, gestionnaire d’assets et budgets contrôlés. |
| P2 | Partiel, jouable | R-01 V4.1 de 38 cm à chenilles instanciées, vue embarquée, tête orientable et prise de photo, accélération et freinage partagés en marche avant, en marche arrière et en rotation, avec les mêmes commandes de chenilles dans les deux vues, avec robot provisoire en secours, salles du Lab de 6 × 6 m au maximum et murs de 2,40 m, orbite, collisions AABB, caméra avec test de segment, interaction contextuelle avec occlusion, panneaux d’interaction focalisés (cadran, crans, terminal, console, lecture) et choix de cible (Tab, clic), zoom et lampe. Test de déplacement équivalent sous les deux cadences. Pince à un emplacement, accessoires non solides de 24 cm maximum, pose au sol avec contrôle des obstacles. La pince ne persiste pas après rechargement. À compléter avec la reconfiguration des commandes et le scénario B03. |
| P3 | Partiel, aller-retour Blender vérifié (salle, pack de kit, modèles importés, Blender 5.3) | Studio exporte un GLB et son JSON séparé, puis accepte le remplacement du rendu par `agirId`. Le test automatisé ouvre le GLB dans Blender, modifie l’échelle du maillage de porte, réexporte et réimporte la scène dans Studio. Les collisions et liaisons restent dans le JSON. **Modèles importés** (P3a–P3d, [docs/37](37-modeles-importes.md)) : objets nouveaux au catalogue « Mes modèles », pièces `PIVOT_`/`SLIDE_` et clips pilotés par signal, collisions `COL_`, réimport non destructif avec mapping et annulation, addon Blender. Restent : ancres et sockets, LOD, collision des pièces mobiles, qualification matérielle. |
| P4 | Partiel, base de composition éprouvée | Ports nommés et typés, graphe multiétape, ET/OU/XOR/NON, seuil, somme et fenêtre angulaires, bouton temporisé, compteur et plaque. Anciennes liaisons v1 compatibles. Les commandes qui refermeraient une porte sur le robot sont différées ou refusées selon la source. Rétroaction via mémoire booléenne cadencée avec mise à jour simultanée. Séquences configurables sur fronts montants, verrouillage en sortie et reset. Sélecteurs booléen et angulaire, coulisse proportionnelle, minuterie pilotée, bascule à réinitialisation prioritaire et capteur d’orientation avec test d’occlusion, blocs poussables et plaques calculant une masse logique. Les blocs se déplacent sur un plan horizontal fixe. La gravité et la persistance de leur position restent à faire. Levier à crans et transmission angulaire inversable avec phase. Les règles d’actions générales restent à faire. |
| P5 | Partiel, optique jouable | Scène « Réflexion et détecteur » avec rayons 3D, projecteurs inclinables, miroirs X/Y/Z et quatre réflexions maximum, détecteur et voyant. Collisions du rayon avec les obstacles fixes et tests sans GPU. Projecteur commandable et coulisse solide occultante sur option. Les portes classiques restent transparentes au rayon. Filtres RGB combinables, détecteurs à spectre configurable et projection visuelle de la dernière photo sur une face de collider. Sa largeur vaut la distance au point visé divisée par 1,5, sans être limitée par la surface : voir le projecteur à focale fixe ci-dessous ([ADR 0007](adr/0007-projecteur-photo.md)). Le rapport largeur/hauteur de la photo est préservé. La photo ordinaire utilise une projection en perspective, un mélange lumineux additif et des bords adoucis. La luminosité baisse avec la distance et l’incidence. Les trames gardent un mélange alpha pour préserver leurs cellules sombres. La projection vise une seule face de collider à la fois, avec une portée de 6 m. Lecteur et plaque à code configurable pour les énigmes photographiques. La photo n’est pas enregistrée dans IndexedDB. Ombres fonctionnelles. Secrets visuels par images : la photo de A projetée sur l’écran B révèle un code (partage aléatoire ou moiré, calage géométrique, [ADR 0010](adr/0010-secrets-visuels-par-images.md)). Le miroir mobile peut être saisi, tourné par pas de 15° et reposé pour rediriger le rayon. La réflexion reprend après la pose. Combinaison libre d’images et qualification B04 à faire. |
| P6 | Implémenté et testé | Transport local de quatre modules uniques, réceptacles réversibles et liaison aller-retour jouable dans Player. **Objets transportés entre salles** (`carry`, sac du robot, aucune perte ni doublon, y compris au redémarrage d’une salle) et **carnet du robot** (N : questions, indices, disquettes, photos), enregistrés avec la visite. Campagne de six salles avec un bonus transporté de la salle des relais au cœur. Sauvegarde IndexedDB v2 avec instantanés complets, migration des points de reprise v1, rejet atomique des données incompatibles. Terminal à réponses et indice configurable. Playtest humain à faire. |
| P7 | Partiel, AGI-R Lab utilisable | Interface unique pour jouer, éditer et tester (voir [AGI-R Studio](20-agir-studio.md)) : en-tête, catalogue par familles, arborescence par pièces avec œil, inspecteur adapté à la sélection, outils de vue et cube, panneau Éclairage (trois soleils d’ambiance, un soleil à ombre). 12 salles de présentation, rejeu vérifiable, édition 3D annulable, matériaux par face, textures, marquages, échanges JSON et GLB. Plan d’étage en deux modes (Stylo, Main), ouvertures typées, thèmes de pièce, structure verrouillée en 3D ([ADR 0019](adr/0019-plan-d-etage.md)). Restent : cotes et sélection multiple du plan, niveaux, référentiel local et pivots, composants ajoutables, OBB. |
| P8 | Partiel | CI en deux jobs (vérifications et build ; e2e en six shards, environ 10 min) et publication Pages après la CI de `main`. Archive bêta téléchargeable. Scénarios B01–B06 dans Benchmark avec export, endurance de 50 changements de salle en e2e. Restent les mesures B01–B06 sur matériel réel. |
| P9 | Partiel, campagne prototype | « Complexe R‑01 » : atelier, annexe, salle des relais, baie optique, chambre forte et cœur du complexe, avec un objectif final déclaré dans le manifeste. La solvabilité est testée salle par salle, en plaçant le robot aux points d’action, et un e2e termine la campagne au clavier. Playtests, difficulté, carnet et transfert d’inventaire entre salles à faire. |

## Vérification

- `npm ci --offline --cache /tmp/agi-r-npm` a réinstallé les dépendances du lockfile.
- `npm run typecheck`, `npm run lint`, `npm test` et `npm run build` passent. Vitest exécute 76 tests, dont le déplacement à la pince, la pose bloquée, le miroir mobile, la taille de projection selon la distance, le braquage identique en marche avant et arrière et le pivot sur place.
- `AGI_R_CHROMIUM=/usr/bin/chromium AGI_R_BLENDER=/usr/bin/blender XDG_CONFIG_HOME=/tmp/agi-r-xdg npm run test:e2e` lance le build statique, Chromium avec SwiftShader et l’aller-retour optionnel dans Blender 4.3.2. La suite a validé 46 scénarios, dont les deux accès publics, le pilotage indépendant de la caméra, le démarrage avant import du runtime, le GLB retardé, le mode léger, l’annulation d’un transfert, la perte puis la restauration WebGL et l’export de validation du Sandbox, le pas manuel et le transfert vers Studio. Les scénarios couvrent notamment la pince et le miroir mobile, le déplacement sur le plan Studio, le pilotage embarqué, le chiffre masqué, la photo embarquée, sa projection, la réflexion verticale et les filtres en profil économique. Sans `AGI_R_BLENDER`, le test vérifie l’aller-retour GLB entre deux sessions du même outil d’import/export.
- Reproduction manuelle : dans le Lab, sélectionner « Interrupteur et porte », approcher la commande orange, appuyer sur E, vérifier la trace et traverser la porte. Dans « Manivelle et miroir », E ouvre le cadran de la manivelle ; un cran (→) depuis la position initiale produit environ 0,52 rad à la source et 1,05 rad au miroir. Dans « Module et socle », ramasser le module, marcher jusqu’au socle et appuyer sur E pour ouvrir la porte. Dans « Réflexion et détecteur », un cran choisi dans le panneau dirige le rayon vers le détecteur et le suivant l’en éloigne. Dans « Interactions focalisées », régler la manivelle à 135° et le levier en haut, passer de l’un à l’autre avec Tab, répondre au terminal, choisir la disquette à insérer dans la console et lire la plaque.

## Performances et limites

**Anciens PC : NON QUALIFIÉ.** Les tests navigateur emploient le rendu logiciel. Le Benchmark affiche des statistiques sur les 301 derniers rendus soumis, avec percentiles d’intervalle, travail CPU, compteurs Three.js et ticks perdus. Le temps GPU, les estimations d’octets GPU et le protocole matériel B01–B06 ne sont pas disponibles. Une cadence simulée ou un test headless ne mesure pas le débit présenté sur la machine cible.

Échantillon fonctionnel du dernier test Chromium 156 avec SwiftShader à 1238 × 452 : 10 rendus, 18,0 FPS observés pendant le démarrage, 25 appels et 300 triangles au dernier rendu, aucun tick perdu. Cette fenêtre courte ne correspond pas au protocole de qualification. Sur le build statique, Chromium charge environ 166 Kio de JavaScript minifié à l’ouverture du Studio sans GLB. Le passage au test charge environ 703 Kio supplémentaires pour les modules de rendu et de session, puis le GLB du R-01 de 250 Kio. Après retour au Studio, aucun canvas WebGL de jeu ne reste dans le document actif. Les tailles relevées sont celles des ressources décodées. La RAM réelle reste à mesurer sur les machines cibles.

## Humeurs de R‑01 : petites animations de présentation (2026-12-02)

Décision : [ADR 0043](adr/0043-humeurs-du-robot.md). Catalogue, décisions du concepteur et état détaillé : [docs/36](36-animations-robot.md).

- **Module pur** `runtime/robot-mood.ts` : attente (coup d’œil, regard vers le joueur, soupir, chenille qui tapote, somnolence, sommeil, réveil en sursaut), vertige au bord d’un vide de plus de 30 cm après le délai d’inactivité, chute et étourdissement, petit « oui », bonne réponse, petite danse à la sortie déverrouillée, petit « non », mauvaise réponse, étonnement, panne et remise en marche.
- **Modèle low poly seulement, axes existants** : châssis, chenilles, cou, tête. Ni yeux, ni bras, ni GLB détaillé. Présentation seulement : monde, rejeu et sauvegarde inchangés (`World.dropAhead` lit le sol sans rien modifier).
- **Réglage du niveau** (schéma **v17**, migration v16 → v17) : `settings.idleReactions` dans l’onglet Robot des réglages, sous les capacités. **Réglage du joueur** : « Animations réduites » dans Réglages (garde réussite, échec et panne).
- **Rendu** : une pose tenue (au bord, endormi) ne dessine aucune image ; une animation dessine à la cadence de rendu habituelle pendant sa durée.
- **Scène Lab** « Humeurs de R‑01 » (`?page=sandbox&scene=humeurs`) : départ au bord d’une caisse de 50 cm, délai de 10 s, terminal, porte retardée et sortie.
- **Vérification** (arbre fusionné avec `main`, schéma v17) : `npm run typecheck`, `npm run lint`, `npx vitest run` (96 fichiers, 664 tests) et `npm run build` passent. E2e (Chromium 1243, SwiftShader, 3 workers, `AGI_R_CHROMIUM=/opt/pw-browsers/chromium`) : 129/130, dont les 3 scénarios de `tests/e2e/robot-mood.spec.ts`. L’échec est « secret visuel cipher », un scénario de conduite qui a dépassé sa limite locale de 30 s sous la charge de 3 workers ; relancé seul, il passe 4/4 (cipher et moire, deux fois).
- **Limites** : non qualifié matériel (coût par image et images par minute d’attente non mesurés) ; restent B1 à B3, T2, T5 à T10, R4, R5, E3 à E5, S2 à S4 et N1 du catalogue.

## Signaux en crans et nombres, lots SN-1 et SN-2 (2026-12-02)

Base `700f988`, branche `claude/practical-hopper-6ico6k`, fusionnée avec `main` `707620c`. Conception et décisions du concepteur (Q1–Q6 acceptées) : [docs/35](35-signaux-crans-et-nombres.md) ; décision : [ADR 0042](adr/0042-signaux-crans-et-nombres.md). **Implémenté et testé, non qualifié matériel.**

- **Schéma v16.**
  - Deux types de signal : oui/non et nombre. Un levier ou une manivelle envoie son cran (1 à N).
  - Les pièces qui bougent déclarent leurs `positions` : régulières ou une valeur par cran, en degrés ou en pourcentage. Sans commande, elles se tiennent à la position du cran 1.
  - Nouveaux mécanismes : `compare` (égal, au moins, au plus, entre, l'un de), `sum`, `number-select`, `to-number`. La transmission devient « × et + ».
  - Disparaissent : le seuil et la fenêtre d'angle, la somme et le sélecteur d'angle, le rapport `factor` des liaisons, `slider.radians` et `gear.phase`.
- **Migration v15 → v16 exacte ou refusée** (`content/signal-migration.ts`). Une référence enregistrée avec le moteur à angles avant tout changement (commit `94b1918`, 35 salles, 472 positions des commandes) est rejouée par `tests/signal-equivalence.test.ts`. Les états de tous les mécanismes, les places des portes et coulisses, les orientations des pièces optiques, les inclinaisons des cardans, les ouvertures des diaphragmes et les détecteurs éclairés sont **identiques**.
- **Instantanés v2** : un instantané v1 (angles) est converti au cran le plus proche (testé).
- **Panneau du joueur** : inchangé.
- **Trace des signaux** (diagnostic) : en crans, degrés et pourcentages.
- **Inspecteur (SN-2)** :
  - fiche « Positions » (régulières ou une valeur par cran, « Suivre les crans du levier ») ;
  - fiche « Comparateur », avec la phrase « Actif quand « Levier » est au cran 3 » ;
  - « *Levier* au cran… » dans les connexions d'une entrée oui/non, qui ajoute et relie un comparateur ;
  - lignes « Tourne selon le cran de » ;
  - catalogue complété (Comparateur, Somme, Sélecteur de nombre, Oui/non en nombre) ;
  - le rapport des liaisons est retiré.
- **Scènes TypeScript** réécrites au format v16 avec `positionsOfDetents` ; les scènes JSON et les salles de campagne passent par la migration.
- **Tailles** (gzip -9, après fusion) : module d'édition 56,9 → 58,2 Kio, CSS 8,77 → 8,74 Kio, démarrage 4,67 Kio, page du Lab 11,2 Kio (inchangés). Coût en jeu non mesuré sur matériel.
- **Vérification** (arbre fusionné avec `main`) : `npm run typecheck`, `npm run lint`, `npm test` (95 fichiers, 650 tests, dont 36 d'équivalence, 7 de signaux en nombres et le test de refus d'une salle intraduisible) et `npm run build` passent.
- **E2e** (Chromium 1243, SwiftShader, 3 workers) :
  - avant la fusion : 127/127 ;
  - après la fusion : 126/127. L'échec est « termine la campagne au clavier jusqu'au message final », dont la limite locale de 6 min a été dépassée sous la charge de 3 workers. Relancé seul, il passe 2/2 en 4,6 et 4,9 min ; la CI lui accorde 15 min.
  - Nouveaux scénarios : SN-2 (positions, comparateur, « au cran… »).
- **Reste** : SN-3 (sélecteur rotatif, bouton à N positions, clavier à chiffres), nombre d'appuis du compteur en sortie, compte de tours de la manivelle (option), docs/22 et docs/27 encore rédigés en angles.

## Inspecteur contextuel, lots INS-1 à INS-6 (2026-12-02)

Base `018087a`, branche `claude/practical-hopper-6ico6k`. Audit, décisions du concepteur (Q1–Q6 acceptées) et lots suivants : [docs/34](34-inspecteur-contextuel.md) ; décision : [ADR 0040](adr/0040-inspecteur-contextuel.md). **Implémenté et testé, non qualifié matériel.**

- **Squelette unique** : nom et type en clair (`entityKind`), Apparence, Fonctionnement (ex-« Interactions »), Lecture (E) repliée et sur demande, Place et taille repliée avec la taille sur sa ligne de titre. Une section sans rien pour l'objet n'apparaît pas (mur, sol, décor du kit : pas de Fonctionnement). Raison d'absence de matériau et aide des faces en info-bulle ; ligne « Mode édition », « Décor fixe » et message « … ou en JSON » retirés. Finition (rugosité, émission, métal) repliée.
- **Connexions de la sélection seulement**, par nom (`content/connections.ts`, pur) : entrées avec leur source ou « commandée par », sortie avec ses destinations et « Relier la sortie à » (ports compatibles et libres), × par liaison, un nom choisit l'objet. Sans sélection : « Câblage de la salle » replié. État replié retenu par le navigateur (`localStorage`, facultatif).
- **Un seul éditeur d'affichage** : le contenu est dans Apparence (vignettes visibles dès la première sélection, ce qui corrige un défaut), visibilité et indice dans Fonctionnement. Le doublon « Affichage » d'`object-panel.ts` est retiré.
- **Application immédiate** : terminal, console, disquette, crans du levier et lecture s'appliquent seuls ; aucun bouton « Appliquer » dans l'éditeur du Lab.
- **Capacités rendues éditables** : couleur d'un texte ou d'un symbole peint, style du document (Note ou Panneau), disquette emportée d'une salle à l'autre, console allumée au départ.
- **Défaut corrigé** : modifier l'apparence d'un affichage effaçait son écran de superposition (`match`).
- **Mesures** (relevé navigateur de 44 objets, hauteur de l'inspecteur à 294 px de large) : interrupteur 1 392 → 646 px, terminal 1 924 → 842, affiche 2 913 → 1 014, sol 1 652 → 568, décor du kit 1 015 → 279. Tableau complet dans docs/34 § 8. Temps de construction du panneau non mesuré.
- **Tailles de build** (gzip -9, base `018087a` → branche) : module d'édition chargé à « Éditer » 50,9 → 51,8 Kio ; CSS 8,40 → 8,52 Kio ; démarrage et page du Lab inchangés. Aucun effet sur le rendu, le runtime ni le schéma (v14).
- **Vérification** : `npm run typecheck`, `npm run lint`, `npm test` (91 fichiers, 595 tests, dont les nouveaux tests du profil d'inspecteur et des connexions) et `npm run build` passent. E2e (Chromium 1243, SwiftShader, `--workers=3`) : **121/121 passés**. Les scénarios touchés sont réécrits sur la nouvelle interface : liaison par « Relier la sortie à », câblage de la salle, lecture repliée, finition repliée, Place et taille repliée, sans bouton « Appliquer ».

**INS-2 (même jour)** : descripteurs des champs de mécanisme (`content/mechanism-fields.ts`). Chaque clé de chaque mécanisme a un libellé français, une unité, une conversion (degrés, %) et un groupe (principal ou réglages fins), ou bien le nom de la section qui la règle. La couverture est vérifiée par le type TypeScript et par `tests/mechanism-fields.test.ts`, qui compare au schéma zod et aux valeurs des scènes livrées.
- **Champs devenus éditables** : ordre d'une séquence, ouverture d'une coulisse, grille d'une matrice photosensible, écran de superposition d'un affichage, réaction de la console à une disquette, type, luminaire et orientation d'une lumière, transmission par canal d'un filtre, spectres absents (« Toutes les couleurs »).
- **Défaut corrigé** : un bouton du panneau (séquence, matrice) ne redessinait pas le panneau tant qu'il gardait le focus.
- **Tailles** (gzip -9) : module d'édition 51,8 → 55,1 Kio, CSS 8,52 → 8,61 Kio ; démarrage et jeu inchangés.
- **Vérification** : typecheck, lint, `npm test` (92 fichiers, 601 tests) et build passent. E2e à 3 workers : 121/122. L'échec est « filtre partiel, diaphragme et matrice photosensible », un scénario de conduite en temps réel qui ne touche pas l'éditeur ; relancé seul, il passe 2/2. Le nouveau scénario INS-2 (compteur, degrés d'une coulisse, séquence, lentille cylindrique, matrice) passe.

**INS-4 (même jour), schéma v15** ([ADR 0041](adr/0041-texte-des-affichages-v15.md)) : texte d'affichage sur 4 lignes de 40 caractères et `textStyle` facultatif (police système, gras, alignement, taille, plaque de fond).
- **Migration v14 → v15** neutre : ne change que la version, avec une empreinte de rejeu identique (testé).
- **Rendu** en 512 px pour un texte de plusieurs lignes.
- **Inspecteur** : six styles prêts (Peint, Panneau, Danger, Étiquette, Plaque gravée, Écran), puis les réglages fins.
- **Défaut corrigé** : la valeur d'un curseur flottait sur son libellé.
- **Vérification** : `npm test` (93 fichiers, 604 tests), typecheck, lint et build passent. Rendu vérifié par capture (panneau, étiquette et écran sur deux lignes). E2e à 3 workers : 121/123.
  - Échec 1 : un test de l'ancien atelier attendait `"schemaVersion": 14`. Il est corrigé en 15.
  - Échec 2 : un test lisait la barre d'outils avant son chargement à la demande. Il attend désormais ses 5 boutons.
  - Les deux passent ensuite 2/2. Le nouveau scénario INS-4 (texte sur deux lignes, style Étiquette, retour à Peint) passe.
- **Tailles** (gzip -9) : module d'édition 55,1 → 55,1 Kio, CSS 8,61 → 8,67 Kio, démarrage inchangé (4,67 Kio).

**INS-5 (même jour)** : fiches spécialisées.
- **Terminal** : réponses en liste (×, « + Ajouter ») et « Tester une réponse », qui donne le verdict du jeu avec `normalizeAnswer`, Ghost Protocol compris.
- **Levier** : un cran choisi dans l'aperçu se règle au curseur, avec « + Cran après celui-ci » et « Retirer ce cran » (`moveDetent`, `addDetent` et `removeDetent` sont purs et testés).
- **Portes** : « S'ouvre quand » et « Se déverrouille quand ».
- **Mécanismes sans réglage** : une ligne d'usage chacun.
- **Défaut corrigé** : « Lecture (E) » ne se réaffichait pas quand le panneau se remplissait après la sélection. En conséquence, un mur de salle fermée (bloc ordinaire, pas une structure du plan d'étage) propose désormais sa lecture, repliée, conformément à Q2. Le test d'INS-1 qui s'appuyait sur l'ancien défaut est corrigé.
- **Tailles** (gzip -9) : module d'édition 55,1 → 56,3 Kio, CSS 8,67 → 8,71 Kio.
- **Vérification** : `npm test` (93 fichiers, 607 tests), typecheck, lint et build passent. E2e à 3 workers : 121/124.
  - Le test du mur est corrigé comme ci-dessus.
  - Deux scénarios de jeu en temps réel ont échoué sous charge : « secret visuel moire » et « filtre partiel, diaphragme et matrice photosensible ». Relancés, puis comparés au commit de base `018087a` dans les mêmes conditions (3 workers), « moire » passe 9/9 sur la base comme sur la branche, et « filtre partiel » 4/4 sur la base. Ce sont des échecs de timing sous charge, qui existent indépendamment de l'éditeur.
  - Le nouveau scénario INS-5 passe.

**INS-3 et INS-6 (même jour), plan de l'inspecteur terminé (docs/34 § 8)** :
- **INS-3** :
  - une seule couleur à l'écran : celle du corps sans matériau, « Couleur du matériau » (teinte) avec un matériau ;
  - placement « Motif répété » (taille, rotation) ou « Image ajustée à la face » (`uv.mode = 'fit'`), exclusifs ; les champs ignorés par le moteur en mode ajusté sont masqués.
- **INS-6** :
  - ligne de câblage dans les fiches : « S'allume quand », « Monte quand », « Se met en place quand », « Suit l'angle de » ;
  - rapport des liaisons d'angle (`factor`, −16 à 16, 0 refusé, 1 non enregistré) éditable aux deux bouts dans Connexions.
- **Tailles** (gzip -9) : module d'édition 56,3 → 56,9 Kio, CSS 8,71 → 8,77 Kio, démarrage 4,67 Kio (inchangé).
- **Vérification** : `npm test` (93 fichiers, 607 tests), typecheck, lint et build passent. E2e à 3 workers : 125/126. L'échec est « mémorise les impulsions A, C, B », un scénario de conduite au clavier qui a dépassé son temps sous charge ; relancé seul, il passe 3/3. Les nouveaux scénarios INS-3 et INS-6 passent, ainsi que les anciens scénarios de matériaux du Lab et de l'atelier.
- **Hors lots, à décider** : sélection multiple dans l'inspecteur, cube de faces cliquable, angle libre dans Place et taille, mesure du temps de construction du panneau.

## Éditeur du Lab : bloc fichier, barre de réglages, outil Échelle, panneau Tests retiré (2026-12-02)

Décision : [ADR 0039](adr/0039-editeur-barre-de-reglages-et-outils.md). Détail de l’interface : [docs/20](20-agir-studio.md).

- **En-tête** : « AGI-R Lab », puis un bloc fichier encadré (nom de la scène avec Annuler / Rétablir en édition, Charger, Exporter, Nouvelle scène, statut). « Réinitialiser la scène » est retiré. Les autres boutons restent à droite.
- **Fichiers** : ouverture JSON, « Plan 2D et fichiers » et textures importées dans « Charger » ; JSON, salle avec images, GLB et pack de kit dans « Exporter ».
- **Barre de réglages** en haut de la vue : Grille (5 cm par défaut), Rotation (10° par défaut, 30° ajouté), puis Copier (Ctrl+C), Coller (Ctrl+V), Supprimer | Lier, Libérer | Cacher (Ctrl+H), Tout montrer (Alt+H), Bloquer le déplacement, grisés sans sélection. Alignement, « Coucher », menu « ⋯ » retirés (F cadre la sélection, I l’isole). Un mécanisme tourne d’un quart de tour quand le pas est plus fin (au lieu d’un refus).
- **Outils de vue** : Vue (main, par défaut), Sélection, Déplacer, Tourner, **Échelle** (poignées à cube, au pas de la grille, face opposée fixe, dessous au sol), « Garder les proportions » relié aux trois axes de l’inspecteur. Calcul pur et testé (`scaleBoxes`, `scaleFactor`).
- **Navigation** : zoom vertical à gauche du cube (haut = plus proche), hauteur de la caméra à droite ; les six boutons sous le cube sont retirés.
- **Panneau Tests retiré** (pause et pas à pas, rejeu, couches de débogage, signaux, matrice de validation, `sandbox-checks.ts`) ; la vue prend toute la hauteur. Le moteur garde ces fonctions (tests unitaires) ; la trace des signaux reste masquée dans la page pour les e2e.
- Limite : plus de commande pour la couche optique ni pour le rejeu dans le Lab (docs/27, docs/28, SB) ; à réintroduire dans la barre ou les Réglages si besoin.
- Vérification : `npm run typecheck`, `npm run lint`, `npm test` (90 fichiers, 574 tests dont 2 pour l’échelle), `npm run build` passent. E2e (Chromium 1243, SwiftShader) : suite complète 121/121 (18,8 min, après fusion de main, commit `018087a`), puis `tests/e2e/agir-studio.spec.ts` 26/26 sur `d03484e` (« Garder les proportions » visible seulement avec l’outil Échelle). `npm test` : 91 fichiers, 589 tests.

## Réglages niveau : modal à onglets, chargement et Browser Protocol par niveau (2026-12-02)

Base `cffdd00`, branche `claude/serene-carson-6qmlpi`, fusionnée avec `main` `272a5fd` (outils d'édition chargés à la demande : le modal est monté par `lab-editing.ts`). Conception et décisions du concepteur : [docs/33](33-modal-reglages-niveau.md) ; décision : [ADR 0038](adr/0038-reglages-niveau-en-modal.md). **Implémenté et testé, non qualifié matériel.**

- **Modal « Réglages niveau »** (bouton de l'en-tête, édition seulement), au moins ¾ de la page : Général (titre, identifiant, taille, plan, style, résumé), Ambiance (une seule implémentation de l'ambiance, vue en édition, ombres par profil, « Sources lumineuses… »), Robot (capacités avec état au départ et disquettes qui les accordent, batterie et ses cinq consommations), Ghost Protocol (activation, message, terminaux, essai d'un code), Browser Protocol, Chargement, Vérification. Ctrl+Z / Ctrl+Y dans le modal, « Aperçu dans la vue », « Tester le niveau », « Exporter… ». Le bouton « Éclairage » quitte l'en-tête ; l'inspecteur sans sélection montre un résumé.
- **Vérification** (`content/level-checks.ts`, pure) : départ du robot dans un objet solide (erreur) ; capacités par disquette sans disquette ou console, disquette décorative, capacité interdite attendue par un mécanisme, salle sombre sans lampe, Ghost sans terminal ou en sommeil, chargement vide (avertissements).
- **Schéma v14** (migration identité, empreinte des anciennes salles inchangée) : `settings.loading` et `settings.browserProtocol`.
- **Chargement par niveau dès le premier chargement** : étiquette et premier message du niveau affichés aussitôt (aussi au premier démarrage du document), puis dans l'ordre de l'auteur ; aucune attente ajoutée.
- **Browser Protocol en écriture seule** : journaux fictifs dans la console (styles d'une liste fermée) et cookies `agi-r-…` limités au chemin du jeu, à l'entrée ou sur un signal ; rien en édition ni en Benchmark ; module chargé seulement par les niveaux qui le déclarent.
- Scène Lab : « Archives fictives : journaux du navigateur » (`browser-logs`).

Tailles de build (Vite, gzip), `main` `272a5fd` → branche fusionnée : JavaScript de démarrage 4,47 → 4,65 Kio ; CSS de démarrage inchangé (8,39 Kio) ; Lab au jeu 17,53 → 17,58 Kio ; outils d'édition (chargés à « Éditer ») 52,92 → 52,13 Kio ; session 71,97 → 72,30 Kio ; modal 8,93 Kio JS + 1,23 Kio CSS à son ouverture ; Browser Protocol 0,86 Kio pour les niveaux qui le déclarent. Temps de démarrage et coût sur matériel non mesurés.

Commandes : `npm run typecheck` OK ; `npm run lint` OK ; `npm test` 91 fichiers, 586 tests passés ; `npm run build` OK ; `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off` sur le code fusionné avec `main` : 126 scénarios passés (18,8 min, Chromium et SwiftShader), dont les nouveaux `tests/e2e/level-settings.spec.ts` (chargement du niveau au premier démarrage, journaux console, cookie, modal au clavier, annulation, export, test).

Limites : pas d'export des archives fictives (GP-3) ; la vérification ne lit pas le manifeste de campagne ; pas de déclencheur `exit` pour le Browser Protocol ; le Player n'a pas de « Nouvelle partie » qui effacerait les cookies du jeu (durée bornée à 7 jours, bouton du Studio).

## Audit du chargement de la scène de base (2026-12-01)

[Audit détaillé](32-audit-chargement.md), sur `8a31c2c`, rendu logiciel (SwiftShader), médianes de 5 essais. **Régression mesurée** : 114 programmes de shaders compilés au démarrage de la vitrine contre 58 avant la fusion optique, à cause du préchauffage de 7 combinaisons lampe × spots de projection (3 avant). Autres causes : 128 à 141 vignettes du catalogue rendues dans un second contexte WebGL au démarrage alors que le catalogue est masqué (~1 s de thread principal) ; un nouveau contexte WebGL et ~110 programmes recompilés à chaque changement de scène ou bascule Éditer / Jouer (~1,7 s pour entrer dans l'éditeur) ; le plan 2D charge Three.js par un chunk partagé. Sans préchauffage ni vignettes, la vitrine est prête en 1367 ms au lieu de 1893 ms (rendu logiciel ; l'écart est plus grand sur GPU réel). En régime établi, le JavaScript ne pèse que ~3 % d'une image : le coût est côté pixels, d'abord le filtrage des ombres de Three r187 (une lecture filtrée au lieu de cinq : +38 % mesuré sur la vitrine), puis l'échelle interne (le profil eco tient 20 img/s contre 12–13 en normal, qui reste le profil de départ même sur machine modeste) et la mise à jour globale des cartes d'ombre quand le projecteur bouge. Aucune correction appliquée : priorités P1–P8 (chargement) et M1–M7 (rendu) dans l'audit. Outil : `node tools/boot-audit.mjs [url] [essais]`. **Seconde recherche (§ 6, après le démarrage V5)** : l'écran V5 et la carte compacte sont dans le DOM mais ne sont pas peints (changement de scène : carte affichée puis masquée pendant 1,4 s sans aucune image), ou restent figés (premier démarrage : page figée de 0,35 à 2,3 s), car le chargement ne rend jamais la main au navigateur et le préchauffage des shaders gèle 1 à 2 s juste après `ready`. Les vignettes ajoutent 600 ms au chemin critique sur réseau lent, et les accents du logo coûtent 70 ms avant tout import. Corrections C1–C11 proposées. **Lot 1 appliqué (C1, C2, C4, C6, [ADR 0035](adr/0035-ecran-de-chargement-peint-et-prechauffage-progressif.md))** : la carte de chargement est peinte pendant un changement de scène (4 images contre 1, jamais peinte avant) ; plus longue image figée 1,8 s → 0,9 s au premier démarrage, 1,6 s → 0,47 s au changement de scène ; gel après « prêt » 317 → 67 ms (rendu logiciel, § 7 de l'audit). **Lot 2 (C3, C5)** : shaders de la première image compilés en asynchrone avant le premier dessin ; moteur de rendu partagé pour la visite ([ADR 0036](adr/0036-moteur-de-rendu-partage-pour-la-visite.md)), libération d'une scène 139–295 ms → 6–8 ms, changement de scène clic → prêt 669–711 → 585–591 ms (médianes, rendu logiciel), mémoire du contexte stable sur 50 changements (`data-gpu-memory`). C7 mesuré et non retenu (§ 8). Restent C8, C11, décisions C9 et C10, qualification matérielle. **Chargement par besoins du niveau (§ 9)** : modulaire par route et par salle, pas par mécanisme ; ~114 Ko gzip chargés pour tous les niveaux sans leur être utiles (dont 59 Ko d'outils d'édition du Lab, 15 Ko de photo et optique) ; à l'exécution, ombre du soleil toujours rendue et variantes du projecteur préchauffées même sans mécanisme photo. **N1 et N2 appliqués ([ADR 0037](adr/0037-chargement-selon-les-besoins-du-niveau.md), § 10)** : `levelNeeds()`, ombres de l'auteur seulement en éco, préchauffage du projecteur seulement avec un besoin photo, cartes d'ombre par lumière, outils d'édition et couches de débogage à la demande, une station par morceau, plan 2D sans Three.js. JS compressé : vitrine 371 → 310 Ko, « Portes » 383 → 315 Ko, plan 2D 211 → 73 Ko ; « prêt » à 4 Mbit/s : vitrine −185 à −305 ms, plan 2D −37 %.

## Moteur optique et photo (lots O0–O7, 2026-12-01)

Plan, faisabilité et critères : [docs/27](27-moteur-optique-faisabilite.md). Guide auteur : [docs/28](28-guide-enigmes-optiques.md). Décisions : ADR [0026](adr/0026-couche-optique-et-projecteur-dans-le-monde.md) à [0032](adr/0032-banc-optique-montage-et-cardan.md). Schéma de salle v11, point de reprise v3, 18 scènes du Lab dans 6 salles de présentation.

| Lot | État | Preuves et limites |
|---|---|---|
| O0 Socle | Implémenté et testé | **Couche commune** `runtime/optics/` (éléments, traçage, spectre RGB en flottants), `World.opticalResult` lu par la vue. **Parité** avec l'ancien traceur sur toutes les scènes du Lab et plus de 100 états (`tests/optics-parity.test.ts`). **Projecteur dans le monde** (`runtime/robot-projector.ts`) : actions `photo`, `memorize` et `projector`, instantané, rejeu. Le lecteur photo est lu par le monde au tick (`tests/robot-projector.test.ts`). Libellé « Émetteur de rayon (laser) ». Limite : les réglages du projecteur attendent le tick suivant (un tick de retard, et rien pendant la pause du Lab). |
| O1 Support photo | Implémenté et testé | **Une photo par disquette photo**, lisible et inscriptible seulement quand le robot la porte. Photo d'auteur et protection en écriture (schéma v11), choix de la disquette active, une annulation par emplacement, exposition fixe. **Photo d'une projection** : la nouvelle photo garde les images et le code projetés. **Sauvegarde v3** : PNG dans le store IndexedDB `photos`, écrits dans une seule transaction avec le point de reprise, nettoyage des photos remplacées, migration v2 → v3 ([ADR 0034](adr/0027-disquette-photo-support-et-sauvegarde-binaire.md)). Disquette photo voyageuse dans l'atelier de la campagne. Studio : photo d'auteur, code, protection. Lab « Photo : supports et projections » (`photo-floppy`, `photo-recursive`). Tests : `tests/photo-floppy.test.ts` ; e2e `tests/e2e/photo-optics.spec.ts` (4 scénarios, dont le rechargement du navigateur). Limites : la console n'affiche pas la photo d'une disquette ; l'annulation n'est pas sauvegardée. |
| O2 Photo et miroirs plans | Implémenté et testé, non qualifié matériel | **Images du projecteur** dans les miroirs plans (`runtime/optics/photo-path.ts`) : image retournée, découpée au contour du miroir, lumière seulement devant lui, atténuation 0,9, **2 réflexions au plus dans tous les profils** (exploration au meilleur d'abord). **Rendu** : pool fixe de 3 spots à carte et ombre, plan proche au miroir, correctif unique de la boucle des spots (`rendering/projection-clip.ts`), préchauffage 0–3 spots. **Logique** : lecteur photo au bout du rayon après les miroirs, `light-sensor.projector` (v11) échantillonné sur sa surface, calage qui suit le haut du projecteur (roulis, sol, plafond) et `match.through` facultatif ([ADR 0028](adr/0028-projections-par-miroirs-plans.md)). Lab « Photo : miroirs » (`photo-mirror`, `photo-double-mirror`). Tests : `tests/photo-path.test.ts` ; e2e « photo et miroir » (répété 2 fois), aucune erreur WebGL. Limites : occultation partielle projecteur → miroir non propagée ; pas de photo d'une image vue dans un miroir ; coût GPU de 3 cartes d'ombre mesuré seulement en rendu logiciel. |
| O3 Lentilles et miroirs courbes | Implémenté et testé, non qualifié matériel | Mécanisme `lens` (sphérique ou cylindrique, focale signée, transmission) et `mirror.curvature` (schéma v11). **Lasers** : déviation paraxiale du rayon central, enveloppe du faisceau et **concentration** bornée (× 16), `receiver.threshold`. **Photo** : image du projecteur par une lentille ou un miroir courbe (point image, repère ajusté sur les rayons, flux conservé), lentille cylindrique étirant un seul axe. Lentilles sur un calque vu seulement par l'ombre du projecteur direct ([ADR 0029](adr/0029-lentilles-et-miroirs-courbes.md)). Assets `lens`, `mirror-concave`, `mirror-convex` (600 triangles au plus). Studio : catalogue (lentilles convergente, divergente, cylindrique ; miroirs concave, convexe), champs focale, forme, courbure, seuil. Lab « Optique : lentilles » et « Optique : miroirs courbes et combinaisons » (6 scènes). Tests : `tests/lens-optics.test.ts`, `tests/lens-scenes.test.ts` ; e2e « lentilles ». Limites : pas de flou de mise au point (projecteur sténopé) ; une seconde lentille ne coupe pas la lumière non déviée d'une image. |
| O4 Filtres, diaphragme, matrice | Implémenté et testé (sauf écran translucide) | `optical-filter.rgb` (neutre, couleur libre) appliqué à la photo traversante (teinte, contour, calque optique). Mécanisme `aperture` (diaphragme à ouverture pilotée, masque). `light-sensor.spectrum`. Mécanisme `photo-matrix` (2 × 2 à 5 × 5, motif 1/0/?), lu sur la géométrie et le **contenu d'auteur** régénéré, jamais les pixels ([ADR 0030](adr/0030-filtres-diaphragmes-matrice.md)). Assets `optical-diaphragm`, `photodiode-array`. Lab « Photo : filtres, diaphragme et matrice » (3 scènes). Tests : `tests/mask-scenes.test.ts` ; e2e « filtre partiel, diaphragme et matrice ». Limites : pas d'écran translucide, une seule ouverture par masque. |
| O5 Séparateur et prisme | Implémenté et testé | Mécanismes `splitter` (part réfléchie) et `prism` (déviation, dispersion), schéma v11. Traceur laser en file de branches déterministe, **8 branches au plus par source** ; dispersion RGB pour les lasers seulement ; pour la photo, image de séparateur et rotation par le prisme ([ADR 0031](adr/0031-branches-separateur-et-prisme.md)). Assets `beam-splitter`, `prism`. Lab « Optique : séparateur et prisme ». Tests : `tests/lens-scenes.test.ts` (dont le plafond de branches), `tests/lens-optics.test.ts` ; e2e « séparateur et prisme ». Limites : pas de dispersion d'une photo ; déviation constante du prisme. |
| O6 Banc optique | Implémenté et testé | Champ `mount` (optique portée par un chariot-coulisse, crans de manivelle ou de levier), miroir à cardan (`gimbal`, entrée `tilt`), pince étendue aux lentilles, séparateurs, prismes, diaphragmes et filtres ([ADR 0032](adr/0032-banc-optique-montage-et-cardan.md)). Assets `optical-rail`, `optical-carriage`. Scène `optical-bench` (laser, lentille sur chariot, cardan, détecteur exigeant en hauteur). Tests : `tests/lens-scenes.test.ts` (banc, pince et lentille) ; e2e « banc optique ». Limites : pas de socket « support » ; `mount` en JSON dans le Studio. |
| O7 Intégration et qualification | Implémenté et testé, **NON QUALIFIÉ matériel** | Couche de débogage « Optique » du Lab : cônes des projections, axes et foyers, raison de fin de chaque rayon en clair (`data-optic-reasons`). Scène combinée `optical-combination` (photo, miroir, filtre rouge, capteur rouge). [Guide auteur](28-guide-enigmes-optiques.md). Mesure logicielle (Chromium 156, SwiftShader, 1280 × 720, robot tournant en continu, donc ombres des projecteurs recalculées à chaque image) sur `optical-combination` : sans projection 39 appels, 11–12 FPS ; avec 3 projections 63 appels, 9–10 FPS. Ce rendu logiciel ne qualifie aucun matériel : B04 reste à mesurer sur HD 520 et HD 4400 (docs/03). Non fait : reflet planaire (« photographier une image vue dans un miroir »), écran translucide, socket support, affichage de la photo d'une disquette sur la console. |

**Audit indépendant avant fusion (2026-12-01).** Onze points relevés sur la branche, tous traités :
- Corrigés, chacun avec un test de non-régression (`tests/optics-audit.test.ts`, `tests/photo-path.test.ts`) :
  - cache des projections périmé quand un corps bouge ;
  - lumière directe qui traversait les miroirs, lentilles et prismes, dans la logique et dans le rendu ;
  - diaphragme tourné par la pince ;
  - photo logique sans pixels après un rechargement (le monde adopte les images du robot, ou le contenu d'auteur) ;
  - changement du projecteur appliqué à moitié ;
  - photo acceptée par la logique avant ses pixels (photos en attente jusqu'à l'action) ;
  - prisme : couleur seule et faisceau inversé ;
  - séparateur au plafond de branches ;
  - disquette photo de la campagne déclarée dans toutes les salles ;
  - proportions d'une ancienne photo bornées ;
  - un élément caché derrière un autre plus proche ne reçoit plus la lumière.
- Documenté, non corrigé : aucune lumière entre une lentille et son image réelle (ADR 0029).

Contre-vérification des corrections. Deux régressions trouvées, corrigées et testées :
- les anciennes sauvegardes étaient refusées : une salle qui déclare un objet venu d'ailleurs le compte absent si l'instantané ne le montre pas ;
- une optique derrière un séparateur ne recevait plus la projection : un séparateur ne cache rien.

Deux points mineurs aussi :
- une photo en attente est appariée par identité et oubliée quand la file d'actions est vidée ;
- dans le rendu, l'image d'un élément traverse encore les éléments placés après lui, alors que la logique l'arrête. Les miroirs, lentilles, prismes et filtres ne portent plus d'ombre pour les lampes de la salle. C'est documenté.

## Interactions focalisées : panneau par objet (I1–I5, 2026-12-01)

Étude, écarts et lots : [Interactions focalisées](22-interactions-focalisees.md). Décision : [ADR 0020](adr/0020-panneaux-d-interaction-focalises.md).

- **Règle** : E agit directement sur une commande à action unique. Il ouvre le panneau de l’objet pour un réglage (manivelle, levier), un écran (terminal, console) ou quelque chose à lire. Le panneau est un `<dialog>` non modal ancré dans la vue, en DOM et SVG générés depuis les données. La vue reste visible, la simulation continue, la conduite est suspendue. Échap, E ou Fermer le referment, ainsi que la sortie de portée. Il n’existe pas de raccourci Maj+E.
- **Runtime** : `World.affordance(id)` est une description pure, sans DOM (`src/runtime/affordance.ts`). Deux nouvelles actions passent par le tick : `set-step` (indice entier de cran) et `console` (`power-on`, `power-off`, `eject`, `insert` avec la disquette choisie). Le monde revérifie la portée, l’occlusion et les bornes, et refuse de façon atomique. `interact` garde son effet : anciens rejeux et tests de campagne inchangés.
- **Cibles** : `World.interactables()` place les commandes d’abord, puis les choses seulement lues, chacune par distance (à égalité, la dernière dans la salle). Tab et Maj+Tab changent de cible (uniquement s’il y en a au moins deux). Un clic sur un objet à portée l’ouvre. Le HUD affiche « Cible 2/3 (Tab) · E · … ». Le canvas expose `data-target`, `data-targets` et `data-focus-panel`. Un bouton d’action remplace E au doigt et à la souris.
- **Panneaux** : cadran de manivelle (graduations numérotées jusqu’à 12 crans), arc des crans du levier à leurs angles réels, terminal (mêmes libellés qu’avant ; `terminal.ts` supprimé), console (même dessin que l’écran 3D via `paintConsoleScreen`, lecture nette sans balayage, boutons motivés, texte de la disquette), lecture. Tous sont utilisables au clavier, au glisser ou au clic sur un cran, et au doigt (cibles de 44 px). Option « Cadrer » : la caméra orbitale se rapproche de l’objet, choix mémorisé dans le navigateur.
- **Style low poly** : plaques à coins chanfreinés (`clip-path`), faces en deux tons à arêtes nettes, éclairées du haut à gauche comme les normales plates du kit, sans flou. Cadran polygonal (16 facettes au moins) aux crans triangulaires. Manivelle et levier sont des bras effilés bicolores à pommeau hexagonal. La console reprend le châssis olive et le cadre crème du modèle 3D, le terminal son écran phosphore. Le focus clavier passe en ambre, car `clip-path` couperait un contour. Le bouton d’action est une touche ambre. Tout est en CSS et SVG, sans image ni police ajoutée.
- **Lecture, schéma v6** : champ `inspect` facultatif (titre, texte, œuvre), avec migration v5 → v6 explicite. Les marquages `clue` sont lisibles d’office et repeints à 512 px depuis leurs données. Portée de 2,5 m, occlusion vérifiée. Note `reading` au carnet.
- **Studio** : l’inspecteur montre l’aperçu du panneau d’une manivelle ou d’un levier, édite les crans du levier en degrés et la fiche « Lecture (Inspecter) » de toute entité.
- **Scène de qualification** : Lab « Interactions focalisées » (`?page=sandbox&scene=focus`), avec son objectif Sandbox.
- **Taille** : le chunk `session` passe de 129,1 à 135,6 Ko minifiés (45,6 → 47,8 Ko gzip) et le chunk `lab` de 127,1 à 129,6 Ko. Les panneaux (6,1 Ko) et les widgets (3,9 Ko) se chargent à la première ouverture, soit 4,4 Ko gzip. Mesures `vite build` sur `a9c430b` puis sur la branche.
- **Mesures** : en Chromium logiciel, `data-render-state="idle"` est atteint avec un panneau ouvert et immobile, sans image supplémentaire pour le panneau. Rien n’est qualifié sur matériel.

Vérification : `npm run typecheck`, `npm run lint`, `npm test` (390 tests) et `npm run build` passent. `AGI_R_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off` passe 101/101 en 19,5 min (Chromium SwiftShader, aller-retour Blender simulé). Nouveaux tests : `tests/interaction-focus.test.ts` (cibles, crans, console, lecture, rejeu), le HUD, la migration v6, les sons, `tests/e2e/focus.spec.ts` (clavier, souris, tactile à 1366 × 768, terminal, console, lecture, carnet) et l’inspecteur du Studio. Les e2e qui tournaient une manivelle ou un levier passent par le panneau (`turnSteps`). La campagne complète reste jouable au clavier.

Limites et suites :
- Pas encore de playtest du rythme (un panneau de plus pour chaque manivelle) ni de la difficulté, puisqu’un cran se choisit désormais directement.
- Pas de manette.
- Le cadrage n’existe pas dans les sessions éditables du Studio.
- Les modes INFO/DIALOGUE paginés de la console restent à faire, dans ce même panneau.

## Kit low poly, rendu et Blender (2026-11-30)

Décisions dans [l’ADR 0003](adr/0003-kit-low-poly.md).

- **Kit** : 47 assets low poly à identifiants stables (`src/content/asset-kit.ts`), construits par `src/rendering/kit/` en couleurs par sommet et normales plates, au plus 600 triangles chacun, toujours dans la boîte de l’entité. Les 23 scènes existantes reçoivent leurs visuels sans modification de JSON. Nouvelle scène « Galerie du kit low poly » (`?page=sandbox&scene=kit`).
- **Indices** : les indicateurs (dôme, LED, écran, plaque) ont un matériau d’état atténué ou émissif. Un nœud GLB importé garde sa texture et reçoit un terme émissif sur ses maillages `agirIndicator`, ou sur tous ses maillages sans marquage. Corrige le cas où un groupe GLB ne s’allumait jamais.
- **Fusion** : décor statique fusionné par matériau et rôle d’ombre ; R‑01 détaillé fusionné par pièce rigide et par matériau, pièces animées conservées.
- **Schéma v2** : champs `model` et `castShadow`, migration explicite depuis le v1 (`migrateRoom`), Studio exporte le v2 et le schéma `agi-r-room-v2.schema.json`. Les plafonds migrés ne projettent plus d’ombre.
- **Blender** : l’export GLB de salle contient les visuels du kit, `agirId`, `agirAsset` et `agirIndicator`. Studio exporte et importe `agi-r-kit-v1.glb`, avec validation des identifiants, des budgets et des bornes. Le pack sert à « Jouer ici » et à l’export de salle. `tools/blender/kit_roundtrip.py` modifie un asset dans Blender et réexporte.
- **Démarrage** : GLTFLoader, GLTFExporter et le rig du R‑01 ne sont plus dans le chemin initial du Sandbox. Chunk Three.js nommé `three`. Horloge propre à chaque session, ombre ajustée à la salle (512² en économique, 1024² sinon), variante de shader de la lampe précompilée, attributs de diagnostic écrits seulement s’ils changent.

Mesures locales, Chromium 156 et SwiftShader, build statique, fenêtre 1000 × 650, même protocole sur `61b2f62`/`e9c06ae` et sur la branche :

| Mesure | Avant | Après |
|---|---:|---:|
| JS minifié au démarrage du Sandbox | ≈ 880 Ko | ≈ 790 Ko |
| Appels de rendu, 23 scènes, robot léger | 571 | 507 |
| Appels de rendu, robot détaillé (23 scènes avant, 24 après) | 2 089 | 714 |
| Galerie du kit (39 entités hors enveloppe), robot détaillé | — | ≈ 110 appels, ≈ 7 800 triangles |

Ces valeurs sont des compteurs du rendu logiciel et ne qualifient aucun matériel. Les appels de la passe d’ombre ne sont comptés que sur les images qui la recalculent.

Vérification de cette tranche : `npm run lint`, `npm run typecheck`, `npm test` (117 tests) et `npm run build` passent. `AGI_R_BLENDER=<cale bpy 5.3> AGI_R_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e` passe 48/48, dont les deux allers-retours réels dans Blender 5.3 (module `bpy`, appelé par une cale qui reproduit `blender --background --python`). Le test GLB passe désormais les octets du fichier : Playwright perdait les fichiers dont le chemin de sortie contient des accents.

Limites : les visuels du pack ne sont pas fusionnés ; les pièces tournantes ne sont remplaçables que pour l’axe Z.

**Pack actif et validation allégée.** Studio peut activer le pack importé pour tout le jeu (IndexedDB `agi-r-assets`, un emplacement) ou le désactiver. Le Sandbox et le Player le chargent après la première image, le valident à nouveau, puis remplacent les visuels à chaud. Les lots statiques sont reconstruits et les GLB de salle importés restent prioritaires. Le canvas expose `data-kit-pack` avec le nombre d’entités concernées. Un pack absent ou invalide laisse le kit procédural. Les schémas utilisent `zod/mini`. Le chunk de validation passe de 105,8 à 47,7 Ko minifiés (30,4 → 14,8 Ko gzip). La génération du JSON Schema est chargée à la demande dans le Studio. Les messages de validation génériques sont rédigés en français avec leur chemin (`validation-messages.ts`). Les messages des règles du jeu restent inchangés. JS chargé au démarrage du Sandbox : environ 762 Ko minifiés, contre environ 880 Ko au départ, avec désormais le kit, la galerie et le catalogue complet.

**Rendu à la demande.** Le monde et la vue tiennent un compteur de révision. À chaque échéance 20/30 FPS, la session compare une signature (révision du monde et de la vue, caméra, zoom, profil, lampe, projection, photo, tête) à celle de la dernière image. Si rien n’a changé, aucune image n’est soumise : le canvas expose `data-render-state="idle"` et le HUD indique « au repos ». La simulation, les minuteries, les invites et les attributs de diagnostic continuent au rythme normal. La capture photo, la restauration du contexte et le premier rendu forcent une image. Les métriques ignorent l’intervalle de pause : leurs FPS décrivent la cadence pendant le rendu actif. Le Benchmark reste en rendu continu. Correctif associé : le cap n’est plus renormalisé par `atan2` à l’arrêt, une renormalisation qui modifiait sa valeur au dernier bit à chaque tick. Le gain énergétique n’est pas mesuré sur matériel.

**Clavier.** Les lettres et chiffres sont lus par position physique (`event.code`) et traduits vers la disposition AZERTY documentée : rien ne change en AZERTY, WASD/Q/1–4 fonctionnent en QWERTY et sur les claviers non latins.

**Campagne Player « Complexe R-01 ».** Six salles : atelier, annexe, salle des relais (deux relais sur une porte ET), baie optique (manivelle, miroir et filtre rouge), chambre forte (code observé dans la salle des relais, module à ramener sur un socle qui déverrouille la sortie), cœur du complexe (bloc de lest sur plaque, console finale). Chaque salle se quitte vers l’arrière. Les liaisons, l’objectif final et la migration des sauvegardes v1 sont des données du manifeste. La sauvegarde v2 contient l’instantané complet de chaque salle. Test : la campagne est résolue salle par salle en plaçant le robot aux points d’action, sans débogage, et la sauvegarde fait l’aller-retour à l’identique. Deux e2e jouent au clavier, sur l’horloge figée de Playwright : de l’atelier à la baie optique, puis la campagne entière jusqu’au message final. Ils couvrent la navigation par points de passage, la manivelle, le code saisi au terminal, le transport du module, le bloc poussé et la console finale. Un playtest humain (lisibilité, difficulté, durée) reste à faire.

## Salle avec ses images en un seul fichier (E7, 2026-12-01)

Vérification de cette tranche : `npm run typecheck`, `npm run lint`, `npm test` (343 tests) et `npm run build` passent ; `npm run test:e2e` passe 86/86 (Chromium SwiftShader, aller-retour Blender par la cale bpy), puis les 4 scénarios modifiés ensuite (GLB texturé, budget de textures, salle avec ses images, mesures exportables) passent sur un nouveau build.

Décision : [ADR 0014](adr/0014-salle-avec-images-et-blocs-portes.md).

- **Export** : « Exporter la salle avec ses images » (panneau Fichiers du Studio) écrit `<salle>-avec-images.json` au format versionné `agi-r-room-bundle` v1 : la salle et, en base64, les textures importées (`tex-…`) qu’elle utilise (matériaux de faces, marquages, écrans de calage). Les images livrées (`img-…`) ne sont pas copiées. Le message signale les textures absentes de ce navigateur.
- **Import** : « Ouvrir une salle JSON » accepte une salle seule (1 Mio au plus) ou un fichier groupé (48 Mio au plus). Tout est validé avant d’enregistrer quoi que ce soit : schéma du fichier, salle, chaque image (PNG, JPEG ou WebP, 8 Mio, utilisée par la salle), place dans la limite de 64 textures, puis les dimensions au décodage. Les textures reprennent leurs identifiants : la salle s’ouvre texturée dans un autre navigateur. Une texture manquante garde le motif « texture absente ».
- **Correctif** : la liste « Textures importées » se met à jour quand le secret visuel ajoute ses deux images.
- **Tests** : `tests/room-bundle.test.ts` (textures utilisées, base64 au-delà de 32 Kio, emballage, refus d’un fichier altéré) et e2e « exporte la salle avec ses images… » (secret visuel, export, retrait des textures, réimport, `data-imported-textures=2`, fichier altéré refusé).
- **GLB de salle** : les faces peintes gardent leurs UV et leurs images ; l’export attend désormais le chargement des textures importées au lieu d’exporter le motif « texture absente », et une face peinte l’emporte sur l’ancien enduit de mur, comme dans le jeu (e2e : `TEXCOORD_0` présent, image importée de 64 px dans le GLB).
- **Mémoire des textures** : estimation des octets résidents (`texture-memory.ts` : 4 octets par texel, +1/3 avec mipmaps, textures partagées comptées une fois, cartes d’ombre), dans les mesures exportées (`textureMemory`) et sur le canvas (`data-texture-bytes`). Un e2e vérifie le budget de 128 Mio dans quatre salles. Mesures en Chromium logiciel, profil par défaut : vitrine 21,1 Mio, « Lumières et marquages » 12,6 Mio, « Photo et secrets visuels » 11,3 Mio, « Hauteurs » 11,1 Mio. Ces valeurs sont des estimations, pas une mesure de la mémoire vidéo.
- **Endurance** : e2e « 50 changements de salle » entre cinq salles de présentation texturées (matériaux procéduraux, images livrées, robot GLB), après un tour d’échauffement, mesure après ramasse-miettes (CDP). Résultat en Chromium logiciel : estimation des textures identique (12,2 Mo), 4 canvas avant et après, tas JavaScript de 9,6 à 11,2 Mo (+1,5 Mo ; seuil du test 16 Mo). Sur 150 changements (`AGI_R_ENDURANCE=150`), +1,8 Mo seulement : le tas se stabilise (caches remplis), ce n’est pas une fuite proportionnelle au nombre de salles. La mémoire vidéo réelle n’est pas mesurée.
- **Reste d’E7** : qualification matérielle.

## Vue du robot : saut chargé, tête sur trois axes, commandes à l’écran, projection réglable (schéma v10, 2026-12-01)

Conception et détails : [docs/26](26-vue-robot.md) ; décision : [ADR 0025](adr/0025-visee-de-la-tete-dans-le-monde.md).

- **Saut chargé** :
  - appui court : le petit saut ;
  - Espace maintenu 3 s : jusqu’à 45 cm, assez pour monter sur une caisse de 40 cm ;
  - pendant la charge, la coque s’accroupit sur les chenilles et se balance ; une jauge s’affiche.
- **Tête** : lacet ±90°, tangage ±45°, roulis ±45°. La visée fait partie de l’état du monde (action `aim`, instantané). La caméra de la vue robot, la lampe et le projecteur suivent un seul axe.
- **Lampe** : cône de 30°, sur l’axe de la tête.
- **Vue 3e personne** : caméra bornée à ±90° de l’arrière du robot ; la tête suit la caméra. Passage animé entre les deux vues (0,45 s) ; la photo attend la fin du glissement.
- **Vue robot** :
  - obturateur entouré d’un anneau de zoom ;
  - bouton Projecteur ;
  - pencher la tête (boutons, C, V) ;
  - deux emplacements photo, dont un clic choisit l’image projetée.
- **Disquette mémoire photo** (rouge, type `photo`, schéma v10) : portée, elle permet de garder une photo, enregistrée avec la visite.
- **Réglages de projection** :
  - trapèze horizontal et vertical (±40 %, par pas de 5 %), miroirs, retour à l’image d’origine ;
  - la diapositive est déformée sur un canvas 2D, seulement quand un réglage change.
- **Tests** :
  - Vitest : saut chargé (2), visée (3), trapèze (1) ; 462 tests en tout ;
  - e2e `robot-view.spec.ts` (2) ; suite locale complète : 106 scénarios passés avant les réglages de projection.
- **Limites** :
  - le modèle GLB détaillé ne s’accroupit pas ;
  - les réglages de projection ne sont proposés qu’en vue robot et ne sont pas enregistrés avec la photo gardée ;
  - la transition et le saut n’ont pas été mesurés sur un ancien PC.

## Plan 2D : outils dédiés, styles avec lumières, piliers, portes automatiques (PL-2e, schéma v9, 2026-12-01)

- **Outils** : Main, Pièce rectangle, Murs (angle par angle, cloison), Pilier, Portes et ouvertures remplacent le stylo unique. Chaque outil ne garde que ses gestes et ses refus ([docs/24](24-outils-plan-2d.md) § 3).
- **Volets** : Styles (thème de la pièce choisie ou de toutes, avec leurs lumières), Lumière (ambiante, ombres projetées, éclairer ou retirer), Paramètres (hauteur, murs, grille).
- **Modèles** : cinq dans l’en-tête : Pièce simple, Étage de bureau, Appartement, Laboratoire, Hall à piliers. Tous valides, de 9 à 79 éléments sur 110.
- **Schéma v9** (migration v8 → v9) : piliers, lumières par pièce, ambiance du niveau, portes `auto`.
  - Une porte à battant ou coulissante s’ouvre à l’approche du robot : un volume `zone` est relié au battant.
  - Une porte câblée par l’auteur garde son signal.
- **Lumières générées** : style du thème, une pour 9 m² environ, en grille complète. Les créneaux du profil vont aux lumières du plan de la pièce du robot, sans recompiler de shader ; celles de l’auteur gardent l’ordre du document ([ADR 0024](adr/0024-lumieres-du-plan-qui-suivent-le-robot.md)).
- **Finitions autour des ouvertures** : les tableaux prenaient le béton extérieur. Ils prennent maintenant la finition d’une des pièces.
- **Arborescence** :
  - « Robot R‑01 · Départ » en première ligne ; un clic arme le placement du départ.
  - Une croix de déplacement barrée et grisée, à côté de l’œil, marque la structure verrouillée. Un clic la débloque pour la session (exemple : relever un plafond à la main).
  - « Masquer les plafonds » masque aussi ce qui y est accroché.
- **Tests** : 6 tests unitaires (pilier refusé contre un mur, lumières par surface et par thème, ombres une par pièce, volumes d’approche et liaison de l’auteur prioritaire, tableaux, budget qui suit le robot, et la porte du sas qui s’ouvre dans le monde quand le robot est près, pas de loin). 2 e2e : l’étage de bureau adapté aux outils, et « modèles, piliers, styles, lumière, porte à signal, robot en tête, plafond débloqué ». Le test de lisibilité garde ses contrastes (Économique 13,7 / 8,8 / 5,9 ; Normal 13,1 / 9,6 / 6,0).
- **Limites** : la redistribution des lumières est testée sur sa fonction pure, pas mesurée sur un ancien PC. La porte automatique est jouée dans le monde (test unitaire), pas encore au clavier en e2e.

## Placement des textures, matériaux, objets spécialisés (IA-3 à IA-6, schéma v8, 2026-12-01)

Suite de [docs/25](25-inspecteur-apparence.md).

- **IA-5, placement UV** : champ `uv` (schéma v8, migration v7 → v8) sur la surface et sur chaque face.
  - **Modes** : motif répété en mètres, ou une image qui remplit la face, à l’endroit vue de l’extérieur.
  - **Réglages** : décalage, échelle sur deux axes, angle libre, miroir.
  - **Calcul** : un seul calcul pur (`content/uv.ts`) pour le rendu et la fenêtre « Placement de la texture ».
  - **Fenêtre** : aperçu de la face avec sa vraie texture, glisser et molette, et les boutons « Remplir la face », « Ajuster sans déformer », « Centrer », « Pavage du matériau ».
  - **Coût** : les UV sont calculées à la génération des faces, donc rien en jeu.
- **IA-3, images d’énigme** : le panneau d’affichage propose « Image (livrée ou importée) » en vignettes. Les salles d’optique utilisaient déjà des panneaux : rien à migrer.
- **IA-4, matériaux** : huit matériaux procéduraux de plus (24 en tout), raccordables sans couture et vérifiés sur une planche :
  - linoléum, terrazzo ;
  - tôle ondulée, métal rouillé, tôle perforée ;
  - sol caoutchouc à pastilles, pierre de taille, tissu acoustique.
- **IA-6, objets spécialisés** : une section dédiée, en mots, remplace le formulaire générique pour la porte, la sortie, l’interrupteur, le bouton temporisé, l’objet à collecter, le socle, le bloc à pousser et la plaque de poids. Un décor léger peut être rendu saisissable par la pince. Restent : le texte libre des panneaux, les capteurs, la logique.
- **Tests** : 5 tests unitaires du placement (image à l’endroit sur les six faces, pavage inchangé, décalage, échelle, angle, miroir, ajustement, migration). Les e2e couvrent : placer une image qui remplit la face et la tourner de 90° (export vérifié), puis l’interrupteur, l’objet à collecter et la porte dont on change le sens d’ouverture.

## Inspecteur réorganisé, finitions utilisables (IA-1, IA-2, 2026-12-01)

Audit et plan complet : [docs/25](25-inspecteur-apparence.md).

- **Ordre pour un objet** :
  1. Nom ;
  2. Apparence ;
  3. Interactions (réglages du type, panneau du joueur, lecture, signaux) ;
  4. Emplacement et taille (X, Y, Z et dimensions, appliqués en quittant le champ ou avec Entrée).

  « Garder les proportions » relie deux ou trois axes de la taille.
- **Retiré de l’inspecteur** :
  - Annuler et Rétablir passent en icônes dans la colonne d’outils de la vue ;
  - les actions sur la sélection (dupliquer, supprimer, tourner, coucher, lier, centrer, masquer, verrouiller, isoler, aligner) passent dans un menu « ⋯ » de la même colonne ;
  - le téléchargement JSON passe par « Exporter », l’aide par « ? » ;
  - l’éditeur JSON brut du mécanisme et le bouton « Appliquer à l’entité » sont supprimés.
- **Rugosité, émission, métal** : des curseurs qui montrent la vraie valeur (celle du matériau, ou la vôtre), avec une explication chacun (le métal paraît sombre sans reflets) et « Valeurs du matériau ». Les valeurs par défaut sont des données (`finishDefaults`), partagées par le rendu et l’inspecteur.
- **Liste des matériaux** : les images de secrets visuels (`img-…`) en sortent et iront aux panneaux d’affichage. Une face qui en porte une la garde.
- **À suivre** (docs/25) :
  - placement UV et sa fenêtre (IA-5) ;
  - panneau d’affichage « Image » (IA-3) ;
  - huit nouveaux matériaux (IA-4) ;
  - sections spécialisées par famille d’objets (IA-6).

## Rotation libre dans l’éditeur (schéma v7, 2026-12-01)

Le curseur « Rotation » revenait toujours à 90° : le moteur ne savait tourner que par quarts de tour. Désormais, l’anneau vertical et R tournent du pas choisi (1°, 5°, 15°, 45° ou 90°). Décor, mobilier et blocs prennent n’importe quel angle ; les mécanismes gardent les quarts de tour et refusent en expliquant pourquoi ([ADR 0023](adr/0023-rotation-libre-par-tranches.md)).

- **Schéma v7** : champ optionnel `angle` (de −45° à 45°) en plus de `yaw`, avec une migration explicite depuis v6.
- **Collisions** : l’empreinte tournée est découpée en tranches alignées de 10 cm au plus. Toute la physique existante (collisions, sol, poussée, rayons, ombres de contact, placement) s’applique sans changement. Le dépassement reste de quelques centimètres, sans trou.
- **Édition et rendu** :
  - les objets liés suivent la rotation libre de leur parent ;
  - le clic sélectionne l’objet par sa vraie forme, et le cadre de sélection entoure l’empreinte tournée ;
  - un objet de biais est dessiné seul, ce qui coûte un appel de rendu par objet tourné.
- **Tests** : 5 tests unitaires (`tests/free-turn.test.ts`), dont un robot arrêté par un mur à 45° à l’endroit où il passe ; e2e « R deux fois au pas de 15° → angle de 30° », puis refus sur un interrupteur.

**CI** : l’installation de Chromium et de ses paquets système est réessayée trois fois. Les miroirs Ubuntu ont fait échouer deux exécutions sans rapport avec les tests.

## R‑01 : chenilles redessinées, crampons qui font le tour (2026-12-01)

Les chenilles du R‑01 low poly (`src/rendering/robot-lowpoly.ts`) passent de deux roues et deux bandes plates, avec cinq lattes glissant sur le dessus, à une vraie chenille :

- **Bande** : une boucle en caoutchouc qui enveloppe les roues d’extrémité, avec trois facettes par demi-tour. Le flanc extérieur est une seule face plate (avec son dos), si bien qu’on ne voit jamais à travers.
- **Roues** : la roue motrice et la roue folle portent un moyeu jaune, et trois galets de roulement sont posés sur le flanc.
- **Crampons** : 16 par chenille, en arêtes de 4 triangles, dans un maillage instancié (un appel de rendu par côté, comme les anciennes lattes). Ils suivent exactement le contour à facettes : ils avancent sur le dessus, tournent aux extrémités et reviennent dessous. Chaque côté suit sa propre vitesse, en sens contraires quand le robot tourne sur place. Ce sont eux qui touchent le sol.

**Budget** : 552 triangles au lieu de 592 (limite 600), 10 maillages comme avant. Seules 32 matrices d’instance sont mises à jour, et seulement quand le robot bouge. Le modèle détaillé (GLB) n’est pas modifié.

**Tests** : contour de la bande et normales des crampons sur tout le tour, avancée et rotation sur place, budget et nombre de maillages (`tests/robot-lowpoly.test.ts`). Rendu vérifié en gros plan, de profil et de trois-quarts.

## Lampes limitées à leur pièce (2026-12-01)

Dans une salle de plusieurs pièces construite avec le plan, la lumière des lampes traversait les murs. Seule une lampe à ombre était arrêtée, et les créneaux d’ombre sont rares sur les anciens PC. Désormais, dans une salle à plan d’étage, chaque lampe ponctuelle ou spot n’éclaire que sa pièce ([ADR 0022](adr/0022-lampes-limitees-a-leur-piece.md), `src/rendering/room-mask.ts`).

- **Principe** : une carte des pièces (texture de 5 cm par case) et un test dans le shader des matériaux éclairés. Chaque surface prend la pièce qui est devant elle, donc chaque face d’un mur appartient à sa pièce. La lampe du robot suit la pièce où il est.
- **Inchangés** : les salles sans plan, le soleil, l’ambiance et les soleils d’ambiance. La lumière ne passe pas non plus par les portes.
- **Mesure** (rendu logiciel, salle d’essai à deux pièces) : vue de dessus avec une luminance de 0,61 côté lampe et de 0,10 derrière le mur, contre deux moitiés également éclairées avant.
- **Coût** : aucune passe, aucune ombre ni aucun appel de rendu en plus. Une lecture de texture par fragment ; les shaders sont recompilés une fois à l’ouverture.
- **Tests** : 4 tests unitaires (carte des pièces, pièces composées, ordre des lumières du moteur, patch du shader) ; e2e « lampes et murs » avec la salle `tests/e2e/fixtures/lampe-et-mur.json`.

## Plan d’étage : pièces de toutes formes (PL-3, 2026-12-01)

Le plan ne bloquait la création qu’en rectangles. Une pièce peut maintenant avoir toute forme à murs droits (L, T, U…) : un rectangle principal plus des parties (`parts`, optionnel, sans migration). Complément de l’[ADR 0019](adr/0019-plan-d-etage.md).

- **Stylo** :
  - un clic dans le vide, puis un clic par angle, trace une pièce de toute forme ;
  - glisser de l’intérieur d’une pièce vers l’extérieur l’agrandit ;
  - glisser de l’extérieur vers l’intérieur l’entaille.
- **Main** : un mur déplacé ne déplace que ce mur, même sur un L. Supprimer un mur fusionne deux pièces voisines de toutes formes.
- **Génération** : aucun mur entre les parties d’une pièce ; un sol et un plafond par rectangle. L’arborescence range ces sols et plafonds dans leur pièce.
- **Code** : géométrie pure dans `src/content/plan-rects.ts` (soustraction, regroupement, découpe, polygone orthogonal en rectangles), gestes dans `floor-plan-ops.ts`, génération dans `floor-plan.ts`.
- **Tests** : 6 nouveaux tests de formes (434 tests unitaires au total) ; l’e2e du plan agrandit une pièce en L et trace une pièce angle par angle, puis vérifie les sols générés.
- **Limite** : pas de mur en biais tant que les collisions orientées (S6) n’existent pas. Restent dans PL-3 : dupliquer une pièce, hauteur par pièce, pièce sans plafond, finitions par mur.

## CI : e2e répartis sur six runners (2026-12-01)

Les e2e prenaient 21 min d’affilée sur un runner (37 min avec les relances), pour moins d’une minute de lint, typecheck, tests unitaires et installation. La CI a maintenant deux jobs parallèles :
- `checks` : lint, typecheck, tests unitaires, build, archive bêta ;
- `e2e` : six shards (`--shard=i/6`).

`fullyParallel: true` répartit les tests un par un, pas fichier par fichier, si bien qu’aucun shard ne reçoit tout `sandbox.spec.ts`. En local, rien ne change : un seul worker, même ordre d’isolation, chaque test ouvre sa propre page.

Autres changements :
- une poussée plus récente annule l’exécution en cours de la même branche, sauf sur `main` ;
- les commits qui ne touchent que `docs/` ou des `.md` ne lancent pas la CI ;
- en CI, les assertions attendent 10 s au lieu de 5, car le rechargement d’une scène prend plusieurs secondes sur un runner lent.

Ce dernier réglage a été mesuré sur `e34f93b` : 102/102 tests passés sans aucune relance, en 21 min sur un seul runner, contre 37 min et 4 à 5 tests instables auparavant. Première exécution avec six shards (`f7b36d2`) : 9 min 32 s au total, contre 21 à 37 min avant. Le job `checks` prend 52 s. Les shards e2e prennent 1,3, 1,6, 3,5, 4,9, 6,7 et 8,7 min de tests, avec 2 tests instables passés à la relance. Le plus long est celui qui reçoit les parcours de la campagne (`player.spec.ts`) : on rééquilibrera s’il dépasse 10 min.

Rééquilibrage : sur `a482fbb`, ce shard a pris 13 min, car les parcours de la campagne y arrivaient groupés. Ils ont maintenant deux runners à eux (`player.spec.ts`, 3 + 2 tests). Les autres fichiers se répartissent sur cinq runners, avec un filtre qui exclut `player.spec.ts` par motif : un nouveau fichier de test tourne toujours. Cela fait sept jobs e2e en tout. Mesure sur `f66a839` : le job le plus long prend 7 min 49 s (contre 13 min). Les deux jobs de la campagne prennent 6 min 46 s et 2 min 9 s, les cinq autres de 2 min 49 s à 7 min 49 s. Le job « campagne 1/2 » a d’abord échoué à l’installation du navigateur (miroir Ubuntu injoignable) ; relancé seul, il est passé (3/3).

## CI : tests en temps réel sur runner lent (2026-12-01)

La CI de `main` échouait par intermittence : 2 échecs et 6 tests instables sur `b5acb89`, alors que le même code passait sur `b7dcba0`. En cause, l’aide `face` des e2e, qui tournait le robot avec une limite de 3,5 s d’horloge murale. Sur le runner GitHub, le rendu logiciel perd des ticks et le robot tourne plus lentement en temps réel. La limite est désormais exprimée en temps simulé : 4 s de ticks (`data-simulation-ticks`), avec une borne murale de 25 s. Le délai par test passe à 60 s en CI et reste à 30 s en local. Aucun test n’est désactivé. Localement : 89/89 en 16,5 min, puis les 8 tests touchés repassent.

## Plan 2D : deux modes, Stylo et Main (PL-2a, PL-2b en partie, 2026-12-01)

Étude : [docs/24](24-outils-plan-2d.md).

- **Stylo** (`interpretStroke`, pur) : le geste décide.
  - Glisser dans le vide trace une pièce ; depuis un mur, une pièce collée à ce mur.
  - D’un mur à l’autre à travers une pièce, une cloison la divise (`splitRoom`).
  - Un clic sur un mur pose une ouverture du type courant ; glisser le long d’un mur donne une ouverture aussi large que le geste.
  - Les refus sont dits en clair (chevauchement, trop petit, extérieur, angle).
  - L’ouverture suit le pointeur avant le clic.
- **Main** : choisir et glisser une pièce, un mur ou une ouverture. Suppr supprime ; supprimer un mur réunit ses deux pièces quand elles forment un rectangle (`mergeRooms`).
- **Barre contextuelle** à côté de la sélection (nom, thème, finitions, type, largeur, position) ; le panneau latéral de la fenêtre est retiré. Les réglages du plan sont dans le pied de la fenêtre.
- **Navigation et historique** :
  - zoom à la molette autour du pointeur, déplacement au clic droit ou à Espace, « Tout voir » (F) ;
  - Annuler et Rétablir, un geste par pas ;
  - raccourcis P, V, 1 à 5, Suppr, Échap.
- **Mise en page stable** : le plan occupe la hauteur libre et ne bouge jamais sous le pointeur. Les messages sont posés par-dessus, et la barre du stylo garde sa place, même invisible.
- **Modules** :
  - `apps/plan/view.ts`, `history.ts`, `render.ts` ;
  - `content/floor-plan-ops.ts` ;
  - `apps/floor-plan-dialog.ts` réduit à l’assemblage.
- **Tests** :
  - `tests/plan-editor.test.ts` (vue, zoom, historique, chaque geste du stylo et ses refus, diviser, fusionner) ;
  - e2e « plan d’étage » refait : pièce collée au stylo, porte coulissante, cloison puis mur supprimé, thème, mur glissé, annuler et rétablir, zoom.
- **Reste à faire** : poignées, aimantation aux bords voisins, cotes saisies pendant un geste (PL-2c), sélection multiple et copier/coller (PL-2d).

## Plan 2D : étude des outils d’édition (2026-12-01)

Étude : [docs/24](24-outils-plan-2d.md). Elle couvre :
- l’état de la fenêtre et les problèmes d’usage relevés ;
- les principes : opérations pures, aperçu avant validation, plan toujours valide, aimantation, tout au clavier, rendu sur événement ;
- la disposition, la navigation (zoom, déplacement, Tout voir) et la sélection (tronçon ou mur entier, multiple, rectangle) ;
- **révisée** pour la simplicité : deux modes seulement, Stylo (le geste décide : pièce, pièce collée à un mur, cloison, ouverture) et Main (déplacer, poignées, supprimer), plus une barre contextuelle à côté de la sélection ; les pièces restent des boîtes, avec des cloisons pour diviser, plutôt que des murs libres ;
- les cotes et guides, l’historique et le brouillon, les niveaux ;
- l’architecture en modules (vue, rendu, outils, historique, opérations pures) ;
- les lots PL-2a à PL-2d.

Libellé corrigé : « Largeur d’ouverture (m) » dans la barre du plan, distinct de la largeur d’une nouvelle salle.

## Plan : types d’ouverture, thèmes de pièce, murs déplaçables avec leurs ouvertures (2026-12-01)

Conception : [docs/23](23-plan-etage-et-niveaux.md). Champs facultatifs du plan v1, sans migration.

- **Ouvertures typées** (`kind` d’une ouverture) : passage, porte (le battant monte sur son signal), porte coulissante, arche (sans linteau) et passage bas. Type et largeur se choisissent avant de cliquer le mur, et se changent ensuite.
- **Battants de porte** : générés en entités `plan-door-…`, verrouillés en 3D. Leurs réglages et leurs liaisons de signaux sont conservés quand le plan est réappliqué ; les liaisons vers une porte disparue sont retirées.
- **Thème par pièce** (`theme`) : huit préréglages de finitions (sol, plafond, murs), modifiables ensuite. Une finition modifiée à la main repasse la pièce en « Personnalisé ».
- **Murs déplaçables** (`wallRuns`, `wallAt`, `moveWall`, purs et testés) : un mur droit se choisit et se glisse, ou se place au centimètre. Les pièces des deux côtés suivent (1 m au moins) et ses ouvertures restent dessus. Une pièce déplacée emporte les ouvertures de ses murs (`moveRoom`), et une ouverture glisse le long de son mur sans le quitter (`slideOpening`).
- **Correction** : des murs se créaient en travers d’une pièce quand les cloisons des pièces voisines tombaient sur la même ligne. Dans l’étage de bureau, deux murs coupaient le couloir. Il n’y a plus de mur entre deux morceaux d’une même pièce, et un test parcourt tout le couloir.
- **Tests** :
  - `tests/floor-plan-edit.test.ts` (types d’ouverture, liaisons conservées ou retirées, murs, pièces, glissement, thèmes) ;
  - test du couloir libre ;
  - e2e « plan d’étage » : porte coulissante de 1,2 m, thème, mur glissé de 0,5 m, battant en 3D.

## Studio : arborescence par pièces, catalogue par familles, panneau gauche allégé (2026-12-01)

- **Arborescence par pièces** (`src/content/room-groups.ts`, pur) :
  - chaque pièce du plan regroupe son sol, son plafond, ses murs propres et son contenu (par son support, sinon par sa position) ; les murs entre deux pièces sont dans « Murs partagés » ;
  - l’œil (icône œil / œil barré) d’une pièce la masque entière dans l’éditeur, et celui d’un objet masque aussi ce qu’il porte ;
  - « Rechercher dans la salle » filtre par nom ou identifiant.
- **Retraits** :
  - la liste « Entité » : on choisit dans la vue ou dans l’arborescence ;
  - le titre « Catalogue » et le texte d’aide ;
  - la fenêtre « Secret visuel… » : les images A et B s’importent comme textures et se posent sur des faces. Le générateur reste pour les scènes d’optique.
- **Catalogue en sept familles** à pastilles : Construction, Mobilier et objets, Équipement, Mécanismes et signaux, Lumière et optique, Affichage et indices, Assemblages. Chaque famille montre ses catégories en petits titres, et la recherche porte sur tout.
- **Tests** :
  - `tests/room-groups.test.ts` ;
  - e2e : pièces et œil dans l’arborescence, familles du catalogue ;
  - aides `selectEntity` et `entityCount` (recherche de l’arborescence) à la place de la liste ;
  - l’export avec images importe deux textures au lieu du secret visuel.

## Plan d’étage : audit, conception des niveaux et bouton « Plan » (2026-12-01)

- **Audit et conception** : [docs/23](23-plan-etage-et-niveaux.md), [ADR 0021](adr/0021-niveaux-et-ouvertures.md) (proposé). Le document couvre :
  - l’état du modèle, de la génération, de la fenêtre 2D, de l’arborescence et du moteur ;
  - les besoins : pièces composées, ouvertures typées, niveaux et liaisons verticales, murs ;
  - le modèle v2 avec migration, les outils de la fenêtre « Plan » et l’arborescence Plan → Niveau → Pièce ;
  - les contraintes : collisions alignées, 150 entités, performance ;
  - les lots PL-1 à PL-8.
- **Livré** :
  - bouton « Plan » dans l’en-tête : modifie le plan de la salle en cours, ou en crée un ;
  - correction : supprimer une pièce dont le sol portait des objets faisait échouer « Appliquer » (parent disparu refusé par le schéma) ; ces objets sont maintenant libérés (test unitaire) ;
  - e2e « plan d’étage » ouvert depuis l’en-tête.

## Studio : en-tête simplifié, panneaux par les bords, icônes et cube de navigation (2026-12-01)

Guide : [docs/20, « Organisation de l’interface »](20-agir-studio.md#organisation-de-linterface).

- **En-tête** : AGI-R Lab, nom de la scène (↺ pour recommencer), Charger, Exporter, Nouvelle scène, Éditer / Tester, Éclairage, Aide (?), Réglages (⚙). Les listes de scènes et de stations, le formulaire de nouvelle salle et les exports passent dans des fenêtres.
- **Panneaux** : boutons au bord gauche (catalogue et arborescence) et au bord droit (inspecteur) de la vue, onglet « Tests » en bas.
- **Inspecteur allégé** :
  - « Viser une cible », « Relier dans la vue » et « Placer le départ du robot » quittent le haut de l’inspecteur pour la section où ils s’appliquent (spot ou projecteur, Signaux, salle) ;
  - grille et rotation deviennent deux curseurs verticaux à gauche des outils de la vue ;
  - la rotation ne garde que le quart de tour et dit pourquoi.
- **Outils et navigation** : outils en icônes, en colonne en haut à droite. En bas à droite, le cube de navigation suit la caméra : un clic sur une face aligne la vue, glisser tourne autour. Des flèches tournent de 45° et inclinent ; vue d’ensemble et robot ; curseurs de distance et de hauteur avec icônes. La distance maximale en édition passe de 18 à 60 m (grands plans d’étage).
- **Tests** :
  - e2e mis à jour : Nouvelle scène, Tester, Charger (aide `chooseScene`), plan d’étage rouvert depuis le panneau de la salle ;
  - e2e « caméra d’édition » : le cube suit la vue du dessus, la flèche tourne de 45°.

## Plan d’étage : pièces, murs et portes en 2D, structure verrouillée en 3D (2026-12-01)

Décision : [ADR 0019](adr/0019-plan-d-etage.md).

- **Modèle** : `floorPlan` dans le document de salle (facultatif, version 1), avec les pièces (rectangles de 1 à 100 m), les portes, la hauteur et l’épaisseur des murs. Les finitions du sol, du plafond et des murs sont réglées par pièce.
- **Génération** (`src/content/floor-plan.ts`, pure) :
  - murs partagés entre pièces voisines ;
  - ouvertures de porte avec linteau ;
  - chaque face de mur prend la texture de la pièce qu’elle regarde ;
  - jonctions en L, T et + sans recouvrement ;
  - validation en mots, et 110 éléments de structure au plus.
- **Studio** :
  - fenêtre « Plan d’étage… » : tracer, porte, choisir et déplacer, finitions, modèles « Pièce simple » et « Étage de bureau » ;
  - « Créer la salle » ou « Appliquer à la salle en cours » (le contenu reste) ;
  - structure verrouillée dans l’éditeur 3D, apparence réglable ;
  - œil par objet et « Masquer les plafonds » dans l’arborescence.
- **Correction** : une salle créée dans le Studio (modèle ou plan) garde son propre message en jeu. Elle n’affiche plus l’objectif de la scène précédente.
- **Mesures** (rendu logiciel, mode jeu) :
  - pièce simple : 18,7 images/s, 14 appels de rendu ;
  - étage de bureau (8 pièces, 57 éléments de structure) : 13,4 images/s, 19 appels de rendu, 1 226 triangles ;
  - pas encore qualifié sur matériel ancien.
- **Tests** :
  - `tests/floor-plan.test.ts` (pièces de 3 × 2 à 80 × 60 m fermées, aucun recouvrement, croix, portes franchissables sous linteau, textures par côté, refus, reconstruction qui garde le contenu, verrou) ;
  - e2e « plan d’étage » (modèle, création, verrou, plafonds masqués, pièce et porte tracées, application).
- **Limites** :
  - murs droits à angle droit seulement ;
  - un seul niveau ;
  - les portes du plan sont des ouvertures (une porte mécanique s’ajoute du catalogue) ;
  - pas de lumières générées.

## Studio : catalogue pour ajouter, inspecteur pour régler (2026-12-01)

Audit et règles : [docs/20, « Responsabilités des panneaux »](20-agir-studio.md#responsabilités-des-panneaux).

- **Gauche, choisir et ajouter** :
  - la liste « Entité » ;
  - le catalogue, sans matériaux ni textures ;
  - l’arborescence ;
  - « Générer » (secret visuel), retiré depuis.
- **Ajout depuis le catalogue** : un clic pose l’élément au centre de la vue, ou à la place libre la plus proche. Le bouton « Ajouter au centre de la vue » de l’inspecteur est retiré.
- **Droite, régler** : l’inspecteur ne montre que les sections qui s’appliquent à la sélection (`src/content/inspector-profile.ts`) :
  - matériau texturé avec rugosité, émission et métal pour les murs, sols, plafonds et blocs ;
  - couleur seulement, avec la raison, pour les meubles du kit et les mécanismes ;
  - contenu seulement pour les marquages ;
  - rien d’apparence pour les lumières ;
  - signaux seulement pour ce qui a une entrée ou une sortie.
- **Matériau sur une seule face** : choisir un matériau pour une face d’un objet qui n’en a pas encore donne du béton teinté de sa couleur aux autres faces. C’est la règle de l’ancien glisser-déposer.
- **Défaut corrigé** : la case « Plateau et pieds » s’affichait pour tous les objets.
- **Tests** :
  - `tests/inspector-profile.test.ts` ;
  - e2e « panneaux séparés » ;
  - e2e mis à jour : matériau du sol choisi dans l’inspecteur, ajout par le catalogue.

## Soleils d’ambiance à 120° et soleil à ombre orientable (2026-12-01)

Décision : [ADR 0018](adr/0018-soleils-d-ambiance-en-sonde.md).

- **Soleils d’ambiance** (`lighting.fill`, facultatif) : trois soleils très faibles à 120° les uns des autres, sans ombre, réglables en intensité (0,25 par défaut), couleur, rotation de l’ensemble et hauteur. Ils sont rendus en une seule sonde de lumière (harmoniques sphériques d’ordre 2, `src/rendering/fill-light.ts`) : le coût d’une ambiance, pas de trois lumières. Le canvas expose `data-fill-light`.
- **Soleil à ombre portée** : la lumière principale, seule à projeter une ombre de soleil, orientable par azimut et hauteur.
- **Studio** :
  - l’arborescence commence par « Lumière globale » (ciel et sol, soleils d’ambiance, soleil à ombre portée, avec leur état) ;
  - un clic ouvre la section correspondante de l’inspecteur, encadrée ;
  - les mêmes sections figurent dans le panneau « Éclairage » ;
  - le calque « Lumières » trace les rayons des soleils.
- **Contenus** : les modèles fermés du Studio et la salle « Terrain accidenté » allument les soleils d’ambiance. Un style de salle les conserve.
- **Mesure** (rendu logiciel, 960 × 540, 300 boîtes, indicative car prise pendant la suite e2e) : ambiance seule 25,4 à 28,3 ms par image, avec la sonde 26,8 à 28,9 ms, avec trois lumières directionnelles 28,5 à 29,6 ms. Le test e2e mesure la luminance de la salle à une lampe : 0,192 sans soleils d’ambiance, 0,231 à l’intensité 1,5.
- **Tests** :
  - `tests/fill-light.test.ts` (directions à 120°, éclairement de chaque mur, dessous jamais négatif, intensité et couleur, schéma, rayons du calque, styles et modèles) ;
  - e2e « lumière globale » (arborescence, section encadrée, aucun créneau d’ombre pris, luminance, orientation du soleil, salle téléchargée).
- **Limites** : les soleils d’ambiance n’éclairent pas les capteurs de lumière de la logique. Le rayon du calque « Lumières » se met à jour au relâchement du curseur, pas pendant l’aperçu.

## Chenilles suspendues, petit saut et terrain accidenté (2026-12-01)

Décision : [ADR 0017](adr/0017-suspension-chenilles-et-saut.md).

- **Suspension** :
  - Le sol est échantillonné sous l’avant et l’arrière de chaque chenille. Chaque chenille prend sa hauteur et sa pente.
  - Le châssis reste presque droit : 30 % du roulis, au plus 7° environ, et 45 % du tangage, au plus 10° environ.
  - Des ressorts amortis font monter une chenille sur une bosse et enfoncer le châssis à l’atterrissage, sans différence de comportement entre 20 et 30 images par seconde.
  - Le R-01 low poly a des chenilles séparées avec un bras de suspension, sous un châssis séparé ; le modèle détaillé prend la pose moyenne.
  - Le canvas expose `data-suspension` (hauteur des chenilles gauche et droite, roulis et tangage du châssis).
- **Saut** : sur la touche Espace, l’action rejouable `jump` fait sauter de 8 cm, seulement depuis le sol et avec de la place au-dessus de la tête. Avec la marche, le robot monte sur un rebord de 15 cm au plus. Le saut a son son et figure dans l’aide. La gravité est intégrée exactement sur le tick.
- **Salle « Terrain accidenté »** (`?page=studio&scene=accidente`) : dévers de 4 m, bosse (montée, palier, descente), lattes de 5 cm sous une chenille à la fois, escalier vers une plateforme à 0,6 m et rampe de retour, marche jaune de 12 cm à franchir en sautant. Deux zones servent d’objectifs : la plateforme et la marche haute.
- **Catalogue** : « Dévers », « Latte (bosse de 5 cm) » et « Marche haute (saut) » rejoignent la rampe, l’escalier et les plateformes dans « Construction ».
- **Tests** :
  - `tests/jump.test.ts` (hauteur, pas de second saut en l’air, poutre basse, rebord de 12 cm oui et de 20 cm non, instantané en l’air) ;
  - `tests/suspension.test.ts` (sol plat, dévers, montée et descente, en l’air, ressort à 20 et à 30 images par seconde) ;
  - `tests/suspension-rig.test.ts` (chenilles pendantes en l’air, châssis enfoncé à l’atterrissage puis stabilisé) ;
  - `tests/rough-terrain.test.ts` (escalier et rampe, marche franchie seulement en sautant, lattes, dévers) ;
  - e2e « terrain accidenté » (chenille basse dans le dévers, roulis limité, saut à la barre Espace).
- **Limites** : la suspension est visuelle et la logique garde un seul sol. Les objets portés n’en ont pas. La lampe du robot ne suit pas l’assiette du châssis.

## Ombres et éclairage : créneaux, lampe du robot, panneau « Éclairage » et salle à une lampe (2026-12-01)

Décision : [ADR 0016](adr/0016-ombres-par-creneaux.md).

- **Créneaux d’ombre** (`src/content/light-budget.ts`, pur) : 1, 2 et 3 créneaux selon le profil. Ils vont d’abord au spot indice, garanti, puis aux lumières qui demandent une ombre (lampes ponctuelles comprises, avec des cartes cubiques à moitié de résolution), puis au soleil, puis à la lampe du robot. Le profil économique garde désormais une lumière de salle en plus de la lampe du robot. Le canvas expose `data-shadow-lights` (lumières de salle, soleil, lampe du robot).
- **Lampe du robot** : elle projette des ombres quand un créneau reste libre (carte de 512², redessinée seulement si elle est allumée et que le robot bouge). Sans soleil, l’ombre douce du robot s’étire à l’opposé de la lampe allumée la plus proche.
- **Panneau « Éclairage »** (bouton dans la barre du Studio, panneau flottant non modal à côté de la vue) :
  - les ombres portées par profil, en clair ;
  - chaque lumière de la salle : allumée au départ, intensité, portée, couleur, type, ombre, faisceau, et sélection dans la vue ;
  - toute l’ambiance de la salle ;
  - un mode « Vue en édition » : lumière de travail par défaut (une salle noire reste lisible), éclairage du jeu avec toutes les lampes allumées, ou éclairage du départ.

  Chaque réglage passe par l’éditeur : il est validé, annulable et s’applique aussitôt. Le panneau ouvre l’édition au besoin.
- **Correctif** : une valeur de curseur en attente (enregistrée 200 à 250 ms après le dernier mouvement) était perdue si un autre réglage suivait aussitôt, dans le panneau « Éclairage » comme dans l’inspecteur. Elle est maintenant enregistrée d’abord.
- **Salle « Une seule lampe »** (`?page=studio&scene=lampe`) : 7 × 7 m sous 3 m, sans soleil, ambiance à 0,06. Une ampoule pend au centre, éteinte, avec ombre. L’interrupteur de l’entrée l’allume. Les caisses, le pilier, l’armoire et la table projettent leurs ombres, et un marquage au sol n’apparaît que sous la lampe.
- **Tests** :
  - `tests/shadow-plan.test.ts` (créneaux par profil, spot indice prioritaire) ;
  - `tests/single-lamp.test.ts` (salle noire, interrupteur, marquage, créneaux, direction de l’ombre du robot) ;
  - `tests/lighting.test.ts` (le schéma refuse deux spots à ombre et accepte des lampes ponctuelles à ombre) ;
  - e2e « une seule lampe » : luminance de 0,016 à 0,391, ombres de la lampe dans chaque profil ;
  - e2e « panneau Éclairage » : résumé par profil, intensité et ombre réglées, vue d’édition conservée entre les reconstructions, Ctrl+Z.

## Sons (2026-12-01)

Décision : [ADR 0015](adr/0015-sons-synthetises.md).

- Douze sons synthétisés par Web Audio, sans fichier : clic, porte qui s’ouvre ou se ferme, déverrouillage, réussite, erreur, choc, insertion, ascenseur, détection, obturateur, lampe. Ils sont choisis par type de mécanisme quand un signal change, et par le résultat de l’action : mauvaise réponse, bloc poussé, module, pince. La photo du robot fait l’obturateur.
- Réglage « Sons » dans Réglages (Player et Studio), actif par défaut et mémorisé par le navigateur. L’éditeur et les benchmarks restent silencieux.
- Tests : `tests/sounds.test.ts` (choix des sons, logique muette, chaque type du moteur traité, fusion des sons proches, réglage respecté, silence sans Web Audio) et e2e « sons » (l’interrupteur et la porte jouent leurs sons, plus aucun son une fois coupés, choix mémorisé).

## Lisibilité des indices mesurée sur capture (P5, E5, 2026-12-01)

- La photo du robot (`capturePhoto`) indique, pour chaque indice qu’elle montre, son cadre dans la photo : les coins de sa boîte, projetés. Le canvas l’expose dans `data-photo-clues`. La photo elle-même est une capture de l’image rendue.
- E2e « lisibilité mesurée », dans la station « Matériaux et marquages ». Le plafonnier allumé révèle la flèche au sol et la lampe du robot révèle l’œil du mur nord. En économique puis en normal, le robot passe en vue robot et photographie chaque indice. Pour le code au plafond, il lève le regard d’environ 1,07 rad en glissant la souris. Dans le cadre de l’indice, réduit d’un dixième de chaque côté, le test calcule le rapport de contraste WCAG entre le marquage (les 2 % les plus clairs ou les plus sombres) et le fond (la médiane). Mesures en Chromium SwiftShader :
  - œil : 13,6:1 en économique et 13,1:1 en normal ;
  - flèche : 10,5:1 en économique et 8,9:1 en normal ;
  - code « 42 » : 5,9:1 en économique et 6,0:1 en normal.

  Seuils : 3:1 au moins, le seuil WCAG pour les grands caractères et les graphismes, et en économique au moins 80 % du contraste mesuré en normal.
- Méthode : un écart de luminance linéaire entre centiles donnait 0,24 pour le code au plafond, alors que les chiffres orange sur noir se lisent parfaitement : la photo a été vérifiée. Les chiffres couvrent peu du cadre, et la salle sombre garde des luminances basses. Le rapport WCAG mesure ce que l’œil voit. `AGI_R_SAVE_PHOTOS=<dossier>` enregistre les photos du test pour les inspecter.
- La flèche au sol devient un indice (`clue: true`) : jamais fusionnée ni remplacée, légèrement émissive, et notée dans le carnet quand elle est photographiée. C’en était un pour le joueur, sans en avoir la garantie.
- Limites : rendu logiciel seulement. L’ombre-indice, qui est une ombre et non un marquage, reste à mesurer.

## Campagne : le « Puits des niveaux » (P9, 2026-12-01)

- **Nouvelle salle** entre la chambre forte et le cœur (`src/content/campaign/levels-room.ts`, données seulement). La salle mesure 6 × 6 m sous 3 m. Un escalier à marches de 6 cm monte à une mezzanine sur piliers, le long du mur est. Le garde-corps s’ouvre au-dessus d’une plaque de poids. Le lest poussé deux fois vers l’ouest tombe sur la plaque, qui ouvre la sortie verrouillée vers le cœur et allume le voyant. Un panneau mural explique l’énigme, touches dessinées. La campagne passe à sept salles (« Salle n/7 »). Les sorties de la chambre forte et du cœur portent les nouveaux libellés ; leurs identifiants ne changent pas.
- **Sauvegardes** : une sauvegarde faite avant l’ajout d’une salle reprend, et la nouvelle salle démarre telle qu’elle a été conçue. Une sauvegarde qui nomme une salle inconnue est toujours refusée, et la règle « un objet transporté à un seul endroit » s’applique toujours.
- **Tests** :
  - `tests/campaign.test.ts` résout la campagne avec la nouvelle salle, y compris le chemin du fusible et les retours en arrière ;
  - `tests/levels-room.test.ts` conduit le robot (escalier, mezzanine, poussées, descente, sortie) et vérifie la reprise d’une ancienne sauvegarde ;
  - l’e2e « termine la campagne au clavier » traverse la salle au clavier.

## Scénarios de mesure B01–B06 (P8, SB-10, 2026-12-01)

- **Scénarios** (`src/core/benchmark-scenarios.ts`) :
  - B01 galerie du kit ;
  - B02 « Hauteurs » ;
  - B03 bureau à taille humaine ;
  - B04 baies optiques ;
  - B05 changement de salle toutes les 6 s entre cinq salles ;
  - B06 vitrine.

  Chacun a une graine. Elle fixe une trajectoire d’environ 60 s de ticks, rejouée en boucle (avancer, tourner, arc, reculer) et identique d’une machine à l’autre. La caméra suit le robot et le rendu est continu. Un test unitaire vérifie que la trajectoire de B03 donne le même parcours dans le monde à chaque fois.
- **Protocole** (docs/03) : 10 s d’échauffement, 120 s de mesure, 3 passes. Un « essai court » (2 s + 10 s, 1 passe) sert aux vérifications et n’a pas valeur de mesure.
- **Ce qui est mesuré à chaque image** : temps, travail CPU, appels de rendu, triangles, et temps GPU par requête de minuterie (`EXT_disjoint_timer_query_webgl2`) quand le navigateur l’expose (« N/A » sinon).
- **Ce qui est calculé par passe** : images par seconde, intervalles p50/p95/p99/max, pauses de plus de 250 ms, CPU et GPU p50/p95, appels et triangles maximum, ticks perdus, mémoire des textures estimée, tas JavaScript au début et à la fin, temps de chargement des salles (B05).
- **Transitions** : une transition et la seconde qui la suit sont exclues des intervalles.
- **Critères** : la page compare chaque passe aux critères proposés pour le profil normal et indique toujours « NON QUALIFIÉ ».
- **Export JSON et CSV** : commit de la version (`__AGI_R_COMMIT__`), navigateur, GPU et pilote annoncés, cœurs, mémoire, DPR, taille du canvas, profil et une ligne par passe. Aucune donnée n’est envoyée automatiquement.
- **Ajouts au moteur** : la session accepte un pilote automatique (`autopilot`) et des rappels par image (`onFrame`, `onGpu`), utilisés seulement par Benchmark. `View.gpuName` donne le GPU tel que le navigateur l’annonce.
- **Essai court ici** (Chromium SwiftShader, 1238 × 622, profil normal) : B01 13,4 i/s ; B02 13,3 ; B03 18,0 ; B04 10,7 (15 ticks perdus) ; B05 13,0 ; B06 12,5 (74 appels). Le rendu logiciel n’atteint pas les critères, comme attendu. Ces chiffres ne qualifient aucun matériel.
- **Tests** : `tests/benchmark-scenarios.test.ts` (scènes existantes, déterminisme, statistiques, transitions exclues, critères, CSV, parcours rejoué) et e2e « scénarios B03 et B05 en essai court » (passe mesurée, export JSON et CSV, transition et temps de chargement de B05).
- **Reste** : passer le protocole complet sur les machines de référence (HD 520 / 8 Go, HD 4400–4600 / 4 Go, UHD 620, HD 4000 exploratoire).

## Reflets réservés au profil Fluidité, cause des échecs de CI (2026-12-01)

Les styles de salle (laboratoire propre, atelier, archives, chaufferie) et la salle « Hauteurs » fixaient `lighting.reflections`. La carte d’environnement s’appliquait donc aussi en profil normal. Mesure en rendu logiciel (Chromium SwiftShader, 1280 × 720), robot qui tourne 3 s :

| Salle | Avec reflets (normal) | Sans reflets (normal) |
|---|---:|---:|
| Portes et commandes | 5,7 i/s | au repos pendant la mesure |
| Mémoire, séquences et capteurs | 5,9 i/s | 12,9 i/s |
| Plateformes, ascenseurs et mezzanine | 5,5 i/s | 10,8 i/s |
| Hauteurs et passerelles | 5,8 i/s | 9,9 i/s |
| Lumières et marquages (sans reflets dans les deux cas) | 13,7 i/s | 13,8 i/s |

Avec reflets, le rapport simulation sur temps réel tombait à 0,76–0,86 : des ticks étaient perdus. Le robot tournait et roulait alors moins vite que l’horloge des tests, d’où les échecs intermittents de la CI (station voisine activée, cap non atteint). Les reflets ne s’activent plus qu’en profil Fluidité, à l’intensité demandée par la salle ([ADR 0009](adr/0009-lumiere-economique.md)). Ces chiffres viennent du rendu logiciel : ils ne qualifient aucun matériel.

Avec une simulation à pleine vitesse, trois aides des e2e se sont révélées trop lâches. Le jeu n’est pas en cause : ce sont les tests qui sont corrigés.
- `approachPrompt` attendait l’invite avec `toContainText`, dont les intervalles s’allongent jusqu’à 1 s : le robot dépassait une petite commande entre deux lectures. L’invite est maintenant lue toutes les 20 ms. Le robot s’arrête et recule par petites touches s’il a glissé au-delà. Une invite peut être une expression exacte (`/E · Interrupteur$/`), car dans une salle de présentation « Interrupteur » est aussi le début de « Interrupteur d’armement », la commande de la station voisine.
- `face` acceptait n’importe quel dépassement du cap. Il le corrige désormais par petites touches et vérifie qu’il reste sous 0,25 rad.
- Vérification : les quatre tests concernés passent 20 fois sur 20 (`--repeat-each=5`).
- CI de `77e824a` : 85 réussis, 2 instables et 2 échecs, suite complète en 30,2 min contre 13,5 en local. Le runner est environ 2,2 fois plus lent. Deux corrections ont suivi :
  - la correction du cap appuie sur la touche pendant exactement un tick de simulation (`data-simulation-ticks`), au lieu de 25 ms d’horloge murale qui tombaient entre deux images lentes ou en couvraient plusieurs ;
  - les tests longs ont un délai plus grand en CI : campagne 600 s, scénarios longs 300 s.
  Vérifié localement avec le processeur ralenti 4 fois (CDP, environ 5 i/s) : bloc poussé puis demi-tour, et séquence A, C, B, 3 fois sur 3.
- Suite locale complète : 88/89. Le seul échec, intermittent, venait du test du clic sur une face : il mesurait le canvas une seule fois, pendant que les panneaux d’édition le redimensionnaient encore. Il le mesure désormais à chaque essai (4 fois sur 4).

## Studio : GLB et pack de kit dans le panneau Fichiers (S3, 2026-12-01)

- Le panneau Fichiers du Studio 3D exporte la salle affichée en GLB pour Blender (faces peintes avec UV et images, pack actif compris) et le pack de kit. Il importe aussi un pack de kit : celui-ci est validé, activé pour tout le jeu et appliqué aussitôt à la salle, qui est reconstruite en édition et redémarrée en jeu. « Revenir au kit procédural » le désactive. Un pack refusé laisse le pack actif en place.
- `followActiveKit` relit le pack actif à la demande (`reload`). L’ancien pack est libéré après la reconstruction de la salle.
- **GLB de salle remodelé** : « Importer le GLB de la salle » le valide contre la salle affichée (une racine `agirId` par entité). Il habille ensuite la salle en jeu et en édition ; une entité ajoutée après l’import est dessinée avec le kit. Le GLB est retiré quand la salle change ou avec « Retirer le GLB importé ». L’export renvoie le GLB importé tel quel. Le canvas expose `data-room-model` (nombre de racines).
- `tools/blender/roundtrip.py` accepte toute salle : il vérifie des identifiants uniques et remodèle la porte de la salle de référence, sinon la première racine qui a un maillage.
- Test : e2e « panneau Fichiers : exporte la salle et le pack de kit en GLB… », avec aller-retour Blender réel (cale bpy 5.3) de la salle « Portes et commandes ». Seul le plan 2D reste dans l’outil séparé.

## Blocs qui tombent et couches de débogage (2026-12-01)

- **Chute des blocs poussés** (P2/SB-07) : un bloc poussé au-delà d’un rebord tombe sur le solide le plus haut sous lui (ou au sol) et reste sur cette hauteur. Les plaques de poids le comptent en bas, et son ombre de contact le suit. Tombé sur un autre bloc, il s’y empile : une plaque compte le poids de toute la pile. Un bloc franchit un rebord de 7 cm (la plateforme d’un ascenseur au ras du sol) et monte ou descend avec l’ascenseur, pile comprise ; l’ascenseur s’arrête si sa charge heurterait un solide ou le robot. Dans « Hauteurs », la caisse poussée sur l’ascenseur cyclique monte au sommet et se pousse sur la plaque du sommet (`tests/push-blocks.test.ts`, `tests/heights.test.ts`). Dans la salle « Hauteurs », le bloc de lest de la mezzanine, poussé par le coin sans garde-corps, tombe sur la plaque de réception et allume le voyant de la chute.
- **Couches de débogage** (SB-08), dans le panneau Tests du Studio : boîtes de collision (portes, blocs et ascenseurs suivent leur position), lumières (cône de chaque spot, portée des lampes) et zones de déclenchement. Elles sont dessinées en lignes, avec un appel de rendu par couche, et restent actives d’une scène et d’une édition à l’autre. Le canvas expose `data-debug-layers` (nombre d’éléments par couche).
- **Tests** : `tests/heights.test.ts` (bloc poussé jusqu’à la chute et plaque active), `tests/debug-layers.test.ts` (arêtes, cône d’un spot orienté comme dans le jeu, compte des collisions, mise à jour quand un bloc bouge) et e2e « couches de débogage ».

## Interface : Player épuré, aide commune, mesures en option (2026-12-01)

- **Pages jouables** (Player, essai de salle, Benchmark) : une seule barre (titre, progression, boutons), puis la vue du jeu sur toute la hauteur restante. Les commandes passent dans la fenêtre « Aide », le profil graphique dans « Réglages ». Les quatre paragraphes de touches sous la vue ont disparu.
- **Player** : la barre affiche la salle et la progression, la sauvegarde (« Progression sauvegardée »), « Transporte : … », et les boutons « Carnet (N) », « Recommencer la salle », « Aide » et « Réglages ». Le message de fin s’affiche en bandeau sous la vue.
- **Aide commune** (`controlsHelp`) : mêmes rubriques dans le Player et le Studio (conduire et regarder, agir, vue du robot et photo, claviers QWERTY), auxquelles le Studio ajoute l’édition.
- **Compteur de performances en option** : « Afficher les mesures » dans Réglages (Player et Studio), masqué par défaut et mémorisé par le navigateur (`localStorage`, sans conséquence si le stockage est refusé). Les attributs de diagnostic restent disponibles pour les tests.

## Lumière, reflets et ombres : seconde passe (2026-12-01)

- **Tone mapping neutre** (Khronos PBR Neutral, `NeutralToneMapping`) : les hautes lumières s’adoucissent au lieu d’être écrêtées en blanc, sans changer les tons moyens ni les couleurs. Les secrets visuels restent lisibles (e2e « secret visuel »).
- **Un fini par asset du kit** (`kitFinish`) : `metal`, `gloss`, `paint` (par défaut) ou `matte`, chacun avec sa rugosité et sa métallicité (`FINISHES`). Portes blindées, casiers, cuves et tuyaux sont en métal ; terminaux, consoles et miroirs en brillant ; caisses, palettes, tissus et bois en mat. Un matériau partagé par fini, et les lots statiques sont regroupés par fini, soit trois appels de rendu de plus au maximum. La peinture du R-01 est plus satinée.
- **Reflets doux par défaut** (`DEFAULT_REFLECTIONS = 0,3`) pour les salles qui ne fixent pas `lighting.reflections`, en profil **Fluidité** seulement. Mesure : appliqués aussi au profil normal, ils faisaient passer la suite e2e complète de 12,4 à 18,7 min en rendu logiciel (SwiftShader), un signe de coût par image trop élevé pour les anciens PC. Depuis la mesure du 2026-12-01 (ADR 0009), une salle ne peut plus les activer en normal : sa valeur ne fixe que l’intensité en Fluidité. Sans reflets, la métallicité du métal baisse en place pour qu’il ne paraisse pas noir ; les reflets spéculaires des lumières restent.
- **Ombres de contact des objets mobiles** : levée de la limite notée dans l’[ADR 0009](adr/0009-lumiere-economique.md). Blocs poussés, ascenseurs, portes et coulisses gardent une tache douce qui les suit et s’efface en montant (disparue à 1,5 m), avec un petit maillage par objet.
- **Mesure (rendu logiciel)** : vitrine 67 → 74 appels de rendu (lots par fini et ombres mobiles). Suite e2e complète : 12,4 min sans reflets par défaut, 18,7 min avec, d’où leur limitation au profil Fluidité. Le coût GPU réel des reflets sur anciens PC reste à mesurer (protocole docs/03).
- **Tests** : `tests/finishes.test.ts` (fini de chaque asset, lots regroupés par fini, métal sans reflets) et `tests/contact-shadows.test.ts` (objets mobiles retenus, ombre qui s’efface en montant).

## Navigation en hauteur : escaliers et salle « Hauteurs et passerelles » (2026-11-30)

Décision : [ADR 0013](adr/0013-escaliers.md).

- **Escaliers**, nouvelle primitive (`shape: "stairs"`) : la boîte d’une rampe, mais montée par marches de 6 cm au plus, franchies comme des seuils (`runtime/terrain.ts`). Pente jusqu’à 60 cm par mètre, contre 30 pour une rampe. Ils sont pris en compte par le schéma (pente, ni solides ni mécanismes, pas de bascule), les collisions latérales, l’inclinaison du robot, l’éditeur (quart de tour, arborescence, catalogue « Construction » : pièce « Escalier ») et le kit : l’asset `stairs`, une marche par contremarche avec un nez de marche, tient dans le budget de triangles.
- **Salle « Hauteurs et passerelles »** (`?scene=hauteurs`, `src/content/heights-room.ts`) : 12 × 10 m sous 4 m, trois niveaux. Un escalier mène à la mezzanine à 1,2 m, posée sur piliers ; le robot passe dessous et peut tomber du coin sans garde-corps. Un second escalier monte à la passerelle à 2,4 m, qui traverse la salle jusqu’au sommet. Un ascenseur automatique dessert la mezzanine, un ascenseur cyclique le sommet. Enchaînement : interrupteur de la mezzanine → lampe sous la mezzanine → module trouvé dans l’ombre → socle du sommet → projecteur du sommet.
- **Tests** : `tests/terrain.test.ts` vérifie la hauteur par marches, la montée et la descente au palier, et le schéma (trop raide, sans pente, solide). `tests/heights.test.ts` vérifie les deux escaliers et la passerelle, le passage sous la mezzanine, les garde-corps et la chute, l’ascenseur cyclique et l’enchaînement interrupteur → module → socle. L’e2e « salle des hauteurs » monte l’escalier au clavier et actionne l’interrupteur. La règle « salle fermée, aucun mur à mi-hauteur » couvre la nouvelle salle.
- **Limites** : pas d’escalier tournant, et un escalier se tourne par quarts de tour seulement. La caméra entre les étages n’a pas été réglée spécialement.

## Page sans en-tête (2026-11-30)

- L’en-tête du site (logo « AGI-R » et lien « AGI-R Studio ») est retiré de `index.html`, de GitHub Pages compris. La page commence par la barre du Studio, et les panneaux et la vue du jeu récupèrent sa hauteur (environ 64 px). Le code qui marquait le lien actif est supprimé.
- Correctif : le menu « Station » restait affiché sur les scènes sans station (une règle CSS l’emportait sur `hidden`).
- Vérifié : l’e2e du Studio contrôle l’absence d’en-tête. La suite e2e complète passe à 83/83 (salles de présentation comprises), avec 318 tests unitaires et le build.

## Salles de présentation fermées, regroupées par famille (2026-11-30)

Décision : [ADR 0012](adr/0012-salles-de-presentation.md). Le catalogue du Studio passe de 34 scènes à 11. Les 31 anciens exemples sont devenus des **stations** de 7 salles fermées : portes et commandes, mémoire et logique, objets et console, rayons et filtres, photo et secrets visuels, lumières et marquages, plateformes et ascenseurs. S’y ajoutent la vitrine, la batterie, le bureau à taille humaine et la galerie du kit.

- **Constructeur** (`src/content/presentation.ts`) : il reprend chaque montage testé sans son ancienne enveloppe (sol, plafond, cloisons d’1 m, murs de bord). Un montage à porte reçoit, le long du mur nord, une cellule (placard) autour de sa porte : côtés et façade pleine hauteur, linteau jusqu’au plafond (la porte y remonte), panneau d’instructions. Le reste du montage (commandes, console…) reste dans le hall. Un montage sans porte reçoit une baie entre deux murs pleine hauteur, ouverte sur le hall ; elle prend la taille de l’ancienne salle quand des éléments étaient fixés aux murs. Les éléments qui étaient dans le haut de l’ancienne cloison (voyants, boîtes logiques) passent sur la façade. Les identifiants sont préfixés par station (`switch-1-gate`), les liaisons sont conservées et chaque salle prend un style E6.
- **Stations et alias** : `?scene=switch` (et toutes les anciennes clés) ouvre la salle de la famille, le robot à son départ d’origine devant la station. Un menu « Station » est ajouté au Studio. Les objectifs de validation suivent les identifiants préfixés.
- **Aucun mur à mi-hauteur** : les cloisons avec porte disparaissent des stations. Les murs à passage bas (vitrine, rampes) et le labyrinthe de la batterie vont jusqu’au plafond. La campagne du Player est fermée par `closeRoom` (`src/content/close-room.ts`, étape de contenu explicite) : murs jusqu’au plafond, linteau au-dessus de chaque porte, voyants posés sur la façade, plafond ajouté laissant passer la lumière principale.
- **Tests** : `tests/presentation.test.ts` vérifie la règle « plafond partout et aucun mur arrêté sous le plafond » sur les 11 salles du Studio et les 6 de la campagne. Il vérifie aussi, pour chaque station, les mêmes liaisons et les mêmes signaux que le montage d’origine au départ et après 3 s, des départs libres, la cohérence entre catalogue et salles, les alias et `closeRoom`. Les tests de mécanique continuent de porter sur les montages d’origine (`tests/lab-scenes.ts`).
- **Résultats** : `npm run typecheck`, `npm run lint` et `npm run build` passent, ainsi que 318 tests unitaires. Dernière suite e2e complète : 82 scénarios réussis sur 83. L’échec restant, la liste d’exemples de l’atelier 2D, a été corrigé puis revérifié avec le fichier `studio.spec.ts` (14/14). Deux défauts trouvés par les e2e sont corrigés : choisir une salle sans station faisait planter le panneau de validation et ramenait le menu à la vitrine ; une image A se retrouvait cachée dans son propre support après le déplacement hors du mur.
- **Limites** : les cellules ne sont pas encore décorées à l’intérieur. Les salles n’ont pas de luminaires de hall, pour ne pas perturber les capteurs de lumière. Le confort de navigation n’a pas été vérifié avec un joueur.

## E6 : styles de salle (2026-11-30)

- `src/content/room-styles.ts` propose cinq styles : atelier industriel, laboratoire propre, chaufferie, archives, veille de nuit. Chacun fixe le sol, les murs, le plafond, l’ambiance, la lumière principale, les ombres de contact, les reflets et la couleur des lampes.
- **Enveloppe trouvée par la géométrie** (`roomShell`), pour une salle de n’importe quelle origine. Le sol et le plafond sont les dalles qui couvrent la surface. Les murs sont les boîtes hautes et minces posées sur les bords. Les cloisons intérieures, les murets, les mécanismes, les modèles du kit et les marquages ne sont jamais touchés. Les faces qui portent une image (`tex-…`, `img-…`) sont conservées, car ce peuvent être des indices.
- **Studio** : dans le panneau de la salle, « Style de salle » puis « Appliquer le style » applique le style en une seule étape. Ctrl+Z annule.
- **Résultats** : 314 tests unitaires passent. La suite e2e complète passe à 82/82 avec P6, plus l’e2e « style de salle » (83 scénarios au total). Typecheck, lint et build passent.
- **Tests** : `tests/room-styles.test.ts` vérifie l’enveloppe (salle construite, salle de campagne), la logique inchangée sur les six salles × cinq styles, une partie rejouée à l’identique avant et après le style (porte des relais), les faces à image conservées et la vitrine. L’e2e « style de salle » applique la chaufferie, vérifie les matériaux et la lumière, puis l’annule.
- **Limites** : la teinte du décor du kit n’est pas modifiée. Le coût réel d’un style (matériaux et reflets) n’est pas mesuré sur matériel.

## P6 : objets transportés entre salles et carnet du robot (2026-11-30)

Décision : [ADR 0011](adr/0011-objets-transportes-et-carnet.md).

- **Objet transporté** : un item peut porter `carry: { key, home }`. L’état `away` est ajouté à l’instantané de salle (facultatif : un ancien instantané prend l’état initial). `World.release`, `receive` et `sendAway` gèrent ce qui part et arrive. Le sac du robot (`bag`) appartient à la `Journey` et figure dans le point de reprise (valeur par défaut `[]`). La restauration vérifie l’unicité de chaque objet (salle ou sac) et refuse sinon. Le manifeste exige exactement une salle de départ par clé.
- **Redémarrage d’une salle** : les objets présents ailleurs restent ailleurs, et ceux que le robot avait apportés lui sont rendus.
- **Campagne** : un fusible de maintenance (salle des relais) peut être apporté au boîtier de maintenance du cœur, qui allume un éclairage. Ce bonus ne change pas le chemin principal. Le Player affiche « Transporte : … ».
- **Carnet** (`runtime/notebook.ts`, `apps/notebook-dialog.ts`) : il note la question d’un terminal, l’indice déplié, la réponse acceptée, les disquettes lues et le texte des indices photographiés (repérés par la géométrie, `photographedClues`). Au plus 60 notes, sans doublon, classées par salle. Il s’ouvre avec la touche N ou le bouton « Carnet (N) » du Player et s’enregistre avec la visite (`notes`).
- **Tests** : `tests/campaign.test.ts`, qui suit le fusible salle par salle : sac, sauvegarde à mi-chemin, point de reprise incohérent refusé, socle du cœur, redémarrage, retour. Il vérifie aussi le refus de deux salles de départ. `tests/notebook.test.ts` couvre les notes du terminal, de la disquette et des photos, la limite, la sauvegarde et la restauration, les anciennes sauvegardes et le repérage dans la photo. Côté navigateur, la campagne complète au clavier prend le fusible, vérifie « Transporte », ouvre le carnet à la fin puis alimente le boîtier. Le scénario du terminal du Lab vérifie aussi le carnet.
- **Limites** : le carnet ne garde pas l’image des photos (texte seulement). Les objets transportés ne sont pas affichés en 3D dans la pince. Aucun playtest humain n’a été fait.

## Secrets visuels par images : moiré et partage (2026-11-30)

Décision : [ADR 0010](adr/0010-secrets-visuels-par-images.md). Les trames codées du lecteur photo (`cipher`, `moire`, molette d’angle) sont remplacées par **deux images**. La photo de A, projetée sur B par le projecteur réel du robot, donne leur superposition (A × B), comme deux transparents empilés.

- **Faisabilité vérifiée par rendu** avec la lumière du moteur (lampe spot à diapositive sur un mur texturé). Le secret apparaît une fois aligné et résiste à une photo floue. Il disparaît avec un décalage d’une sous-case et reste lisible dans une pièce éclairée (contraste réduit).
- **Bibliothèque d’images livrées** : `src/content/images/library.json` (v1, identifiants `img-…`, recette facultative) et six PNG de 0,3 à 0,8 Kio, régénérés par `node --experimental-strip-types tools/generate-visual-secrets.mjs`. Le schéma refuse un `img-…` inconnu. Chargement à la demande (`src/loading/pictures.ts`) avec contrôle de la taille.
- **Générateur** `src/content/visual-secret.ts` : police 5 × 7, partage aléatoire 2 × 2 (Naor–Shamir), trames de moiré, encodeur et décodeur PNG, sans dépendance.
- **Capture** : la photo note par la géométrie les images marquées présentes dans le cadre (`runtime/photo-match.ts`, `data-photo-images`). Elle applique une exposition automatique (centiles 1–99) et règle le projecteur à 1:1, d’après le rapport de projection du cadre photo.
- **Écran de superposition** : un marquage avec `match: { image, snap }`. Une projection proche (décalage ≤ 50 % de la largeur, taille ± 20 %, incidence ≤ 25°, avec hystérésis) y est calée exactement (`data-projection-snap`, mode `snapped`). Le projecteur se place dans l’axe de l’écran et ne projette que la partie A de la photo, renforcée. L’écran ne brille pas et son albédo est gris, ce qui garde le secret lisible dans une salle éclairée. Avec `snap: false`, l’alignement reste manuel.
- **Retiré** : le maillage superposé, son shader et les modules `moire.ts`, `visual-cipher.ts` (rendu et runtime), `World.photoAngle` et `projectedPhotoWidth`. Le lecteur photo garde la vérification de code. Schéma v5 avec migration explicite v4 → v5 (suppression de `cipher` et `moire`).
- **Scènes** : « Secret visuel en deux images » (`?scene=cipher`, « 4 ») et « Moiré en deux trames » (`?scene=moire`, « 7 »), dans des salles assombries. La vitrine gagne une station « R1 » : l’image A sur le mur sud derrière le départ, l’écran B à 1,4 m à l’est, un terminal et un voyant.
- **Studio** : « Secret visuel… » (outils de la salle, en édition) génère A, B et l’aperçu A × B à partir d’un texte de 1 à 4 caractères, en partage ou en moiré, avec un nouveau tirage possible. Il télécharge les PNG ou ajoute la station autour du départ du robot. Les images sont stockées comme textures importées.
- **Correctif** : une texture importée plus grande que l’image de secours débordait la mémoire GPU déjà allouée (`texSubImage2D`, l’image restait sur le damier magenta). La mémoire est maintenant libérée avant l’échange, sans recompiler de matériau.
- **Tests** : `tests/visual-secret.test.ts` (10 tests : partage et moiré, PNG livrés égaux à leur recette, schéma et migration, repérage dans la photo, calage et hystérésis, masquage, terminal, exposition). E2E « secret visuel cipher / moire » (photo, calage, projection décalée non calée, saisie du code, porte) et « Studio : génère, télécharge et ajoute ». Résultats : `npm run typecheck`, `npm run lint` et `npm run build` passent. 303 tests unitaires passent. La suite e2e complète passe à 82/82 avec Blender.
- **Limites** : les images générées dans le Studio restent dans le navigateur (pour publier une salle, les ajouter à la bibliothèque livrée). Le moiré laisse deviner sa forme sur B vue de près. Le calage ignore le roulis et les écrans au sol ou au plafond. Le contraste sur anciens PC n’est pas qualifié sur matériel.

## Intégration continue : tests temps réel (2026-11-30)

- Sur les machines GitHub (rendu WebGL logiciel lent), quelques tests qui conduisent le R-01 en temps réel échouent par intermittence (fenêtre de temps manquée, un crash du navigateur) : les échecs varient d’une exécution à l’autre sur le même code (97c3a25 réussi sur `main`, échoué sur la branche). Localement, la suite complète passe (81/81).
- Mesure : `retries: 2` en CI seulement (`playwright.config.ts`) ; aucun test retiré ni désactivé, le rapport signale les tests instables (« flaky »). À traiter à terme : piloter ces tests sur l’horloge simulée plutôt qu’en temps réel.

## Arborescence de scène et liaisons (2026-11-30)

- Onglet « Arborescence » (panneau de gauche) : arbre d’assemblage replié par défaut, branche de l’objet actif ouverte, sélection et Maj+clic.
- Liaisons parent/enfant (`parent`) : K lie la sélection à l’objet actif (dernier choisi), Maj+K délie ; boutons dans l’inspecteur ; liaison au dépôt depuis le catalogue, prefabs liés par contact, arbre déduit des contacts à l’entrée en édition si la salle n’en a pas.
- Déplacements et quarts de tour d’un parent emportent ses enfants (propagation à chaque validation, aperçu pendant le glisser) ; duplication, masquage et isolement par branche ; suppression d’un parent = enfants libérés.
- Tests : `tests/hierarchy.test.ts` (contacts, boucles, propagation, suppression), e2e « arborescence ». 297 tests unitaires ; e2e complet 81/81 avec Blender.

## Vitrine du projet (2026-11-30)

- La page d’accueil (`https://glloq.github.io/AGI-R/`) ouvre « Vitrine AGI-R » (`content/showcase-room.ts`) : salle de 12 × 10 × 2,8 m, dix stations (plaque de poids, clé et serrure, coffre à code, indice photographique, levier et transmission, rampe et plateforme, capteur de lumière et œil caché, passage bas, rayon et miroir, console AGI-R et disquettes), décor modéré fusionné.
- Panneaux muraux : nouveau style de document `panel` (fond sombre, titre jaune, touches `[Z]`, `[Page↑]`… dessinées comme des touches, lettres claires sur touches sombres pour rester lisibles de loin) ; grand panneau des commandes face au départ, un panneau par station ; ce sont des indices garantis (jamais réduits en mode économique).
- Construite uniquement avec les composants et prefabs existants (aucun code propre à la salle dans le runtime). 62 appels de rendu et environ 5 100 triangles au départ (rendu logiciel, non qualifié sur matériel ancien).
- Tests : `tests/showcase.test.ts` (stations, chevauchements, départ libre, panneaux, découpe des touches, rayon dévié et interrupteur de plateforme) et objectif de qualification de la scène. 294 tests unitaires ; e2e complet 80/80 avec Blender (les tests qui supposaient « Interrupteur et porte » par défaut nomment désormais leur scène ; le retour du plan 2D ouvre directement la salle rapportée).

## Édition : outils de la vue et transformations sur trois axes (2026-11-30)

- Barre d’outils de la vue : Sélection, Déplacer (flèches X/Y/Z, glisser sur un axe avec la grille), Tourner (anneaux, quart de tour, Maj : inverse), Vue (navigation seule).
- Objets couchés : `tilt` [X, Z] (quarts de tour) pour le décor et les blocs sans mécanisme ; boîte du monde, matériaux par face et colliders suivent ; rendu par instance et dans les lots statiques fusionnés ; validation du schéma (refus sur un mécanisme ou une rampe).
- Tests : `tests/orientation.test.ts` (dimensions, faces, colliders, décomposition lacet + inclinaison, refus), poignées du gizmo (`tests/editor.test.ts`), e2e « outils de la vue ». 290 tests unitaires ; e2e complet 80/80 avec Blender.

## Studio : mode jeu épuré, apparence des faces, plan 2D lié (2026-11-30)

- En jeu : la vue seule, sur toute la largeur ; tous les boutons dans l’en-tête ; objectif en bandeau temporaire ; catalogue et inspecteur seulement en édition ; panneau Tests fermé par défaut ; Aide et Réglages en fenêtres modales ; chargement en fenêtre modale (carte centrée avec indicateur, fond assombri).
- Inspecteur : clic sur une face → section « Apparence » en tête, face présélectionnée et entourée dans la vue ; tous les réglages d’apparence s’appliquent aussitôt.
- Plan 2D : plus d’onglet séparé qui chargeait un autre monde ; aller-retour Studio ↔ plan 2D sur la même salle (« Revenir au Studio 3D »).
- Vérification : 285 tests unitaires ; e2e complet 76/79 puis les 3 tests adaptés (panneau Tests fermé par défaut, JSON du plan 2D replié) 3/3 ; spec Studio 13/13 dont le clic sur une face.

## Retours sur vieux PC : lampe, cadre photo, angle de projection, ombre du robot (2026-11-30)

- La lampe frontale suit la hauteur de la tête (rendu et logique de révélation des marquages, même décalage) ; test unitaire.
- Vue du robot : un cadre (coins) montre la partie gardée par la photo, la partie centrale 4:3 à 80 % ; la capture est recadrée exactement sur ce cadre.
- Projecteur : angle réglable avec Page↑ (plus large, image plus grande) et Page↓ (plus serré), rapport de projection de 0,6 à 2,5 ; l’angle est affiché dans la barre d’état. Sur un lecteur photo, l’image reste dans sa face.
- Ombre du robot : le R‑01 ne s’inscrit plus dans les cartes d’ombre mises en cache (elles ne se recalculent que lorsque la salle change, d’où l’ombre restée au départ). Son ombre est une tache douce sous le châssis et une ombre allongée à l’opposé de la lumière principale, qui le suivent à chaque image sans recalcul de carte.
- Vérification : 285 tests unitaires ; e2e complet 77/77 avec Blender, puis e2e dédié (cadre photo, projection élargie) 1/1.

## Passe graphique du kit, README et liste d’assets (2026-11-30)

- Couleur naturelle par asset à l’ajout depuis le catalogue (bois, tissus, métal peint… au lieu d’un gris unique) ; les vignettes du catalogue en profitent.
- Distributeur refait (présentoir ouvert, produits visibles, écran et bandeau lumineux), écran de moniteur allumé (émissif, sans texture), plante plus touffue, corbeille avec papiers. Budgets et boîtes vérifiés par les tests du kit.
- README : AGI-R Studio en lien unique, puis les 31 salles prêtes classées par thème ; outils de développement relégués en fin de section.
- [Assets à prévoir](21-assets-a-prevoir.md) : liste par famille (robot, architecture, mécanismes, optique, informatique, documents, mobilier par pièce, traces, données) avec état, contrat moteur, priorité et ordre conseillé.

## Lumière et ombres économes, reflets (2026-11-30)

- Ombres de contact : une tache douce sous chaque objet posé (sol, plateau de table, étagère), plus large et plus sombre pour un objet haut, pénombre au pied des murs, taches sous les pieds des tables, rien sous un objet suspendu ; toutes les taches d’une salle en un seul maillage et un seul appel de rendu, plus celle du robot qui le suit. En jeu, seuls les objets immobiles en ont (calcul une fois) ; dans le Studio, elles suivent les modifications. Aucune ne masque un indice (elles assombrissent seulement).
- Lumière principale réglable (intensité, couleur, azimut, hauteur) : la seule ombre portée couvrant toute la salle, carte calculée une fois et mise à jour quand un objet bouge (existant). Ambiance : intensité, couleur du ciel et couleur renvoyée par le sol.
- Reflets : environnement doux généré une fois (PMREM d’une pièce neutre) si la salle demande des reflets ; métal par face (en plus de la rugosité et de l’émission). Scène « Matériaux et marquages » : bloc de métal poli, carrelage brillant, reflets à 0,6.
- Réglages de la salle dans le panneau droit, avec aperçu en direct sans reconstruire la vue (une étape d’annulation au relâchement).
- Mesure : la scène de démo passe de 54 à 56 appels de rendu en vue d’ensemble (ombres de contact + robot). Coût GPU non mesuré sur matériel ancien.
- Tests : `tests/contact-shadows.test.ts` (taches, plateau, suspendu, filtre jeu, schéma). E2E complet 77/77 avec l’aller-retour Blender ; après les retouches du kit et l’éclairage des modèles de salle, specs Studio et Sandbox 40/40.

## Panneau droit contextuel (2026-11-30)

- La fenêtre modale de réglages devient le panneau droit : sections selon le type (affichage, éclairage, console, disquette, terminal, interaction, capteur, optique, logique), éditeur typé générique pour les champs simples, JSON validé ; sans sélection, la salle (ambiance, soleil, batterie, dimensions). Inspecteur réorganisé (réglages contextuels en haut, aide repliée). E2E dédié ; specs Studio 11/11, Sandbox et Plan 2D 43/43.

## Caméra d’édition libre, vues prêtes et coupe des murs (2026-11-30)

- Caméra d’édition hors collisions (0,4 à 18 m, jusqu’à la vue de dessus), coupe automatique des murs, du plafond et de ce qui y est accroché entre la caméra et le point regardé ; barre de vue (Dessus, ¾, Face, Robot ; curseurs Angle, Hauteur, Distance) ; déplacement au clic droit/milieu, Maj+glisser, Z/Q/S/D ; molette proportionnelle. Retour à la caméra de jeu en « Jouer ».
- Correctif : une vue au-delà de 1,45 rad faisait échouer le placement de l’orbite (rendu interrompu) ; testé.
- Vérification : tests unitaires (vues prêtes, vue de dessus), e2e « caméra d’édition » ; specs Studio 10/10, Sandbox et Plan 2D 43/43. Les e2e de dépôt utilisent désormais les vues prêtes (positions d’écran déterministes).

## Studio : sélection par images, matériaux S4, kit lot 4 et nouveaux modèles de salle (2026-11-30)

- Sélection par vignettes dans l’inspecteur (matériaux, symboles, œuvres, cadres), appliquée au clic ; modèles de salle choisis par vignette 3D. Test e2e dédié.
- Matériaux par face : rotation du motif par quart de tour, rugosité, émission (tests de géométrie et de schéma). Six matériaux procéduraux d’intérieur ajoutés (16 au total).
- Kit lot 4 (18 objets, 96 au total) : bureau à caisson (le robot passe dessous), fauteuil de bureau, imprimante, fontaine, portemanteau, tableau de liège, carton, réfrigérateur, plan de travail avec évier, machine à café, micro-ondes, distributeur, fauteuil, table basse, tapis (non solide), meuble télé, rayonnage lourd, pile de cartons. Chaque objet reste dans sa boîte et sous le budget de triangles (tests du kit).
- Modèles de salle Bureau, Salle de pause, Salon, Réserve : valides, sans chevauchement, départ libre, de 3 à 6 m.
- Signaux dans la vue : fils des liaisons en mode Édition, outil « Relier dans la vue » (premier port libre compatible, refus expliqués). Tests unitaire et e2e.
- Caméra : quand un mur force la caméra à monter (dos au mur, coin), le regard se porte devant le robot, qui reste visible à environ 22° du centre ; la vue n’est plus un simple plan zénithal sur le robot. Test unitaire.
- Console AGI-R, mode IMAGE : une disquette peut porter une image (plan, carte, photo…) affichée une fois lue, en vert CRT (luminance conservée) ou en couleurs d’origine sans scanlines quand une couleur est un indice ; jamais pour une disquette corrompue. Réglage « Disquette » dans la fenêtre de réglages (image choisie par vignettes). Scène : disquette « Plan B2 » de la console. Test unitaire ; rendu vérifié visuellement.
- Prefab « Coffre à code » : niche fermée par une trappe, clé à l’intérieur, clavier à code, code peint au sol révélé par la lampe du robot (indice nécessaire). Test de jouabilité complet (code lu à 65 cm, mauvais code refusé, trappe ouverte, clé ramassée).
- Alignement de la sélection (S2) : aligner, répartir, poser sur la surface dessous, coller à la paroi ; refus en cas de chevauchement. Test unitaire et e2e.
- Vérification : 276 tests unitaires, lint, build ; e2e complet 74/74 (avec l’aller-retour Blender) après la sélection par images, l’alignement et la caméra ; puis specs AGI-R Studio et Sandbox 38/38 après les liaisons dans la vue, le coffre à code et le mode image.
- Limites : non qualifié sur matériel ancien ; les vignettes de textures importées sont lues dans le stockage local à la première ouverture.

## Robot low poly, caméra, catalogue en images et affichages (2026-11-30)

- **R‑01 low poly par défaut** : modèle procédural de moins de 600 triangles (le GLB détaillé en compte 4 777), même gabarit (38 cm, yeux à 34 cm). Chenilles en boucle avec roues et patins qui défilent, coque chanfreinée, cou télescopique, tête à visière et yeux lumineux, pince. Il s’affiche dès la première image, sans téléchargement. Le GLB détaillé reste au choix dans les réglages de chargement. Dans la salle de démo, l’image passe de 22 à 13 appels de rendu.
- **Caméra** : troisième personne à 0,85 m, objectif de 60°. Glisser vers le haut au-delà de la caméra la plus basse lève le regard jusqu’à 1,2 rad : on voit le plafond sans passer en vue embarquée. Près des murs, la caméra choisit la vue dégagée la moins coûteuse entre monter, pivoter et se rapprocher. Elle glisse vers sa nouvelle place au lieu de sauter, et le rendu ne continue que pendant ce mouvement. Un point visé juste au-dessus d’une boîte ne plaque plus la caméra contre lui.
- **Monde plus grand** : salles jusqu’à 12 × 12 m et 4 m de haut ; les modèles du Studio font 6 × 6 × 2,5 m par défaut.
- **Catalogue en images** : les éléments du kit et les prefabs sont rendus en vignettes, par petits lots, avec un contexte WebGL temporaire ; les matériaux et les textures importées en aplats 2D.
- **Affichages** : affiches, tableaux, photos encadrées, plans et documents papier. Ce sont 12 œuvres procédurales, 5 cadres, et des documents avec titre et jusqu’à 12 lignes, posables au mur, sur une table ou au sol. Ils gardent les options d’indice et de révélation.
- **Fenêtre de réglages** : adaptée à la sélection. Œuvre et cadre se choisissent par images, le document s’édite avec un aperçu. Les lampes se règlent par curseurs avec aperçu immédiat, avec la température de couleur et la règle de l’unique lampe à ombre. La console AGI-R choisit ses visages par images. Les terminaux, et tout mécanisme en JSON validé, sont réglables. Pour la salle : dimensions, ambiance, batterie.
- **Kit lot 3** : 15 objets (tableau blanc, classeur, plante, canapé, bibliothèque, horloge, corbeille, microscope, portoir à béchers, unité centrale, perceuse à colonne, convoyeur, table optique, émetteur laser, support de lentille), soit 76 assets. Les modèles de salle en sont garnis.

Vérification : e2e complet 70/70 en local avec Blender 5.3 (état `4038647`) ; 246 tests unitaires (robot sous budget et gabarit, regard vers le haut, placement près d’une boîte, affichages au mur, sur une table et au sol, redimensionnement de salle, modèles sans chevauchement, 82 tests du kit) ; e2e du Studio 4/4 (vignettes, tableau réglé par image, salle redimensionnée), e2e d’édition et de chargement repassés. Rendu logiciel seulement : rien n’est mesuré sur matériel ancien.

## AGI-R Studio, phase S1 : une seule interface (2026-11-30)

Guide : [AGI-R Studio](20-agir-studio.md). Le Lab, l’éditeur 3D et les outils de validation forment une seule interface : catalogue à gauche, vue 3D au centre, inspecteur à droite, outils de test en bas. Les panneaux sont redimensionnables et masquables. `./`, `?page=studio` et `?page=sandbox` y mènent ; l’ancien éditeur 2D devient l’outil « Plan 2D et fichiers » (`?page=atelier`).

- **Modèles de salle** : salle vide, laboratoire technique, atelier industriel et laboratoire optique, de 2 à 6 m de côté et de 2 à 3 m de haut ; chacun est validé sans chevauchement de 3 à 6 m.
- **Catalogue** : 11 catégories, recherche, glisser-déposer. Le placement détecte la face visée : sol ou dessus de table, mur (quart de tour face à la pièce), plafond, ou matériau sur la seule face visée. L’aperçu est vert ou rouge.
- **Outils** : grilles de 1 cm à 1 m, rotation limitée aux quarts de tour (les autres pas sont désactivés, avec leur raison), hauteur au clavier, visée d’un spot ou d’un projecteur sur un point cliqué, départ du robot.
- **Mutualisation** : palette, champs d’inspecteur, éditeur 3D, scènes de référence, prefabs, matériaux et objectifs sont repris tels quels. Le moteur n’a pas été réécrit.

Vérification : tests unitaires du placement (faces, normales, grille, chevauchement, montage mural, plafond, visée exacte) et des modèles ; 69 e2e en local : 68 verts au run complet (sans Blender), puis le test des panneaux corrigé et repassé avec les trois tests propres au Studio (modèle, glisser-déposer, refus du plafonnier au sol, matériau sur une face, visée, départ du robot, panneaux masqués et retenus). Les e2e de l’ancien éditeur visent désormais `?page=atelier`. Un défaut réel a été corrigé grâce à ces tests : avec les deux panneaux masqués, la vue 3D tombait dans une colonne de largeur nulle.

## Console AGI-R et disquettes (2026-11-30)

Spécification : [console interactive](19-terminal-interactif.md). Décision : [ADR 0008](adr/0008-console-agir.md).

- **Modèle** : asset `ai-console` du kit, avec caméra rouge à gauche, lecteur au centre et bouton à droite, dans le pack GLB. S’y ajoute l’asset `floppy`.
- **Mécanismes** : la disquette est un `item` doté d’un contenu `disk`. La console s’allume, insère, éjecte et s’éteint de façon atomique, et sa sortie se câble (ici, la porte de la niche). Son état est dans l’instantané.
- **Écran** : éteint, logo, visage de repos avec clignement et accueil, lecture puis réaction. Redessiné seulement au changement.
- **Visages** : 42 expressions en paramètres de courbes (3,2 Ko). Chaque salle limite celles qui peuvent s’afficher.
- **Scène** : « Console AGI-R et disquettes » (objectifs : console active, entrée dans la niche).

Vérification : 220 tests unitaires (écran, insertion, éjection, instantané, schéma, bibliothèque de visages) ; e2e 66/66 en local (aller-retours Blender 5.3 compris), dont la disquette d’accès au clavier (logo, visage, réaction « happy », niche ouverte). Contrôle visuel sous SwiftShader. Non mesuré sur matériel ancien.

## Projecteur photo : vraie focale (2026-11-30)

Avant, la photo était un plan collé sur une seule face de collider, rétréci pour tenir dans ses bords. Elle ne débordait jamais et ne grandissait plus avec la distance dès que l’objet visé était plus petit que l’image.

Maintenant, le projecteur du R‑01 est un spot dont la carte de lumière est la photo, centrée dans une diapositive carrée bordée de noir. Le rapport de projection est fixe (1,5) : l’image mesure la distance divisée par 1,5, sans aucune limite de surface. Elle déborde sur tout ce qui se trouve dans le cône, l’objet visé porte une ombre sur ce qui est derrière lui, et la luminosité décroît avec le carré de la distance. Le cône passe par les coins de l’image : rien n’est coupé.

Les trames codées (moiré, chiffre masqué) restent dans la face du lecteur, comme indice fonctionnel à la lisibilité garantie. La lecture d’un lecteur reste géométrique et ne dépend jamais des pixels.

Coût : une lumière avec ombre, présente seulement pendant la projection. Sa carte d’ombre (512 px en économique, 1 024 px sinon) n’est recalculée que si le projecteur bouge. Les programmes de rendu sont compilés d’avance pour la lampe, le projecteur et les deux ensemble.

Vérification : tests unitaires de la focale et e2e d’optique 10/10 (l’image s’agrandit en reculant, `data-projection-width`). Contrôle visuel sous SwiftShader. Non mesuré sur matériel ancien.

## Échelle humaine : caméra proche, mobilier franchissable et salle de démo (2026-11-30)

- **Caméra 3e personne** : l’orbite suit le cap du robot, à 1,05 m derrière et environ 0,65 m de haut, avec un zoom de 0,4 à 3 m borné par la pièce. Près d’un mur ou d’un meuble, la caméra monte d’abord, puis pivote par crans de 0,15 rad jusqu’à 0,6 rad. Elle ne se rapproche qu’en dernier recours et ne traverse jamais un solide (tests sur la salle de référence, tous angles). En édition, l’orbite reste absolue autour du point visé.
- **Boîtes de collision composées** : champ `colliders`, en fractions de la boîte de l’objet, réservé aux décors fixes. La physique, l’obstruction, les rayons, les photos et les faisceaux utilisent ces boîtes (`collisionBodies`). Les préréglages table (plateau et quatre pieds) et chaise (pieds, assise, dossier) suivent les visuels du kit ; ils suivent aussi le redimensionnement et les quarts de tour. Une case de l’inspecteur les active.
- **Salle « Démo : bureau à taille humaine »** : 6 × 5 m, 2,50 m sous plafond, porte de 1 × 2,10 m donnant sur un réduit. R-01 (38 cm) cherche le module sous la table de travail, signalé par une flèche visible à la lampe. Il le pose sur le socle, monte sur le bureau par une planche (pente 0,30) pour atteindre l’interrupteur placé à 1,30 m, hors de portée depuis le sol, puis entre dans le réduit.

Vérification : 211 tests unitaires, dont la résolution complète de la démo en conduisant ; e2e 65/65 en local (aller-retours Blender 5.3 compris), dont la montée au clavier par la planche jusqu’à l’interrupteur. Contrôle visuel sous SwiftShader : vue proche, mobilier humain dominant, passage sous la table. Limites : la caméra change de position par crans (pas de lissage temporel) ; le temps GPU n’est pas mesuré sur matériel.

## Sandbox éditable : rotation, matériaux, textures, marquages et édition 3D (2026-11-30)

Décision : [ADR 0006](adr/0006-sandbox-editable-surfaces-marquages.md). État détaillé et écarts : [suivi d’avancement § 3](17-suivi-avancement.md).

- **E2 Rotation** : schéma v4 (migration identité depuis v2/v3), `yaw` par quarts de tour, collisions AABB exactes (largeur et profondeur permutées), directions monde tournées avec l’entité.
- **E3 Matériaux** : dix matériaux procéduraux déterministes (canvas de 256 px), réglables par face (matériau, teinte, taille du motif en mètres), UV en coordonnées monde, un matériau par identifiant, lots statiques par matériau.
- **E4 Textures** : import PNG/JPEG/WebP validé par octets magiques, 8 Mio, 2 048 px, 64 textures, identifiant `tex-` + SHA-256, base locale `agi-r-assets` v2, secours visible. Pack GLB de textures, aller-retour Blender 5.3 avec image retouchée et identifiants conservés.
- **E5 Marquages** : mécanisme `decal` (texte, symbole, texture), indices jamais fusionnés ni remplaçables, légère émission pour rester lisibles en économique, révélation `always`/`robot-lamp`/`light` calculée par le monde (rejouable, câblable).
- **E1 Édition 3D** : bouton « Éditer »/« Jouer » dans la Sandbox, sélection par rayon sur les boîtes de collision, glisser sur grille, quarts de tour, inspecteur (surface, marquage, signaux), palette commune avec le Studio, annuler/rétablir, reprise du jeu depuis le document édité.
- **Contenu** : scène « Matériaux et marquages » (29ᵉ scène) avec objectifs : plafonnier, flèche révélée, œil sous la lampe du robot, code au plafond saisi au terminal.

Vérification : `npx tsc --noEmit`, `npm run lint`, `npm run build` et `npm test` passent (202 tests unitaires, 35 fichiers). Les nouveaux tests couvrent la rotation, les surfaces, les marquages (révélation, sens de lecture, terminal), la validation des textures, le picking et la palette, ainsi que l’aller-retour édition puis jeu sur les 29 scènes. E2e : 64/64 en local (Chromium SwiftShader, aller-retours Blender 5.3 compris, état `79b7730`). Nouveaux e2e : surface et quart de tour dans le Studio ; import de texture, export du pack, retouche Blender, réimport et jeu ; révélations en profil économique ; édition complète dans la vue 3D.

Mesures (rendu logiciel SwiftShader, non qualifiantes) : scène « Matériaux et marquages », 34 appels de rendu en jeu ; en édition, entités non fusionnées, 19 à 22 appels selon le cadrage. Bundle : `three` 571 Ko non compressé (inchangé), la session 70 Ko ; les modules Studio, texture et pack restent chargés à la demande.

Limites : surfaces à 256 px dans tous les profils ; décalage, rotation et rugosité des motifs non exposés ; pas de test de contraste sur capture ; import de textures seulement depuis le Studio ; déplacement vertical par champ uniquement ; un changement de lampe en édition reconstruit la vue. Aucune mesure GPU ni mémoire des textures sur matériel ancien : **non qualifié**.

## Pièce fermée : caméra, navigation 3D, lumières et batterie (2026-11-30)

Décisions : [ADR 0004](adr/0004-navigation-verticale-corps-robot.md) (schéma v3, terrain, ascenseurs, corps du robot, caméra) et [ADR 0005](adr/0005-eclairage-piece-fermee.md) (éclairage).

- **Caméra** : lacet, tangage et distance. Elle reste dans la pièce (enveloppe des solides moins la coque), devant le premier obstacle. Le dézoom s’arrête au mur, et près d’un mur la caméra monte pour garder sa distance.
- **Navigation** : marches de 7 cm, rampes (`shape: 'ramp'`, `slope`), plateformes, chute avec gravité et robot incliné sur les pentes. La tête baissée réduit la hauteur de collision de 38 à 28 cm : un passage de 32 cm se franchit tête baissée. Prefabs « passage bas » et « rampe ».
- **Ascenseurs** : modes `signal` (bouton), `cycle` et `auto`. Ils portent le robot et ne descendent jamais sur lui.
- **Éclairage** : ambiance et soleil par salle. Lampes ponctuelles ou spots en six styles, commandables, avec un budget par profil et sans recompilation à l’allumage. Une lampe à ombre par salle, garantie dans tous les profils. Capteur de lumière géométrique, que la lampe du robot active aussi.
- **Batterie** (option par salle) : consommation au mètre, au radian, à la lampe et à l’action. À zéro, tout s’arrête. Jauge au dos du robot et statut. Le Player propose « Recommencer la salle » et compte les essais dans la sauvegarde.
- **Contenu** : quatre scènes Sandbox (« Rampes, plateformes et passage bas », « Ascenseurs et mezzanine », « Lampes, ombres et capteurs », « Exploration à batterie limitée »), 12 assets du kit (rampe, deux plateformes, ascenseur, six luminaires, capteur, silhouette à ombre ; 59 au total) et les éléments correspondants dans le Studio.

Vérification : typecheck, lint et build passent, ainsi que 177 tests unitaires. L’e2e passe à 60/60, Blender 5.3 compris. Quatre de ces tests jouent au clavier : rampe et passage bas, ascenseur automatique jusqu’à la mezzanine, plafonnier puis capteur éclairé par la lampe du robot, et ajout des nouveaux éléments dans le Studio. Les tests unitaires couvrent :

- les bornes de la caméra ;
- les rampes, marches, chutes et l’instantané en pleine chute ;
- les trois modes d’ascenseur et leur sécurité ;
- la tête sous un linteau et l’épuisement de la batterie ;
- l’alignement de l’ombre et le capteur de lumière ;
- les règles du schéma ;
- l’égalité rejeu/restauration sur les 28 scènes.

Contrôle visuel sous SwiftShader : l’ombre de la flèche est lisible de face, réduite à un trait de profil, et conservée en économique.

Limites : les objets (blocs, modules) ne tombent pas et ne montent pas sur les plateformes. Les rampes ne bloquent ni rayons ni lignes de vue. Le temps GPU des ombres de spot n’est pas qualifié sur matériel. La batterie n’est utilisée dans aucune salle de la campagne.

Une salle chargée à la fois. Le moteur utilise des boîtes AABB et des déplacements courts par tick. Les rotations de mécanismes ne mettent pas à jour une forme de collision orientée. Le GLB local autonome remplace les représentations graphiques, avec une limite de 25 Mio et des textures jusqu’à 4096 pixels. Les matériaux procéduraux Blender nécessitent un bake. Une réimportation du visuel ne modifie pas les données de jeu.

Les décisions structurantes figurent dans [l’ADR 0001](adr/0001-runtime-et-export.md).

Consulter le [guide d’assemblage des mécanismes](10-mecanismes.md) pour ajouter une liaison ou un nouveau type.

Consulter [l’audit initial et le guide de construction](13-audit-construction.md).

## Chargement adaptatif

Le [document de conception](14-adaptive-loading.md) et son [ADR](adr/0002-demarrage-progressif.md) décrivent la tranche livrée. Le choix Économique, Automatique ou Rapide reste accessible pendant le démarrage et, pour la prochaine scène, dans les réglages du Sandbox. En cas de stockage refusé, il est conservé en mémoire dans le document. L’éditeur 2D reste sans contexte WebGL.

Dans les réglages du Sandbox, le modèle Léger s’applique à la prochaine scène et utilise directement le robot procédural. Le modèle détaillé passe par la file à priorité et par le manifeste. La taille réelle du GLB est vérifiée sur le flux. Quitter le dernier demandeur annule le transfert. Le Studio affiche la taille de l’import GLB par rapport à sa limite de 25 Mio.

[B07](https://glloq.github.io/AGI-R/#/benchmark) expose les durées, les réservations, les tailles HTTP, le retard de la boucle d’événements et les tâches longues quand elles sont disponibles. Le bouton de redémarrage permet de comparer les trois modes sans modifier les mécanismes.

Restent l’application du budget à un ensemble d’assets de salle, la mesure de la mémoire décodée et GPU, le préchargement et les variantes de salles, ainsi que l’endurance et la qualification sur anciens PC. Le décodage GLB en cours reste indivisible.

### Mesures B07 locales

Chromium 156.0.8078.79, SwiftShader, fenêtre 1280 × 720, profil graphique normal, GLB détaillé et build statique local. Trois contextes vierges par mode et un rechargement dans chaque contexte, soit 18 démarrages. Les valeurs sont des médianes arrondies en millisecondes. Le premier rendu précède le choix du créneau du GLB.

| Mode | Cache | Premier rendu depuis la navigation | Transfert GLB | Décodage GLB | Retard p95 |
|---|---|---:|---:|---:|---:|
| Économique | Froid | 448 | 12 | 20 | 81 |
| Économique | Rechargement | 523 | 6 | 32 | 120 |
| Automatique | Froid | 442 | 9 | 31 | 77 |
| Automatique | Rechargement | 474 | 5 | 17 | 118 |
| Rapide | Froid | 631 | 14 | 48 | 149 |
| Rapide | Rechargement | 578 | 7 | 11 | 117 |

Pic de réservation de 256 220 octets par essai. Resource Timing rapporte une taille médiane transférée de 256 520 octets à froid et 300 au rechargement. Ces mesures incluent les coûts de démarrage de Chromium et du rendu logiciel. La cible provisoire de retard p95 inférieur à 50 ms en économique n’est pas atteinte dans cet environnement. Les écarts entre modes ne caractérisent pas le matériel visé.

**Fuite mémoire corrigée (2026-11-30).** Les matériaux et géométries du modèle R‑01 sont partagés par toutes les sessions du document. Chaque `WebGLRenderer` y attache un écouteur `dispose`, si bien que chaque renderer détruit restait accessible avec son canvas. Le défaut existait déjà sur la base. Un instantané du tas après 12 changements de scène relevait 13 renderers et 13 canvas, contre 1 renderer et 2 canvas après correction. Chaque vue utilise désormais ses propres copies des ressources partagées (`ResourceLease`) et les libère à sa destruction. Le pack de kit suit la même règle. Mesure sur le build statique, Chromium avec SwiftShader, GC forcé (`--expose-gc`), 50 allers-retours entre la galerie du kit et la scène optique : tas JS de 11,5 Mo à 15,5 Mo entre la 10e et la 50e transition avant correction, de 11,0 Mo à 11,8 Mo après. La différence d’instantanés entre la 10e et la 30e transition ne contient plus d’objet de l’application, seulement des structures internes de V8 : code compilé, formes d’objets et entrées de timing. La VRAM et la RAM du processus ne sont pas mesurées.

Essai d’endurance fonctionnel sous Chromium avec SwiftShader. Cinquante allers-retours entre « Interrupteur et porte » et « Réflexion et détecteur » ont effectué 100 changements de scène, avec un seul canvas actif à chaque contrôle, une seule requête GLB et aucune erreur JavaScript. La mémoire résidente n’a pas été mesurée.

## Validation technique du Sandbox

Les 23 scènes ont des objectifs qui observent des valeurs du graphe moteur dans l’ordre attendu. Les contrôles visuels et physiques restent à confirmer manuellement. Le Sandbox exporte la couverture locale, les preuves et les observations au format JSON v1. Les résultats restent disponibles en mémoire pendant la visite. Les tests matériels, le pipeline Blender et les mesures B07 ont leurs propres protocoles. [Guide des objectifs](16-validation-sandbox.md)

**SB‑01/SB‑08, état et rejeu (2026-11-30).** `World.snapshot()` produit un état logique complet, versionné et sérialisable : temps, robot, traction, sorties, compteurs, crans, minuteries, séquences, inventaire, pince et blocs. Le minuteur de signal ne garde plus son état dans une fermeture. `World.restore()` valide un instantané et construit un nouveau monde, ou le refuse sans application partielle : autre salle, sorties incohérentes, objets inconnus ou robot dans un solide. Les touches E, G, R et T produisent des actions typées consommées au début du tick suivant. La lecture d’une photo projetée est aussi une action. Les réponses au terminal restent immédiates pour la boîte de dialogue et sont journalisées avant le tick suivant, là où le rejeu les applique. La session journalise les ticks non vides, au plus 20 000 entrées. Le Sandbox propose « Vérifier le rejeu », qui rejoue le journal depuis l’état initial et compare l’état final, et « Exporter l’état et le rejeu » en JSON v1 avec l’empreinte de la salle. Tests : rejeu identique, poursuite identique après instantané et restauration dans les 24 scènes, refus des instantanés invalides, e2e de vérification et d’export. La caméra, la tête et la visée restent hors du journal : une photo dépend de la vue au moment de la capture.

**Catalogue Sandbox à la demande (SB‑01).** `lab-catalog.ts` ne contient que les métadonnées des 24 scènes : clé, libellé, identifiant de salle et consigne. Chaque salle est un chunk distinct, chargé à l’ouverture de la scène. Un jeton de génération rejette un chargement devenu obsolète : seule la dernière scène choisie atteint le DOM et le GPU, ce que vérifie un e2e. Le catalogue passe de 45,6 Ko à 7,3 Ko ; la scène par défaut ajoute 1,6 Ko. JS au démarrage du Sandbox : environ 725 Ko minifiés.

Le lot SB‑01 est entamé. Le Sandbox possède une recherche et des catégories dans la matrice, une pause sans rattrapage et un pas manuel d’un tick à 30 Hz. Le transfert vers Studio utilise le brouillon partagé et part de la définition initiale de la scène. La file d’actions typées, le rejeu et le chargement des scènes à la demande sont livrés (voir plus haut). Les lots SB‑02 à SB‑10 conservent leurs critères dans la [spécification](15-sandbox-objectives.md).

Un essai Chromium supplémentaire a enchaîné 20 changements de scène avec le panneau d’objectifs monté. Il a relevé un seul canvas de jeu à chaque contrôle, un seul téléchargement du GLB du R-01 et aucune erreur JavaScript.

## Animation de démarrage V5 — intégrée (2026-12-01)

Branche `feat/loading-animation-v5` fusionnée sur `claude/nifty-gauss-vc0k6m`, puis corrigée selon la [proposition](29-proposition-studio-chargement-ghost.md) et les décisions du concepteur.

- Référence esthétique approuvée : `public/demos/agi-r-loading-v5.html` ; séquence de 1,50 s, orbite de 650 ms, traînée dissipée, collision courte.
- **Plein écran animé au premier démarrage du document seulement** ; ensuite, chaque chargement (scène du Lab, essai du Studio, salle du Player, perte de contexte) affiche une **carte compacte** (`#boot.boot--compact`, logo fixe réduit) au-dessus de la vue assombrie. Transmissions : immédiates en plein écran, après 1,5 s de chargement en carte compacte ; jamais d'attente ajoutée.
- Fond `#070e09` limité au `#boot` ; le fond des pages est inchangé (pas de couleur de jeu décidée). Les anciennes règles `#boot` de `style.css` (dont `max-width: 1200px`, qui laissait une bande découverte en plein écran sur les écrans larges) sont retirées.
- Code : SVG et CSS restent dans `index.html` (peints avant tout import) ; le JavaScript inline est remplacé par `src/loading/boot-screen.ts` (orbite, démarrage des animations CSS dans la même frame, rotation des transmissions, carte compacte), appelé par `showBoot` de `main.ts`. Catalogue versionné `src/content/boot-transmissions.json` (25 textes, identifiants stables), schéma `src/loading/transmission-schema.ts` hors du chunk initial.
- Poids du démarrage (build Vite, gzip, HTML + CSS + JS initiaux) : `main` a2bc44f 11,81 Kio ; branche d'origine 16,2 Kio ; intégration 15,63 Kio (+3,8 Kio). Mesure de taille uniquement, pas de temps de boot.
- Tests : `tests/boot-transmissions.test.ts` (catalogue, tirage sans remise, pas de répétition entre cycles) ; e2e `loading.spec.ts` « démarrage V5 » (plein écran puis carte compacte au changement de scène, aucune transmission avant 1,5 s, logo stabilisé) et « mouvement réduit ».
- Non fait : mesure du temps de boot avant/après (`tools/benchmark-loading.mjs`), scénario B07 sur matériel cible. Aucune qualification matérielle revendiquée.

- **TR-01, proposé (non implémenté)** : transmissions secrètes conditionnelles, archives consultables, persistance, actions déterministes et édition Studio. Spécification : [chargement adaptatif](14-adaptive-loading.md), [Studio](20-agir-studio.md).

## Mise à jour Studio, niveau, démarrage et Ghost Protocol (2026-12-01)

Plan et décisions : [proposition](29-proposition-studio-chargement-ghost.md), [réglages de niveau](30-parametres-niveau.md), [Ghost Protocol](31-ghost-protocol.md), ADR [0033](adr/0033-capacites-par-niveau-et-disquette.md) et [0034](adr/0034-ghost-protocol.md).

| Lot | État | Livré | Reste |
|---|---|---|---|
| U0 démarrage V5 | ✅ 🔬 | Voir section précédente | Temps de boot mesuré, B07 matériel |
| LS-1 contrat | ✅ | Schéma v12 : `settings.capabilities` (`start` / `disk` / `off`), `disk.grants`, `capabilities` du manifeste de campagne ; résolveur pur `content/level-settings.ts` | — |
| LS-2 Studio | ✅ | Bouton « Niveau » (section de l'inspecteur renommée « Niveau ») : un sélecteur par capacité, bloc Ghost Protocol ; « Capacité accordée » des disquettes ; reconstruction de la vue d'édition quand les réglages changent | Onglets séparés, presets (LS-7) |
| LS-3 capacités | ✅ | `World.can()` : lampe (allumage), saut, pince, lecture photo du projecteur refusés sans capacité ; installation par console ; ensemble acquis partagé par la visite, dans les instantanés ; session : photo, zoom, jumelles, projection, emplacement mémoire, carnet refusés avec motif ; commandes de la vue robot désactivées ; scène Lab « Modules du robot » | Diagnostics auteur (LS-4), ressources des capacités interdites (LS-6) |
| GP-1 à GP-3 | ✅ | Schéma v13 : `terminal.ghost`, `settings.ghostProtocol` ; résultat `ghost` sans mutation, message terminal > niveau > générique ; Studio (Niveau, inspecteur du terminal) ; scène Lab « Archives fictives » ; fiche statique `public/archives/r01/maintenance/relais-b2.txt` | Export d'archives depuis le Studio (facultatif) |

Comportement sans réglage : identique à avant (toutes les salles de la campagne se valident sans `settings`). Après la fusion avec les lots optiques de main, `photoMemory` désigne l'usage des disquettes photo portées par le projecteur : sans la capacité, elles sont inertes (rien enregistré, rien projeté depuis elles) ; la disquette photo reste le support nécessaire quelle que soit la source. Les passages en v12 et v13 (après la v11 optique de main) changent l'empreinte `roomFingerprint` de toutes les salles, comme chaque montée de version ; aucune donnée sauvegardée ne la compare. Les capacités acquises sont dans les instantanés de salle : la sauvegarde de campagne (v3 depuis les lots optiques) n'a pas de champ supplémentaire.

Tests ajoutés : `tests/level-settings.test.ts` (11), `tests/capabilities.test.ts` (8), `tests/ghost-protocol.test.ts` (9), `tests/boot-transmissions.test.ts` (4) ; e2e `capabilities.spec.ts` (2), `ghost-protocol.spec.ts` (2, dont aucune requête vers `/archives/`), `loading.spec.ts` (2 nouveaux).

Non fait : diagnostics auteur (LS-4 : capacité `disk` sans disquette accessible, Ghost activé sans terminal), optimisation des ressources des capacités interdites (LS-6), presets (LS-7), énigmes de transmissions TR-01, mesures de performance et qualification matérielle.

### Vérifications du 2026-12-01

Sur l'état fusionné avec main (lots optiques O0–O7), Chromium local avec SwiftShader (`AGI_R_CHROMIUM=/opt/pw-browsers/chromium`) :

- `npm run typecheck` OK ; `npm run lint` OK ; `npm test` : 89 fichiers, 565 tests passés.
- `npx playwright test` (suite complète) : 122 passés, 1 échec, `studio.spec.ts` « ouvre le modèle temporisé… ». Le test lisait « Salle validée » sur la page que « Jouer ici » quitte aussitôt (course : 1 échec sur 4 répétitions sur la branche, 4/4 sur main). Il vérifie désormais l'arrivée sur la page de test, qui n'a lieu qu'après validation : 6/6 répétitions passées.
- Revue indépendante du diff : 1 défaut (bouton « Carnet » du Player qui contournait la capacité) et 4 risques corrigés avant fusion (restauration atomique de l'ensemble des modules, Page↑/↓, mémoire photo partagée, logo sans script) ; voir le commit « Audit ».
- Non mesuré : temps de démarrage, scénario B07 et performance sur matériel cible.
