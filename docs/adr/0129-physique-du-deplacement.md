# ADR 0129 — Physique du déplacement : sol, équilibre et blocs, sans moteur physique

Date : 2026-12-07. Statut : accepté. Implémenté et testé (unitaire, intégration, navigateur en rendu logiciel) ; mesuré sous Node. **Non qualifié sur matériel.** Détail : [docs/54](../54-physique-du-deplacement.md). Prolonge l'[ADR 0086](0086-poussee-au-contact.md).

## Contexte

R‑01 se déplaçait comme un curseur : la vitesse des chenilles était celle du robot, quel que soit le sol ; une pente ne coûtait rien ; il restait suspendu à un bord tant qu'un coin de son empreinte le touchait ; les blocs poussés n'avaient ni masse ni élan. Le cahier demande un déplacement vivant et crédible, sur de vieux PC, sans moteur physique générique.

## Décision

1. **Le moteur reste cinématique.** Boîtes alignées, collisions axe par axe, une hauteur de sol. Pas de corps rigides, pas de solveur, pas de collision mesh‑mesh, pas de dépendance.
2. **Matériau physique par entité** (`entity.physics`, schéma v55) : un preset et, au besoin, des valeurs. Seul ce qui diffère du preset est stocké ; tout est résolu une fois par salle. Le béton est la référence : le sol de base et toute entité sans `physics`.
3. **Identité sur la référence.** Sur béton, à plat, au sol et sans glissade, le pas suit l'ancien chemin de code, au bit près. Les empreintes de `bench:sim` le prouvent.
4. **Moteur et sol séparés** dans `TrackedDrive` : `advance` (les chenilles, inchangé) et `slide` (la vitesse réelle rejoint celle des chenilles à `TRACTION × adhérence`, la friction pour ralentir, une part en l'air, la gravité sur une pente trop raide).
5. **Le contact nomme son support.** `groundContact` rend le corps qui porte le robot, depuis la requête de sol déjà faite. Matériau, normale et équilibre en découlent sans autre recherche.
6. **Équilibre par centre de gravité**, avec hystérésis temporelle : le robot tient tant que le point sous son centre de gravité a un sol ; sinon il vacille le temps du mode, puis bascule hors de son support.
7. **Profil de conduite par mode** (`ROBOT_MODES[mode].drive`) : centre de gravité, adhérence, montée, poussée, délai de bascule, amplitude.
8. **Dynamique des blocs sur demande.** Un bloc sans `physics` reste celui de l'ADR 0086. Avec : masse (distincte du poids logique), seuil, résistance, élan, gravité, glissement sur rampe. Un bloc au repos dort, hors de toute boucle.
9. **Réactions visuelles hors simulation.** `DriveFeel` lit une télémétrie (`World.motion`) et ajoute une pose à celle des humeurs. Rien à l'arrêt, rien dans la sauvegarde.
10. **Diagnostic réservé au Lab.** Sonde et couche de débogage chargées à la demande ; le jeu ne les importe pas.
11. **Outils d'auteur hors du jeu.** Noms, infobulles et règles de l'inspecteur sont dans `physics-authoring.ts`, que le jeu ne charge pas.

## Pistes écartées

- **Moteur physique tiers** (Rapier, Cannon, Ammo) : poids, non‑déterminisme entre navigateurs, coût par pas sans rapport avec le besoin.
- **Restitution** : rien ne rebondit dans le jeu ; le rebond de la coque est visuel.
- **Pente maximale par mode** : fermerait des escaliers existants à l'humanoïde. Remplacée par une perte de vitesse en montée.
- **Renversement, rotation, poussée en chaîne des blocs** : demandent des boîtes orientées ou un solveur. Non faits, et donc absents de l'inspecteur.
- **Retirer `BASE_FLOOR`** : toutes les salles s'y appuient ; de vrais vides demandent une migration salle par salle.
- **Grille spatiale** : aucune mesure ne la justifie (salle chargée : 32 µs par pas).
- **Charger la dynamique des blocs à la demande** : `new World(room)` est synchrone partout (jeu, Lab, tests, bancs) ; l'injecter changerait cette interface. Voir ADR 0130.

## Conséquences

- Trois scènes du banc changent d'empreinte en conduite (`bureaux`, `plateformes`, `elevators`) : leur trajet passe par des rampes et des bords. C'est voulu. Aucun état au repos ne change.
- Coût mesuré sur l'ancien chemin : de l'ordre de +0,2 µs par pas (docs/54 § 13).
- Le JavaScript initial du jeu grossit de 5,9 ko gz : ADR 0130.
- Les constantes de ressenti (`TRACTION`, délais de bascule, amplitudes) sont réglées en test automatique et en rendu logiciel ; elles restent à ajuster manette en main.
