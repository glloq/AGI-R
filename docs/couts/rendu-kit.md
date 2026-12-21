# Rendu : kit, décor, surfaces, affiches

- **Contenu** : `src/rendering/kit`, `src/rendering/surfaces`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 30,4 ko gz initiaux ; `kit/assets.ts` 9,4, `kit/scene.ts` 3,3, `surfaces/artworks.ts` 3,2, `surfaces/procedural.ts` 2,4, `kit/decor-index.ts` 2,3.
- **Déjà fait (ne pas refaire)** : OP-7 (décor en lots à la demande) ; GR-1 (relief dans les couleurs de sommet, 0 coût au rendu) ; EX-5 / EX-6 (affiches dans un atlas partagé, un appel de dessin) ; PR 111 (vignettes du catalogue sans l'atlas).
- **Pistes restantes** : GR-3, chanfreins des boîtes (0 au rendu, 12 → 44 triangles par boîte : surveiller le moniteur de ressources) ; réduire les polygones des assets les plus posés (mandat de greg du 2026-12-10, non mesuré par asset) ; `kit/assets.ts` découpé (~4 ko).
- **Mesuré par objet** (2026-12-19, e42290c, docs/116) : 523 objets, 84 839 triangles faces cachées retirées, médiane 136, maximum 504 (budget 600) ; les plus posés sont sous 140. `tools/model-audit/run.mjs` charge maintenant les lots de décor (avant : 440 objets mesurés comme leur boîte).
- **Convoyeur paramétrique** (TAPIS-1, 2026-12-21) : modèle en mètres, un lit + une paire de pieds tous les 1,6 m ; 2 × 0,4 × 0,6 m : 162 → 72 triangles (faces cachées retirées), 8 m : 156 ; plus de bloc noir ni de barres jaunes sous la bande qui défile (BeltVisual inchangé, un appel de dessin).
- **Revu le** : 2026-12-21.
