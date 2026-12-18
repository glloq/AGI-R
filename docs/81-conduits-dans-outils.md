# 81 — Conduits réglés dans la vue 3D (outil « Conduits » de l'onglet Outils)

Demande de greg (2026-12-12) : les conduits deviennent complexes (embranchements, montées, chutes,
téléportations, trappes, culs-de-sac) ; ne vaudrait-il pas mieux les gérer dans l'onglet **Outils**
de Construire, avec des points 3D posés et déplacés dans la vue, plutôt que dans le plan 2D ? Un seul
type de conduit tant que tout n'est pas validé, puis des presets : ouvertures avec ou sans trappe,
ouverture automatique, ouverture qui demande une clé ou une disquette de l'autre côté, croisements,
montée/descente, chute, téléportation, cul-de-sac. Lots **CD**.

## 1. Constat

- Les conduits sont une donnée du plan d'étage : `floorPlan.ducts` (points au sol le long de X ou Z,
  hauteur par point `levels`, `height`, `look`, `light`, `hatch`, `capped`, `fans`, `openings`) et
  `floorPlan.portals` (téléportations). Le moteur sait déjà jouer presque tout : PL-10 à PL-29
  (docs/57), chutes d'étage PL-6c, ouvertures PL-21.
- Toutes les opérations sont pures, dans `src/content/floor-plan-ops.ts` : `interpretDuct`,
  `moveDuctPoint`, `insertDuctPoint`, `removeDuctPoint`, `setDuctLayout` (hauteurs), `moveDuct`,
  `setDuctOpenings`, `restyleDuct`. Elles vérifient le plan (murs percés, passages relevés, place des
  rampes) et refusent avec une phrase.
- La vue 3D ne montrait des conduits que la section « Plan d'étage » de l'inspecteur et « Modifier
  dans le plan ». Les tracés (câbles, tuyaux) ont déjà des points 3D (TR-1) : glisser une croix, Maj
  monte, Ctrl repose, « + » bleu ajoute, Suppr retire.

## 2. Recommandation : un outil 3D, la même donnée (pas de déménagement)

**Garder une seule donnée, deux vues.** L'outil « Conduits » de l'onglet Outils (groupe Parcours)
règle les conduits du plan là où on les voit, avec les mêmes opérations que le plan 2D. Le plan 2D
garde ses conduits (vue d'ensemble, étages, téléportations lointaines) ; chacun renvoie à l'autre
(« Voir dans le plan 2D » ici ; « Éditer en 3D » sur la fiche du plan, lot CD-2).

Pourquoi pas déplacer entièrement :
- le plan 2D reste le meilleur endroit pour voir un réseau qui traverse plusieurs pièces et étages,
  et pour relier deux conduits éloignés (téléportation, chute d'étage) ;
- une seule donnée évite deux modèles qui divergent, et les niveaux existants (Complexe) marchent
  tels quels ;
- le travail fin (hauteur d'un point, ajustement contre un meuble, bouche face à une porte) se fait
  mieux en 3D : c'est là que l'outil apporte le plus.

À terme, le détail se règle en 3D et le plan garde le tracé grossier ; on pourra alors alléger la
fiche de conduit du plan (question 386).

## 3. Gestes (CD-1, fait)

| Geste | Effet |
| --- | --- |
| Tuile « Conduits » (Outils › Parcours) | panneau : types, réglages du nouveau conduit, conduit choisi, liste du niveau |
| « ✎ Tracer dans la vue », clics au sol | un point par clic ; un clic hors des deux axes ajoute le coin à angle droit ; Entrée ou double-clic termine, Échap annule, Retour arrière retire le dernier |
| Clic sur un conduit dans la vue, ou dans la liste | ses croix apparaissent au-dessus de son toit, avec son contour |
| Glisser une croix | le point glisse à sa hauteur ; ses voisins suivent pour garder des côtés droits |
| Maj en glissant | le point monte ou descend (0 à 2 m) ; rampe ou marches posées par le moteur |
| Ctrl+clic sur une croix, « ⤓ Point au sol » | le point revient au sol |
| Page↑ / Page↓ (Alt : 1 cm), flèches | monte/descend de 5 cm (utile vu de dessus, où Maj ne peut pas lever), décale de 5 cm |
| Glisser un « + » bleu | un point de plus au milieu du côté |
| Suppr, « − Point » | retire le point choisi (un bout, ou un point en ligne droite) |
| Ctrl+Z | une étape par geste : c'est l'historique de l'éditeur |

Chaque geste passe par l'opération du plan, sur l'étage du conduit (`storeyPlan` / `withStorey`),
puis `applyFloorPlan` reconstruit la salle. Un refus (place d'une rampe, mur, pilier) s'affiche dans
le panneau, rien ne change. Pendant un glisser, seul le contour est dessiné (aucune reconstruction
par image) : la salle est refaite une fois au lâcher.

## 4. Architecture des presets

`src/content/duct-presets.ts` : une liste de types (`DUCT_PRESETS`), chacun avec son nom, son
dessin, les champs qu'il pose (`fields`) et ce qui manque au moteur (`missing`). Seul « Conduit
simple » est prêt ; les autres sont en gris « bientôt ». Activer un type = le passer `ready` et
ajouter ses réglages et sa pose dans `src/apps/duct-tool.ts`, rien d'autre à brancher.

| Type | Données (existent déjà ?) | Ce qui manque |
| --- | --- | --- |
| Conduit simple | `points`, `height`, `look`, `light` (oui) | — (CD-1) |
| Trappe commandée | `hatch` (oui) | gestes et réglages dans l'outil |
| Ouverture automatique | `hatch` + nouveau champ optionnel (ex. `hatchAuto`) | ouverture à l'approche dans le moteur |
| Clé ou disquette | `hatch` + nouveau champ optionnel (ex. `hatchLock: { item, end }`) | serrure de trappe liée à un objet, lecteur posé, message « Il faut… » |
| Croisement | embranchement PL-14c (oui) | pose d'un conduit qui rejoint le côté d'un autre |
| Montée, descente | `levels` (oui) | préréglage de pente (rampe/marches) |
| Chute | `openings` bas, chute d'étage PL-6c (oui) | pose du trou et choix de l'arrivée dans la vue |
| Téléportation | `capped` + `portals` (oui) | choix de l'arrivée en cliquant un autre conduit |
| Cul-de-sac | `capped` (oui) ; pente trop raide PL-22 (non) | PL-22 |

Six types sur neuf n'ont besoin que de l'outil ; deux demandent un champ optionnel (aucune montée de
schéma, règle docs/80) et du moteur.

## 5. Lots

- **CD-1** (fait, ce lot) : outil « Conduits » dans Outils, points 3D, tracé dans la vue, liste,
  lien vers le plan 2D, types en « bientôt ». Aucun champ de schéma, rien dans le jeu.
- **CD-2** (fait) : case « Conduits » dans le pied du plan 2D (masqués : ni dessinés ni
  cliquables ; l'outil Conduit du plan et « Voir dans le plan 2D » les remontrent ; gardé dans le
  navigateur), « Éditer en 3D › » sur la fiche du conduit (applique d'abord ce que le plan a changé),
  types **trappe** (au départ, à l'arrivée, aux deux), **montée/descente** (l'arrivée ±25 à 100 cm),
  **cul-de-sac** (bout fermé au choix), **croisement** (finir sur un autre conduit) ; sur le conduit
  choisi : chaque bout Ouvert / Trappe / Fermé, ⚡ vers « Automatiser » pour une trappe, hauteur du
  point choisi en liste. Sans schéma.
- **CD-2b** (fait) : chute (trou au fond posé d'un clic dans la vue, vers le noir ou un conduit)
  et téléportation (bout fermé → clic sur l'arrivée dans un autre conduit du même étage).
- **CD-3** : ouverture automatique — fait (`ducts[].hatchAuto`, volume d’approche d’1 m câblé au battant, réponse 385).
- **CD-4** : trappe à clé ou disquette — fait (`ducts[].hatchKey`, lecteur `socket` jaune à côté
  du battant côté pièce, câblé à lui ; l'objet doit être une clé ou disquette de la salle).
  Laissé de côté par greg (2026-12-12, 13 h 24) : le moteur le joue toujours, l'outil le grise
  (« bientôt ») et ne le propose plus à un bout ; pas de trappe à clé dans Complexe.
- **CD-5** : déplacer un conduit entier dans la vue (poignée centrale, `moveDuct`), changer son
  habillage depuis l'outil — fait (poignée verte au-dessus du milieu, habillage, hauteur et lumière
  du conduit choisi ; ses jumeaux téléportés suivent).

- **CD-7** (fait, retour de greg 2026-12-18 « trop d’étapes, on ne peut pas poser un conduit droit
  vers le vide ») : plus de bouton « Tracer » ni d’Entrée obligatoire. L’outil ouvert, **glisser au
  sol** pose un conduit droit (le long de l’axe que suit le pointeur) au lâcher ; **un clic** pose le
  premier point, les suivants par clics, fin par double-clic, Entrée ou le dernier point recliqué.
  Les clics hors des pièces prennent le plan du sol de l’étage : un bout dans le vide reste fermé
  (cul-de-sac, déjà accepté par le moteur). Panneau : une ligne « Glissez / Cliquez » en tête, types
  en 3 colonnes, réglages du prochain conduit repliés sous une ligne de résumé.

## 6. Questions (380-388) et réponses de greg (2026-12-12, 1 h 25 UTC)

- 380 Une donnée, deux vues : **oui**, mais le plan 2D sera vite surchargé par les canalisations ;
  ses conduits devront pouvoir être **masqués (option)**, voire retirés plus tard → CD-2.
- 381 Mêmes gestes que les tracés, plus Page↑/Page↓ : oui.
- 382 Hauteur d'un point au pas de 5 cm (Alt : 1 cm) : oui.
- 383 Ordre : trappe, montée/descente, cul-de-sac, chute, téléportation, croisement, puis
  ouverture auto et clé/disquette : oui.
- 384 Clé ou disquette : la trappe ne s'ouvre qu'avec l'objet, son lecteur posé de l'autre côté : oui.
- 385 Ouverture auto : s'ouvre à moins de 1 m de R-01, se referme derrière : oui.
- 386 Alléger plus tard la fiche de conduit du plan 2D : oui (après CD-2).
- 387 « Éditer en 3D » sur la fiche du plan : oui (CD-2).
- 388 Fusion de CD-1 sur main après la suite complète : oui.

## 7. Complexe

CD-1 n'ajoute rien à la carte : ses conduits (accueil → réserve, conduit dehors, chute, grilles)
sont réglables tels quels avec l'outil. Zéro objet ajouté, budget inchangé.
