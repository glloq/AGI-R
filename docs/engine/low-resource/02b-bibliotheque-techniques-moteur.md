# 02b — Bibliothèque de techniques : moteur interne, fluidité, compilation

Suite de [02-bibliotheque-techniques.md](02-bibliotheque-techniques.md) (rendu). Mêmes conventions : **M** = mesuré dans cette étude ([07](07-mesures.md)), **E** = estimé, sources **S**n listées en [02 § 0](02-bibliotheque-techniques.md). Les fiches décisives sont détaillées ; les autres sont courtes parce que leur verdict tient en une mesure.

## C. Requêtes spatiales et physique (T-20 à T-28)

### T-20 — Parcours linéaire par couche — EXISTANT, KEEP

- **Principe.** Cinq tableaux d'entités par sous-système (`MeshRegistry`, ADR 0079) ; chaque requête parcourt sa couche et teste chaque boîte (`intersectBox`, méthode des plaques, `core/segment.ts:4`).
- **Coûts.** O(N) par requête, aucune mémoire, aucun entretien. **M** : 4,3 à 6,7 µs par `World.obstruction` dans les trois plus grandes salles (66 à 111 boîtes) ; au plus 162 tests de boîte par tick sur 104 salles.
- **Pourquoi le garder.** À ce volume, toute structure coûte plus en entretien et en risque de rejeu qu'elle ne rend. Seuil de réouverture (T-21) : **Q × N ≳ 30 000 tests de boîte par tick**, soit ≈ 1 ms ; le plafond du Resource Monitor (80 rayons × 150 boîtes = 12 000 tests) reste en dessous (≈ 0,54 ms **E**).
- **Modules.** `runtime/mesh-registry.ts`, `runtime/world.ts`, `core/segment.ts`.

### T-21 — Grille uniforme XZ et parcours DDA — PROTOTYPE, TESTÉ CI ; REJECT au tick, KEEP pour la cuisson

- **Origine.** BLOCKMAP de Doom (cases de 128 unités, liste de lignes par case, S2, S7) ; parcours de grille d'Amanatides et Woo (S24). Alternative A02/A03 du cahier de conception.
- **Principe.** La salle est découpée en cases de 1 m au sol. Chaque boîte est rangée dans **toutes** les cases que sa projection couvre (Doom ne rangeait un objet que dans la case de son centre : source de ses bogues de collision). Un segment ne teste que les boîtes des cases qu'il traverse ; un tampon de « dernier rayon vu » évite de tester deux fois une boîte à cheval.
- **Formules.** Pour un rayon `o + t·d`, case de côté `c` : `tMax.x = ((ix + (d.x > 0 ? 1 : 0))·c − o.x) / d.x`, `tDelta.x = c / |d.x|` (idem en z). À chaque pas : avancer sur l'axe du plus petit `tMax`, lui ajouter son `tDelta`, s'arrêter quand `tMax > 1` ou hors grille.
- **Code** (banc `tools/engine-audit/lowres-spatial-bench.test.ts`, forme CSR : `start[case]`, `items[]`) :

```ts
let ix = cell(ox), iz = cell(oz);
for (;;) {
  for (let k = start[iz * nx + ix]; k < start[iz * nx + ix + 1]; k++) {
    const box = items[k];
    if (stamp[box] === ray) continue;      // déjà testée par ce rayon
    stamp[box] = ray;
    fraction = Math.min(fraction, slab(box, ox, oy, oz, dx, dy, dz));
  }
  if (tMaxX > 1 && tMaxZ > 1) break;
  if (tMaxX < tMaxZ) { ix += stepX; tMaxX += tDeltaX; } else { iz += stepZ; tMaxZ += tDeltaZ; }
  if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) break;
}
```

- **Mesures (M, Node 22, parité exacte : 0 écart sur toutes les requêtes).**

| Cas | Linéaire | Grille 1 m | Rapport |
|---|---|---|---|
| Salle réelle « bureaux », 111 boîtes, rayon court | 2 476 ns | 299 ns (5,7 tests) | ×8,3 |
| Idem, rayon long | 3 179 ns | 433 ns (7,8 tests) | ×7,3 |
| Synthétique, 10 boîtes | 344 ns | 210 ns (2,5 tests) | ×1,6 |
| Synthétique, 150 boîtes, court / long | 3 745 / 5 206 ns | 297 / 507 ns | ×12,6 / ×10,3 |
| Synthétique, 1 200 boîtes | 24 638 ns | 318 ns | ×77 |
| Construction, 150 boîtes synthétiques | — | 14,2 µs, 4 016 octets | — |
| Construction, « bureaux » (grands murs sur beaucoup de cases) | — | 240 µs, 4 180 octets | — |

- **Verdict.** Au tick : **REJECT**. La grille gagne partout, mais sur presque rien : la salle médiane a 9 boîtes opaques (gain ≈ 0,13 µs par requête), la plus grande 111, et le tick le plus chargé des 104 salles fait 162 tests de boîte, soit ≈ 5 µs. Une structure de plus à construire, à tenir à jour pour les corps mobiles et à prouver identique ne se paie pas à ce prix. À la **cuisson** (T-11, T-12) : **KEEP**. 28 000 sommets × 8 lampes = 224 000 rayons, soit ≈ 0,7 s en linéaire contre ≈ 0,1 s en grille dans la plus grande salle (**E**, d'après les coûts par requête ci-dessus) : la grille fait passer la cuisson de « à l'export seulement » à « possible à l'entrée de salle ».
- **Compatibilité.** La grille de cuisson vit dans le code de rendu ou d'export, lit les mêmes boîtes que `layers.opaque`, et doit rendre **exactement** le résultat de `World.obstruction` (test de parité à garder en CI). Elle n'entre pas dans le tick.
- **Alternatives.** T-22 (BVH) ; rayon parallèle par `Worker` (inutile à 0,1 s).

### T-22 — Hiérarchie de boîtes statique (BVH) — PROTOTYPE, TESTÉ CI ; REJECT

- **Origine.** S26 (Wald 2007, Catto 2019). Alternative A05.
- **Mesure (M).** 111 boîtes réelles : 966 / 1 455 ns (court / long), soit trois fois plus lent que la grille ; construction 70 µs à 150 boîtes (grille : 14 µs), 1 123 µs à 1 200 (grille : 119 µs).
- **Verdict.** Les salles sont des plans à étages bas : la grille au sol les décrit mieux. À rouvrir seulement pour des scènes très verticales, qu'AGI-R n'a pas.

### T-23 — Boîtes rangées d'avance, boucle indexée — TESTÉ CI ; DEFER

- **Principe.** Ranger min et max de chaque solide immobile dans un `Float64Array` ; dérouler la boucle `for (const axis of [0, 1, 2])`.
- **Mesure (M).** La moitié du coût d'`obstruction` vient de `where()` et du filtre des identifiants ignorés (4 902 ns pour la requête complète contre 2 476 ns pour le seul parcours sur positions rangées) ; dérouler les axes rend 10 à 30 % (`intersectBox` 3 112 → 2 120 ns pour 150 boîtes).
- **Verdict.** Gain réel sur un coût de 5 µs, quelques fois par image : sans effet visible. À faire **seulement** comme sous-produit de T-21 (la cuisson a besoin de ce tableau), jamais comme chantier propre.

### T-24 — Sortie au premier obstacle pour les questions booléennes — PROPOSÉ ; DEFER

- **Principe.** `isLit` ne demande que « bloqué ou non » ; `obstruction` parcourt toute la couche pour rendre la fraction minimale. Une variante s'arrêterait au premier obstacle.
- **Risque.** Deux fonctions à garder d'accord ; gain borné par T-20 (≤ 6 µs). Fait nouveau requis : un contenu à plus de 30 capteurs de lumière.

### T-25 — Cohérence temporelle : tester d'abord le dernier occulteur — PROPOSÉ ; REJECT

- Alternative A09. Sans objet tant que le parcours complet coûte 5 µs ; ajoute un état non sauvegardé, donc un risque de rejeu.

### T-26 — Table « ne se voient jamais » (REJECT de Doom) — PROPOSÉ ; DEFER

- **Origine.** `reject[pnum >> 3] & (1 << (pnum & 7))`, `pnum = s1 · nombre + s2` (S2, S7) : un bit par paire de secteurs, calculé à la compilation de la carte.
- **Transposition.** Un bit par paire (capteur, lampe fixe) : « hors de portée ou derrière un mur immobile ». Calculable au chargement en quelques microsecondes par paire. Le masque de pièce joue déjà ce rôle pour l'image. Fait nouveau requis : même seuil que T-24.

### T-27 — Sommeil des corps, mouvement analytique — EXISTANT (blocs, gravité) ; DEFER pour le reste

- Les blocs poussés dorment tant qu'aucun déplacement n'est refusé ; la gravité est intégrée analytiquement sur le tick. Étendre le sommeil aux plaques, zones et capteurs (alternative A08, étude D22) a déjà été écarté : l'ordre de sondage est un contrat de rejeu, et le gain porte sur 1,4 µs.

### T-28 — `Math.hypot` remplacé par une racine ou un carré — TESTÉ CI ; DEFER dans la logique, KEEP opportuniste dans la vue

- **Mesure (M).** 150 distances : `Math.hypot` 2 638 ns, `Math.sqrt(dx*dx + …)` 241 ns, comparaison des carrés 121 ns.
- **Risque.** `Math.hypot` évite les dépassements et n'arrondit pas comme `sqrt` : le remplacer dans `runtime/` peut déplacer un franchissement de seuil d'un tick. Dans `rendering/`, aucun risque. À ne faire dans la logique qu'avec les empreintes de `bench:sim` identiques.

## D. Signaux, optique, mémoire (T-30 à T-37)

### T-30 — Graphe évalué sur changement de sortie — EXISTANT, KEEP ; compilation en tableaux : REJECT

- **Mesure (M).** `refreshFrom` n'est **jamais** appelé au repos dans 100 salles sur 104 (maximum 0,55 appel par tick, salles à ascenseur ou plateforme). Compiler le graphe en tableaux (alternative A07) viserait une fonction qui ne tourne pas.
- **Ce qui reste vrai.** `evaluate` est une évaluation complète, appelée une à deux fois par sortie changée. Un jour où une salle changerait dix sorties par tick, regrouper les changements d'un tick en un seul rafraîchissement suffirait ; l'ordre des effets devrait alors être prouvé identique.

### T-31 — Comparer avant d'allouer — PROPOSÉ ; KEEP (hygiène)

- **Constat.** `commitOutput` alloue un tableau et une `Map` avant de constater qu'il n'y a rien à changer (`world.ts:2557-2562`). **M** : au repos, médiane 0,5 appel par tick, p95 4, maximum 7, tous sans effet, dans 49 salles.
- **Principe.** `if (current === next) return;` avant toute allocation ; même garde sur `affordance`, `carried()`, la signature d'image (comparer des nombres, pas une chaîne).
- **Gain attendu (E).** Aucun sur la cadence. Tas alloué au repos : médiane 4,9 ko par tick, maximum 34 ko, soit 0,15 à 1 Mo/s ; un ramassage mineur de l'ordre de la milliseconde toutes les 10 à 100 s. Le gain est la régularité, et il est petit.
- **Test.** Empreintes de `bench:sim` identiques ; octets par tick avant et après (`--expose-gc`).

### T-32 — Tampons réutilisés dans la vue — PROPOSÉ ; KEEP opportuniste

- **Mesure (M).** Tuple neuf 631 ns contre tuple réutilisé 301 ns pour 150 lectures ; `position()` : médiane 2 appels par tick, p95 15 à 42, maximum 121.
- **Règle.** Réutiliser dans `View.stage` (vecteurs et tableaux par image, [01 § 6](01-audit-existant.md)) ; **ne pas** changer la signature de `World.position` (tableau neuf = aucune aliasing possible, c'est une sécurité).

### T-33 — Bitsets, identifiants denses, tableaux typés (SoA) — TESTÉ CI ; REJECT

- **Mesure (M).** `Set<string>` 1 253 ns contre bitset 187 ns ; `Map` neuve 4 078 ns contre tableau typé réutilisé 169 ns ; objets 305 ns contre SoA 276 ns (150 éléments).
- **Verdict.** Les rapports sont réels, le coût visé ne l'est pas : 16 entités en médiane, tick à 1,4 µs. Convertir `World` en tableaux denses toucherait 2 589 lignes pour gagner des microsecondes, et V8 traite déjà bien les petits objets de forme stable (S27).

### T-34 — Tables de sinus, virgule fixe, racine inverse rapide — TESTÉ CI ; REJECT

- **Origine.** `finesine` de Doom (8 192 angles, 16 bits de fraction, S2) ; racine inverse de Quake III (S5).
- **Mesure (M).** `Math.sin` 951 ns contre table de 4 096 entrées 137 ns pour 150 appels. Mais la logique appelle `sin` quelques fois par tick ; V8 a retiré sa propre table en 2014 ; la racine matérielle est plus rapide que l'astuce depuis vingt ans.
- **Point à retenir.** `Math.sin` n'est pas garanti identique au bit près entre moteurs JavaScript (non vérifié ici) : c'est un sujet de **rejeu entre navigateurs**, pas de vitesse. Si le rejeu croisé devenait une exigence, une table commune serait la réponse ; ce n'est pas demandé aujourd'hui.

### T-35 — Laser retracé seulement quand l'optique est concernée — PROPOSÉ ; DEFER

- **Constat.** `refreshFrom` reconstruit la scène optique et retrace à chaque changement de sortie, optique ou non (16 à 33 µs, docs/engine/07 § 5.1).
- **Verdict.** 33 µs sur événement : invisible. À rouvrir si une salle retrace à chaque tick pendant de longues durées (plateforme en mouvement permanent devant un faisceau) et que le recensement le montre.

### T-36 — Clé numérique pour le cache des projections — PROPOSÉ ; KEEP avec T-44

- **Constat.** La clé est une chaîne (cadre, optiques, positions de tous les corps mobiles) reconstruite à chaque lecture quand le projecteur est allumé (`world.ts:971-989`).
- **Principe.** Remplacer par la révision de pose de T-44 et une révision optique. Gain : allocations pendant une projection. Ne se fait pas seul.

### T-37 — Temps compté en ticks entiers — PROPOSÉ ; DEFER

- `this.time` cumule des secondes flottantes. Un compteur entier rendrait les échéances exactes et indépendantes de l'arrondi, mais change le format des sauvegardes et l'instant de certains franchissements. Aucun défaut observé : ne pas toucher sans cas.

## E. Animation, fluidité, audio, interfaces (T-40 à T-47)

### T-40 — Logique instantanée, mouvement dessiné — EXISTANT, KEEP

- Une porte est ouverte au tick où son signal passe ; l'ouverture visible est une interpolation de la vue (`door-motion.ts`). Aucun état d'animation n'entre dans la logique. C'est la règle qui rend possibles T-41 et T-44.

### T-41 — Pose interpolée entre deux ticks — PROPOSÉ ; KEEP, priorité haute

- **Origine.** Pas fixe et rendu interpolé : pratique générale des moteurs à simulation fixe (Quake interpole les entités entre deux instantanés serveur, S3).
- **Constat.** À 30 ticks pour 20 images, une image montre 2 ticks, la suivante 1 : à 1,3 m/s le robot — et la caméra qui le suit, donc **tout l'écran** — avance de 87 puis 43 mm. `EngineClock.advance` ne rend pas d'alpha.
- **Formules.** `alpha = clamp((maintenant − instantDuDernierTick) / 33,3 ms, 0, 1)` ; `poseAffichée = précédente + (courante − précédente) · alpha` ; cap : plus court arc. L'image montre l'état d'il y a un tick, à pas constant de 65 mm.
- **Code.**

```ts
// world : garder la pose d'avant le tick (3 nombres + un cap par corps qui bouge)
// vue :
const a = clock.alpha(now);
robot.position.lerpVectors(previous, current, a);
robot.rotation.y = previousYaw + shortestArc(previousYaw, currentYaw) * a;
```

- **Coûts.** CPU : une interpolation par corps mobile et par image. GPU : rien. Mémoire : une pose par corps mobile. **Une image de plus** après l'arrêt (l'interpolation finit après le dernier tick).
- **Contre.** +1 tick de retard d'affichage (≤ 33 ms, 17 ms en moyenne) sur une latence calculée de ≈ 65 ms. Variante sans retard : **extrapoler** (`courante + vitesse · âge du tick`), au prix d'un dépassement d'au plus 43 mm pendant une image quand le robot bute. À départager à l'œil et à la mesure de latence (T-42).
- **Compatibilité.** Vue seule ; la logique, les capteurs, le rejeu et la sauvegarde ne voient rien. Les portes, déjà interpolées, ne changent pas ; ascenseurs et blocs poussés suivent la même règle.
- **Test.** Écart-type du pas à l'écran sur une ligne droite (calculable sans GPU) ; latence touche → image ; aucune empreinte de rejeu modifiée.

### T-42 — Latence d'entrée : lire les touches au plus tard — PROPOSÉ ; à mesurer

- **Constat (calculé, non mesuré).** rAF ≤ 17 ms, tick dû 0 à 33 ms, échéance 0 à 50 ms, présentation ≈ 17 ms : ≈ 65 ms en moyenne, 115 ms au pire.
- **Pistes.** (a) À l'échéance de rendu, exécuter d'abord les ticks dus, puis dessiner : déjà le cas. (b) Faire coïncider un tick avec chaque échéance (2 images sur 3 tombent sur un tick à 30/20) : l'horloge le fait par construction, à vérifier. (c) Passer le profil Normal à 30 img/s quand la mesure de démarrage le permet : c'est le seul levier qui retire 17 ms en moyenne, et il coûte 50 % de remplissage.
- **Test.** Photodiode ou caméra rapide sur matériel réel ; à défaut, horodatage de l'événement clavier et du `requestAnimationFrame` qui présente l'image.

### T-43 — Aucune attente du GPU dans la boucle — PARTIEL ; KEEP

- **Origine.** S1 (pratiques WebGL de MDN) ; alternative A11.
- **Constat.** Pas de `getError`, pas de `finish`, `readPixels` à la prise de photo seulement. Reste : `renderer.debug.checkShaderErrors` actif en production (journaux et état de liaison lus pour chaque programme à son premier usage, 55 à 62 programmes) ; deux `getParameter` à la création ; `isContextLost` une fois par salle.
- **Mesure faite ici.** Dans Chromium, `gl.finish()` ne bloque pas : seul `readPixels` attend l'image ([07 § 5](07-mesures.md)). Tout banc qui se fie à `finish` mesure du vide.
- **Action.** `checkShaderErrors = false` hors diagnostic ; coût à mesurer à l'entrée de salle (**H** : quelques millisecondes par programme sur pilote lent).

### T-44 — Révisions par domaine — PROPOSÉ ; KEEP, priorité haute

- **Constat (M).** Robot immobile, la révision du monde monte à **chaque tick** dans trois salles (galerie-voix, surveillance, haut-parleurs), un tick sur deux dans trois autres (hauteurs, plateformes, elevators : des plateformes bougent, c'est légitime) et dans 7 % des ticks d'une septième (automates). Les trois premières paient une image complète à chaque échéance pour une caméra qui balaie ou un haut-parleur qui parle.
- **Principe.** Trois compteurs au lieu d'un : `logic` (sorties, prises, états), `pose` (robot, blocs, portes, ascenseurs), `ambient` (mouvement continu purement visuel). `revision` reste leur somme pour les lecteurs actuels.
- **Usage.** Signature d'image : `logic` et `pose` redessinent toujours ; `ambient` seulement si un élément animé est dans le champ (T-05). Caches : `interactCache` sur `logic + pose du robot` (plus sur sa rotation), cache des projections sur `pose` (T-36).
- **Coûts.** Trois entiers. Risque : un `changes++` mal classé gèle une image ; le garde-fou est un test qui compare, salle par salle, l'image dessinée avec et sans la garde.
- **Compatibilité.** Les compteurs ne sont ni sauvegardés ni lus par la logique.

### T-45 — Interface et sauvegarde sur changement — PROPOSÉ ; KEEP

- Les dix points de [01b § 4](01b-audit-audio-interfaces-animations.md) : instantané de campagne et `JSON.stringify` toutes les 500 ms, journal de rejeu sans lecteur, `Map` reconstruites par passe, écritures de HUD non gardées, **écouteur jamais retiré** (`terminal-ui.ts:494`, fuite de la session de chaque salle à terminal).
- **Gain.** Non chiffré. Mesure de référence existante : 6,5 à 7,7 ms de script par seconde au repos (Studio). Le banc `idle-loop.mjs` doit d'abord savoir ouvrir la page du jeu (lot LX-04).

### T-46 — Audio borné — PROPOSÉ ; KEEP, petite taille

- **Constat.** Synthèse pure, un `AudioContext` par salle, jamais suspendu, pas de plafond de voix.
- **Principe.** Un contexte par visite ; `suspend()` après quelques secondes de silence, `resume()` au premier son ; plafond de voix simultanées avec vol de la plus ancienne. Coût CPU du fil audio non mesuré (**H** : faible, mais permanent).

### T-47 — Préchauffage des shaders — EXISTANT ; KEEP, limites à connaître

- **Constat.** `compileAsync` puis un matériau par image après la première image (ADR 0035, 0037).
- **Limite vérifiée dans three r187.** Sans `KHR_parallel_shader_compile` (Firefox), `isReady()` répond vrai tout de suite : `compileAsync` ne rend pas la main pendant la liaison, la compilation bloque au premier dessin. Sur Firefox, seul compte le **nombre** de programmes.
- **Conséquence.** Tout ce qui réduit les variantes (lampe du robot allumée ou éteinte = deux jeux de programmes ; nombre de lampes au pixel) raccourcit l'entrée de salle sur Firefox. Le chemin B de [04 § 6](04-architecture-cible.md) fixe ce nombre.

## F. Compilation, export, chargement, profils (T-50 à T-59)

### T-50 — Salles chargées à l'approche — PROPOSÉ ; KEEP

- **Constat.** Le jeu télécharge, valide et instancie toutes les salles au démarrage ; une reprise reconstruit deux fois la visite (`player.ts:183`, `:190`).
- **Principe.** Campagne et salle courante d'abord ; les voisines (portes de sortie) en tâche de fond ; les autres à la demande. La validation reste à la frontière, par salle.
- **Coûts mesurés ailleurs.** Validation 0,22 à 0,54 ms et `World` 0,39 à 1,13 ms par salle (ADR 0102) : le CPU n'est pas le sujet à 104 salles (≈ 0,2 s). Le sujet est le **réseau** et la mémoire tenue. Gain à mesurer en temps jusqu'à la première image sur lien lent.
- **Risque.** La progression lit aujourd'hui des `World` de salles non visitées (instantané de campagne) : à isoler d'abord.

### T-51 — Caches partagés par visite — PROPOSÉ ; KEEP, priorité haute

- **Constat.** `KitLibrary` et `SurfaceLibrary` sont recréées par `View` : textures procédurales repeintes, maillage et faces cachées recalculés (7 à 29 ms par salle, ≈ 85 % du maillage du kit), décor construit deux fois en Qualité.
- **Principe.** Porter ces caches par le renderer partagé de la visite (ADR 0036), avec une clé de variante déjà existante (`kit/scene.ts:201`) et un plafond de taille. Passer le profil au constructeur de `View`.
- **Risque.** Durée de vie des ressources GPU : libérer à la fin de la visite, pas de la salle ; mémoire tenue à mesurer (`texture-memory.ts`).
- **Test.** Durée d'entrée dans la deuxième salle d'un même style, avant et après ; `scene-switch.mjs` existe.

### T-52 — Faces cachées calculées à l'export — PROPOSÉ ; REJECT (au profit de T-51)

- Stocker le maillage sans faces cachées reviendrait à livrer le décor fusionné, déjà rejeté (plus lourd à transporter qu'à refaire). Le cache de T-51 obtient le même effet à partir de la deuxième salle.

### T-53 — Le jeu lit les ressources de son paquet — PARTIEL ; KEEP, prérequis

- `fetchGamePackage` ne rend que les salles : images et modèles importés d'un `.agir` ne sont pas lus. C'est le lot G4 du plan d'export. Tant qu'il manque, aucune optimisation de ressource (T-55, formats, T-18) n'a d'effet en jeu.

### T-54 — Bloc dérivé facultatif dans le niveau exporté — PROPOSÉ ; DEFER jusqu'à mesure

- **Principe.** Voir [04 § 4](04-architecture-cible.md) : besoins de modules et de variantes de shaders, groupes de lampes ; empreinte des entrées ; jamais nécessaire.
- **Pourquoi différer.** Chaque donnée candidate se recalcule en moins d'une milliseconde, sauf la cuisson (0,1 s **E**), dont le résultat est trop gros pour être livré. Le bloc ne vaut que s'il évite une **découverte** coûteuse : la liste des programmes à préchauffer avant la première image est le seul candidat sérieux. À décider après LX-01.

### T-55 — Modèle publié sans sa source éditable — PROPOSÉ ; KEEP, à coordonner

- **Constat (branche Meshs).** Le GLB publié embarque le document éditable (`agirMeshAsset`) : 28 à 32 % du fichier, que le jeu transporte sans le lire.
- **Principe.** À l'export du jeu, réécrire le GLB sans cette extension ; le Lab garde l'original. Même passe : couleurs en `Uint8` normalisé (12 → 4 octets par sommet).
- **Dépendance.** Fusion de `claude/friendly-turing-fypf7f`, puis T-53.

### T-56 — Profils : ce qu'un profil a le droit de changer — EXISTANT ; KEEP, une règle à ajouter

- Profil graphique : cadence, échelle, nombre de lampes au pixel, ombres. Profil de conception : budgets d'auteur, sans effet en jeu.
- **Règle à ajouter au Resource Monitor** si T-11 est retenue : compter les **groupes de lampes commutables par lot** (plafond 4) et le nombre de sommets cuits, à la place d'un simple nombre de lampes ; signaler une salle qui retomberait sur le chemin dynamique.
- **Parité.** Aucun profil ne change une réponse de la logique ; les plafonds optiques restent identiques partout (`tests/optics-parity.test.ts`).

### T-57 — Mesure en jeu sans chronomètre GPU — PROPOSÉ ; KEEP

- **Constat.** `EXT_disjoint_timer_query_webgl2` n'existe que sur Chrome et Edge de bureau ; Firefox n'offre que l'intervalle entre deux rappels (S29).
- **Principe.** Un seul indicateur portable : intervalle entre présentations, médiane et 95ᵉ centile sur fenêtre glissante, plus le compteur de ticks perdus déjà tenu. C'est ce que lit déjà le choix du profil initial (ADR 0055) ; l'exposer dans un rapport de qualification copiable par un testeur.

### T-58 — Transition de salle sans double occupation — PROPOSÉ ; à mesurer

- **Constat.** La nouvelle session est construite avant la libération de l'ancienne ; un second contexte WebGL est créé. Pic mémoire non mesuré.
- **Principe.** Fondu au noir, libération, puis construction ; ou réutilisation du contexte (le renderer est déjà partagé par visite). Mesurer d'abord le pic (`measureUserAgentSpecificMemory` sur Chrome, textures estimées sinon).

### T-59 — Motifs de lumière : animer une lampe pour le prix d'un nombre — PROPOSÉ ; KEEP avec T-11

- **Origine.** Styles de lumière de Quake : une chaîne de lettres par style, `'a'` = éteint, `'m'` = normal, `'z'` = double, lue à 10 Hz (`r_light.c`, S3).
- **Principe.** Le poids d'un groupe de lampes cuites est un nombre ; le faire suivre un motif (clignotement, pulsation, néon défaillant, montée progressive) ne coûte qu'une écriture d'uniforme sur changement. La logique garde sa propre valeur (allumé ou éteint, intensité) : le motif est de la présentation **sauf** si un capteur doit le lire, auquel cas c'est la logique qui porte le motif et la vue qui le suit.
- **Intérêt.** Enrichit l'ambiance et les énigmes de lumière sans lampe dynamique de plus. C'est l'exemple type de « davantage à ressources constantes ».
