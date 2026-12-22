# 0219 — Le slime est un objet qui se nomme lui-même dans Orchestrer

Décision du 22 décembre 2026 (docs/147, lot SLIME-1).

Un slime est une entité avec un champ `slime` (tempérament, vue, vitesse). Orchestrer le lit par un déclencheur qui nomme l'objet, comme la capsule : « Quand *Slime* voit / perd de vue / touche R-01 ». Son comportement propre (suivre, s'arrêter, reculer) apparaît dans Orchestrer sans rien ajouter à la salle.

Le contrôleur et le lot de rendu forment une famille à la demande : un niveau sans slime ne les télécharge pas.

Conséquences : pas de montée de schéma, 32 slimes au plus par niveau, matière et collision fixées par le moteur.

Écarté : les deux nœuds logiques cachés par slime (`slime-control`, `slime-state`) prévus sur `feat/slime-monochenille`, qui auraient mis dans chaque salle des objets que l'auteur ne voit pas.
