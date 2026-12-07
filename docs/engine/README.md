# Évolution du moteur AGI-R — audit, modularisation, optimisation

> **Étude Low Resource du 2026-12-07** : audit approfondi, bibliothèque de techniques, matrice, architecture cible, backlog et mesures dans [low-resource/](low-resource/README.md). Elle complète ce dossier sans le remplacer.

Dossier du chantier « audit complet, modularisation et optimisation du moteur ». Branche : `claude/eloquent-shannon-py7f6e`, partie de `main` `0ff6c45`, **non fusionnée dans `main`**. Dernière mise à jour : 2026-12-03.

Règle de lecture : un chiffre sans mention vient du conteneur de développement (Node 22, Chromium sans tête en rendu logiciel) et **ne qualifie aucun matériel**. Une donnée absente est écrite « NON MESURÉ ». Une fonction est dite « implémentée et testée » quand son code et ses tests existent ; « qualifiée » seulement après mesure sur le matériel de docs/03, ce qu'aucun lot n'a encore obtenu.

## Ce que l'audit établit

1. **Le temps d'une image est du remplissage de pixels.** Le JavaScript d'une image vaut 1 à 1,7 ms (2 à 3 %), un tick de simulation 4 à 44 µs (0,13 % de son budget), les salles ont au plus 5 900 triangles, 80 appels et 31 Mio de textures. Les leviers sont les lectures d'ombre, les lumières par pixel et la résolution.
2. **L'architecture est saine en couches** (0 cycle sur 222 modules) mais concentrée dans trois fichiers de plus de 1 000 lignes ; une seule dépendance croisée existait, elle est corrigée et un test l'interdit.
3. **Les techniques historiques lourdes** (BSP, PVS, portails, LOD, palettes, compression) n'ont pas d'objet aux tailles actuelles ; les idées qui s'appliquent sont le précalcul de la lumière fixe et le rendu à la demande, déjà en place pour le second.

## Ce qui a été fait

| Lot | Changement | Gain mesuré (rendu logiciel) | État |
|---|---|---|---|
| L06 | Ombres à une lecture, commutées par uniforme sans recompiler | Normal : +32 à +48 % d'images par seconde sur B01, B02, B04, B06 | Implémenté et testé, non qualifié |
| L06 | Ombre de la lampe du robot dans une salle sombre, tous profils (ADR 0045 § 2) | lisibilité ; coût NON MESURÉ | Implémenté et testé, non qualifié |
| L14 | Résolution adaptative facultative, régulateur à essais espacés | Normal : +8 à +25 % ; Qualité : +60 à +86 % | Implémenté et testé, non qualifié |
| L03 | Compilateur de niveau (manifeste versionné, invalidation) | aucun gain de temps visé ; 78 salles vérifiées contre docs/03 | Implémenté et testé |
| L16 | Onglet « Moteur & performances » du Lab, schéma v20 | — | Implémenté et testé (unitaire et navigateur) |
| L12 | Objectifs de niveau dans les données (schéma v21) : étapes écrites dans le Lab, suivies par le monde, expliquées par « Pourquoi ? » | 312 empreintes de simulation identiques ; coût du tick dans le bruit ; `play` inchangé | Implémenté et testé (unitaire et navigateur) |
| L12 | Diagnostic « Pourquoi ? » du Lab : ce que reçoit un objet, ce qui le bloque, raisons des lasers, des capteurs de lumière, des lecteurs photo, des matrices, des plaques de poids et des séquences ; tolérance facultative du comparateur « Égal à » | aucun coût en jeu (calculé à la demande) ; 312 empreintes identiques ; `play` inchangé | Implémenté et testé (unitaire et navigateur) |
| L11 | Projecteur indépendant à disquette (`photo-projector`, schéma v22) : projette la photo d'une disquette insérée, mêmes optiques et capteurs que le robot, plafond de 3 projections partagé par salle | fonction demandée (mission § 13), pas un gain ; tick inchangé hors de la scène (687 → 686 µs sommés en mode projecteur), 308 empreintes sur 312 identiques ; rendu : un spot à ombre en continu, ≈ −30 % d'images/s en Normal sur la scène du Lab | Implémenté et testé (unitaire et navigateur), coût non qualifié |
| L06 | Langage lumineux du niveau (schéma v23) : veilleuse des commandes en salle sombre, clignotement des états temporaires, reflets par défaut d'une salle sombre selon son ambiance | salle noire, « Normal » : témoin éteint 0,011 → 0,277 de luminance (reste de l'image 0,013) ; « Qualité » : salle noire 0,135 → 0,037 ; salle éclairée inchangée | Implémenté et testé (unitaire, navigateur, mesure d'image), non qualifié |
| L07 | Reflets de l'environnement (« Qualité ») lus par les seuls matériaux lisses ou métalliques, au lieu de toute la scène | « Qualité », cinq scènes du Lab, deux passes alternées : +34 à +72 % d'images par seconde ; image −7 % de luminance (salle éclairée) à −49 % (salle peu éclairée), proche de « Normal » | Implémenté et testé (unitaire, navigateur, banc), non qualifié ; aspect à valider |
| L06, L07 | Tri mesuré des propositions d'éclairage restantes de docs/38 ; reflet de l'environnement sans lumière diffuse ; reflet peint du miroir plan | bornes hautes : ombres −7 à +7 %, reflets en « Normal » −17 % → écartés ; « Qualité » à 0,95–1,31 fois la luminance de « Normal » (1,13–3,22 à l'origine) ; miroir : +4 triangles | Tri fait ; deux corrections implémentées et testées, non qualifiées |
| L13 | Étude de l'éditeur de maillages, d'assemblages et d'animations : le modal demandé existe (importateur des lots P3a à P3d) ; écarts, options et tranches proposées | calcul des poses de 32 modèles : 0,002 ms par image au repos, 0,008 à 0,010 ms en mouvement ; coût de rendu d'un modèle posé NON MESURÉ (aucun contenu) | Étude faite, aucun code ajouté |
| L09 | Préchauffage des shaders limité aux matériaux éclairés pour les jeux de lumières à venir | 28 programmes de moins à lier par salle (Éco 83 → 55, Normal 84 → 56, Qualité 90 → 62) ; préchauffage terminé 1,5 s plus tôt | Implémenté et testé (unitaire et navigateur), temps non qualifiés |
| L08, L09 | Environnement de reflets (Qualité) construit une fois par visite au lieu d'une fois par salle, et réellement libéré | Qualité, par aller-retour de salles : tâches longues 3,3–3,5 s → 1,2–1,3 s ; plus de fuite (36 cibles de rendu et 4,0 Mio calculés par salle) ; image inchangée (0,001 % des pixels) | Implémenté et testé (navigateur), non qualifié |
| L08, L09 | Allers-retours mesurés dans le Player (atelier ↔ annexe, 15 par profil) et dans le Lab en édition (40) ; shaders des programmes préchauffés marqués pour suppression à la fin du préchauffage | aucune fuite ; shaders gardés par salle 32 à 38 → 0 (1,33 à 1,63 Mio de texte source), jusqu'à 96 en attente du ramasse-miettes → 0 | Implémenté et testé (unitaire et navigateur) ; mémoire rendue par le pilote NON MESURÉE |
| L08 | Fuite de tampons du robot bas-polygone corrigée, trouvée par 50 allers-retours de salles | +4 tampons par aller-retour → 0 ; textures, programmes, cibles plats | Implémenté et testé ; mesuré dans le Lab en essai seulement |
| L14 | Profil graphique d'un premier lancement du Player : choix du joueur gardé, « Économique » en rendu logiciel annoncé, sinon « Normal » observé et une descente mesurée | 1920×1080 : première visite 12,8–13,5 → 20,0 images par seconde, immédiatement ou après ≈ 7 s de dessin ; 1280×720 : rien ne change ; `play` +0,80 kB | Implémenté et testé (unitaire et navigateur), seuils non qualifiés |
| L14, L16 | Boucle au repos : rien n'est relu ni recalculé sans changement, et la boucle dort entre deux passes | Script au repos 10,1–12,0 → 6,5–7,7 ms/s ; travail natif −33 à −39 % ; réveils 60 → ≈ 20 par seconde | Implémenté et testé (unitaire et navigateur), non qualifié |
| L10 | Recherches par index dans `World` | temps inchangé ; allocations −10 % ; 312 états identiques | Implémenté et testé |
| L02 | Frontières de couches vérifiées par `npm test` | — | Implémenté et testé |
| L00, L01 | Audits, outils de mesure (imports, simulation, rendu, allers-retours de salles, recensement du préchauffage, trace d'un chargement, boucle au repos, comparaison d'images par profil), références | — | Fait |

**Essayé, mesuré, retiré** : le saut des lumières sans effet dans le shader (B3 de docs/38). Quatre passes alternées : +13 % dans un scénario, −10 % dans un autre, six sans écart au-delà du bruit ([ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md), [11 § 5](11-benchmarks.md)).

**Essayé, mesuré, retiré aussi** : la fusion du corps des mécanismes immobiles dans les lots statiques (recommandation 1 de l'audit de géométrie). Appels de dessin −8 à −16 % en moyenne, image identique, aucun temps en baisse ([11 § 10](11-benchmarks.md), essai rejouable depuis `c531d7b`).

**Mesuré, non fait** : sortir les outils d'édition de `View` pour alléger le Player. Borne haute : −1,6 % du paquet `session` (−1,2 kB compressé), `play` inchangé ([11 § 11](11-benchmarks.md), D27).

**Anomalies de l'audit**, toutes deux instruites : « 59 programmes en Éco sur B06 » est un artefact du protocole court ([11 § 7](11-benchmarks.md)) ; la tâche de 1,8 s au chargement en Qualité est l'environnement de reflets, filtré par la carte pendant que la page attend ([11 § 8](11-benchmarks.md)). Une version intermédiaire de ce dossier l'avait mis hors de cause sur la foi d'un chronomètre JavaScript : corrigé.

État de tous les lots, décisions à valider et feuille de route : [17](17-decisions-limites-feuille-de-route.md).

## Documents

| Fichier | Contenu |
|---|---|
| [00-reference-initiale.md](00-reference-initiale.md) | Révision, branches, commandes et résultats avant tout changement, mesures de référence |
| [01-audit-structurel.md](01-audit-structurel.md) | Responsabilités, qui s'exécute quand, cycles de vie, flux, frontières, architecture actuelle et cible (diagrammes Mermaid), risques |
| [02-etat-des-fonctionnalites.md](02-etat-des-fonctionnalites.md) | Branches non fusionnées, inventaire classé des fonctionnalités, état des propositions de docs/32 et docs/38, optimisations existantes, écarts entre documentation et code |
| [03-techniques-historiques.md](03-techniques-historiques.md) | Catalogue des techniques de Doom, Quake, Half-Life et des premières consoles 3D ; matrice des optimisations candidates |
| [04-audit-cpu-gpu-memoire.md](04-audit-cpu-gpu-memoire.md) | Audits CPU, GPU, mémoire, chargement, shaders, éclairage |
| [06-audit-geometrie.md](06-audit-geometrie.md) | Géométrie, fusion du décor, visibilité |
| [07-audit-optique.md](07-audit-optique.md) | Optique, photo, projecteur indépendant à disquette |
| [08-audit-mecanismes-physique.md](08-audit-mecanismes-physique.md) | Simulation, mécanismes, déterminisme, validation des énigmes |
| [10-audit-interfaces.md](10-audit-interfaces.md) | Interfaces du Player, du Lab et du Studio |
| [11-benchmarks.md](11-benchmarks.md) | Protocole, outils, résultats avant et après |
| [12-contrat-compilateur-niveau.md](12-contrat-compilateur-niveau.md) | Contrat du compilateur de niveau |
| [13-contrat-ordonnanceur.md](13-contrat-ordonnanceur.md) | Classement fonctionnel / informatif / décoratif, résolution adaptative |
| [14-contrat-ressources.md](14-contrat-ressources.md) | Propriété et durée de vie des ressources graphiques |
| [15-reglages-moteur-lab.md](15-reglages-moteur-lab.md) | Onglet « Moteur & performances » |
| [16-plan-de-tests.md](16-plan-de-tests.md) | Commandes, tests ajoutés, manques |
| [17-decisions-limites-feuille-de-route.md](17-decisions-limites-feuille-de-route.md) | Décisions prises, décisions à valider, limites, état des lots, feuille de route |
| [18-diagnostic-pourquoi.md](18-diagnostic-pourquoi.md) | Diagnostic « Pourquoi ? » : règles, emplacements dans le Lab, limites |
| [19-objectifs-de-niveau.md](19-objectifs-de-niveau.md) | Objectifs de niveau dans les données (schéma v21) : format, suivi par le monde, édition et lecture dans le Lab, limites |
| [20-projecteur-a-disquette.md](20-projecteur-a-disquette.md) | Projecteur indépendant à disquette (schéma v22) : données, règles du monde, plafond partagé, rendu, scène du Lab, mesures, limites |
| [21-profil-graphique-initial.md](21-profil-graphique-initial.md) | Profil graphique d'un premier lancement : ordre des règles, mesure, enregistrement gardé, mesures, écarts avec M2, limites |
| [22-lampes-fixes-au-sommet.md](22-lampes-fixes-au-sommet.md) | Lampes sans ombre éclairées au sommet (LO-8) : règle par profil, shader et découpe du décor, mesures et variantes écartées, écarts avec l'ADR 0045, limites |
| [23-parite-lumiere-logique-image.md](23-parite-lumiere-logique-image.md) | Forme visuelle des lampes dérivée de leur forme logique (LO-2) : règle, test de parité, mesures, limites |
| [24-langage-lumineux.md](24-langage-lumineux.md) | Langage lumineux du niveau (LO-3, schéma v23) : veilleuses, clignotement, reflets d'une salle sombre, vérification, mesures, limites |
| [25-reflets-cibles.md](25-reflets-cibles.md) | Reflets de l'environnement sur les seuls matériaux lisses ou métalliques (E2) : règle, mesures de cadence et d'image, limites |
| [26-tri-des-propositions-d-eclairage.md](26-tri-des-propositions-d-eclairage.md) | Tri mesuré des propositions d'éclairage restantes : bornes hautes, verdicts, reflet sans lumière diffuse, reflet peint du miroir |
| [27-etude-assemblages-et-animations.md](27-etude-assemblages-et-animations.md) | Étude L13 : ce que l'importateur de modèles couvre déjà, mesures, écarts, options, tranches proposées |
| [28-portes-animees.md](28-portes-animees.md) | Portes animées (schéma v27, charnières horizontales v28) : mouvement dessiné sur le temps de la simulation, vantaux battants (gonds verticaux ou charnière horizontale) en deux boîtes de collision, mesures, limites |
| [29-surveillance-impression.md](29-surveillance-impression.md) | Caméra de surveillance (cône, ligne de vue, balayage, suivi, cône dessiné) et imprimante qui sort un marquage (schéma v29) : règles, convention des modèles, mesures, limites |
| [30-haut-parleurs.md](30-haut-parleurs.md) | Haut-parleur et interphone : annonce sous-titrée, mélodie de chiffres, carnet, carillon (schéma v30) : règles, prefabs, mesures, limites |
| [31-catalogue.md](31-catalogue.md) | Catalogue compact du Studio : familles, décor par pièce, filtre par fonction, variantes « +N », modèles fonctionnels à l’ajout, choix du modèle dans l’inspecteur : données, test de couverture, mesures, limites |
| [data/](data/) | Graphe d'imports, bancs de simulation et de rendu, allers-retours de salles, recensement du préchauffage (JSON) |

Les audits 01 à 10 décrivent le code à la révision `1a1eee9`, avant les lots ; ce qui a changé depuis est dans le tableau ci-dessus. Les numéros 05 et 09 ne sont pas utilisés : l'architecture est dans 01 § 9–10, l'éclairage dans docs/38 et 04 § 6.

Décisions : [ADR 0046](../adr/0046-ombres-une-lecture-et-reglages-moteur.md), [ADR 0047](../adr/0047-compilateur-de-niveau.md), [ADR 0048](../adr/0048-resolution-adaptative.md), [ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md), [ADR 0050](../adr/0050-diagnostic-pourquoi.md), [ADR 0051](../adr/0051-environnement-de-reflets-par-visite.md), [ADR 0052](../adr/0052-sommeil-de-la-boucle-au-repos.md), [ADR 0053](../adr/0053-objectifs-de-niveau-dans-les-donnees.md), [ADR 0054](../adr/0054-projecteur-a-disquette.md), [ADR 0055](../adr/0055-profil-graphique-initial.md), [ADR 0056](../adr/0056-lampes-fixes-au-sommet.md), [ADR 0057](../adr/0057-parite-lumiere-logique-image.md).

## Tests au dernier passage

| Commande | Résultat |
|---|---|
| `npm run typecheck` | réussi |
| `npm run lint` | réussi |
| `npm test` | 109 fichiers, 763 tests réussis, 2 ignorés (Blender absent) |
| `npm run build` | réussi (`session` 232,72 kB ; `play` 37,69 kB, soit +0,80 kB pour le profil d'un premier lancement, seul ajout au Player depuis le début de la mission : il ne contient ni le diagnostic ni l'édition des objectifs ; `why-dialog` 11,52 kB et `level-dialog` chargés à la demande par le Lab) |
| `npm run test:e2e` (Chromium, rendu logiciel, 3 workers) | **dernière passe complète : 148 réussis, 0 échec, en 8,4 min** (l'historique des passes, dont un échec sensible à la charge relevé deux lots plus tôt, est dans [docs/STATUS.md](../STATUS.md)) |
| `npm run bench:sim` (dernier passage : lot du projecteur à disquette ; aucun fichier de simulation modifié depuis) | 79 salles ; 308 empreintes d'état final sur 312 identiques à la référence `sim-bench-reference-cle.json`, les 4 autres étant celles de la salle qui reçoit la station du projecteur à disquette (tick sommé sur les 77 salles inchangées : 225 µs au repos, 503 µs en conduite) |

## Risques ouverts

- Le bord net des ombres change l'aspect du profil par défaut : mesuré à 0,01 % des pixels sur la scène d'indice d'ombre en vue d'ensemble, à valider à l'œil en vue rapprochée et sur matériel.
- Le correctif de shader dépend du texte de Three.js r187 : une mise à jour de Three.js peut le faire échouer, bruyamment, au premier test.
- La résolution adaptative n'a jamais été observée sur un écran réel.
- La règle « matériau éclairé » du préchauffage reprend une liste interne de Three.js r187 (`materialNeedsLights`) : un nouveau type de matériau éclairé y échapperait et serait compilé à son premier usage (un à-coup, pas une erreur d'image) ; `tests/e2e/warmup.spec.ts` ne le verrait pas, `tests/lit-material.test.ts` fixe la liste.
- Le profil initial peut passer en « Économique » une machine qui aurait tenu « Normal » par à-coups, ou l'inverse : seuils réglés sans matériel réel ; le joueur garde la main par les Réglages et le choix mesuré s'efface en 7 jours.
- Aucun des gains n'est qualifié ; ils peuvent être plus faibles ou plus forts sur une carte graphique intégrée.
