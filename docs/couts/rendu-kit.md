# Rendu : kit, décor, surfaces, affiches

- **Contenu** : `src/rendering/kit`, `src/rendering/surfaces`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 30,4 ko gz initiaux ; `kit/assets.ts` 9,4, `kit/scene.ts` 3,3, `surfaces/artworks.ts` 3,2, `surfaces/procedural.ts` 2,4, `kit/decor-index.ts` 2,3.
- **Déjà fait (ne pas refaire)** : OP-7 (décor en lots à la demande) ; GR-1 (relief dans les couleurs de sommet, 0 coût au rendu) ; EX-5 / EX-6 (affiches dans un atlas partagé, un appel de dessin) ; PR 111 (vignettes du catalogue sans l'atlas).
- **Pistes restantes** : GR-3, chanfreins des boîtes (0 au rendu, 12 → 44 triangles par boîte : surveiller le moniteur de ressources) ; réduire les polygones des assets les plus posés (mandat de greg du 2026-12-10, non mesuré par asset) ; `kit/assets.ts` découpé (~4 ko).
- **Revu le** : 2026-12-10.
