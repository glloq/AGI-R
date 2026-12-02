# 0043 — Humeurs de R‑01 : petites animations de présentation

Date : 2026-12-02. Statut : accepté. Catalogue et décisions du concepteur : [docs/36](../36-animations-robot.md).

## Contexte

R‑01 n’avait aucune animation d’humeur. Le concepteur demande des réactions (réussite, échec, ennui, sommeil, vertige, chute, étonnement), sans changement de jeu, sur le seul modèle low poly (le GLB détaillé sera supprimé), avec les seules articulations existantes, sans yeux dessinés. Le vertige ne se joue que si le joueur ne touche à rien depuis un délai réglable dans l’onglet Robot des réglages du niveau, devant un vide de plus de 30 cm. « Animations réduites » coupe aussi le vertige.

## Décision

1. **Module pur** `runtime/robot-mood.ts` (`RobotMood`) : reçoit les entrées du joueur (`input`), les réactions (`react`) et quelques faits lus par la session (`update` : vide devant, en l’air, hauteur, batterie vide). Il rend des **décalages additifs** (`MoodPose`) : hauteur, tangage, roulis et décalage du châssis ; hauteur et tangage de chaque chenille ; hauteur du cou ; lacet, tangage et roulis de la tête. Aucun canal nouveau : `LowPolyRobot.express` ajoute les décalages après la suspension et l’accroupi, `pointHead` reçoit ceux du cou et de la tête, bornés par `HEAD` et `AIM`.
2. **Présentation seulement** : le monde, le rejeu, l’instantané et la sauvegarde ignorent les humeurs. La seule lecture ajoutée au monde est `World.dropAhead()` (vide devant le châssis, à 25 et 40 cm), sans effet sur l’état.
3. **Temps de la page, pose fonction du temps seul** : les épisodes démarrent à leur instant prévu, et les fondus partent de la pose exacte à cet instant. Les poses sont donc identiques à 20 et à 30 Hz aux mêmes instants (test).
4. **Rendu à la demande** : la signature d’image de la session inclut `mood.signature()`. Elle change à chaque tick rendu pendant une animation ou un fondu, et reste fixe sur une pose tenue (au bord, somnolent, endormi, éteint) : aucune image n’est dessinée tant que rien ne bouge.
5. **Où les humeurs jouent** : en 3e personne seulement, ni dans l’éditeur, ni pour un benchmark, ni en pause. En vue robot le corps est caché : rien n’est calculé. Lampe ou projecteur allumés, la tête et le cou ne bougent pas (leur faisceau part de la visée logique), le corps si.
6. **Priorités** : panne > chute > réussite et échec > surprise et réveil > attente. Une entrée (touche, clic, molette, souris) arrête l’attente en un fondu de 0,18 s ; endormi ou somnolent, le robot se réveille en sursaut pendant que la commande s’exécute.
7. **Réglage du niveau** (schéma v17) : `settings.idleReactions` `{ enabled, delay }`, délai entier de 10 à 120 s, défaut 30 s ; absent = activé, 30 s. Tous les paliers de l’attente sont des multiples du délai (D, 1,5 D, 2 D, 3 D, 4 D). Migration v16 → v17 sans changement de contenu.
8. **Réglage du joueur** : « Animations réduites » dans Réglages (Player et Lab), mémorisé par le navigateur, par défaut la préférence système « réduire les animations ». Il garde réussite, échec et panne.

## Conséquences

- Les tests e2e qui attendent `data-render-state="idle"` restent valables : une réaction dure au plus 1,8 s, et l’attente ne commence qu’après le délai du niveau.
- Le GLB détaillé n’a pas d’humeur : il sera retiré.
- Non qualifié matériel : coût CPU par image et nombre d’images par minute d’attente à mesurer sur machine cible.
