# 159 — Publier `main` en quelques minutes, quel que soit le nombre de PR (lot PUB-1)

Date : 2026-12-22. greg teste le site publié et tombait sur une version d'avant la fusion. ADR 0231.

## Mesures (2026-12-22, 18 h à 20 h 30, Paris ; 15 PR prêtes)

| Constat | Mesure |
|---|---|
| Fusion de 18 h 30 → en ligne | 1 h 42 (publication réussie de 20 h 11) |
| Fusion de 19 h 32 (PR 430) | `checks` fini à 19 h 51, publication en échec à 20 h 04, toujours pas en ligne à 20 h 27 |
| Fusion de 20 h 09 (PR 432) | premier job toujours sans machine à 20 h 27 |
| Travail réel de `main` | `checks` 5 min + publication 1 min 30 |
| Suite complète | 757 tests, 320 min de tests estimées, 10 machines de 19 à 34 min chacune |

Quatre causes :
1. Le compte fait tourner 20 tâches à la fois. La limite de 6 machines était **par PR** : 15 PR en demandaient 90.
2. Une nouvelle demande de publication **remplaçait** celle qui attendait et repartait au bout de la file : 8 publications annulées en deux heures et demie.
3. Trois publications ont échoué sur « Fetching artifact metadata failed » : GitHub ne voyait pas encore le fichier envoyé six secondes avant.
4. `main` rejouait la suite complète à chaque fusion, sur 10 machines ; la fusion suivante l'annulait presque toujours.

## Ce qui change

- **13 places pour les tests navigateur de toutes les branches et PR** (`SLOTS`, `tools/e2e-plan.mjs`) : une place est un groupe `concurrency` de tâche avec `queue: max` (GitHub, mai 2026 : 100 tâches en attente au lieu d'une). `main` en a 3 à part. Il reste 4 machines pour les builds, les plans et la publication.
- **Publications dans l'ordre** (`pages.yml`, `queue: max`) : la première publie les builds les plus récents ; les suivantes s'arrêtent si une publication a commencé après leur demande (`apercus.mjs covered`). Deux nouveaux essais quand GitHub ne voit pas encore le fichier.
- **`main` après une fusion** : rien à rejouer si ce code exact a passé la suite complète sur sa PR, sinon la suite légère de ce que la fusion apporte. Suite complète à 3 h et 13 h (heure d'hiver). `main` n'attend plus la tâche `route`.
- **Tests déjà verts non rejoués** (`tools/e2e-done.mjs`) : chaque groupe réussi laisse un marqueur (empreinte des fichiers + liste des tests), sans la documentation ni les fichiers de test qu'il ne joue pas. Un push de documentation ne recommence plus la suite, et corriger un test ne rejoue que les groupes qui le contiennent.
- **Installation de Chromium** : le navigateur seul, vérifié par un démarrage ; les paquets système (environ 2 min 30 par machine) seulement s'il ne démarre pas.
- **Version** : la barre du bas du Lab ajoute la date du build au numéro et au commit. Le jeu ne change pas.

La règle ne change pas : une PR n'est fusionnée qu'une fois sa suite complète verte.

## Limites

- Les suites déjà lancées gardent l'ancien fonctionnement jusqu'au prochain push de leur PR.
- Quand beaucoup de PR sont prêtes ensemble, leurs suites attendent plus : 13 machines au lieu de 20. Les rejeux évités en rendent une partie.
- Une casse par combinaison de deux fusions, hors des parties touchées, se voit à la suite complète suivante (12 h au plus), plus à la fusion.
