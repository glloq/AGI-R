# 0005 — Éclairage de pièce fermée, lampes commandables et ombres-indices

## Décision

**Éclairage de salle.** Le champ `lighting` règle l’intensité et la couleur de l’ambiance, et le soleil (`sun`). Une pièce fermée peut se passer de soleil. Par défaut, une salle garde l’éclairage historique : ambiance de 2 et soleil.

**Lampes** (mécanisme `light`). Deux types : ponctuelle ou spot. Six styles de luminaire du kit : ampoule, plafonnier, applique, lampadaire, projecteur orientable, réglette. La couleur est celle de l’entité. `intensity` est une puissance à échelle humaine (1 douce, 5 forte), convertie en candelas par le rendu. Une lampe reliée suit son entrée ; sans liaison, elle garde son réglage `on`. Le luminaire s’allume ou s’atténue comme tout indicateur.

**Pas de recompilation en jeu.** Chaque lampe crée une seule lumière Three.js. Éteindre met l’intensité à 0 sans changer le nombre de lumières. Seul un changement de profil, action explicite, recompile les shaders.

**Budget** (contrat de performance) :

| Profil | Lumières dynamiques | Ombres | Carte d’ombre |
|---|---:|---:|---:|
| Économique | 1 | 1 | 512² |
| Normal | 3 | 1 | 1 024² |
| Fluidité | 6 | 2 | 1 024² |

La lampe du robot compte pour une lumière dynamique. Les lampes décoratives se partagent le reste ; une lampe hors budget garde son luminaire lumineux.

**Ombres-indices.** Seul un spot projette des ombres : une lumière ponctuelle en demanderait six. Le schéma limite chaque salle à une lampe à ombre. Cette lampe est fonctionnelle : elle reste allumée et projette son ombre dans tous les profils, conformément à la règle « jamais d’indice retiré en mode économique ». Le soleil n’ombre que s’il reste un emplacement. Les formes à ombre (asset `shadow-glyph`, mécanisme `gear`) tournent avec un signal. Le succès se valide par l’angle (`angle-window`), jamais par les pixels.

**Capteur de lumière** (`light-sensor`). Il est actif s’il est dans la portée d’une lampe allumée, dans le cône pour un spot, avec une ligne de vue dégagée. Si son option `robotLamp` est active, la lampe du robot compte aussi. Le calcul est géométrique, donc indépendant du profil graphique, et il est rejoué à l’identique.

## Conséquences

La scène « Lampes, ombres et capteurs » se joue sans soleil. Une silhouette vue de face projette une flèche lisible ; vue de profil, elle ne projette qu’un trait. En économique, l’ombre de la flèche reste visible et seules les lampes décoratives sont retirées. Le temps GPU des ombres de spot n’est pas mesuré sur matériel.
