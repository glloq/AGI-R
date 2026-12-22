# three.js

- **Contenu** : `node_modules/three` (`three.core.js` 58,1 ko, `three.module.js` 47,3 ko).
- **Mesuré** : 106,3 ko gz initiaux (2026-12-11, 3e2c1fa, `budget:parts`), un quart du jeu.
- **Déjà fait (ne pas refaire)** : chunk nommé `three` (lisibilité des mesures, vite.config.ts) ; pas de Three.js dans `core`, `content`, `runtime` (test d'architecture).
- **Pistes restantes** : aucune bon marché. L'arbre de three ne se découpe pas bien (classes liées entre elles) ; un build sur mesure de three coûte cher à maintenir. À ne reprendre qu'avec un gain mesuré > 10 ko.
- **Revu le** : jamais.
- **OPTIM-3** (2026-12-22, docs/153, ADR 0225) : le jeu est construit sans `WebXRManager` (casques), −3,4 ko. Ne pas vider les shaders « inutilisés » de three : les reflets (PMREM, RoomEnvironment) s'en servent.
