# TAPIS-2 : aspects de la bande des tapis roulants (+1,6 ko gz au jeu)

- **Quoi** : les six images calculées des bandes (`rendering/animation/belt-patterns.ts`), la géométrie de la bande (tambours des bouts, rouleaux) dans `belt.ts`, ce qu'elle partage avec le châssis (`conveyor-frame.ts`) et les champs `look`, `tint`, `beltLook` du schéma. Les noms et vignettes des aspects restent dans le Lab.
- **Mesure** (2026-12-21, CI de la PR 393) : +1,6 ko contre main (7bf4993) ; JavaScript initial 440,2 ko gz, sous la cible de 450.
- **Pourquoi pas à la demande** : la bande se construit avec la vue, dès la première image (tapis au sol, conduits, cages) ; la charger après la ferait apparaître en retard, pour 1 ko environ. Des images dessinées dans des fichiers pèseraient plus.
