# ADR 0123 — Trajet barré : la ligne droite du jeu vérifiée dans l'éditeur, le détour cherché sur une grille

Date : 2026-12-07. Statut : accepté. Documents : docs/39 § 10.3 et § 10.5.

## Contexte

En jeu, « Aller à » tourne R‑01 vers sa destination puis le fait rouler tout droit (`robotGoal`) : il n'y a pas de recherche de chemin. Si la ligne droite traverse une caisse, le robot s'arrête contre elle et attend la fin de sa patience. Dans Animer, la doublure de l'aperçu traverse tout, donc l'auteur ne voit l'erreur qu'en lançant « Tester ».

## Décision

1. **Vérifier dans l'éditeur ce que fait le jeu**, sans changer le jeu. Le module pur `content/animation/robot-route-check.ts` reprend :
   - la règle de collision du monde : boîtes solides entre une marche (7 cm) et la hauteur du robot (38 cm), `mesh.robot === false` traversé ;
   - le rayon du robot (20 cm) et la tolérance d'arrivée.

   Il en tire, pour chaque « Aller à », le point où R‑01 heurterait le premier obstacle.
2. **Seulement les solides fixes.** Un objet à mécanisme (porte, plateforme…) ou déplacé par une animation ou une réaction change de place pendant le niveau : le signaler serait souvent faux. Il est ignoré, et c'est dit dans les limites.
3. **Rien de faux ne doit s'afficher.** Ne sont pas comptés :
   - l'objet contre lequel le robot se tient au départ de la jambe ;
   - l'objet pris comme destination (« Objet sélectionné ») ;
   - un contact à moins de 9 cm de la destination (le jeu arrive à 10 cm).
4. **« Contourner » propose, l'auteur garde la main.** Le bouton ajoute au plus 4 « Aller à » de passage en une étape (Ctrl + Z). Le chemin est un A* sur une grille de 10 cm limitée à 3 m autour de la jambe (90 000 cellules au plus). Les obstacles sont grossis du rayon plus 8 cm, les coins ne sont pas coupés, puis le chemin est raccourci par la même vérification en ligne droite. Ainsi, un détour accepté est libre selon la règle même qui l'a refusé (500 trajets au hasard dans les tests). Faute de passage, le bouton refuse et le dit.

## Conséquences

- Le jeu reste en ligne droite. Un pathfinding en jeu changerait le comportement de niveaux existants et coûterait à chaque tick ; ce n'est pas l'objet de ce lot.
- Le point de départ supposé est celui de la salle, comme pour « Actionner » hors de portée : une animation lancée plus tard part d'ailleurs.
- Les jambes sont vérifiées au niveau du sol de départ ; un sol surélevé ou une rampe n'est pas suivi.
- Coût mesuré (Node, 300 boîtes, 32 « Aller à ») : vérification du trajet 0,56 ms en médiane, 1,1 ms au p95 ; « Contourner » 1 ms en médiane, 19 ms au pire, sur un clic. La vérification n'est faite qu'au changement de la piste ou de la salle, jamais à chaque image.
