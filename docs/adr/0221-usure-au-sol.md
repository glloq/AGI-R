# 0221 — L'usure au sol est un style de ligne au sol, dessinée en opacité noire

Décision du 22 décembre 2026 (docs/149).

L'usure est un style de plus du tracé `floor-line`, pas un nouveau profil : l'outil, l'évitement des meubles, le plan 2D, l'arborescence et l'export la prennent en charge sans code à part.

Elle est dessinée à part des lignes peintes : un maillage et un appel de dessin pour toutes les usures du niveau (un de plus par trappe traversée), un matériau sans lumière, noir, dont l'opacité vient d'une image commune générée au premier besoin. Le mélange ne fait que retirer de la lumière au sol déjà éclairé : aucun calcul de lumière, aucune fuite dans une pièce noire. Matériau et image sont gardés d'une reconstruction des tracés à la suivante, pour que le tracé en cours dans le Lab ne recompile rien.

Écarté : une texture par usure (mémoire, un appel chacune) ; un matériau éclairé (le coût des lampes par pixel, pour la même image) ; peindre dans la texture du sol (elle se répète).
