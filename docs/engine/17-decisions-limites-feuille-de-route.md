# 17 — Registre des décisions, limites restantes, feuille de route

## 1. Décisions prises pendant le chantier

| # | Décision | Raison | Trace |
|---|---|---|---|
| D1 | Fusionner la branche documentaire `claude/charming-newton-2mugbb` (docs/38, ADR 0045) dans la branche de travail | Les décisions du concepteur sur l'éclairage y sont ; les nouveaux ADR partent de 0046 | avance rapide, branche d'origine intacte |
| D2 | Ne pas optimiser la logique (phase large, capteurs sur invalidation, ECS) | Tick ≤ 44 µs, 0,13 % du budget ; risque pour le rejeu | [00 § 4](00-reference-initiale.md), [08](08-audit-mecanismes-physique.md) |
| D3 | Travailler d'abord sur les pixels : lectures d'ombre, puis résolution | > 95 % du temps d'une image | [04 § 1](04-audit-cpu-gpu-memoire.md) |
| D4 | Filtrage d'ombre par uniforme plutôt que par type d'ombre du renderer | Aucune recompilation, réglable par lumière, garde le filtrage matériel | [ADR 0046](../adr/0046-ombres-une-lecture-et-reglages-moteur.md) |
| D5 | Une lecture en Éco et Normal, bord doux en Qualité | +32 à +48 % mesuré en Normal | ADR 0046 |
| D6 | Schéma v20 pour trois politiques facultatives ; migrations en table | Compatibilité : v19 → v20 ne change que le numéro | ADR 0046 |
| D7 | Manifeste de niveau recalculé, jamais stocké | Pas de donnée dérivée à migrer | [ADR 0047](../adr/0047-compilateur-de-niveau.md) |
| D8 | Résolution adaptative en option du joueur, désactivée par défaut | docs/03 : facultative, jamais imposée | [ADR 0048](../adr/0048-resolution-adaptative.md) |
| D9 | Garder l'index de `World` sans gain de temps mesuré | Plus simple que le code remplacé, allocations −10 %, états identiques | [11 § 4](11-benchmarks.md) |
| D10 | Frontières de couches vérifiées par `npm test` | Empêche le retour des dépendances croisées | `tests/architecture.test.ts` |
| D11 | Pas de gestionnaire central de ressources | Pas de pression mémoire ; les deux fuites mesurées sur des allers-retours ont été trouvées et corrigées sans lui, par un simple compteur d'objets (D16, D19) | [14](14-contrat-ressources.md) |
| D12 | Ne pas découper `session.ts`, `world.ts`, `view.ts` dans ce chantier | Refonte sans gain mesurable et à fort risque de régression ; la cible et l'ordre sont documentés | [01 § 10](01-audit-structurel.md) |
| D13 | Pas de BSP, PVS, portails, LOD, instanciation, KTX2, Meshopt | Salles ≤ 5 900 triangles, ≤ 80 appels, textures ≤ 31 Mio | [03](03-techniques-historiques.md), [06](06-audit-geometrie.md) |
| D14 | Diagnostic « Pourquoi ? » : le graphe relu à l'envers, raisons tirées des tests de la simulation, phrases dans les applications | Aucun second moteur, aucun coût en jeu ; le Player ne le contient pas | [ADR 0050](../adr/0050-diagnostic-pourquoi.md), [18](18-diagnostic-pourquoi.md) |
| D15 | Ne pas garder le saut des lumières sans effet (B3) | Passes alternées : +13 % dans une salle, −10 % dans une autre, bruit de 13 % ; aucune optimisation sans gain mesuré | [ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md) |
| D16 | Corriger la fuite des chenilles du robot bas-polygone ; libérer la géométrie des fils avant d'en remplacer les attributs | +4 tampons par aller-retour mesurés, 0 après ; règle ajoutée au contrat des ressources | [11 § 6](11-benchmarks.md), [14](14-contrat-ressources.md) |
| D17 | Préchauffer les jeux de lumières à venir pour les seuls matériaux éclairés | 28 programmes de moins à lier par salle (83 → 55 en Éco), aucun de moins disponible : les autres ne changent pas de programme avec les lumières | [11 § 7](11-benchmarks.md), `rendering/lit-material.ts` |
| D18 | Toute comparaison de rendu sous 15 % se fait en passes alternées, machine au repos | Deux passes du même paquet s'écartent jusqu'à 13 % dans ce conteneur | [11 § 5](11-benchmarks.md) |
| D19 | L'environnement de reflets appartient au moteur de rendu de la visite, pas à la vue | Reconstruit et fui à chaque salle en Qualité : tâches longues d'un aller-retour 3,3–3,5 s → 1,2–1,3 s, 36 cibles et 4,0 Mio de moins par salle, image inchangée | [ADR 0051](../adr/0051-environnement-de-reflets-par-visite.md), [11 § 8](11-benchmarks.md) |
| D20 | Au repos, garder en mémoire ce que la boucle a écrit et ce que le monde a répondu, au lieu de le relire ou de le recalculer | Script au repos −23 à −29 % ; la clé du cache des cibles est prouvée par comparaison systématique | [11 § 9](11-benchmarks.md), `tests/interactables-cache.test.ts` |
| D21 | Au repos, la boucle dort jusqu'à la passe suivante ; une entrée la réveille ; en dessin, rien ne change | Réveils 60 → ≈ 20 par seconde, travail natif −19 à −31 % ; 141 tests navigateur inchangés | [11 § 9](11-benchmarks.md), `tests/e2e/rest.spec.ts` |
| D22 | Ne pas mettre en cache les tests de lumière du tick, ni sauter le déplacement des plateformes | Profil : gain plafonné à 8 % du script au repos (sous le bruit), invalidation à risque ; les plateformes en cycle ne sont jamais au repos | [08 § 6.1](08-audit-mecanismes-physique.md) |
| D23 | Objectifs de niveau dans la salle (schéma v21) : des références à des signaux, suivies par le monde, lues par le Lab ; jamais lues par la simulation | 312 empreintes identiques, tick dans le bruit, `play` inchangé | [19](19-objectifs-de-niveau.md), ADR 0053 |
| D24 | Les raisons d'un détecteur (lecteur photo, matrice, plaque de poids, séquence) sortent du test que le tick applique, par une lecture seule hors du tick ; la tolérance du comparateur est un champ facultatif, sans nouveau mode | Aucun second calcul à tenir en accord ; 312 empreintes identiques ; `play` inchangé (36,89 kB) | [18 § 5 et § 8](18-diagnostic-pourquoi.md) |
| D25 | Projecteur à disquette (schéma v22) : une seule liste de projections par salle, plafond de 3 partagé par rang (image directe de chaque source d'abord), deux projecteurs fixes au plus ; ni liste `accepts`, ni calage automatique, ni ombre du robot dans le faisceau | Parité robot / projecteur fixe testée ; 308 empreintes sur 312 identiques ; tick inchangé hors de la scène ; rendu : ≈ −30 % d'images/s en Normal, projecteur allumé (rendu logiciel) | [20](20-projecteur-a-disquette.md), ADR 0054 |
| D26 | Ne pas fusionner le corps des mécanismes immobiles dans les lots statiques | Essai complet (`c531d7b`) : appels de dessin −8 à −16 % en moyenne et −14 à −25 % au pic, image identique, mais ni images par seconde ni script par image en baisse, plus de triangles par image, un chemin de plus dans le remplacement des visuels | [11 § 10](11-benchmarks.md) |
| D27 | Ne pas sortir les outils d'édition de `View` pour alléger le Player | Borne haute mesurée : en vidant les onze méthodes d'édition de `view.ts` (7,3 ko de source), `session` passe de 232,66 à 228,83 kB (−3,83 kB, −1,6 % ; gzip 81,48 → 80,27 kB), `play` inchangé. Un découpage réel gagnerait moins (les champs et leurs appels restent) et ajouterait une classe et un point d'injection | [11 § 11](11-benchmarks.md) |
| D28 | Profil graphique d'un premier lancement du Player : le choix du joueur gardé ; sinon « Économique » en rendu logiciel annoncé ; sinon « Normal » observé, une seule descente, gardée 7 jours pour cette taille de vue ; le Lab ne choisit pas ; pas de remontée automatique | 1920×1080, rendu logiciel : première visite 12,8–13,5 → 20,0 images/s, immédiatement ou après ≈ 7 s de dessin ; 1280×720 : rien ne change ; `play` +0,80 kB | [21](21-profil-graphique-initial.md), ADR 0055 |
| D29 | Lampes sans ombre éclairées au sommet (LO-8) : 8 à la fois hors du budget par pixel, dans tous les profils ; décor découpé à 0,5 m là où une lampe l'atteint ; aucune lumière cuite, aucune sonde par pièce ; vue d'édition laissée au budget par pixel | Toutes les lampes des scènes livrées éclairent dans tous les profils (avant : jusqu'à 6 éteintes sur 7 en « Économique »), sans shader compilé à l'allumage. Variantes mesurées et écartées : diffus par pixel (−31 à −38 % en « Normal »), sans découpe (taches de lumière perdues), découpe de tout le décor (jusqu'à huit fois plus de triangles). Cadence en rendu logiciel : aucun changement établi ; économie par pixel sur carte NON MESURÉE ([22](22-lampes-fixes-au-sommet.md), ADR 0056) |
| D30 | La forme visuelle d'une lampe est dérivée de sa forme logique (LO-2) : demi-angle élargi pour laisser la moitié de la lumière au bord logique, portée visuelle = portée / 0,8 ; logique et données inchangées | Sur des points échantillonnés, 13 à 20 % des points éclairés pour la logique étaient sombres à l'image ; 0 % après. Formules du moteur de rendu épinglées par test ([23](23-parite-lumiere-logique-image.md), ADR 0057) |
| D31 | Ne pas générer de masque de pièce pour les salles sans plan d'étage (B4 de docs/38) | Recensement par remplissage des régions fermées par les murs (grille de 10 cm, murs pleins du sol à 1,8 m au moins, portes comptées fermées) : sur les sept salles livrées sans plan qui ont des lampes (`demo-office`, `heights`, `single-lamp`, `presentation-lights`, `modules-lab`, `presentation-objects`, `showcase`), une seule a des lampes dans deux régions (`demo-office` : alcôve de 1,3 × 1,2 m derrière une porte). Reconnaître un mur parmi des objets pleins demande des règles (hauteur, épaisseur, portes, étages) qu'aucune salle livrée ne permet de valider, et une erreur assombrirait une pièce à tort. Le plan d'étage donne déjà le masque : c'est la voie pour une salle à plusieurs pièces. À reprendre si des salles écrites à la main à plusieurs pièces éclairées apparaissent |

## 2. Décisions à valider par le concepteur

| # | Question | Proposition | Effet |
|---|---|---|---|
| V1 | Activer la résolution adaptative par défaut ? | Oui en Éco et Normal après qualification sur HD 4400 / HD 520 | Modifie docs/03 (« jamais imposée ») |
| V2 | Garder le bord net des ombres en Normal ? | Oui ; écart mesuré à 0,01 % des pixels sur la scène d'indice en vue d'ensemble, à confirmer à l'œil en vue rapprochée | Aspect du profil par défaut |
| V3 | ~~Renommer le profil « Fluidité » en « Qualité » dans l'interface (M6 de docs/32)~~ **Fait le 2026-12-03** sur la consigne « mettre en place toutes les améliorations » | Oui : il coûte le plus | Libellés et guides ; l'identifiant `fluid` ne change pas |
| V4 | ~~Profil initial choisi selon la machine au premier lancement (M2)~~ **Fait le 2026-12-03** (D28, [21](21-profil-graphique-initial.md)) | Fait sans attendre V1 : le profil initial ne juge rien quand la résolution adaptative est cochée ; seuils à qualifier sur matériel | Premier contact sur ancien PC |
| V5 | Reprendre `lowpoly-mesh-review` (faces cachées du kit, −20 % de triangles) | Seulement par réécriture ciblée ; gain invisible aux tailles actuelles | [06 § 6](06-audit-geometrie.md) |
| V6 | ~~Projecteur indépendant à disquette (§ 13)~~ **Fait le 2026-12-03** (D25, [20](20-projecteur-a-disquette.md)) | Mécanisme `photo-projector` réutilisant les projections existantes, plafond de 3 par salle ; reste à qualifier son coût sur matériel | [07 § 3](07-audit-optique.md) |
| V7 | ~~Objectifs d'énigme dans les données du niveau (§ 15)~~ **Fait le 2026-12-03** (D23, [19](19-objectifs-de-niveau.md)) | `room.objectives` facultatif, schéma v21, suivi par les changements de signaux ; reste à décider : les montrer au joueur | [08 § 5.2 A, B](08-audit-mecanismes-physique.md) |

## 3. Limites restantes

- **Aucune qualification matérielle.** Toutes les mesures de rendu viennent d'un Chromium sans tête en rendu logiciel. Firefox n'a pas été exécuté.
- **Mémoire graphique réelle** non mesurable ; seule l'estimation des textures existe.
- **Lumières sans effet au coût plein** : le saut dans le shader (B3) a été essayé et écarté sur mesure en rendu logiciel (ADR 0049) ; il reste à mesurer sur matériel. **Lampes au sommet** (LO-8, D29) : faites sans cuisson ; ni reflet ni ombre pour ces lampes, dégradé à 0,5 m, vue d'édition au budget par pixel, gain par pixel non mesuré sur matériel ([22 § 9](22-lampes-fixes-au-sommet.md)).
- **Les trois fichiers concentrés** (`session.ts` 1 070 lignes, `world.ts` 1 450, `view.ts` 1 360) ne sont pas découpés.
- **`View` embarque les outils d'édition** dans le Player (gizmo, coupe des murs) : mesuré, 1,6 % du paquet `session` au plus, laissé en l'état (D27).
- **Profil initial** : seuils de l'observateur réglés en rendu logiciel ; pas de remontée automatique vers « Normal » ; le Lab ne mesure pas ([21 § 7](21-profil-graphique-initial.md)).
- **Capteurs réévalués à chaque tick**, `getObjectByName` par optique et par image, diagnostics de la session recalculés par passe : relevés, non traités, coût sous le seuil de mesure.
- **Les deux anomalies de chargement de l'audit sont instruites** : 59 programmes en Éco sur B06 (artefact du protocole court, [11 § 7](11-benchmarks.md)) ; tâche de 1,8 s en Qualité (environnement de reflets filtré par la carte, [11 § 8](11-benchmarks.md)). Reste : la première salle en Qualité d'une visite paie encore cette construction, jamais mesurée sur une vraie carte.
- **Allers-retours de salles** mesurés dans le Lab en essai, sur une paire de salles, dans les trois profils ; ni le Player, ni le mode édition.
- **Diagnostic « Pourquoi ? »** : un capteur de lumière éteint ne dit rien de la lampe du robot ni de la projection photo qui pourraient l'éclairer ; un lecteur photo donne une raison à la fois ([18 § 6](18-diagnostic-pourquoi.md)).
- **Projecteur à disquette** : un projecteur allumé coûte un spot à ombre en continu, mesuré en rendu logiciel seulement ; le robot ne masque pas son faisceau ; pas de calage automatique ([20 § 9](20-projecteur-a-disquette.md)).
- **Régulateur de résolution** réglé sans matériel réel.
- **Onglet du Lab** : pas de section « Harmonisation graphique », pas de comparaison de profils dans la vue.

## 4. État des lots

| Lot | Intitulé | État | Preuve |
|---|---|---|---|
| L00 | Audit et référence initiale | **Fait** | [00](00-reference-initiale.md), [01](01-audit-structurel.md)–[10](10-audit-interfaces.md) |
| L01 | Instrumentation et benchmarks | **Fait** (outils) ; campagne matérielle non faite | [11](11-benchmarks.md) |
| L02 | Modularisation | **Partiel** : frontières verrouillées par test, un module déplacé ; découpage des trois gros fichiers documenté, non fait (sortir les outils d'édition de `View` : mesuré, sans gain utile, D27) | `tests/architecture.test.ts` |
| L03 | Compilation des niveaux | **Partiel** : manifeste implémenté et testé ; pas de classement des lumières ni de zones | [12](12-contrat-compilateur-niveau.md) |
| L04 | Visibilité | **Écarté sur mesure** | [06 § 4](06-audit-geometrie.md) |
| L05 | Géométrie et assets | **Audit ; fusion des corps de mécanismes immobiles essayée, mesurée, non gardée** (D26) ; appels de dessin réels mesurés en jeu | [06](06-audit-geometrie.md), [11 § 10](11-benchmarks.md) |
| L06 | Éclairage et ombres | **Implémenté et testé, non qualifié** : une lecture, ombre de la lampe dans le noir, lampes sans ombre éclairées au sommet (D29) | ADR 0046, ADR 0056, [22](22-lampes-fixes-au-sommet.md) |
| L07 | Matériaux | **Audit seul** | [02 § 2](02-etat-des-fonctionnalites.md) |
| L08 | Mémoire et compression | **Partiel** : allers-retours mesurés, deux fuites corrigées et testées (robot bas-polygone ; environnement de reflets, 4,0 Mio par salle en Qualité) ; compression écartée sur mesure | [11 § 6 et § 8](11-benchmarks.md), [04 § 4](04-audit-cpu-gpu-memoire.md) |
| L09 | Shaders et chargement | **Partiel** : filtrage sans variante de shader ; préchauffage réduit d'un tiers ; environnement de reflets construit une fois par visite ; mesurés et testés | [11 § 7 et § 8](11-benchmarks.md), [04 § 5](04-audit-cpu-gpu-memoire.md) |
| L10 | Physique et mécanismes | **Partiel** : index, déterminisme prouvé | [11 § 4](11-benchmarks.md) |
| L11 | Optique et photo | **Partiel** : projecteur indépendant à disquette implémenté et testé (schéma v22), coût de rendu non qualifié ; le reste de l'audit (cache des trajectoires par clé texte, banc vertical, écran translucide) non fait | [07](07-audit-optique.md), [20](20-projecteur-a-disquette.md), ADR 0054 |
| L12 | Validation des énigmes | **Partiel** : diagnostic « Pourquoi ? » (graphe, lasers, capteurs de lumière) et objectifs dans les données (schéma v21) implémentés et testés ; raisons des lecteurs photo, matrices, plaques de poids et séquences, tolérance du comparateur « Égal à » : implémentées et testées. Reste : montrer ou non les objectifs au joueur (décision de conception) | [18](18-diagnostic-pourquoi.md), [19](19-objectifs-de-niveau.md), ADR 0050, ADR 0053 |
| L13 | Assemblages et animations | **Non commencé** | — |
| L14 | Ordonnanceur adaptatif | **Partiel** : résolution adaptative, sommeil de la boucle au repos, profil graphique d'un premier lancement, implémentés et testés ; aucun qualifié sur matériel | [13](13-contrat-ordonnanceur.md), [21](21-profil-graphique-initial.md), ADR 0055 |
| L15 | Gestion centrale des ressources | **Contrat seul**, par décision (D11) : quatre règles ajoutées, outil de mesure des allers-retours, test court dans la suite | [14](14-contrat-ressources.md) |
| L16 | Interfaces et réglages du Lab | **Partiel** : onglet implémenté et testé ; de l'audit des interfaces, U1 à U5, U7, U9, U11 à U14 et R7 appliqués ([10 § 12.1](10-audit-interfaces.md)) ; U6, U8, U10 écartés faute de gain mesurable | [15](15-reglages-moteur-lab.md), [10](10-audit-interfaces.md) |
| L17 | Qualification | **Non commencé** (aucun matériel) | — |

## 5. Feuille de route proposée

1. **Qualifier L06 et L14 sur matériel** (HD 4400, HD 520 ; Chromium et Firefox ; protocole complet) et trancher V1, V2 ; vérifier au passage les seuils du profil initial (D28 : ni bascule à tort, ni machine lente laissée en « Normal »).
2. ~~**LO-8** : lumières fixes~~ fait le 2026-12-03 sous une autre forme (D29 : lampes sans ombre calculées au sommet, sans cuisson). Reste à mesurer sur matériel avec le point 1 : économie par pixel, coût des sommets, aspect du dégradé ; la campagne dira aussi si B3 vaut d'être repris.
3. **Première salle en Qualité** : mesurer la construction de l'environnement sur une vraie carte, puis décider entre le garder, le réduire à 128 px ou le livrer précalculé (les deux derniers changent l'image ou le poids du téléchargement).
4. **Allers-retours dans le Player et en édition** (la version courte de la suite ne joue que le Lab en Qualité) ; captures par profil des scènes d'indice.
5. ~~**V6** : projecteur à disquette~~ fait (D25), à qualifier sur matériel avec le point 1 (V7, les objectifs dans les données, est fait ; les raisons détaillées des lecteurs photo, matrices, plaques de poids et séquences aussi) ; décider si le joueur voit les objectifs.
6. ~~**Découpage de `View`** pour alléger le Player~~ : mesuré, −1,6 % de `session` au plus, non fait (D27). Le découpage reste une question de lisibilité ([01 § 10](01-audit-structurel.md)), sans gain de poids à en attendre.
7. **L13** (éditeur d'assemblages et d'animations) : à cadrer, aucun audit fait.
