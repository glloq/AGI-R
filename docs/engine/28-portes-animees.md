# 28 — Portes animées : mouvement dessiné et vantaux battants

Date : 2026-12-04. Décision : [ADR 0064](../adr/0064-portes-animees.md). Contrats en vigueur que ce document précise : [03 Performance](../03-performance.md), [10 Mécanismes](../10-mecanismes.md). Modèles et prefabs : lot 23 de [docs/38](../38-nouveaux-assets-decor.md).

**État : implémenté et testé (rendu logiciel). Non qualifié sur matériel.**

## 1. Ce qui change

Avant ce lot, une porte (`door`) sautait de sa place fermée à sa place ouverte (`position + travel`) au tick où son entrée `in` changeait. Deux ajouts, tous deux optionnels (schéma v27) :

| Champ | Valeurs | Effet |
|---|---|---|
| `seconds` | 0 à 10 s, 0,8 par défaut | Durée du mouvement **dessiné** ; 0 garde le saut |
| `swing` | `{ hinge, toward }`, chacun parmi `+x`, `-x`, `+z`, `-z` | Le vantail pivote d’un quart de tour autour de l’arête verticale `hinge`, vers le côté `toward`, au lieu de coulisser de `travel` |

Une salle v26 migre en v27 sans autre changement que sa version : ses portes coulissent comme avant, désormais dessinées en mouvement.

## 2. Règles

1. **La logique reste instantanée.** Le monde ouvre et ferme une porte au tick de son signal, comme avant : collisions, lignes de vue, terrain, sauvegarde et tests d’équivalence des signaux sont inchangés. Seule la vue prend son temps.
2. **Le mouvement suit le temps de la simulation** (`world.seconds`), pas l’horloge du navigateur : une pause le fige, une rediffusion redessine les mêmes images. Il est adouci aux deux bouts (smoothstep). Un ordre contraire en cours de route repart d’où le vantail est dessiné, et met d’autant moins de temps.
3. **Rendu à la demande conservé.** Tant qu’une porte bouge, la vue demande une image par passage de la boucle (plafond de 20 ou 30 images par seconde inchangé) ; une porte arrivée ne coûte plus rien.
4. **Vantail battant : deux boîtes alignées.** Ouvert d’un quart de tour, un vantail est encore une boîte alignée sur les axes (largeur et épaisseur échangées). Le monde lui donne deux états de collision du même identifiant, deux portes coulissantes ordinaires : le vantail fermé part à 1 000 m sous le sol quand la porte s’ouvre, le vantail ouvert en revient (`content/door-swing.ts`). Rien d’autre dans les collisions, les lignes de vue ni le terrain ne connaît les gonds.
5. **Le dessin et la collision coïncident.** La rotation dessinée (`rendering/door-motion.ts`, `rotation.y` de three.js) amène le vantail fermé exactement sur la boîte ouverte, pour les huit couples gonds × côté (`tests/door-swing.test.ts`).
6. **Validation.** Les gonds sont sur le grand côté horizontal du vantail (`size[hinge] ≥ size[autre axe]`) et `toward` est sur l’autre axe ; sinon le schéma refuse la salle (« Porte battante : … »).
7. **L’éditeur montre le document** : une porte y est toujours dessinée fermée, à sa place.

## 3. Mesures

- Calcul du mouvement dessiné, 13 portes de la galerie, 20 000 images, médiane de 7 séries (Node 22, script seul, sans rendu) : **1,95 µs par image** pour les 13 (min 1,84, max 3,02).
- Images demandées : une par passage de boucle pendant au plus `seconds` (0,6 à 2,5 s dans les prefabs), puis aucune.
- Coût de rendu sur carte graphique : **non mesuré** (aucun matériel de qualification dans ce chantier).

## 4. Limites

- Pendant le mouvement dessiné, R-01 peut traverser le vantail : la collision a déjà changé d’état. Un vantail qui se ferme ne pousse rien.
- Un quart de tour exactement, autour d’un axe vertical : pas de trappe qui bascule, pas d’ouverture à 180°, pas d’angle réglable.
- Une porte ne coupe pas un rayon lumineux (règle inchangée de l’optique), battante ou non.
- Un vantail battant ouvert s’arrête contre rien : l’auteur vérifie que l’espace de rabattement est libre (le prefab le garantit, une salle faite à la main non).
