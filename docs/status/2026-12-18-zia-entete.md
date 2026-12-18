# 2026-12-18 — Onglet ZIA : en-tête allégé

Retour de greg (2026-12-17 23 h 14, après essai dans le navigateur) : retirer le texte sous le choix de l'IA visée et le bouton « Salle 3D » de l'en-tête.

## Fait

- `terminal-editor/cast-bar.ts` : plus de phrase sous les cinq cartes de la Distribution ; la carte choisie dit qui on règle, le volet replié « Écrans du niveau et qui ils montrent » reste (seulement s'il y a des écrans).
- `terminal-editor/index.ts` : plus de bouton « Salle 3D » ; l'onglet ZIA garde toute la largeur. L'onglet Sons n'avait pas ce bouton.

## Tests

- typecheck, lint : verts ; `npx vitest run` : 425 fichiers verts.
- Navigateur ciblé : zia-atelier, zia-distribution, zia-dialogues : verts. terminals.spec:39 échoue en local aussi sans ce changement (capture lente, connu).
