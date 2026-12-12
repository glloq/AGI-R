# Jeu : interface, chargement, son

- **Contenu** : `src/apps` (partie jeu), `src/loading` (dont le Neural Boot), `src/audio`, `src/game.ts`, `src/game-runtime.ts`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 29,4 ko gz initiaux ; `apps/session.ts` 11,5, `apps/icons.ts` 3,0, `apps/player.ts` 2,2, `audio/sound-player.ts` 1,3.
- **Neural Boot** (NB-1, 2026-12-12, branche feature/neural-boot-v77) : 23,4 ko gz pour l'entrée du jeu (moteur V77 extrait, styles, balisage), seule chose avant la première image (25,2 ko avec l'aide de préchargement et la lecture des réglages) ; pas d'`await` de haut niveau dans `game.ts` (+12,5 ko par éclatement des morceaux) ; le reste est importé juste après. Coût par image 0,7 ms (÷1) à 4,6 ms (÷6), 8 i/s en 320×180 pendant le chargement ; tout est libéré au transfert. Mesures : `docs/status/2026-12-12-nb-1.md`, banc `tools/boot-bench.mjs`.
- **Déjà fait (ne pas refaire)** : commandes de la vue robot chargées à la première vue robot (−3 ko, VR-2) ; touches PC à la demande.
- **Pistes restantes** : OP-2, modules d'édition sortis de la session du jeu (~2 ko, reporté car mêlé à `view.ts`) ; icônes chargées par écran (~2 ko).
- **Revu le** : 2026-12-10.
