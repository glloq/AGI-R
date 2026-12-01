# ADR 0019 — Plan d’étage : structure générée, verrouillée dans l’éditeur 3D

Date : 2026-12-01. Statut : accepté.

## Contexte

Les salles du Studio partaient de modèles fermés de 2 à 12 m, avec six boîtes (sol, plafond, quatre murs) que l’éditeur 3D pouvait déplacer comme n’importe quel objet. On veut créer des salles de toutes dimensions, avec plusieurs pièces, des couloirs et des portes, et une texture par pièce pour le sol, le plafond et chaque côté des murs. On veut aussi que les murs, sols et plafonds ne bougent plus par accident pendant l’édition.

## Décision

1. **Le plan est la source** (`floorPlan`, facultatif dans le document de salle, version 1, sans migration). Il contient la hauteur, l’épaisseur des murs, les pièces et les portes :
   - une pièce est un rectangle au sol (x, z, largeur, profondeur de 1 à 100 m), avec un nom et trois finitions (sol, plafond, murs côté pièce) ;
   - une porte est un point posé sur un mur, avec sa largeur et sa hauteur.
2. **Génération pure** (`src/content/floor-plan.ts`, testée) :
   - chaque ligne de bord est découpée en tronçons selon les pièces de chaque côté ;
   - un mur se dresse sur chaque tronçon entre deux pièces, ou entre une pièce et l’extérieur ; il est partagé, jamais doublé ;
   - une porte ouvre son tronçon et pose un linteau au-dessus ;
   - chaque face d’un mur prend la finition de la pièce qu’elle regarde, l’extérieur est en béton ;
   - chaque pièce a son sol et son plafond, et le plafond ne projette pas d’ombre.
3. **Jonctions sans recouvrement** : à un angle, le mur le long de X couvre le carré d’angle. À un T, le mur qui s’arrête bute sur la face du mur qui continue. À une croix, les murs le long de Z continuent. Aucune boîte n’en recouvre une autre, donc aucune face ne scintille (test sur une pièce, une croix et l’étage de bureau).
4. **Validation en mots**, refusée avant toute construction :
   - pièces qui se chevauchent ;
   - porte hors d’un mur, vers l’extérieur, dans un angle (au moins une épaisseur de mur de dégagement), plus haute que les murs, ou qui en chevauche une autre ;
   - plus de 110 éléments de structure, pour garder de la place au contenu dans les 150 entités d’une salle.
5. **Structure verrouillée** : les entités générées portent `structure` (wall, floor, ceiling, lintel). L’éditeur 3D refuse toute modification qui les déplace, les redimensionne, les tourne ou les supprime (`structureChange`, vérifiée à chaque validation). Il ne leur montre ni poignées ni glisser, et désactive leurs champs de position. Leur apparence reste réglable dans l’inspecteur. Seul « Plan d’étage… » reconstruit la structure, en une étape d’annulation, en gardant tout le contenu de la salle.
6. **Fenêtre « Plan d’étage… »** (dans « Nouvelle scène » et dans le panneau de la salle) :
   - tracer une pièce en glissant ;
   - cliquer un mur pour y mettre une porte ;
   - choisir, déplacer ou supprimer une pièce ou une porte ;
   - régler la finition de chaque pièce, la hauteur et l’épaisseur des murs ;
   - modèles « Pièce simple » et « Étage de bureau » ;
   - « Créer la salle » ou « Appliquer à la salle en cours ».
7. **Arborescence** : un œil par objet le masque dans l’éditeur seulement (le jeu le garde), et « Masquer les plafonds » les masque tous d’un coup.

## Mesure

Rendu logiciel (SwiftShader), mode jeu, robot qui tourne pendant 6 s :

| Salle | Images/s | Appels de rendu | Triangles |
|---|---|---|---|
| Pièce simple 6 × 5 m | 18,7 | 14 | 638 |
| Étage de bureau 16 × 10 m (8 pièces, 7 portes, 57 éléments de structure) | 13,4 | 19 | 1 226 |

La structure est fusionnée par matériau : 57 éléments ne coûtent que 5 appels de rendu de plus. La baisse vient de la surface dessinée (couloir long, beaucoup de murs à l’écran). La qualification sur un ancien PC reste à faire.

## Conséquences

- Les salles peuvent être grandes et découpées en pièces, avec une texture par pièce et par côté de mur.
- Les modèles fermés existants n’ont pas de `structure` et restent modifiables comme avant.
- Pas de lumières générées : l’auteur les ajoute, et le budget de lumières par profil (ADR 0016) s’applique à toute la salle.
- Les portes du plan sont des ouvertures. Une porte mécanique (porte, sortie) s’ajoute depuis le catalogue dans l’ouverture.
- Les murs ne sont que droits et à angle droit, et l’étage reste un seul niveau.

## Complément : pièces de toutes formes (2026-12-01)

Une pièce n’est plus forcément un rectangle. Elle garde son rectangle principal (`x`, `z`, `width`, `depth`, le plus grand) et peut avoir des **parties** (`parts`, 16 au plus) qui le touchent par un côté. Le champ est optionnel : les plans existants restent valides sans migration.

- **Génération** : aucun mur entre deux parties d’une même pièce (la règle `before !== after` le donnait déjà). Un sol et un plafond par rectangle (`plan-floor-<pièce>` puis `plan-floor-<pièce>-p2`…).
- **Contrôles** : pas de chevauchement, y compris entre parties d’une même pièce ; une pièce d’un seul tenant ; pas d’identifiant de sol en double.
- **Édition** : au stylo, polygone angle par angle, agrandir depuis l’intérieur, entailler depuis l’extérieur. À la main, un mur déplacé transfère la surface balayée d’une pièce à l’autre, et supprimer un mur fusionne deux pièces voisines de toutes formes. Les rectangles sont regroupés dès que possible (`content/plan-rects.ts`).
- **Limite gardée** : les murs restent droits et à angle droit, car les collisions sont des boîtes alignées sur les axes. Les murs en biais attendent les boîtes orientées (S6).

## Complément : piliers, lumières, portes automatiques, déblocage (2026-12-01, schéma v9)

- **Schéma v9** (migration explicite v8 → v9 sans changement de données) : le plan gagne `pillars` (32 au plus, carré de 10 cm à 2 m), `lights` par pièce, `ambience` (lumière ambiante, ombres projetées) et `auto` par ouverture (vrai par défaut).
- **Génération** : piliers du sol au plafond dans la finition des murs de leur pièce (`structure: 'pillar'`) ; lumières au plafond dans le style du thème, une pour 9 m² environ (`structure: 'light'`) ; devant chaque porte automatique, un volume d’approche (`structure: 'trigger'`, mécanisme `zone`) relié au battant. Le budget de 110 éléments compte tout cela.
- **Lumières** : la conséquence « Pas de lumières générées » ci-dessus est levée. Les lumières du plan se partagent les créneaux du profil selon la position du robot ([ADR 0024](0024-lumieres-du-plan-qui-suivent-le-robot.md)).
- **Liaisons** : réappliquer le plan garde les liaisons de l’auteur. Une porte câblée par l’auteur garde son signal et perd son volume d’approche.
- **Déblocage** : dans l’arborescence, un objet de structure peut être débloqué pour la session d’édition (croix de déplacement barrée → croix pleine). Il se modifie alors à la main dans la vue 3D, par exemple un plafond relevé. Le plan reste la source : le réappliquer reconstruit la structure.
