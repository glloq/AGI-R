# ADR 0225 : le démarrage du jeu tient en quatre fichiers

- **Date** : 2026-12-22 (lot OPTIM-3, docs/153)
- **Contexte** : le bundler coupait le démarrage du jeu en 34 fichiers, un par ensemble de modules à la demande qui en partageaient un morceau. Chacun est compressé seul : environ 10 ko gzip perdus.
- **Décision** : le build `--mode game` range les modules chargés à chaque départ dans `boot`, `three`, `content` et `engine` (`tools/game-chunks.ts`), d'après les imports statiques. Three.js y perd sa gestion des casques de réalité virtuelle (`WebXRManager`), que le jeu n'utilise pas.
- **Conséquences** : 449,6 → 438,1 ko. `content` est à part pour que le navigateur le garde quand seule une partie du moteur change ; quand il change, un joueur qui revient retélécharge jusqu'à 70 ko de plus qu'avant. Un build du jeu qui ne reconnaît plus Three.js échoue au lieu de produire un jeu cassé. Un jeu en casque demanderait de retirer `headsetPlugin`.
