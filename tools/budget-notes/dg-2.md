# DG-2, DG-3 : éditeur et essai des dialogues (+0,6 ko gz au jeu ; +2,7 ko mesurés contre main avant DG-1)

- **Quoi** : la section « Dialogues » de l'onglet ZIA (`dialogue-editor.ts`, `dialogue-test.ts`, `content/dialogue-edit.ts`) et ses styles. L'onglet ZIA est un atelier du Lab ; le peu qui passe dans le chunk commun vient des modules partagés avec le jeu.
- **Mesure** (2026-12-17, `node tools/bundle-budget.mjs`) : JavaScript initial 459,1 ko gz sur main avec DG-1 (PR 253), 459,7 ko avec DG-2/DG-3 (cible 450, limite 500). La CI comparait au main d'avant DG-1 (5775e65), d'où +2,7 ko : les 2,1 ko de DG-1 sont expliqués dans `dg-1.md`.
- **Pourquoi pas à la demande** : rien à charger de plus à la demande ici ; l'éditeur l'est déjà avec l'atelier.
