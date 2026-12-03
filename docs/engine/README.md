# Évolution du moteur AGI-R — audit, modularisation, optimisation

Dossier du chantier « audit complet, modularisation et optimisation du moteur ». Branche : `claude/eloquent-shannon-py7f6e`, partie de `main` `0ff6c45`, **non fusionnée dans `main`**. Date : 2026-12-02.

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
| L12 | Diagnostic « Pourquoi ? » du Lab : ce que reçoit un objet, ce qui le bloque, raisons des lasers et des capteurs de lumière | aucun coût en jeu (calculé à la demande) | Implémenté et testé (unitaire et navigateur) |
| L09 | Préchauffage des shaders limité aux matériaux éclairés pour les jeux de lumières à venir | 28 programmes de moins à lier par salle (Éco 83 → 55, Normal 84 → 56, Qualité 90 → 62) ; préchauffage terminé 1,5 s plus tôt | Implémenté et testé (unitaire et navigateur), temps non qualifiés |
| L08, L09 | Environnement de reflets (Qualité) construit une fois par visite au lieu d'une fois par salle, et réellement libéré | Qualité, par aller-retour de salles : tâches longues 3,3–3,5 s → 1,2–1,3 s ; plus de fuite (36 cibles de rendu et 4,0 Mio calculés par salle) ; image inchangée (0,001 % des pixels) | Implémenté et testé (navigateur), non qualifié |
| L08 | Fuite de tampons du robot bas-polygone corrigée, trouvée par 50 allers-retours de salles | +4 tampons par aller-retour → 0 ; textures, programmes, cibles plats | Implémenté et testé ; mesuré dans le Lab en essai seulement |
| L14, L16 | Boucle au repos : rien n'est relu ni recalculé sans changement, et la boucle dort entre deux passes | Script au repos 10,1–12,0 → 6,5–7,7 ms/s ; travail natif −33 à −39 % ; réveils 60 → ≈ 20 par seconde | Implémenté et testé (unitaire et navigateur), non qualifié |
| L10 | Recherches par index dans `World` | temps inchangé ; allocations −10 % ; 312 états identiques | Implémenté et testé |
| L02 | Frontières de couches vérifiées par `npm test` | — | Implémenté et testé |
| L00, L01 | Audits, outils de mesure (imports, simulation, rendu, allers-retours de salles, recensement du préchauffage, trace d'un chargement, boucle au repos), références | — | Fait |

**Essayé, mesuré, retiré** : le saut des lumières sans effet dans le shader (B3 de docs/38). Quatre passes alternées : +13 % dans un scénario, −10 % dans un autre, six sans écart au-delà du bruit ([ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md), [11 § 5](11-benchmarks.md)).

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
| [data/](data/) | Graphe d'imports, bancs de simulation et de rendu, allers-retours de salles, recensement du préchauffage (JSON) |

Les audits 01 à 10 décrivent le code à la révision `1a1eee9`, avant les lots ; ce qui a changé depuis est dans le tableau ci-dessus. Les numéros 05 et 09 ne sont pas utilisés : l'architecture est dans 01 § 9–10, l'éclairage dans docs/38 et 04 § 6.

Décisions : [ADR 0046](../adr/0046-ombres-une-lecture-et-reglages-moteur.md), [ADR 0047](../adr/0047-compilateur-de-niveau.md), [ADR 0048](../adr/0048-resolution-adaptative.md), [ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md), [ADR 0050](../adr/0050-diagnostic-pourquoi.md), [ADR 0051](../adr/0051-environnement-de-reflets-par-visite.md).

## Tests au dernier passage

| Commande | Résultat |
|---|---|
| `npm run typecheck` | réussi |
| `npm run lint` | réussi |
| `npm test` | 104 fichiers, 722 tests réussis, 2 ignorés (Blender absent) |
| `npm run build` | réussi (105 fichiers, 2,7 Mo dans `dist/` ; `three` 594,63 kB ; `session` 222,63 kB ; `play` 36,89 kB, inchangé : le Player ne contient pas le diagnostic ; `why-dialog` 6,49 kB, chargé à la demande par le Lab) |
| `npm run test:e2e` (Chromium, rendu logiciel, 3 workers) | à `666e656` : 135 réussis, 1 échec en 8,5 min. L'échec était l'ancien test « une seule lampe », qui attendait l'absence d'ombre de la lampe du robot en Éco dans une salle sombre ; l'ADR 0045 § 2 demande cette ombre, l'attente a été mise à jour. Les six tests concernés (les quatre de `engine-settings.spec.ts`, « une seule lampe », « sources lumineuses ») passent ensuite. Passe complète après ces corrections, sur le code de `a6db493` : 138 réussis, 0 échec, en 8,2 min. Passe complète avec le diagnostic « Pourquoi ? », la première correction de fuite et le préchauffage réduit : 140 réussis, 0 échec, en 8,6 min. **Dernière passe complète, avec l'environnement de reflets par visite et son test : 141 réussis, 0 échec, en 8,7 min.** |
| `npm run bench:sim` | 312 empreintes d'état final identiques à la référence |

## Risques ouverts

- Le bord net des ombres change l'aspect du profil par défaut : mesuré à 0,01 % des pixels sur la scène d'indice d'ombre en vue d'ensemble, à valider à l'œil en vue rapprochée et sur matériel.
- Le correctif de shader dépend du texte de Three.js r187 : une mise à jour de Three.js peut le faire échouer, bruyamment, au premier test.
- La résolution adaptative n'a jamais été observée sur un écran réel.
- La règle « matériau éclairé » du préchauffage reprend une liste interne de Three.js r187 (`materialNeedsLights`) : un nouveau type de matériau éclairé y échapperait et serait compilé à son premier usage (un à-coup, pas une erreur d'image) ; `tests/e2e/warmup.spec.ts` ne le verrait pas, `tests/lit-material.test.ts` fixe la liste.
- Aucun des gains n'est qualifié ; ils peuvent être plus faibles ou plus forts sur une carte graphique intégrée.
