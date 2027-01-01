# 224 · Obstacles qui tournent avec leur objet

Demande de greg du 2026-12-28 (point 1 de sa liste) : quand un objet solide tourne dans « Animer », son obstacle doit tourner avec lui, pour que R-01 soit vraiment bloqué. Décision : [ADR 0296](adr/0296-obstacle-tourne-boite-exacte-et-cellules.md). Suite du 2026-12-30 (point 13 de sa liste) : un solide qui penche emporte R-01, et les caisses sont poussées. Décision : [ADR 0319](adr/0319-solide-qui-penche-porte-et-pousse.md).

## Ce que ça change

| Avant | Maintenant |
|---|---|
| Une barrière levée arrêtait encore R-01, à l'endroit où elle était posée. | Il passe dessous ; baissée, elle l'arrête. |
| Une pale ou un tourniquet passait à travers lui. | Elle s'arrête devant lui et repart quand il s'en va. |
| Un plateau animé tournait sous R-01 sans l'emmener. | Il l'emmène, cap compris. |
| Un pont-levis se dessinait baissé, mais R-01 tombait. | Il roule dessus. |
| Un solide qui penche glissait sous R-01. | Il l'emporte ; R-01 est couché sur la pente et y roule comme sur une rampe. |
| Une caisse arrêtait le solide qui tourne. | Il la pousse hors de son chemin, ou l'emmène si elle est posée dessus. |

Cela vaut pour toute rotation, sur les trois axes et autour du pivot : une piste d'« Animer », un mouvement d'une réaction d'« Orchestrer », et un solide attaché à un support qui tourne. Rien à régler. Les caisses, la vue, les caméras, les lasers et les slimes rencontrent aussi l'obstacle à sa vraie place, et la partie sauvegardée le retrouve au même angle.

### Un solide qui penche

- **Jusqu'à 40°**, R-01 tient dessus, monte et descend comme sur une rampe.
- **De 40 à 55°**, ses chenilles lâchent : il glisse vers le bas.
- **Au-delà**, c'est un mur : on ne monte pas dessus. S'il est encore dessus, le solide l'attend, puis repart.

### Les caisses

- Une caisse dans le chemin est poussée au sol, et pivote si elle est prise par un bord. Le poids ne compte pas : le solide a la force d'une machine.
- Une caisse posée dessus, le milieu au-dessus de lui, le suit avec sa pile. Une caisse réglée avec « Gravité » et « Glissement sur les pentes » descend la pente.
- Le solide s'arrête encore quand la caisse ne peut pas partir : contre un mur, contre R-01, tenue par lui, ou prise dessous par un solide qui descend. Il repart dès que la place est libre.

## Dans le Lab

- **Animer › Diagnostic** ne prévient plus que « son obstacle reste où le niveau le pose », sauf pour les objets de la section « Ce qui garde sa boîte ». La propriété « Rotation » d'un solide simple porte le badge « simulé ».
- **Construire, bouton « Collisions »** : un solide qui tourne compte pour ses vraies boîtes, montrées là où il est posé. Cette vue ne s'affiche pas pendant un test, comme avant.
- **Une roue, un engrenage** : sa boîte est carrée autour de l'axe, elle reste la même à tous les angles et ne coûte rien. Si R-01 doit passer entre des bras, les dessiner avec **Physique et collisions › « Dessiner les boîtes »** ([docs/208](208-dessiner-les-boites-de-collision.md)) : chaque boîte tourne.

## Ce qui garde sa boîte

- Les objets à mécanisme (porte, tapis, caisse, lampe…), ceux que R-01 prend, les rampes, les escaliers.
- Les robots mobiles et les plateformes sur trajet : leur empreinte est carrée, et leur trajet décide de leur place ([docs/133](133-robots-mobiles.md)).
- L'échelle : un objet qui grandit à l'image garde son obstacle, « Diagnostic » le dit.

## Code

- `src/content/animation/turning.ts` : quels solides tournent. Le moteur et le Lab lisent la même réponse.
- `src/runtime/animation/turning.ts` : la boîte exacte (`Box`) et les cellules droites qui la couvrent. Chargé avec la famille des animations seulement.
- `src/runtime/animation/engine.ts` : la rotation de ces solides est simulée à chaque tick, comme « Déplacement » (`SolidTurn`).
- `src/runtime/world.ts` (`turnTo`, `meetsTurned`), `push-blocks.ts`, `gripper.ts` : les essais contre R-01 et les caisses.
- `Box.lean`, `top`, `normal` : la face du dessus d'un solide penché, lue par `terrain.ts` comme un sol lisse. `Turning.riders` et `sweep` : les caisses emmenées, puis les caisses poussées ; tout est remis si l'une ne peut pas partir.
- `World.deckNormal` : l'image de R-01 se couche sur la face, avec le même dessin que la plateforme à vérins ([docs/195](195-plateforme-a-verins.md)). Ce dessin n'est chargé que si une piste « Rotation » existe dans le niveau.

Coût mesuré sur la machine de test (pas sur le PC de greg) : environ 12 µs par tick et par solide **pendant qu'il tourne**, rien à l'arrêt ; un tick dure 33 000 µs.

Poids : +0,6 ko au démarrage du jeu, et 2 à 3 ko de plus seulement dans un niveau qui a des animations.

## Dans Complexe

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Le local perché du grand hall (les marches à l'est) : une barrière qui se lève à chaque tour, une pale qui balaie le sol et la caisse qu'elle pousse. À l'étage de ZIA, près du mur est, une dalle se lève de 25° avec R-01 dessus et le repose.

## Limites

- Une caisse reste droite sur un solide penché : elle ne penche pas avec lui.
- Un solide qui descend sur R-01 ou sur une caisse s'arrête dessus, il n'écrase ni n'éjecte rien.
- Un solide qui se déplace sans jamais tourner s'arrête encore devant une caisse.
