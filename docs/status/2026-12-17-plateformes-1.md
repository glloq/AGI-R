# PLATEFORMES-1 — trou noir de déconnexion (note 40 de greg)

Plan global, lot de priorité 5.

## Ce qui change

- Règle propre à un trou noir : `mechanism.fall` (`checkpoint` | `disconnect`, optionnel, sans
  migration) remplace la règle du niveau pour ce trou ; inspecteur « Trou noir › Ensuite » : du
  niveau, point de reprise, déconnexion.
- Un trou « déconnexion » prend R-01 dès qu'une chenille le touche (80 % de son rayon au-delà du
  bord, `PIT_CONTACT`), pas seulement son milieu ; la tête se replie pendant la chute ; au départ
  elle reprend sa position de repos.
- Écran « HOST DISCONNECT » (style du game over, 1,6 s, `data-host-disconnect`) puis la partie
  reprend du départ ; la ligne d'état garde « Connexion perdue… ».
- Plaque redessinée : au milieu du trou, un signe « signal coupé » (arcs barrés de rouge), dans la
  même texture et le même matériau que les bords rayés (aucun matériau ni appel de dessin en
  plus) ; en jeu il clignote (4 Hz) quand R-01 est à moins d'un mètre du trou.
- Complexe : trou noir « déconnexion » dans le coin nord-est de la salle rouge
  (parties/96-trou-noir.ts) ; les trous de l'étage gardent leur point de reprise.

## Tests

- trap.test.ts (contact de la chenille, tête repliée, sans la règle : sûr) ;
  complexe-trou-noir.test.ts (posé, joué) ; e2e trou-noir-deconnexion.spec.ts ;
  construire-plateforme.spec.ts:141 (trou noir posé depuis « Plateformes »).

## À tester

1. Complexe, salle rouge : rouler vers le trou noir du coin nord-est ; le signe clignote à moins d'un mètre.
2. Le toucher du bord de la chenille : écran HOST DISCONNECT, R-01 repart du départ.
3. Lab, un trou noir choisi : « Ensuite » propose Du niveau / Point de reprise / Déconnexion.
