# 0213 — Les pièces articulées d'un modèle sont dessinées ensemble

Décision du 22 décembre 2026 (docs/141, lot DESSINS-1).

Un modèle articulé et R-01 sont dessinés en un maillage par matière, dont chaque sommet suit un seul os : l'articulation (ou la pièce) qui le portait. Les nœuds du modèle restent en place, vides : noms, articulations, animations et prises ne changent pas. La couleur d'une matière passe dans les sommets ; deux matières qui diffèrent autrement (rugosité, texture, transparence, grain) ne sont jamais réunies.

La coque du contour partage le squelette de son maillage. Ses normales sont calculées morceau par morceau avant la réunion, pour garder le trait d'avant. La sphère qui décide si le modèle est à l'écran est calculée une fois, assez grande pour toutes les poses.

Conséquences : deux programmes de shader de plus dans Complexe (36 → 38 : R-01, le bras et la coque commune ont leur variante à squelette) ; un modèle à moitié hors champ est dessiné en entier. Un modèle dont une articulation est étirée (échelle non uniforme) ou dont un clip change l'échelle reste dessiné pièce par pièce.

Écarté : `BatchedMesh` (un seul appel, mais autant de dessins pour le pilote et une matrice par morceau à écrire à chaque image) ; un numéro d'assemblage par sommet (WebGL 2 ne permet pas de l'écrire dans le stencil).
