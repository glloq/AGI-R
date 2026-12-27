# Le niveau 01 à la racine du site (2026-12-25)

greg : « on remplacera l'ancien N1 par le nouveau niveau 1 ». Validé le 2026-12-27 (« niveau 1 ok ») : la racine le joue.

- `src/content/published-game.ts` publie `niveau-1-recrutement` (jeu `agi-r-niveau-1`). Une sauvegarde de l'ancien N1, une pièce vide, n'est pas reprise : l'accueil le dit et propose une nouvelle partie.
- L'ancien N1 reste dans le Lab (« Ancien N1 · pièce vide », `/Lab/N1`) et sert de jeu léger aux tests (`tests/fixtures/jeu-n1/`).
- Défaut corrigé dans l'export pour le jeu (`src/content/level-reach.ts`) : un bloc, réaction sans déclencheur appelée par une autre, passait pour ne jamais agir. Ce qu'il ouvre était donc cru fermé ; le niveau 01 perdait quatre réactions (porte battante, chute du palier, sommet, début du test 3).
- Poids téléchargé jusqu'à 25 s de jeu, compressé : 938 ko (591 ko avec l'ancien N1), surtout les modèles du décor, un fichier par objet. Le jeu lui-même ne change pas.
- Vérifié : le paquet joue le même monde que le niveau du Lab (`tests/game-package.test.ts`), essais navigateur du jeu, du Neural Boot et du tactile.
