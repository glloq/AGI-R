# Banc optique expérimental

Branche codex/arc-prototypes-optique basée sur #400, 290b5f7f. Les deux essais restent dans tests/prototypes, sans import depuis src, ni ajout au registre, ni animation au repos. Le catalogue reste à 24. Lancer npm run dev puis ouvrir /tests/prototypes/.

1. Dans Faisceaux, retourner le premier miroir avec Entrée. Suivre le signal et tourner les miroirs suivants pour atteindre le capteur.
2. Dans Inspection CMS, choisir le niveau 6. Toucher une puce dont les repères sont décalés, une patte manque ou deux contacts se rejoignent. Une erreur est comptée pour une puce conforme.
3. Recommencer pour retrouver le même lot, puis passer au suivant. Le niveau règle la longueur du trajet ou le nombre et la variété des défauts.

Vitest sur tests/prototypes.test.ts vérifie six niveaux et 128 graines chacun. Chromium via Vite, lot 19, largeur 360 px, victoires aux six niveaux des deux jeux, tactile aux niveaux impairs et clavier aux niveaux pairs. [Captures](../assets/arc-optique). Validation humaine du contraste des pattes et de la difficulté encore nécessaire. Pas de raccord au Lab, à la progression, au son ou aux records avant validation de ces mécaniques.
