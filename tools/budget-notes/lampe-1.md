# LAMPE-1 : lampe de R-01 allumée sans figer l'image (+1,6 ko gz au jeu)

- **Quoi** : premier dessin des programmes de la lampe pendant le préchauffage (`src/rendering/warm-draw.ts`, `view.ts`), cartes d'ombre redessinées seulement pour ce qui y bouge (`src/rendering/shadow-reach.ts`).
- **Mesure** (2026-12-22, `tools/bundle-budget.mjs`) : JavaScript initial 453,0 ko gz sur main, 454,6 ko avec le lot.
- **Pourquoi pas à la demande** : la vue s'en sert à chaque image ou dès les premières ; le faisceau de la lampe reste à part.
