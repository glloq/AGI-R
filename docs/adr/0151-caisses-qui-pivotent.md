# ADR 0151 — Poussée en biais : les caisses suivent l'angle du tank et pivotent

Date : 2026-12-10. Statut : **accepté, implémenté et testé** (unitaire, navigateur en rendu logiciel). **Pas qualifié sur matériel.**

## Contexte

Le concepteur a demandé que la poussée des caisses tienne compte de l'angle du tank, au lieu de deux axes, et des frottements du sol et de la caisse, en restant très économe. Trois prototypes ont été mesurés (docs/70) : A, Coulomb sans rotation ; B, pivot ; C, forces. **Le concepteur a choisi B** (question 26). Les questions 27 à 30 sont restées sans réponse : leurs recommandations sont appliquées et peuvent être revues.

## Décision

1. **Poussée quasi statique de Lynch** (`PushBlocks.twist`, surface limite ellipsoïdale, bras de levier = distance moyenne de l'empreinte à son centre, calculée une fois par caisse).
   - L'avant de R-01 est une boîte tournée avec le cap du robot. Contre une caisse, le contact est calculé par axes séparateurs entre deux boîtes tournées (`runtime/boxes2d.ts`).
   - Dans le cône de mouvement, le point poussé suit le robot (collé). Hors du cône, le robot glisse le long de la caisse, au bord du cône de frottement.
   - Deux faces à plat poussent par le point de contact le plus proche du centre de la caisse : par le centre lui-même quand il est en face du contact. Une poussée droite décalée avance donc droit, sans tourner, comme une vraie lame plate.
   - Résultat : en biais, la caisse tourne jusqu'à se mettre à plat contre l'avant du tank, puis suit son cap. Poussée par un coin, elle pivote.
2. **Frottement avant/caisse (question 27)** : 0,5 × le frottement du dessous de la caisse, plafonné à 0,5 (`CONTACT_FRICTION`). Aucun réglage nouveau. Le frottement du sol ne change pas la direction (loi de Coulomb), il règle l'effort et la vitesse comme avant (ADR 0132).
3. **Chenilles qui patinent (question 28)** : la capacité de poussée du mode est multipliée par min(1, adhérence du sol × adhérence du mode). Sur la glace, le compact ne pousse plus une caisse lourde posée sur un tapis.
4. **Lacet des caisses** : `PushBlocks.yaws` (radians), seulement pour les caisses qui ont tourné. Sauvegardé dans l'instantané (`blockYaw`, optionnel). La vue tourne le modèle de la caisse du même angle (`World.blockAngle`).
5. **Caisse tournée contre le monde** :
   - Contre les solides : test exact des boîtes tournées à l'arrivée de chaque déplacement (1,5 cm au plus par pas), et contact cherché par dichotomie (8 pas, 0,06 mm). Une caisse tournée s'arrête contre un mur, sans le traverser ni rester à distance.
   - Une rotation empêchée par un mur n'a pas lieu ; la translation, si.
   - Plaques de poids, empilement, tapis, ascenseurs, rebords : la boîte alignée qui enveloppe la caisse tournée (`box`).
   - Tourner sur place contre une caisse la pousse hors du chemin ; si elle ne peut pas bouger, le robot ne tourne pas.
6. **E** (question 30) : l'appui pousse toujours d'un pas sur l'axe dominant.
7. **Pas d'indice de glissement** (question 29) dans ce lot.
8. **Chargement à la demande** : les caisses et plaques de poids deviennent la famille `blocks` (ADR 0101 DP4, lot OP-1). Le jeu ne la télécharge que pour une visite qui en a (`familiesOf` lit le document en texte, prefabs et kits compris). Une salle sans caisse ni plaque répond par un objet vide (`NO_BLOCKS`). Les constantes lues par le monde et l'inspecteur passent dans `push-limits.ts`.

## Conséquences

- **Taille** : jeu 411,1 → **409,3 ko gz** (la famille sort du départ, la rotation comprise) ; plafond 412 → 410.
- **Coût** (`npm run bench:push`, même machine, base `origin/main` mesurée juste avant) : salle de 120 obstacles, poussée 39,9 → 31,6 µs par pas (bruit de mesure : pas de surcoût visible) ; `optique` 38,4 → 38,7 µs. Le calcul de Lynch et le test des boîtes coûtent environ 0,2 µs.
- **Comportement changé** : une caisse poussée en biais ne glisse plus selon la seule normale de la face ; le test « en biais » de `contact-push` décrit désormais la rotation. Les énigmes existantes restent faisables : une poussée droite, centrée ou décalée, ne fait pas tourner une caisse.
- **Limites** :
  - le robot reste une boîte alignée contre tout le reste (murs, objets) ; seule une caisse voit son avant tourné ;
  - ~~l'optique, l'ombre douce de contact et la vue des collisions voient la caisse sans sa rotation~~ : corrigé le 2026-12-10 (question 43, voir « Suite ») ; les projections de photos (`photo-path`, `photo-sight`) testent encore la boîte alignée ;
  - une caisse pivote dans l'équilibre instable d'une poussée exactement par le coin, sans la petite perturbation qui la ferait tourner dans la réalité ;
  - ce qui est posé sur une caisse qui tourne tourne avec elle autour de son centre.

## Suite (2026-12-10, question 43)

- **Rayons lumineux et lignes de vue** : un faisceau, une ligne de vue (caméras, regard du robot, portée) s'arrêtent sur la boîte tournée (`intersectTurnedBox`, `core/segment.ts` : le segment est ramené dans le repère de la boîte). L'élément optique `blocker` porte le lacet ; `opticalScene` le lit par `turn`.
- **Ombre douce** : la tache sous une caisse qui a pivoté tourne avec elle (`ContactShadows.moveMovers`).
- **Vue des collisions** : les arêtes d'une caisse qui a pivoté sont tracées tournées (`boxEdges(…, yaw)`).
- Coût : rien pour une boîte qui n'a pas tourné (même fonction qu'avant) ; jeu inchangé, 409,4 ko gz.
- Tests : `tests/turned-blocks.test.ts`.

## Tests

- `tests/contact-push.test.ts` : en biais (cap 30°), mise à plat à 15° puis suivi du cap, poussée droite décalée sans rotation, caisse tournée au contact d'un mur, rotation sur place contre une caisse libre ou calée, lacet sauvegardé et rejoué à l'identique, chenilles qui patinent sur la glace.
- Prototypes et banc de comparaison : `prototypes/poussee-angle/`.
