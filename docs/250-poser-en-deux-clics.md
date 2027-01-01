# Poser un objet en deux clics (POSE-1)

Demande de greg (2027-01-01) : cliquer une tuile, l'objet suit la souris, un clic le pose ; et le tourner à la molette avant de le poser. Décision : [ADR 0327](adr/0327-tuile-en-main-puis-posee.md).

## Le geste

| Geste | Effet |
|---|---|
| Clic sur une tuile (Catalogue, Outils, affiches du jeu, décor des tuyaux et câbles) | L'objet est en main : il se dessine là où il irait, contour vert ou rouge |
| Molette dans la vue | Le tourne d'un pas de « Rotation » (barre du haut, 10° par défaut) |
| Maj + molette | Au quart de tour suivant |
| Ctrl + molette | Zoome, comme d'habitude |
| Clic dans la vue | Le pose, choisi dans l'inspecteur ; le suivant garde l'angle |
| Glisser dans la vue | Tourne la caméra, ne pose rien |
| Échap, « Terminer », la même tuile, un autre outil, « Tester » | Plus rien en main |
| Glisser la tuile | Inchangé : posée où on la lâche |
| Entrée sur une tuile au clavier | Posée au centre de la vue, comme avant |

Au doigt : toucher la tuile, « Tourner » si besoin (un quart de tour), puis la place. Sur téléphone, la page remonte la vue sous le doigt.

## Ce qui tourne

- Décor et meubles : librement. Mécanismes, rampes, escaliers et assemblages : par quarts de tour, comme une fois posés.
- Au mur et sur un tapis roulant, c'est le support qui oriente l'objet : la molette y reste le zoom.
- « Créer et relier » ne pose qu'un objet, puis s'arrête.

## Le code

- `src/apps/tile-placing.ts` : le geste, la barre au bas de la vue, l'aperçu. L'aperçu est une entité de la **vue** seule (`placing:<n>`), jamais du niveau : rien à annuler, rien dans l'export.
- `src/apps/studio-tools.ts` : la place vient de la même fonction que le glisser (`proposeDrop`) : mêmes supports, mêmes refus.
- `src/content/room-edit.ts` : `turnPiece` et `turnAssembly` ; `placeOn` reçoit l'angle.
- `src/apps/plan/build-plan.ts` : la même chose sur le plan 2D.
- Repères : `data-placing` et `data-placing-turn` sur la scène, `data-placing-bar`, `data-placing-turn` et `data-placing-stop` dans la barre.

Tests : `tests/tile-placing.test.ts`, `tests/e2e/pose-deux-clics.spec.ts`. Les autres tests de navigateur posent au clavier (`press('Enter')`), au centre de la vue.
