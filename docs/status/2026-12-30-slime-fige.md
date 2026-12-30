# 2026-12-30 · Slime animé dessiné sur son corps

Branche `claude/project-thread-donbxf`. Correction reprise seule du commit 366ca7ee (PR 662, atelier Personnages).

## Ce qui change en jeu

Un slime qu'une animation du niveau déplace, tourne ou redimensionne restait dessiné à son point de départ, traversable, pendant que son corps chassait R-01 et tirait d'ailleurs. Il est maintenant dessiné là où il est ; l'animation garde seulement sa hauteur. L'édition ne change pas.

## Code

`rendering/slime/place.ts` (`slimePlace`), appelé par `rendering/view.ts`. Pas de changement de schéma ni de Complexe.

## Tests

- `tests/slimes.test.ts` : place du dessin d'un slime animé.
- Mesure dans Chromium (vrais `World` et `View`, slime chasseur, 5 s, 3,56 m parcourus), écart entre le dessin et le corps : avec une animation d'échelle, de déplacement ou de rotation, 3,56 m avant et 0 après ; sans animation, 0 avant et après.

## Limites

Levée le 2026-12-30 (SLIME-9) : l'échelle et la rotation d'une animation se voient sur un slime, pieds au sol et par-dessus sa propre direction (`rendering/slime/joints.ts`, `turnSlime`).
