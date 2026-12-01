# ADR 0033 — Capacités du robot : dès le début, par disquette ou interdites

Date : 2026-12-01. Statut : accepté. Conception : [docs/30 § 3 bis](../30-parametres-niveau.md).

## Contexte

Le concepteur veut que chaque capacité du robot (lampe, saut, appareil photo, projecteur, zoom, pince, mémoire photo, carnet) puisse être disponible dès le début du jeu ou débloquée par une disquette, et qu'un niveau puisse en interdire. Jusqu'ici toutes étaient toujours disponibles. Le schéma connaissait déjà une disquette `kind: 'capability'`, sans effet.

## Décision

- **Une valeur par capacité** : `start`, `disk` ou `off`, déclarée dans le manifeste de campagne (`capabilities`) et surchargée par le niveau (`room.settings.capabilities`, schéma de salle v12 (numérotation après fusion avec les lots optiques O0–O7 de main, qui ont pris la v11)). Absent : comportement d'avant (tout disponible). Après la fusion avec les lots optiques, `photoMemory` règle l'usage des disquettes photo portées par le projecteur (inertes sans la capacité).
- **Autorité unique** : `World.can(id)`. Les actions simulées (lampe à l'allumage, saut, pince, photo, allumage du projecteur et lecture photo, disquettes photo vues par le projecteur) sont refusées dans `World`, quel que soit le point d'entrée. Zoom, jumelles et carnet sont refusés dans la session. Chaque refus donne un motif dans la ligne d'état.
- **Installation** : une disquette de capacité (`disk.grants`) insérée dans une console alimentée qui l'accepte installe la capacité pour toute la visite. Éjecter, recommencer la salle ou recharger la partie ne la retire pas.
- **État** : un ensemble `acquired` partagé par tous les `World` d'une `Journey`. Chaque instantané de salle le contient (champ facultatif `capabilities`) : la sauvegarde de campagne n'a pas de champ supplémentaire. Une restauration refusée n'altère pas la visite en cours (ensemble neuf jusqu'à la validation).

## Conséquences

- Les salles et sauvegardes existantes se comportent comme avant (tests : campagne, instantanés, rejeu).
- Une capacité ne se perd jamais pendant une session : la session n'a besoin que de garder ses entrées, sans réinitialisation par frame.
- Le Studio règle chaque capacité dans le panneau « Niveau » et la capacité accordée d'une disquette. Les diagnostics auteur (capacité `disk` sans disquette accessible) restent à faire.
- Optimisation des ressources des capacités interdites (projecteur paresseux) : lot distinct, non fait.
