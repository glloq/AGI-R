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
  même texture, le même matériau et la même géométrie que les bords rayés (aucun matériau, objet
  ni appel de dessin en plus) ; en jeu il clignote (4 Hz) quand R-01 est à moins d'un mètre du
  trou : la géométrie est dessinée avec ou sans ses derniers triangles (`setDrawRange`).
- Complexe : pas de nouveau trou. Un trou de plus dans la salle rouge (un objet dessiné) mettait
  l'accueil à 101 % du budget « PC modeste » (l'accueil compte ses voisines) et l'export de
  Complexe demandait confirmation (game-export.spec). Le trou noir de l'étage de ZIA montre le
  signe ; sa règle reste « point de reprise » (la partie de l'étage en dépend).

## Tests

- trap.test.ts (contact de la chenille, tête repliée, sans la règle : sûr) ;
  e2e trou-noir-deconnexion.spec.ts ; game-export.spec.ts (Complexe à 100 %, comme main) ;
  construire-plateforme.spec.ts:141 (trou noir posé depuis « Plateformes »).

## À tester

1. Complexe, étage de ZIA : approcher le trou noir ; son signe clignote à moins d'un mètre.
2. Lab, ce trou choisi : « Ensuite » → Déconnexion, puis Tester : toucher son bord avec une chenille
   suffit, écran HOST DISCONNECT, R-01 repart du départ.
3. « Ensuite » → Du niveau : le trou reprend la règle du niveau (point de reprise).
