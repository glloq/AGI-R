# Jeu : interface, chargement, son

- **Contenu** : `src/apps` (partie jeu), `src/loading`, `src/audio`, `src/game.ts`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 29,4 ko gz initiaux ; `apps/session.ts` 11,5, `apps/icons.ts` 3,0, `apps/player.ts` 2,2, `audio/sound-player.ts` 1,3.
- **Déjà fait (ne pas refaire)** : commandes de la vue robot chargées à la première vue robot (−3 ko, VR-2) ; touches PC à la demande.
- **SO-V5** (2026-12-12) : enveloppes par couche, passe-bande, variation par lecture dans `audio/sound-player.ts`, +0,2 ko gz pour le jeu (415,5 → 415,7 ko). Aucun nœud audio de plus par voix ; libellés et courbe restent dans l'atelier Sons, chargé à la demande.
- **Pistes restantes** : OP-2, modules d'édition sortis de la session du jeu (~2 ko, reporté car mêlé à `view.ts`) ; icônes chargées par écran (~2 ko).
- **Revu le** : 2026-12-10.
