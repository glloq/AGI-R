# ADR 0064 — Portes animées : logique instantanée, mouvement dessiné, vantail battant en deux boîtes

Date : 2026-12-04. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel. Détail : [docs/engine/28](../engine/28-portes-animees.md).

## Contexte

Les portes sautaient d’un état à l’autre. Le concepteur demande des portes plus nombreuses, assemblées avec les modèles existants, qui s’ouvrent et se ferment en mouvement, y compris des portes battantes. Le moteur ne connaît que des boîtes alignées sur les axes (docs/10) et des tests d’équivalence des signaux tiennent pour acquis qu’une porte change d’état au tick de son signal.

## Décision

1. **La logique reste instantanée** ; la vue dessine le mouvement sur `seconds` (0,8 s par défaut) du temps de la simulation, adouci, réversible en cours de route.
2. **Un vantail battant (`swing`) ne tourne que d’un quart de tour** : ouvert, il redevient une boîte alignée. Ses deux états sont deux corps de collision du même identifiant, déplacés par la règle ordinaire des portes (l’un part sous le sol, l’autre en revient).
3. **Schéma v27**, champs optionnels, migration sans changement de contenu.

## Écarté

- **Collision qui suit le mouvement** (porte « physique ») : boîtes tournées hors du moteur, poussée du robot à inventer, résultat dépendant de la cadence ; changerait tous les tests de signaux.
- **Angle d’ouverture libre** : une boîte tournée de 30° n’est plus alignée ; les tranches du décor tourné (`turnedSlices`) valent pour un décor fixe, pas pour un corps qui bouge.
- **Animation par le moteur d’animation (ADR 0062)** : demanderait un clip par porte écrit par l’auteur ; le mouvement d’une porte est une propriété du mécanisme, toujours présente.

## Conséquences

- Toutes les portes existantes sont dessinées en mouvement sans toucher aux contenus.
- Pendant le mouvement, le dessin et la collision diffèrent (au plus `seconds`) : R-01 peut traverser un vantail dessiné.
- Lot 23 de docs/38 : six modèles et onze prefabs de portes, scène du Lab « Galerie des portes ».
