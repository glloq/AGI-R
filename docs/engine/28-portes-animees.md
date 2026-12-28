# 28 — Portes animées : mouvement dessiné et vantaux battants

Date : 2026-12-04. Décisions : [ADR 0064](../adr/0064-portes-animees.md), [ADR 0066](../adr/0066-charnieres-horizontales.md) (charnières horizontales, v28). Contrats en vigueur que ce document précise : [03 Performance](../03-performance.md), [10 Mécanismes](../10-mecanismes.md). Modèles et prefabs : lot 23 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-nouveaux-assets-decor.md).

**État : implémenté et testé (rendu logiciel). Non qualifié sur matériel.**

## 1. Ce qui change

Avant ce lot, une porte (`door`) sautait de sa place fermée à sa place ouverte (`position + travel`) au tick où son entrée `in` changeait. Deux ajouts, tous deux optionnels (schéma v27) :

| Champ | Valeurs | Effet |
|---|---|---|
| `seconds` | 0 à 10 s, 0,8 par défaut | Durée du mouvement **dessiné** ; 0 garde le saut |
| `swing` | `{ hinge, toward }`, chacun parmi `+x`, `-x`, `+y`, `-y`, `+z`, `-z` (`±y` depuis v28) | Le vantail pivote d’un quart de tour autour de l’arête de sa face `hinge` qui court selon le troisième axe, vers le côté `toward`, au lieu de coulisser de `travel` |

Une salle v26 migre en v27 sans autre changement que sa version : ses portes coulissent comme avant, désormais dessinées en mouvement. Une salle v27 migre en v28 de même.

**Charnière horizontale (v28).** Avec `hinge` ou `toward` sur `±y`, l’axe de rotation est horizontal :

| Ouvrant | Boîte fermée | `swing` | Ouvert |
|---|---|---|---|
| Barrière levante | barre longue en x, basse | `{ hinge: '-x', toward: '+y' }` | debout au-dessus de son pivot |
| Pont-levis | panneau vertical en x | `{ hinge: '-y', toward: '+z' }` | couché au sol, R-01 roule dessus |
| Trappe basculante (imposte) | panneau vertical bas | `{ hinge: '+y', toward: '-z' }` | à plat en haut de l’ouverture, R-01 passe dessous |
| Trappe de sol, couvercle | plaque à plat | `{ hinge: '-z', toward: '+y' }` | debout sur son bord |

## 2. Règles

1. **La logique reste instantanée.** Le monde ouvre et ferme une porte au tick de son signal, comme avant : collisions, lignes de vue, terrain, sauvegarde et tests d’équivalence des signaux sont inchangés. Seule la vue prend son temps.
2. **Le mouvement suit le temps de la simulation** (`world.seconds`), pas l’horloge du navigateur : une pause le fige, une rediffusion redessine les mêmes images. Il est adouci aux deux bouts (smoothstep). Un ordre contraire en cours de route repart d’où le vantail est dessiné, et met d’autant moins de temps.
3. **Rendu à la demande conservé.** Tant qu’une porte bouge, la vue demande une image par passage de la boucle (plafond de 20 ou 30 images par seconde inchangé) ; une porte arrivée ne coûte plus rien.
4. **Vantail battant : deux boîtes alignées.** Ouvert d’un quart de tour, un vantail est encore une boîte alignée sur les axes (largeur et épaisseur échangées). Le monde lui donne deux états de collision du même identifiant, deux portes coulissantes ordinaires : le vantail fermé part à 1 000 m sous le sol quand la porte s’ouvre, le vantail ouvert en revient (`content/door-swing.ts`). Rien d’autre dans les collisions, les lignes de vue ni le terrain ne connaît les gonds.
5. **Le dessin et la collision coïncident.** La rotation dessinée (`rendering/door-motion.ts` : un quart de tour autour de l’axe du monde de la ligne de gonds, composé avec l’orientation propre du modèle) amène le vantail fermé exactement sur la boîte ouverte, pour les vingt-quatre couples gonds × côté (`tests/door-swing.test.ts`).
6. **Validation.** `hinge` et `toward` sont sur deux axes différents et le vantail est au moins aussi long selon l’axe des gonds que selon celui de l’ouverture (`size[hinge] ≥ size[toward]`) ; sinon le schéma refuse la salle (« Porte battante : … »).
7. **L’éditeur montre le document** : une porte y est toujours dessinée fermée, à sa place.

## 3. Mesures

- Calcul du mouvement dessiné, 13 portes de la galerie, 20 000 images, médiane de 7 séries (Node 22, script seul, sans rendu) : **1,95 µs par image** pour les 13 (min 1,84, max 3,02).
- Images demandées : une par passage de boucle pendant au plus `seconds` (0,6 à 2,5 s dans les prefabs), puis aucune.
- Coût de rendu sur carte graphique : **non mesuré** (aucun matériel de qualification dans ce chantier).

## 4. Limites

- Pendant le mouvement dessiné, R-01 peut traverser le vantail : la collision a déjà changé d’état. Un vantail qui se ferme ne pousse rien.
- Un quart de tour exactement, autour d’un axe du monde (vertical depuis v27, horizontal depuis v28) : pas d’ouverture à 180°, pas d’angle réglable, pas d’axe oblique.
- Une trappe de sol ouverte ne creuse rien : le sol sous elle reste celui de la salle (un trou se construit avec le décor, l’auteur garde une sortie).
- Une porte ne coupe pas un rayon lumineux (règle inchangée de l’optique), battante ou non.
- Un vantail battant ouvert s’arrête contre rien : l’auteur vérifie que l’espace de rabattement est libre (le prefab le garantit, une salle faite à la main non).
