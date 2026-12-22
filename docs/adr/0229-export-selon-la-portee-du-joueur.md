# 0229 — L'export du jeu laisse ce que le joueur ne peut ni atteindre, ni voir, ni entendre

Décision du 22 décembre 2026 (docs/157, lot PORTEE-1).

« Exporter pour le jeu » et « Assembler le jeu » calculent la portée du joueur (`level-reach.ts`) avant tout autre allègement. L'espace est rempli depuis le départ à travers tout ce qui n'est pas une boîte opaque immobile ; une porte ne ferme que si rien, dans le niveau, ne peut jamais l'ouvrir. Tout ce que le calcul ne connaît pas est réputé possible, donc gardé.

Le Lab liste avant l'export ce qui part et pourquoi. L'auteur peut garder une pièce ou un objet : `settings.exportKeep`, champ facultatif, sans montée de schéma, absent du jeu.

Conséquences : un nouveau mécanisme qui déplace R-01 ou une caméra, ou qui ouvre une porte autrement que par un lien, une réaction, un clip ou un terminal, doit être ajouté à `level-reach.ts`. Un test joue chaque niveau du catalogue exporté à côté de l'original.

Écarté : partir du graphe des pièces du plan (il ignore les vitres, les fentes, les objets posés comme murs) ; tenir compte des modes et capacités de R-01 (une erreur retirerait une pièce visible).
