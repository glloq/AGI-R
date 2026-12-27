# ADR 0150 — Tête repliée du tank compact, sortie de la capsule façade en vue robot

Date : 2026-12-09. Statut : appliqué (lot CA-3, [docs/66](../66-capsule-de-depart.md)). Remplace, pour le mode compact, la « tête rentrée dans le châssis » de l'ADR 0092. Documents : `runtime/robot-body.ts`, `runtime/head-sight.ts`, `rendering/robot-lowpoly.ts`, `apps/session.ts`.

## Contexte

Design validé par le concepteur pour le mode replié : la tête est sur un vérin télescopique dont la base reste au centre du robot ; vérin rentré, il se replie de 90° vers l'avant et la tête se pose à l'avant du tank sans trop dépasser du châssis. Dans ce mode, pas de sortie ni rentrée du vérin, vue première personne imposée ; la tête regarde environ 30° vers le bas, 80 à 90° vers le haut et 10 à 15° sur les côtés. Il demande aussi qu'on sorte d'une capsule de départ « façade seule » uniquement en vue robot, tête baissée.

## Décision

1. **Profil du mode** : `RobotModeProfile` gagne `folded` (tête repliée) et `ahead` (œil devant le centre, 0,17 m pour le compact), et les limites de visée un `down` facultatif (bas distinct du haut). Compact : `FOLDED_AIM` = 12° de côté, 85° en haut, 30° en bas, pas d'inclinaison ; cou fixe au plus bas comme avant (hauteur de collision 0,28 m inchangée : les conduits restent praticables). `aimRange(mode)` donne les bornes par axe ; `clampAimFor` les applique (rejeu, instantanés, session, dessin).
2. **Ligne de visée** : `headSight(…, ahead)` avance l'œil dans le sens de la marche (pas de la tête) ; la caméra, la lampe (`robotLampEmitter`, monde et dessin) et le projecteur la partagent.
3. **Vue** : la session impose la vue robot tant qu'un conduit, la tête repliée ou la capsule de départ façade la demandent (A ne la quitte pas) ; ensuite revient la vue d'avant.
4. **Capsule façade** : au départ, R-01 prend le mode compact si le niveau l'autorise (puis le mode de départ une fois sorti, comme l'ADR 0148) ; sinon il garde son mode, la tête baissée de 30°. Pas de plan de caméra extérieur pour cette capsule : on voit par les yeux de R-01 jusqu'à la sortie (`world.capsuleView`).
5. **Dessin** : `fold()` du modèle low poly : vérin couché vers l'avant depuis le centre du pont, tête posée devant (3 cm au-delà du pare-chocs) ; elle tourne et se lève dans ses limites.

## Révision du 2026-12-27

La tête repliée regarde jusqu'à 45° vers le bas (demande de greg), au lieu de 30°. Le départ en capsule façade reste à 30° (`CAPSULE_LOOK_DOWN`).

## Conséquences

- Les anciens instantanés en compact avec une tête tournée restaient à 0 de lacet : toujours valides. Un instantané en compact qui regarde plus bas que 30° (permis jusqu'à 45° avant) est refusé à la restauration.
- Poids du jeu : +0,4 ko (407,9 → 408,3 sur sa branche) ; après fusion de main (GR-4, GR-5, OP-5, GR-7) 411,2 ko, plafond 411 → 412.
- Pas encore : le modèle 3D définitif du mode compact (le low poly montre la pose), animation du repli entre deux modes (changement instantané comme avant).
