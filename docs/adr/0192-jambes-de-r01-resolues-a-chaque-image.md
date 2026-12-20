# 0192 — Jambes de R-01 résolues à chaque image, suspension relative au robot

Décision du 20 décembre 2026 (docs/120, fil « Assouplir le rigging et les animations du robot »).

La pose des jambes du R-01 bêta n'est plus lue dans une table mesurée pour une caisse immobile :
à chaque image, après que la suspension, l'humeur, le saut ou le changement de mode a placé la
caisse, `fitLegs` repose le genou sur le haut du tibia (calcul plan, forme fermée par
inclinaison, meilleure solution proche de la pose voulue, course et angle bornés). La table de
mise debout reste : elle dit où va la caisse et quelle pose les jambes visent.

La suspension dessinée garde ses ressorts sur les hauteurs **relatives au robot** et non plus
absolues : une chute ne laisse plus la caisse en arrière ; la réception est une impulsion tirée
de la vitesse de chute ; une marche reste amortie (l'écart est rendu aux ressorts).

Pourquoi : les trous dans les jambes et le tibia « au-dessus de la tête » venaient de poses
additionnées sans contrainte. Une contrainte résolue à chaque image vaut pour tout ce qui bouge la
caisse, y compris ce qui viendra (souplesse RIG-2, maillage final).

Écarté : un squelette avec skinning (refusé par la fiche d'export, plus de calcul GPU, un appel de
dessin de plus par jambe) ; un solveur itératif générique (inutile pour une chaîne plane à trois
pièces) ; des clips Blender par mode (la contrainte resterait à tenir pendant les fondus).

Coût : quelques dizaines de racines carrées par image dans un module chargé à la demande ;
+0,2 ko gz au jeu (la suspension).
