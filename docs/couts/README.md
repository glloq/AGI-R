# Coûts du jeu, partie par partie (docs/80 MD-3)

Un petit rapport d'état par partie du jeu, pour savoir **où repasser** et **ce qui est déjà fait**
avant d'optimiser ou d'embellir (demande de greg, 2026-12-11). Un fichier par partie : deux fils qui
travaillent sur deux parties n'écrivent jamais le même fichier.

## Lire

- `npm run budget:parts` : poids initial du jeu (ko gzip) partagé entre ces fichiers, et les fichiers
  sources les plus lourds. Estimation à ±0,5 ko par partie (un build avec cartes de source dans
  `dist-parts/`, hors du dépôt).
- `npm run build && npm run budget:game` : le chiffre qui compte pour le plafond (palier). Depuis OPTIM-2c (2026-12-20, ADR 0191), le jeu est construit seul (`--mode game`) : un module partagé avec le Lab n'apporte plus au jeu les exports dont seul le Lab se sert. Depuis OPTIM-3 (2026-12-22, ADR 0225), le démarrage tient en quatre fichiers (`boot`, `three`, `content`, `engine`, `tools/game-chunks.ts`).

## Paliers de poids (greg, 2026-12-11)

- **Limite dure : 500 ko** de JavaScript initial gzip, vérifiée par la CI (`tools/bundle-budget.mjs`), **sans le Neural Boot** (greg, 2026-12-13, ADR 0157).
- **Neural Boot : limite 30 ko** gzip pour ce qui arrive avant sa première image (entrée, moteur du boot, aide de Vite), comptée à part.
- **Cible : rester autour de 450 ko** : au-dessus, une PR qui ajoute du poids doit d'abord chercher
  ce qui peut passer à la demande.
- **Écart par PR** : la CI compare le jeu de la branche à la dernière mesure de main ; au-delà de
  **+1,5 ko**, la PR ajoute une note `tools/budget-notes/<lot>.md` (quoi, combien, pourquoi pas à la demande).

## Tenir un rapport à jour

À la fin d'un lot qui change une partie (poids, coût par image, mémoire, shaders), mettre à jour
**son** fichier : la ligne « Mesuré », la ligne de « Déjà fait » et les pistes. Pas de numéro partagé,
pas de table centrale. Format de chaque fichier :

- **Contenu** : les modules couverts (règles dans `PARTS` de `tools/budget-parts.mjs`).
- **Mesuré** : poids initial, date, commit ; coûts d'exécution connus, avec leur source.
- **Déjà fait (ne pas refaire)** : lots passés, avec ce qu'ils ont gagné.
- **Pistes restantes** : gain estimé, risque.
- **Revu le** : date de la dernière passe d'optimisation sur cette partie.

## Les parties (mesure du 2026-12-11, main 3e2c1fa : 405,4 ko estimés, 404 ko mesurés par budget:game)

| Rapport | Poids initial | Dernière passe |
|---|---|---|
| [three](three.md) | 106,3 ko | jamais (bibliothèque) |
| [contenu](contenu.md) | 82,9 ko | OP-7 (2026-12-10) |
| [moteur-monde](moteur-monde.md) | 49,2 ko | OP-1, OP-6, OP-8 (2026-12-10) |
| [rendu-kit](rendu-kit.md) | 30,4 ko | OP-7, EX-5/6 (2026-12-10) |
| [jeu-interface](jeu-interface.md) | 29,4 ko | VR-2 (2026-12-10) |
| [rendu-vue](rendu-vue.md) | 22,2 ko | OP-5, OP-9 (2026-12-10) |
| [robot](robot.md) | 20,5 ko | OP-4 (2026-12-09) |
| [rendu-lumiere](rendu-lumiere.md) | 12,8 ko | OP-8, GR-11, GR-12 (2026-12-10) |
| [lab](lab.md) | (Studio, hors budget du jeu) | OP-9, PR 111 (2026-12-11) |
