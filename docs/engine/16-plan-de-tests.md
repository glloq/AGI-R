# 16 — Plan de tests et de non-régression

## Commandes

| Commande | Ce qu'elle vérifie | Résultat au dernier passage |
|---|---|---|
| `npm run typecheck` | TypeScript strict | réussi |
| `npm run lint` | ESLint | réussi |
| `npm test` | tests unitaires et d'intégration, dont les frontières de couches | 109 fichiers, 763 réussis, 2 ignorés (Blender absent) |
| `npm run build` | paquets de production | réussi |
| `npm run test:e2e` | navigateur (Chromium ; rendu logiciel dans ce conteneur) | voir [README](README.md), « Tests » |
| `npm run audit:imports` | graphe d'imports, rapport | 0 cycle, 0 frontière franchie |
| `npm run bench:sim` | coût et déterminisme de la simulation | 312 empreintes identiques à la référence |
| `node tools/engine-audit/render-bench.mjs` | campagne de rendu | [11](11-benchmarks.md) |
| `node tools/engine-audit/room-cycles.mjs` | objets WebGL vivants et tas après N allers-retours de salles | Normal, 50 allers-retours : aucune croissance ; Qualité et Éco, 6 : aucune croissance après correction ([11 § 6 et § 8](11-benchmarks.md)) |
| `node tools/engine-audit/player-cycles.mjs` | objets WebGL vivants, shaders gardés et en attente du ramasse-miettes après N allers-retours dans le Player | 15 allers-retours, trois profils : aucune croissance ; shaders gardés 32 à 38 → 0 après correction ([11 § 18](11-benchmarks.md)) |
| `node tools/engine-audit/room-cycles.mjs <label> --edit` | les mêmes allers-retours du Lab, chaque scène passée en mode édition | « Normal », 40 allers-retours : aucune croissance des objets graphiques ; objets JavaScript vivants identiques à dix allers-retours d'écart ([11 § 18.1](11-benchmarks.md)) |
| `node tools/engine-audit/profile-shots.mjs [--shots <dossier>]` | la vue de départ de sept scènes du Lab dans les trois profils, comparée à « Normal » | corrélation 0,93 à 1,00 sur six scènes ; `photo-masques` en « Économique » 0,81 : l'ombre du soleil, absente par règle ([11 § 19](11-benchmarks.md)) |
| `node tools/engine-audit/first-launch.mjs` | profil de départ d'une visite du Player sans choix gardé, délai de la bascule mesurée | 1920×1080 : « Normal » 12,8 à 13,5 images/s, « Économique » 20,0, bascule après ≈ 7 s de dessin ([21 § 5](21-profil-graphique-initial.md)) |
| `node tools/engine-audit/draw-calls.mjs <label> --profiles fluid --passes 2 --dist <copie>` | cadence de « Qualité » avant et après les reflets ciblés | +34 à +72 % sur cinq scènes ([25 § 4](25-reflets-cibles.md)) |
| `node tools/engine-audit/draw-calls.mjs <label> --lamp --scenes lumieres,lighting,materials` | cadence avec la lampe du robot allumée (carte d'ombre redessinée à chaque image) | « Normal » : 15,5 à 17,4 images/s ; passe d'ombre sans effet mesurable ([26 § 2.1](26-tri-des-propositions-d-eclairage.md)) |
| `node tools/engine-audit/draw-calls.mjs` | appels de dessin par image en jeu | Vitrine : 23 à 80, 41 à 44 en moyenne ([11 § 10](11-benchmarks.md)) |
| `node tools/engine-audit/idle-loop.mjs` | script, travail natif et réveils par seconde de repos | 6,5 à 7,7 ms/s de script, 23 à 36 réveils ([11 § 9](11-benchmarks.md)) |
| `node tools/engine-audit/load-trace.mjs` | composition des plus longues tâches d'un chargement, par profil | première salle en Qualité : 1,5 s d'attente du processus graphique ([11 § 8](11-benchmarks.md)) |
| `node tools/engine-audit/warmup-census.mjs` | programmes liés jusqu'à la fin du préchauffage, par profil et par jeu de lumières | 55 / 56 / 62, aucune source liée deux fois ([11 § 7](11-benchmarks.md)) |

## Tests ajoutés par ce chantier

| Fichier | Garantie |
|---|---|
| `tests/shadow-filter.test.ts` | le correctif de shader s'applique à Three.js tel qu'installé et échoue bruyamment si Three.js change ; le rayon de chaque ombre suit le filtrage ; politiques du niveau ; salle sombre ; la lampe ne prend jamais le créneau d'une lampe de l'auteur |
| `tests/room-migration.test.ts` (complété) | v19 → v20 ne change que le numéro ; chaque version de 5 à 19 arrive à la version courante ; versions inconnues laissées au schéma |
| `tests/level-manifest.test.ts` | déterminisme et invalidation du manifeste ; même règle de fusion que la vue ; même plan de lumière que le moteur ; politiques ; dépendances des sorties ; **toutes les salles livrées dans les pires cas de docs/03** |
| `tests/resolution-governor.test.ts` | régulateur sur horloge simulée : inaction, descente, plancher, plancher absolu de l'Économique (ADR 0130), saccade isolée, essais de remontée espacés, retour à 100 %, cible 30 img/s |
| `tests/e2e/adaptive-default.spec.ts` | résolution adaptative cochée d'origine ; images retenues 80 ms par le test : la netteté descend à 0,5 et s'y tient ; le joueur la coupe, la pleine résolution revient et le choix tient au rechargement ; un niveau qui l'interdit garde tous ses pixels |
| `tests/architecture.test.ts` | aucune couche n'importe une couche supérieure ; three seulement dans `rendering/` et `apps/` ; aucun cycle |
| `tests/e2e/engine-settings.spec.ts` | onglet du Lab ; bascule du filtrage **sans aucun programme lié** ; retour à l'image d'origine ; scène d'indice d'ombre, lampes allumées : l'image change (0,01 % des pixels) sans qu'aucun pixel bouge de plus d'un dixième de l'échelle ; ombre de la lampe selon la politique en Éco ; lampe à ombre en Éco dans une salle sombre ; export v20 |
| `tests/explain.test.ts` | diagnostic « Pourquoi ? » : arbre, attentes par type de nœud, causes, boucle par une mémoire, entrée non reliée, lasers, capteur de lumière, texte des lignes, monde inchangé |
| `tests/lighting.test.ts` (complété) | `illumination` rend la première raison d'échec ; raisons d'un capteur réel cohérentes avec son état |
| `tests/detector-reason.test.ts` | raisons des détecteurs : lecteur photo (pas de projecteur, pas de photo, photo sans indice, autre indice, projecteur éteint, visée ailleurs, lu), matrice (cellules fausses, accord avec le tick), plaque de poids (poids, seuil, blocs, empilement), séquence (progression) ; monde inchangé ; tolérance du comparateur « Égal à » (valeurs, schéma, monde) |
| `tests/photo-projector.test.ts` | projecteur à disquette : déroulé de la scène du Lab, disquette vierge, **parité avec le robot à pose égale**, capteur de lumière et matrice, alimentation, partage par rang, **plafond de 3 projections avec deux projecteurs fixes et le robot devant des miroirs**, limites du schéma, migration v21 → v22, instantané et états impossibles, contrôles d'auteur |
| `tests/e2e/photo-projector.spec.ts` | Lab : insérer la disquette, projection visible et nommée, porte ouverte, pixels changés, **projection gardée en profil Éco**, reprise de la disquette |
| `tests/e2e/why.spec.ts` | Lab : fenêtre « Pourquoi ? » en essai, avant et après l'appui sur l'interrupteur ; bloc de l'inspecteur au départ du niveau ; une cause sélectionne son objet ; raison d'une plaque de poids vide |
| `tests/robot-lowpoly.test.ts` (complété) | libérer le robot bas-polygone libère ses deux `InstancedMesh` (tampons des matrices d'instances) |
| `tests/lit-material.test.ts` | quels matériaux changent de programme avec les lumières : la même liste que Three.js |
| `tests/e2e/room-cycles.spec.ts` | Qualité : deux allers-retours de salles sans texture, tampon, programme, cible ni tableau de sommets de plus ; environnement de reflets construit une fois puis partagé. Échoue sur le code d'avant la correction. Complété : aucun shader gardé une fois la salle préchauffée |
| `tests/shader-release.test.ts` | les deux shaders de chaque programme sont marqués pour suppression, les programmes ne sont pas touchés ; rien à faire sans programme |
| `tests/interactables-cache.test.ts` | les cibles d'interaction gardées par le monde sont celles d'une recherche fraîche : toutes les salles, en roulant et en actionnant, et robot posé ailleurs sans tick |
| `tests/core.test.ts` (complété) | l'horloge donne le temps restant avant la prochaine passe, sans jamais décaler la grille des échéances |
| `tests/e2e/rest.spec.ts` | au repos la boucle se réveille par passe (moins de 35 fois par seconde, contre 60), et la molette la réveille aussitôt |
| `tests/objectives.test.ts` | le monde prouve les étapes d'un niveau dans l'ordre ou non, les garde dans l'instantané, refuse un état impossible ; la simulation est la même avec et sans objectifs ; phrases du Lab |
| `tests/sandbox-check.test.ts` (complété) | ordre libre, tolérance par étape, reprise d'un état ; chaque scène du Lab porte ses objectifs dans son document, valides et suivis |
| `tests/room-migration.test.ts` (complété) | v20 → v21 ; une étape désigne un signal existant et une valeur de son type, rien d'autre |
| `tests/e2e/objectives.spec.ts` | un objectif écrit dans les réglages du niveau est suivi en essai, expliqué par « Pourquoi ? », obtenu en actionnant l'interrupteur, et présent dans la salle exportée |
| `tests/e2e/interface.spec.ts` | le Lab est mis en page sans `:has()` (chaque bouton à icône porte sa classe, en essai, en édition, dans l'arborescence), ses onglets de gauche répondent au clavier sans bouger la caméra, le profil s'appelle « Qualité » |
| `tests/profile-advisor.test.ts` | profil d'un premier lancement sur horloge simulée : cadence tenue, un seul conseil après l'attente et une fenêtre, démarrage et pauses ignorés, cadence visée de 30 en Qualité ; enregistrement gardé (expiration à 7 jours, horloge reculée, valeurs illisibles, taille de la vue) ; profil de départ |
| `tests/e2e/profile.spec.ts` | Player : « Économique » annoncé dès l'ouverture en rendu logiciel, vue dessinée à 0,65 ; le choix du joueur s'applique, tient au rechargement, est repris par le Lab ; avec une carte annoncée et des images retenues 80 ms par le test (machine trop lente simulée, indépendante du runner), réglages d'origine : « Normal », la netteté descend à son plancher, puis « Économique » mesuré, jamais sous la moitié des pixels de l'écran, gardé au rechargement, oublié dans une vue nettement plus petite |
| `tests/fixed-lights.test.ts` | lampes éclairées au sommet : plan par profil (sans ombre → sommet en Éco et Normal, par pixel dans le budget en Qualité, 8 places qui suivent le robot, spot d'indice jamais au sommet, plan d'avant en vue d'édition) ; correctif de shader ; table écrite pour les seules lampes allumées ; axe et cône d'un spot ; faces atteintes par une lampe |
| `tests/subdivide.test.ts` | découpe des grandes faces du décor : pas de 0,5 m, surface et normales gardées, bords égaux au bit près entre faces voisines, attributs interpolés, plafond de cellules, centre de cellule de chaque sommet |
| `tests/light-parity.test.ts` | parité de la lumière entre la logique et l'image : moitié de la lumière au bord logique d'un cône, 35 % au bout de la portée logique ; formules du moteur de rendu épinglées ; aucun point éclairé pour la logique sous 15 % de lumière à l'image, aucun point non éclairé au-dessus de 60 % ([23](23-parite-lumiere-logique-image.md)) |
| `tests/light-language.test.ts` | langage lumineux (17) : migration v22 → v23, bornes du schéma, règle « commande actionnée », horloge des clignotements, matériau du témoin éteint sans compilation, modèle importé, état temporaire d'un bouton temporisé, avertissements de salle sombre, reflets par défaut ; navigateur (`agir-studio.spec.ts`) : luminance du témoin dans la salle noire d'essai, fronts du clignotement toutes les 500 ms, réglage et export dans l'onglet Ambiance |
| `tests/e2e/agir-studio.spec.ts` (« lampe sans ombre », « lampes et murs en jeu ») | une lampe sans ombre s'allume au sommet sans lier aucun programme, en Éco et Normal, par pixel en Qualité et dans l'éditeur ; dans une salle à plan elle reste dans sa pièce, à 0,02 de luminance près de la lampe par pixel ([22 § 7](22-lampes-fixes-au-sommet.md)) |
| `tests/e2e/warmup.spec.ts` | Vitrine : le préchauffage se termine, lie plus de 40 programmes et **aucune source deux fois** |
| `tools/engine-audit/sim-bench.test.ts` | hors `npm test` : mêmes entrées, même état final dans chaque salle et chaque mode |

## Garanties existantes dont dépend ce chantier

| Garantie | Test |
|---|---|
| La logique optique donne les mêmes valeurs dans tous les profils | `tests/optics-parity.test.ts` |
| Rejeu déterministe (instantané + entrées) | `tests/replay.test.ts`, `tests/world.test.ts` |
| Budgets de lumière et suivi du robot | `tests/lighting.test.ts`, `tests/level-needs.test.ts`, `tests/floor-plan-v9.test.ts` |
| Bail des ressources partagées | `tests/lease.test.ts` |
| Cadence 20 / 30 img/s selon le taux de l'écran | `tests/core.test.ts` (horloge du moteur) |

## Manques, par priorité

1. **Allers-retours en navigateur** : faits par outil ([11 § 6 et § 8](11-benchmarks.md)), deux fuites trouvées et corrigées ; une version courte est dans la suite (`room-cycles.spec.ts`). Le Player et le mode édition du Lab sont mesurés par outil ([11 § 18](11-benchmarks.md)) : aucune fuite. Reste : d'autres paires de salles.
2. **Comparaisons visuelles par profil** : l'outil de capture par profil existe (`profile-shots.mjs`, [11 § 19](11-benchmarks.md)), sur la vue de départ de sept scènes. Reste : les états révélés (marquage, projection) vus de près, comparés par profil ; une seule comparaison automatique est dans la suite (filtrage, sur la scène d'indice d'ombre).
3. **Lisibilité des indices d'ombre avec une lecture** : comparée en vue d'ensemble seulement ; la vue rapprochée du robot et un écran réel restent à faire. Leçon de ce chantier : la vue d'édition sous « lumière de travail » ne dessine aucune ombre, une comparaison d'images y est vide de sens (première version du test, corrigée).
4. **Firefox** : aucune exécution automatique.
5. **Mesures sur matériel** : Intel HD 4400 / HD 520, protocole complet — seule voie de qualification.
