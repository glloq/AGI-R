# 0226 — Une seule fenêtre de chargement pour le Lab, montrée selon la durée mesurée

Décision du 22 décembre 2026 (greg, docs/154).

Le Neural Boot appartient au jeu publié. Le Studio et le Lab ont une petite fenêtre écrite dans `studio/index.html` et pilotée par `src/loading/lab-loader.ts`, que le jeu n'importe jamais. Tous les chargements du Lab y passent : événements `agi-boot`, `beginLabLoad` avant une étape longue, `labPart` pour un module à la demande.

La décision de la montrer s'appuie sur la durée du même chargement la dernière fois, gardée dans le navigateur : un minuteur seul ne suffit pas, la construction d'une salle bloque la page avant qu'il ne parte.

Conséquences : `?boot=classique` ne concerne plus que le jeu ; un nouveau chargement du Lab passe par ces fonctions, jamais par un affichage à lui.

Écarté : une barre qui avance au temps estimé (elle mentirait sur ce qui est fait).
