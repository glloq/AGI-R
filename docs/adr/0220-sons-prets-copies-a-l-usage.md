# 0220 — Les sons prêts sont proposés partout et copiés dans le niveau à l'usage

Décision du 22 décembre 2026 (docs/148, lot SONS-8).

La banque ZzFX, les sons composés prêts, les chocs, les gags et les phases de machine forment une seule liste, chargée à la demande par le Lab. Toute place qui joue un son (geste de R-01, matière, objet, usage d'une source) choisit dans cette liste.

Un son choisi est copié dans `settings.soundLibrary` avec les sons qu'il joue. Son nom est stable (`son-ucs-z-…`, `son-pret-…`) : le reprendre ailleurs ne le copie pas deux fois. Si l'auteur a modifié un son du même nom, l'original est ajouté à côté. Un son prêt remplacé, inchangé et joué nulle part quitte le niveau.

Conséquences : aucun changement de schéma, seulement des plafonds plus hauts (64 sons, 16 Kio). Le jeu ne contient ni la banque ni sa liste.

Écarté : faire référence à la banque depuis le niveau (elle devrait alors être livrée avec le jeu) ; ajouter toute la banque au niveau (il dépasserait ses limites et sa bibliothèque serait illisible).
