# Player, Studio, Lab et Benchmark

## Player
Caméra 3e personne orbitale avec collision ; robot cinématique, chenilles animées, tête orientable, lampe. Modes exclusifs exploration, jumelles (FOV variable sur même caméra, pas de double rendu), inspection objet (pivot local), interaction terminal, inventaire/pause. ZQSD/WASD reconfigurables, souris, E interaction, clic droit jumelles, molette zoom/réglage, F lampe, Tab/I inventaire, Échap retour. Gérer focus, pointer lock optionnel, perte focus et accessibilité clavier. Aucune action de déplacement lors de saisie terminal. HUD discret, indication interaction sans dévoiler secrets. Terminal IA en CanvasTexture ou écran 3D + overlay HTML pour saisie, dialogues animés simples, indices progressifs, validateur configurable.

## Studio (pas un second moteur)
Vue 3D + arbre scène + inspector composants généré depuis registre/schémas, bibliothèque prefabs, gizmos translate/rotate/scale, snap, duplication et suppression avec contrôle références. Construction simple murs/sols/portes, éclairage, textures, colliders/pivots/anchors visibles en debug, import/export GLB/sidecar, undo/redo par commandes transactionnelles. Graphe signaux/règles, ports typés, diagnostic cycles, éditeur dialogues/indices, carte dépendances salles, validation budgets et contenu. Bouton Jouer ici exécute copie isolée du projet avec même runtime ; retour édition sans modification involontaire. Export/import projet versionné ZIP ou manifest+assets (sécurité des chemins), stockage local, pas de publication serveur requise.

## Lab
Scènes isolées par mécanique (rotatable, translation, socket, porte, beam/mirror, shadow, moiré, surfaces interactives). Paramètres modifiables, reset, trace événements, tests reproductibles. Toute nouvelle primitive doit avoir exemple de configuration et test. Aucune dépendance des apps vers fixtures du Lab.

## Benchmark
Voir 03-performance.md : scénarios B01–B06, moniteur FPS réellement rendues, intervalle p50/p95/p99, CPU/GPU si disponible, draw calls cumulées, triangles, textures/geometry counts, estimated bytes, room load time, compteur ticks perdus, export JSON/CSV. Interface légère, mise à jour 2 Hz, déchargée hors debug. Jamais de faux chiffres pour remplir le tableau.

## Pages
Vite base /AGI-R/ en production Pages ; dev base adaptée. Navigation hash (#/play, #/studio, #/lab, #/benchmark), URLs assets dérivées du base path, lazy imports, test accès direct/reload et build statique. GitHub Actions CI (npm ci, lint, typecheck, tests, build, e2e), workflow Pages séparé déclenché sur main après tests, permissions minimales contents:read/pages:write/id-token:write au seul job de déploiement. Activation Pages côté dépôt requise ; ne pas prétendre site disponible sans vérification. Aucune clé dans bundle.
