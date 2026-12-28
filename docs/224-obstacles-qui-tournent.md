# 224 · Obstacles qui tournent avec leur objet

Demande de greg du 2026-12-28 (point 1 de sa liste) : quand un objet solide tourne dans « Animer », son obstacle doit tourner avec lui, pour que R-01 soit vraiment bloqué. Décision : [ADR 0296](adr/0296-obstacle-tourne-boite-exacte-et-cellules.md).

## Ce que ça change

| Avant | Maintenant |
|---|---|
| Une barrière levée arrêtait encore R-01, à l'endroit où elle était posée. | Il passe dessous ; baissée, elle l'arrête. |
| Une pale ou un tourniquet passait à travers lui. | Elle s'arrête devant lui et repart quand il s'en va. |
| Un plateau animé tournait sous R-01 sans l'emmener. | Il l'emmène, cap compris. |
| Un pont-levis se dessinait baissé, mais R-01 tombait. | Il roule dessus. |

Cela vaut pour toute rotation, sur les trois axes et autour du pivot : une piste d'« Animer », un mouvement d'une réaction d'« Orchestrer », et un solide attaché à un support qui tourne. Rien à régler. Les caisses, la vue, les caméras, les lasers et les slimes rencontrent aussi l'obstacle à sa vraie place, et la partie sauvegardée le retrouve au même angle.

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

Coût mesuré sur la machine de test (pas sur le PC de greg) : environ 12 µs par tick et par solide **pendant qu'il tourne**, rien à l'arrêt ; un tick dure 33 000 µs.

Poids : +0,6 ko au démarrage du jeu, et 2 à 3 ko de plus seulement dans un niveau qui a des animations.

## Dans Complexe

Le local perché du grand hall (les marches à l'est) : une barrière qui se lève à chaque tour et une pale qui balaie le sol.

## Limites

- Un solide penché de plus de 30° environ ne se monte pas ; en dessous, R-01 le monte par petites marches, sans pencher.
- Un solide qui penche glisse sous R-01 au lieu de l'emporter.
- Une caisse arrête la rotation, elle n'est ni poussée ni emmenée.
