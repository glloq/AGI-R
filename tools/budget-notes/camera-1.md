# CAMERA-1 : caméra de cinématique manipulable (+0,6 ko gz au jeu)

- **Quoi** : place et visée de la caméra à chaque clé, passage fluide, suivi d'un objet (`content/animation/camera-view.ts`, `shotPose` dans `runtime/animation/engine.ts`), champs du schéma. Les poignées et les réglages restent dans le Lab.
- **Mesure** (2026-12-22, même machine) : 447,8 ko gz sur main (778c962), 448,4 ko avec CAMERA-1 (cible 450, limite 500, Neural Boot à part).
- **Pourquoi cette note sous le seuil de 1,5 ko** : la CI a comparé la branche à une mesure de main (dfd35ee) prise avant l'intégration Arcade (+1,7 ko, `arc-validation.md`) et a donc lu +2,3 ko.
