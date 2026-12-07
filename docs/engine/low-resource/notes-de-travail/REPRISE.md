# Point de reprise — étude Low Resource (provisoire, à supprimer à la livraison)

État au 2026-12-07 07 h 15 (Paris). Branche `claude/nifty-bohr-52w75i`, base `main` 50e46fd.

## Fait
- `01-audit-existant.md`, `01b-audit-audio-interfaces-animations.md` (livrable 12.1).
- Bancs isolés et données : `lowres-spatial-bench`, `lowres-work-census`, `lowres-js-micro`
  (`npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-<nom>`), `data/*.json`.
- `tools/engine-audit/lowres-shading-bench.mjs` : fonctionne (synchronisation par lecture d'un pixel).
  Essai court SwiftShader 1280×720 (1 passe de 1 s, NON probant) : standard-L3 80 ms ; standard-L0 44 ;
  lambert-L3 48 ; phong-L3 55 ; basic-baked 32 ; basic-styles4 33 ; lambert-hybrid-L1 39 ; standard-hybrid-L1 49.
- Notes d'agents : `rendu.md`, `historique.md` (sources S1–S33 pour la bibliothèque).

## Reste
1. Mesure complète : `AGI_R_CHROMIUM=/opt/pw-browsers/chromium node tools/engine-audit/lowres-shading-bench.mjs --seconds 8 --passes 3 --sizes 1280x720,832x468`.
2. Rédiger `README.md`, `02-bibliotheque-techniques.md` (fiches dont T-05, T-11, T-21, T-41, T-44),
   `03-matrice-comparative.md`, `04-architecture-cible.md`, `05-backlog-experimentation.md`
   (lots X-SPATIAL, X-CENSUS, X-MICRO, X-SHADING, X-IDLE), `06-rapport-de-synthese.md`, `07-mesures.md` (§ 3 = recensement du travail).
3. `docs/STATUS.md`, ligne dans `docs/engine/README.md`.
4. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` ; corriger les fichiers `lowres-*`.
5. Supprimer `notes-de-travail/`, commit, push. Pas de PR. Ni ADR ni version de schéma ajoutés
   (collisions de numérotation entre `main` et `claude/friendly-turing-fypf7f`).
