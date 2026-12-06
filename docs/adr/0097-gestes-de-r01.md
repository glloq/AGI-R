# ADR 0097 — Gestes de R‑01 faits par l’auteur

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/36 § 12](../36-animations-robot.md).

## Contexte

Le robot avait des humeurs codées (attente, vertige, réussite, échec, panne) et des actions d’animation : aller à un point, regarder, réagir avec une humeur, actionner. L’auteur ne pouvait pas lui faire faire un geste à lui, comme saluer, s’incliner ou montrer une direction, sans écrire du code. Or les articulations nécessaires étaient déjà là : tête, cou, coque et chenilles, avec leurs décalages additifs (`MoodPose`).

## Décision

1. **Un geste est une donnée de la salle** : `animations.gestures`, au plus 16 par salle. Chaque geste est une liste de 1 à 16 clés dans l’ordre du temps. Une clé porte un instant et des canaux bornés, en centimètres et en degrés, sur les axes de `MoodPose`. Schéma de salle v44, migration v43 → v44 à l’identique.
2. **Une seule action, partagée** : `{ do: 'gesture', gesture }`. Elle passe par `robotShapes`, donc elle sert aux pistes Robot des animations comme aux réactions. La validation vérifie que le geste existe.
3. **Présentation seulement.** Le moteur d’animation émet un signal `gesture` sans retenir l’animation. La session le passe à `RobotMood.perform`, qui joue le geste comme une humeur de priorité 3. Le monde, le rejeu et la sauvegarde ne voient rien.
4. **Une seule formule de pose**, `gesturePose(gesture, s)`, en pur TypeScript. Elle sert au jeu, à l’aperçu et aux curseurs de l’atelier, et les tests la vérifient sans rendu.
5. **Les animations réduites jouent le geste.** Un geste est un contenu voulu par l’auteur, pas une animation d’ambiance qu’on peut couper.
6. **L’atelier montre la pose sans l’écrire.** `edit.robotPose` pose le robot de la vue d’édition. Le document change quand on relâche un curseur, ce qui fait une étape d’annulation.

## Options écartées

- **Des clips GLB pour le robot** : le robot est le low poly procédural, sans squelette. Un clip demanderait un modèle importé et un mixer, trop coûteux sur les vieux PC.
- **Des pistes de clés sur les articulations dans l’animation elle‑même** : le geste ne serait pas réutilisable par les réactions. Il faudrait aussi tenir la propriété des axes entre les humeurs et l’animation.
- **Retenir l’animation pendant le geste** : la durée du clip dépendrait d’une présentation que « animations réduites » ou une batterie vide peuvent interrompre.

## Conséquences

- Curseur : 0,1 ms de JavaScript par événement. « Jouer » dessine environ 18 images par seconde, sous les 20. Mesuré avec SwiftShader.
- Une action placée à 0 s n’était pas rejouée par l’aperçu après « Début », défaut antérieur aux gestes. `AnimationEngine.seek` au tout début en fait désormais un départ.
- Prochain ADR libre : 0098.
- Complément du 2026-12-06 (schéma v45) : une clé peut nommer un son des animations, entendu quand le geste l’atteint, en jeu et dans l’atelier (docs/36 § 12.6). Même règle de présentation : ni rejeu ni sauvegarde ne changent.
