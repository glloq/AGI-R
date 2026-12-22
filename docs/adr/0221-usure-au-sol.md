# 0221 — L'usure au sol est un style de ligne au sol, dessinée en opacité noire

Décision du 22 décembre 2026 (docs/149).

L'usure est un style de plus du tracé `floor-line`, pas un nouveau profil : l'outil, l'évitement des meubles, le plan 2D, l'arborescence et l'export la prennent en charge sans code à part.

Elle est dessinée à part des lignes peintes : un maillage et un appel de dessin pour toutes les usures du niveau (un de plus par trappe traversée), un matériau sans lumière, noir, dont l'opacité vient d'une image commune générée au premier besoin. Le mélange ne fait que retirer de la lumière au sol déjà éclairé : aucun calcul de lumière, aucune fuite dans une pièce noire. Matériau et image sont gardés d'une reconstruction des tracés à la suivante, pour que le tracé en cours dans le Lab ne recompile rien.

Une usure colorée doit prendre la lumière du sol : le matériau devient alors éclairé (Lambert), pour toutes les usures du niveau et toujours en un dessin. Un niveau sans couleur garde le matériau gratuit.

Deux usures dessinées l'une sur l'autre noirciraient deux fois. Le sol usé est donc découpé, à la construction, en morceaux sans recouvrement qui portent jusqu'à trois usures ; le pixel garde la plus foncée. Cela évite une texture de cumul par niveau (mémoire, empreintes floues dans un grand niveau) et le stencil, déjà pris par le contour.

Écarté : une texture par usure (mémoire, un appel chacune) ; un matériau éclairé (le coût des lampes par pixel, pour la même image) ; peindre dans la texture du sol (elle se répète).
