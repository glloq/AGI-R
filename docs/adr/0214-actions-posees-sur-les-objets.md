# 0214 — Les actions sont des boutons posés sur les objets

Décision du 22 décembre 2026 (docs/142, lot TACTILE-1).

Le bouton unique en bas de la vue (« E · Appuyer ») est remplacé par des boutons posés sur les choses à portée, les mêmes au PC et au téléphone. La liste vient d'une fonction pure du runtime (`actionSpots`) qui lit les règles de E et de G (`interactables`, `gripTarget`, `turnsHeld`) : aucune règle de portée en double.

L'affichage est en HTML au-dessus de la 3D. La liste n'est refaite que quand elle change ; la position n'est recalculée qu'après une image dessinée, par une transformation CSS. Le module se charge après la première image.

Conséquences : aucun appel de dessin ni objet 3D de plus ; un test ou un outil désigne le bouton par `data-spot="<action>:<id>"`, et celui de E par `data-interact`.

Écarté : des panneaux dans la scène 3D (dessins en plus, texte illisible de loin, clic à refaire) ; garder aussi un bouton de rappel en bas à droite (deux boutons pour un geste, refusé par greg).
