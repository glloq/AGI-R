# 0036 — Un moteur de rendu WebGL partagé pour toute la visite

## Contexte

Chaque vue (`View`) créait son canevas, son contexte WebGL 2 et son `WebGLRenderer`, puis les détruisait avec `forceContextLoss()` : à chaque changement de scène ou de station, à chaque « Éditer » ou « Jouer », à chaque salle du Player. L'[audit de chargement](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/32-audit-chargement.md) a mesuré 130 à 290 ms de page figée dans `forceContextLoss()` à chaque changement (rendu logiciel).

## Décision

- `src/rendering/renderer-pool.ts` possède le moteur de rendu de la visite : `acquireRenderer()` rend le moteur libre (son canevas revient sans aucun attribut `data-*` de la scène précédente), ou en crée un. `releaseRenderer()` le reprend. Au plus un moteur attend, inutilisé.
- La vue libère elle-même ses géométries, matériaux et textures, comme avant ; elle ne détruit plus le contexte. Un rappel tardif de la vue fermée (texture importée arrivée après coup) n'écrit plus sur le canevas, qui appartient déjà à la vue suivante.
- Le nom du GPU et la taille maximale des textures sont lus une fois, à la création du contexte : relus à chaque vue, ils attendaient que le GPU ait fini de libérer la scène précédente (~300 ms mesurés).
- Le Player construit la salle suivante avant de libérer la courante (pour garder la courante si la suivante est invalide) : la salle suivante reçoit alors un moteur à elle, et le moteur en surplus est détruit à sa libération, comme avant.
- `pagehide` (départ de la page, cache avant/arrière) libère le moteur en attente : l'essai du Studio garde son comportement.
- Le diagnostic `data-gpu-memory` (géométries, textures vivantes dans le contexte) est vérifié par le test d'endurance : 50 changements de salle sans croissance.

Les programmes de shaders ne sont pas conservés d'une scène à l'autre : leur clé dépend du nombre et du type de lumières de la salle, donc deux salles en partagent rarement, et les retenir demanderait d'utiliser des internes privés de Three.js.

## Conséquences

Le changement de scène ne détruit plus de contexte. La suppression des ressources de la scène fermée reste un travail du GPU, effectué avant la compilation des programmes de la suivante ; en rendu logiciel, le gain de bout en bout mesuré est de 12 à 17 % (médiane clic → prêt 669–711 ms → 585–591 ms). Remplace la phrase de l'[ADR 0002](0002-demarrage-progressif.md) « le changement de scène libère le rendu courant avant d'ouvrir le suivant » : la vue est libérée, le contexte est gardé.
