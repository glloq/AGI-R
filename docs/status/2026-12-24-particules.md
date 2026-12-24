# PARTICULES-1 : des particules sur n'importe quel objet (2026-12-24)

- Fait : volet « Particules » de Construire, réglage de départ dans Meshs, « Débit des particules » dans Animer, phrases dans Orchestrer ; onze machines passées à ce système. docs/175, ADR 0247.
- Complexe : aucun objet ajouté (`parties/99-zz-particules.ts`). Un mur fuit, l'aspirateur laisse de la poussière, la cible laser fait des étincelles, une chaise lance des confettis avec le bouton rouge, le bras fume dans son clip.
- Tests : `tests/particles.test.ts`, `tests/complexe-particules.test.ts`, `tests/e2e/particules.spec.ts`.
- Pas de montée de schéma ; +1,8 ko dans le jeu.

## PARTICULES-2 : au plus bas coût (même jour)

- greg : limiter le nombre, un système d'images, le plus d'astuces économiques possible. Liste et mesures : docs/175, « Dessin et coût ».
- Images découpées (2 triangles au lieu de 20), nuages de cinq boules par image, 160 au plus au lieu de 400, moins de loin, rien hors de la vue, 30 images par seconde au plus.
- Quantités d'origine à peu près divisées par deux ; les réglages restent les mêmes.
