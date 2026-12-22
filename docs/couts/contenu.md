# Contenu : schéma, catalogue du kit, terminaux, validation

- **Contenu** : `src/content`, `src/core`, `src/geometry`, dépendances hors three (zod).
- **Mesuré** (2026-12-11, 3e2c1fa) : 82,9 ko gz initiaux. Plus lourds : `asset-kit.ts` 12,6 ; `room.ts` (schéma) 11,0 ; zod 11,2 ; `terminals.ts` 6,8 ; `reactions.ts` 4,3 ; `content/animation/*` 9,4. `room-migrations.ts` n'est pas dans le chargement initial.
- **Déjà fait (ne pas refaire)** : OP-7 (70 objets de décor jamais utilisés par la campagne en lots à la demande, −11,6 ko) ; OP-1 (moteur des terminaux à la demande, mais pas leur schéma).
- **Export selon la portée** (PORTEE-1, docs/157) : pièces que rien n'ouvre retirées du niveau exporté ; hors du JavaScript du jeu.
- **Pistes restantes** : schéma des terminaux et des animations chargé avec leur famille (~10 ko, moyen) ; retirer zod du jeu en validant les niveaux publiés au build (~11 ko, gros chantier : question 72 de docs/61, non lancé) ; `asset-kit.ts` découpé par lot de décor (~5 ko, moyen).
- **Revu le** : 2026-12-10 (OP-7).
