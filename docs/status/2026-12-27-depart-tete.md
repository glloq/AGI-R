# 2026-12-27 · DÉPART-TÊTE · R-01 lève la tête en sortant de sa boîte

Demande de greg (2026-12-27) : ne plus faire refaire ce mouvement au joueur à chaque partie, et commencer à 50 % de batterie.

- Champ facultatif `raiseHead` d'une capsule de départ ouverte en façade : la tête passe du sol à l'horizontale avec la porte, puis revient au joueur. Absent : comme avant.
- Lab : réglages de R-01, capsule, case « Lever la tête à l'ouverture ».
- Niveau 01 : `raiseHead: true`, batterie à 50 % (45 min lampe allumée et 900 m sans recharge).
- Tests : `tests/capsule.test.ts`, `tests/niveau-1.test.ts`, `tests/e2e/robot-inspecteur.spec.ts`.

## OUVERTURES-1 · Aucune fausse porte devant une vraie pièce

- Demande de greg (2026-12-27) : une ouverture de décor ne doit pas donner sur une pièce qui existe. Ces portes étaient de simples objets de décor : seul le plan (outils Pièces et Conduits) connaît ce qu'il y a derrière un mur.
- `src/content/mock-openings.ts` : porte ou bouche de décor que rien n'ouvre, avec une pièce ou un conduit du plan derrière son mur. Signalée dans « À vérifier » (Construire, Réglages du niveau).
- Niveau 01 : quatre portes sur douze déplacées sur des murs extérieurs (refusées, archives, recalés, plats).
- `tests/mock-openings.test.ts` vérifie toutes les cartes de `lab-catalog.ts` : une nouvelle carte est couverte dès qu'elle y entre.
