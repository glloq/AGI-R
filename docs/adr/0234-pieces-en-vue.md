# ADR 0234 — Ne dessiner que les pièces en vue

Date : 2026-12-22. Statut : accepté. Détail : docs/162.

## Contexte
La base Zindustriel compte 740 objets et 18 pièces. Le décor fusionné par matière pour tout le niveau était dessiné en entier, portes fermées ou non, et la limite de 500 objets ne tenait plus.

## Décision
- Le décor fixe est fusionné par pièce du plan. Un mur entre deux pièces donne chacune de ses faces à la sienne ; ce qui touche plusieurs pièces reste toujours dessiné.
- À chaque image, on part des pièces de la caméra et de R-01 et on passe toutes les ouvertures, sauf les portes pleines dessinées fermées. Dans le doute, on dessine.
- Les lampes ne sont jamais retirées : leur nombre est dans chaque programme du GPU, le changer les recompilerait.
- La règle attend la fin de la préparation des programmes, pour qu'aucun ne se compile à l'ouverture d'une porte.
- Module chargé à la demande, pour un plan d'au moins 6 pièces sur un étage.
- Limites d'un niveau : 800 objets, 200 fils, 450 éléments de structure par étage.

## Conséquences
Aucun champ de schéma. Un grand niveau coûte ce que coûte sa plus grande vue. Une ouverture sans vantail plein réunit deux pièces.
Écarté : découper par cases de la vue (plus de dessins, et les pièces derrière un mur restent dessinées) ; tester la visibilité par le GPU (une image de retard, incertain sur les vieux PC).
