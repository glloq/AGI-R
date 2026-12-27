# 2026-12-27 · NIVEAUX-EN-LIGNE · Les niveaux 1 et 2 du site sont le jeu exporté

Demande de greg (2026-12-27) : « dans les versions pour le jeu du repo (lv1 et lv2) il faut utiliser toute la
logique d'export d'un niveau, ça devrait utiliser le Neural Boot au tout début ».

## Ce qui change

- Niveau 1 : la racine du site, qui était déjà le jeu exporté avec le Neural Boot. Le README y mène maintenant.
- Niveau 2 : `/AGI-R/niveau-2/`, même moteur que la racine, son propre paquet (`public/niveau-2/game/`, écrit par
  `npm run game:package`) et ses propres sauvegardes. Sa page est écrite par le build (`tools/level-pages.ts`).
- Les anciens liens `studio/?page=jouer&scene=niveau-1` et `niveau-2` renvoient à ces adresses. Les cartes de
  test (Complexe, Usine…) restent jouées depuis la page du Lab, sans Neural Boot.
- Un niveau de plus en ligne : une ligne dans `src/loading/game-addresses.ts`, son manifeste dans
  `src/content/published-game.ts`, sa ligne dans `tests/game-package.test.ts`.

## Tests

- `tests/game-package.test.ts` : le paquet du niveau 2 est celui de l'export, relu sans migration, même monde.
- `tests/e2e/niveaux-en-ligne.spec.ts` : redirection, Neural Boot, aucun fichier manquant, sauvegardes séparées.

## Limites

- Un changement du niveau 2 demande `npm run game:package`, comme le niveau 1 (le test le rappelle).
- Le serveur de développement ne sert pas `/niveau-2/` ; l'ancienne adresse y joue le niveau sans Neural Boot.
- La fin du niveau 1 n'enchaîne pas sur le niveau 2 : ce sont deux jeux séparés.
