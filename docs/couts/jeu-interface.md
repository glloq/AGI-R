# Jeu : interface, chargement, son

- **Contenu** : `src/apps` (partie jeu), `src/loading`, `src/audio`, `src/game.ts`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 29,4 ko gz initiaux ; `apps/session.ts` 11,5, `apps/icons.ts` 3,0, `apps/player.ts` 2,2, `audio/sound-player.ts` 1,3.
- **Déjà fait (ne pas refaire)** : commandes de la vue robot chargées à la première vue robot (−3 ko, VR-2) ; touches PC à la demande.
- **SO-V5** (2026-12-12) : enveloppes par couche, passe-bande, variation par lecture dans `audio/sound-player.ts`, +0,2 ko gz pour le jeu (415,5 → 415,7 ko). Aucun nœud audio de plus par voix ; libellés et courbe restent dans l'atelier Sons, chargé à la demande.
- **SO-U9** (2026-12-12) : son assourdi derrière un mur. **Un seul** filtre passe-bas (700 Hz) pour tout le lecteur, créé au premier son assourdi, jamais un par voix ; un son direct ne passe par aucun nœud de plus. Le trajet reste calculé une fois par déclenchement ; pour un décor en plusieurs boîtes (cage d'escalier, garde-corps), ses boîtes ne sont testées que si le trajet touche leur boîte commune. +0,4 ko gz pour le jeu (415,7 → 416,1 ko).
- **SO-U10** (2026-12-12) : planchers entre étages dans la règle d'écoute. Les dalles rejoignent la liste des obstacles faite une fois par niveau (Complexe : 82 → 106) ; un trajet reste calculé une fois par déclenchement, 5 à 6 µs mesurés pour 106 obstacles (Node, machine de développement). +0,1 ko gz pour le jeu (416,1 → 416,2 ko).
- **SO-U11** (2026-12-12) : dans la règle d'écoute, les pièces hautes d'un décor composé (cage d'escalier, garde-corps) sont calculées une fois par décor et gardées, plus à chaque trajet. Sert surtout aux zones de l'atelier Sons (des milliers de trajets) ; en jeu, un trajet par déclenchement comme avant. +0,1 ko gz pour le jeu (416,2 → 416,3 ko).
- **NL-3** (2026-12-13) : les six icônes du jeu dans `apps/icons-play.ts`, la table des 71 icônes du Lab hors du jeu : 428,3 → 427,0 ko gz.
- **Pistes restantes** : OP-2, modules d'édition sortis de la session du jeu (~2 ko, reporté car mêlé à `view.ts`) ; photo et optique (~12 ko) seulement pour les niveaux qui en ont (imbriquées dans `world.ts`, gros chantier).
- **Revu le** : 2026-12-13.
