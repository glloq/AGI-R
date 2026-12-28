# LAB-NIVEAUX lot 5 : remplacer un niveau par son fichier

- `npm run level:import -- <fichier> [--essai]` (`tools/level-import.mjs`, `src/content/level-merge.ts`, `src/content/saved-level.ts`) : le fichier exporté du Lab devient le niveau 1, 2 ou 3 du dépôt, mélangé avec ce qui a changé depuis (champ facultatif `origin`).
- Textures et modèles importés suivent dans le Lab et dans le jeu publié (`gamePackageOf`).
- Supprimer une pièce à porte industrielle ne se refuse plus.
- Plafonds : 1200 objets, 400 fils, 128 tracés, `.json` de 8 Mio.
- Tests : `tests/level-replace.test.ts`. Documentation : docs/200, lot 5.
- Niveau 3 : changer une pièce ne referme plus les fenêtres du conduit.
- Suite : attendre les fichiers de greg.
