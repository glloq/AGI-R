# Chargement adaptatif et démarrage du R-01

**Statut de la proposition.** Le démarrage, la file du modèle du R-01, la régulation de ses admissions et les exports B07 sont implémentés. L’[ADR de démarrage progressif](adr/0002-demarrage-progressif.md) décrit le comportement livré et ses limites. La qualification B07 reste à faire.

Références : [architecture](02-architecture.md), [contrat performance](03-performance.md), [outils](07-tools.md), [roadmap](08-roadmap.md), [état actuel](STATUS.md), [instructions agents](../AGENTS.md).

## 1. Objectifs et invariants

AGI-R doit démarrer sur des PC anciens (GPU intégré, 4–8 Go RAM visés) sans monopoliser la machine. Adapter séparément la vitesse de chargement et la qualité graphique. Le chargement économique peut durer plus longtemps si cela réduit les pics de travail et garde l'interface réactive. Ne pas imposer de délai artificiel si aucun travail lourd n'est en cours.

- 20 FPS cible normale, 30 FPS plafond pour tous les rendus 3D visibles ; simulation indépendante (horloge existante), aucune nouvelle boucle de rendu.
- WebGL 2, Three.js direct, TypeScript strict, Vite, hébergement statique GitHub Pages ; aucun backend, aucune dépendance lourde ni WebGPU obligatoire.
- Une seule salle active. Préchargement éventuel de données de la suivante, jamais une seconde simulation active.
- Aucun changement de profil ne modifie l'état, les règles, collisions, positions, temporisations, signaux ni l'accessibilité des indices. Préserver notamment photos, zoom, projection, moiré, cryptographie visuelle, filtres, ombres fonctionnelles, miroirs, codes et visibilité des objets interactifs.
- Démarrage rapide de l'interface HTML, même si le runtime ou WebGL échoue. Ne pas lancer la simulation avant validation et activation atomique de la salle.
- Ne pas prétendre mesurer le CPU/RAM/VRAM global du PC : le navigateur fournit surtout des indices et mesures locales. Aucun profilage distant ou envoi automatique de télémétrie.

## 2. État de départ et périmètre

Le README et STATUS.md décrivent déjà quatre entrées (Player, Studio, Lab, Benchmark), cadence plafonnée, une salle active, sauvegarde IndexedDB et un pipeline GLB/JSON, avec Studio 2D et essai dans un document séparé. Les diagnostics existent, mais le gestionnaire d'assets, les budgets contrôlés et la qualification matérielle restent partiels. Réutiliser et compléter les services réels plutôt que créer un deuxième runtime. Inspecter les fichiers TypeScript et les contrats avant implémentation ; les noms ci-dessous sont indicatifs, pas des chemins existants vérifiés.

## 3. Parcours de démarrage

1. Afficher une coquille HTML/CSS/SVG autonome, sans Three.js, dans le premier document. La rendre avant les imports dynamiques du jeu.
2. Lire les préférences locales, détecter les capacités WebGL2 et récupérer le profil précédent s'il est valide. En cas d'incompatibilité afficher immédiatement diagnostic et solution (pas d'écran noir).
3. Calibrer brièvement la capacité effective si nécessaire, avec option de démarrer en mode économique sans benchmark. Utiliser le contexte de rendu du runtime si possible, ne jamais conserver deux contextes simultanément pour le test.
4. Charger les modules nécessaires à la route, le JSON de campagne/salle, les définitions de mécanismes, puis planifier uniquement les variantes d'assets utiles. Valider schémas et dépendances.
5. Télécharger, décoder, instancier et préparer le GPU par étapes régulées ; initialiser robot, collisions, état logique, inventaire, sauvegarde et indices indispensables. Préparer les shaders requis.
6. Vérifier les ressources critiques et les points d'entrée, effectuer le premier rendu exploitable, activer le contrôle joueur. L'interface disparaît uniquement après succès réel.
7. Charger les ressources décoratives facultatives si les budgets le permettent ; précharger les données d'une salle voisine uniquement si utile et annulable.

Même pipeline pour Player, Lab et Jouer ici ; le Studio 2D ne doit pas importer le renderer simplement pour profiler le PC. Écran court de transition entre salles, cohérent avec le boot initial ; pas de durée minimale imposée.

## 4. Détection et calibration

| Signal | Usage / repli |
|---|---|
| navigator.hardwareConcurrency | Indice de parallélisme logique, peut être réduit/masqué ; repli conservateur |
| navigator.deviceMemory | RAM approximative quand disponible (pas RAM libre) ; inconnu sinon, notamment Firefox |
| WebGL2 et limites/extensions | MAX_TEXTURE_SIZE, unités textures, précision, compression, extensions timer ; pas un score de vitesse |
| WEBGL_debug_renderer_info | Indice facultatif de GPU logiciel/intégré, jamais obligatoire ni utilisé seul ; ne pas enregistrer identifiant brut |
| viewport et DPR | Résolution interne, DPR max 1, plafond 1080p selon contrat |
| navigator.connection / saveData | Préférence de sobriété et indication réseau si disponible ; repli sur temps de transferts observés |
| performance.now, rAF, latence des tâches | Réactivité du thread principal, intervalle d'affichage, temps des unités de travail |
| PerformanceObserver longtask | Signal optionnel de tâches longues ; fallback par dérive d'une échéance et mesure des tâches |
| EXT_disjoint_timer_query_webgl2 | Temps GPU asynchrone facultatif ; ignorer résultats disjoint, jamais de gl.finish() de mesure en boucle |

Calibration proposée : 1–3 s au maximum, petits échantillons CPU, rendu non visible/représentatif (géométrie, matériau, ombre si nécessaire), décodage d'un petit asset réel, collecte du p50/p95. Inclure échauffement et exclure onglet caché. Ne pas déduire la puissance du seul FPS rAF (vsync). Ne pas faire de stress test ; arrêt immédiat en cas de latence excessive, incompatibilité ou changement de visibilité. Respecter le plafond des rendus visibles. Préférer réutiliser les scénarios Benchmark existants et les mesures du premier chargement plutôt que télécharger un banc de test lourd.

Profil local versionné par version du moteur, paramètres, classe de résolution, durée de validité proposée 7 jours ; ne pas conserver d'empreinte matérielle. Invalider après changement notable de résolution/version, échec WebGL ou dérive durable. En cas d'accès stockage refusé, fonctionner en mémoire. Signaux absents = inconnu, non une erreur. Démarrer conservateur et accélérer si mesures favorables.

## 5. Deux axes indépendants

Le profil de chargement décide de la concurrence et des budgets temporels. Le profil graphique décide des ressources et du rendu. Un PC puissant surchargé peut garder une qualité élevée mais charger lentement ; un profil graphique économique n'interdit pas un téléchargement rapide.

| Budget initial (proposé) | Économique | Normal | Rapide |
|---|---:|---:|---:|
| Transferts en vol | 1 | 3 | 6 |
| Décodages en vol | 1 | 2 | 4 |
| Workers max | 1 | 2 | 4 |
| Tranche main thread au boot | 2 ms | 5 ms | 10 ms |
| Tranche main thread en jeu | 1 ms | 2 ms | 4 ms |
| Uploads GPU lourds admis par tranche | 1 | 1 | 2 |
| Préchargement voisin | Non | Si marge | Si marge |
| Décodage décoratif | Différé | Opportuniste | Opportuniste |

Plafonner les workers selon hardwareConcurrency, ne pas créer de pool si tâche simple ; ne pas compter les transferts réseau comme du CPU. Les tranches sont des objectifs coopératifs, non des limites préemptives. Les APIs de décodage/compilation peuvent être indivisibles, d'où nécessité de petits assets et mesures. Limites d'octets compressés en attente proposées 8/16/32 Mio et mémoire transitoire estimée 32/64/128 Mio ; autoriser explicitement un asset critique plus gros seul, avec avertissement et sans dépasser une limite d'import validée. Budgets à calibrer ; pas de garantie de RAM libre.

Profils graphiques : reprendre Eco/Normal/Qualité de 03-performance.md (20/20/30 FPS, échelle interne Eco 50–75 %, textures ordinaires 512/1024/2048, ombres 512/1024/2048, triangles et draw calls contractuels indicatifs). Maintenir DPR <=1 et interface native. Adaptation de résolution facultative, activée par défaut (ADR 0135), désactivée pour qualification de référence. Prioriser réduction de résolution puis effets purement décoratifs, sans changer les indices fonctionnels ; tenir compte du zoom/jumelles dans LOD.

## 6. Ordonnanceur de chargement

Étendre AssetManager/RoomManager (contrats d'architecture) avec une file d'attente orientée dépendances. Chaque job comporte id stable, type (fetch/decode/instantiate/upload/compile/validate), priorités, dépendances, état, estimation d'octets/travail, caractère critique, token de transition, AbortSignal, résultat et nettoyage. Les unités main thread coûteuses doivent être fractionnées et restituer le contrôle entre tranches ; les Web Workers n'ont pas accès à la scène Three.js du thread principal, transférer ArrayBuffer si ownership explicite. Pas de Promise.all non borné, pas de boucle de polling agressive.

Priorités :
- P0 : shell, compatibilité, données de jeu, sauvegarde, validation.
- P1 : salle active, robot, collisions, interactions, indices et rendu minimal fonctionnel.
- P2 : décor et améliorations graphiques non bloquantes.
- P3 : préchargement facultatif de la salle suivante, suspendu en cas de charge.

Les jobs P0/P1 nécessaires passent avant les jobs décoratifs ; une dépendance critique hérite de la priorité. Rechercher déduplication par id + version + variante ; éviter starvation des tâches indispensables et cycles. Libérer des slots au succès, échec et annulation. Appliquer backpressure entre fetch et decode : ne pas accumuler les blobs en RAM si le décodage ne suit pas. Mesurer tailles décodées et non simplement Content-Length. Supporter absence de taille réseau connue et cache. Ne pas limiter arbitrairement le débit réseau si le CPU ne souffre pas ; limiter la concurrence et les octets en attente. Token bucket réseau optionnel pour saveData/mode éco, uniquement si justifié par mesure.

Ordonnancement : scheduler.yield() si disponible ; fallback setTimeout(0) ou MessageChannel avec une vraie restitution au navigateur ; requestIdleCallback pour travail facultatif avec timeout borné, jamais dépendance unique du chemin critique. Pas de microtasks récursives qui bloquent le rendu. En jeu, n'admettre du travail que dans la marge après simulation et rendu, en tenant compte du coût récent des jobs. Respecter la cadence existante. En boot, animer le DOM indépendamment du renderer ; CSS simple et fréquence basse.

### Boucle de régulation (valeurs initiales, à mesurer)

Fenêtre glissante d'environ 2 s, évaluation toutes les 500 ms ; ignorer onglet masqué, phase de démarrage exceptionnelle et changement de visibilité. Mesurer délai d'event loop, tâches longues imputables au chargement, p95 durée des jobs, intervalle des frames effectivement soumises en jeu, taille des files et mémoire estimée.

- Diminution rapide : p95 retard event loop > 50 ms, tâche de chargement > 50 ms répétée ou marge de frame insuffisante sur deux fenêtres ; suspendre P3/P2 d'abord, diminuer concurrence d'un cran puis budget de tranche. Si blocage > 200 ms réduire immédiatement et laisser une pause de récupération.
- Augmentation lente : trois fenêtres stables consécutives, retard p95 < 20 ms et marge suffisante ; augmenter un seul paramètre, puis attendre environ 3 s avant autre hausse. Hystérésis, plafonds utilisateur, cooldown et plancher 1 tâche critique (pas de deadlock).
- Mémoire estimée excessive : suspendre les admissions, relâcher buffers intermédiaires/cache non retenu et réduire le prefetch. Ne pas évincer un asset référencé ou critique.
- En onglet caché : suspendre travaux GPU, simulation et tâches optionnelles, ne pas lancer de nouveaux décodages ; laisser finir/annuler les transferts selon coût et reprise. Réinitialiser mesures au retour. Les timers/rAF peuvent être throttlés ; pas de rattrapage.
- En cas de context lost : annuler uploads/préparation, préserver état logique, afficher diagnostic ; reprise contrôlée via context restored, ou rechargement avec sauvegarde. Ne jamais créer de boucle de réessais infinie.

Le mode Automatique régule dans les bornes. Économique utilise des plafonds plus bas et coupe P3. Rapide permet une montée plus haute mais garde backpressure, sécurité et protection des blocages. Une option utilisateur ne désactive jamais les garanties de logique et de mémoire.

## 7. Pipeline assets et mémoire

Manifeste versionné généré/validé lors du build ou export Studio, compatible base Vite /AGI-R/. Pour chaque asset : id logique, type, dépendances, variantes (LOD, taille texture, compression), taille compressée si connue, estimation décodée/GPU, criticality, fallback, hash/version, URL relative autorisée. Réutiliser schémas existants et fournir migration/default pour anciens JSON/GLB. Ne pas télécharger toutes les variantes pour en choisir une après coup. Les GLB monolithiques importés sans variantes restent compatibles ; ne pas prétendre streamer un mesh indivisible. Proposer découpage hors ligne via Blender/export Studio, sans dégrader les surfaces à indices.

Étapes : sélection variante → fetch borné/annulable → decode → objets Three → préparation GPU → validation → publication du handle. KTX2/Meshopt seulement si déjà disponibles ou après mesure justifiant l'ajout ; limiter les pools de décodeurs. Utiliser compileAsync sur scène préparée si disponible ; ne pas bloquer sur compilation en boucle et mesurer les premiers uploads/compilations réels (compileAsync seul ne garantit pas toutes les textures prêtes). Fractionner les gros GLB/texture sur le pipeline de contenu plutôt que promettre une préemption impossible.

Gestion d'ownership : handles retain/release, cache LRU des ressources non retenues, référence robot et ressources communes maintenues, dispose géométries/matériaux/textures/render targets non partagés, fermeture ImageBitmap et libération URL blob si propriétaire. Ne jamais détruire une texture partagée tant qu'un handle existe. Estimer octets de buffers/texture/mipmaps/render targets (compression et duplication selon format) ; compteurs renderer.info ne sont pas VRAM. Pas de dépendance à une API mémoire non portable.

Cache HTTP normal + IndexedDB existante pour données locales ; éventuel Cache Storage borné, versionné et facultatif après mesure. Gérer quota, corruption, version et éviction ; pas de service worker imposé, ni cache sans limite. Ne jamais supprimer la sauvegarde pour récupérer de la place dans un cache d'assets.

Transition : sauvegarder état de salle actuelle, préparer dépendances de destination avec token, vérifier readiness, basculer atomiquement, désactiver/disposer précédente. Si le budget ne permet pas les deux ensembles, réduire d'abord le décor puis procéder avec écran opaque et possibilité de reconstruction de la salle source en cas d'échec. En cas d'annulation, erreur ou navigation répétée, ignorer résultats obsolètes, libérer allocations et restaurer état logique/route ; jamais deux salles jouables. Précharger seulement ressources partageables ou données compressées bornées, non les indices révélés visuellement.

## 8. Écran de chargement — démarrage embarqué R-01

### Identité visuelle validée — V5

La référence visuelle approuvée est [la démonstration autonome V5](../public/demos/agi-r-loading-v5.html). Elle remplace la première maquette graphite/ambre. Le modal affiche un écran cathodique vert, le logo vectoriel AGI-R et les messages réels du démarrage R-01.

| Temps depuis l'ouverture | Animation |
|---|---|
| 0–650 ms | Étoile sur l'orbite elliptique inclinée ; tracé synchronisé sur la même géométrie SVG, dissipé dès 104 ms et invisible à 533 ms ; deux arcs effilés conservés. |
| 660–1020 ms | Chute d'AGI, léger écrasement et rebond court. |
| 1020–1500 ms | Remontée du R et collision sèche, déformation limitée à environ 5 %. |
| Après 1500 ms | Logo stabilisé ; scintillement discret si le chargement continue. |

Implémentation : SVG et CSS intégrés dans `index.html` (peints avant tout import), animation pilotée par `src/loading/boot-screen.ts`, chargé par `main.ts` : la trajectoire de l'étoile, le masque de révélation et le démarrage des animations CSS des lettres partent dans la même frame. Aucun rendu WebGL, aucune police ou image externe, aucune dépendance supplémentaire. Le `#boot` existant et ses événements `agi-boot` sont conservés, avec le choix du mode de chargement, les messages d'erreur et Réessayer. À la disponibilité réelle du moteur, l'écran disparaît sans attendre la fin de l'animation et les animations sont arrêtées. L'écran est peint avant chaque bloc de travail lourd (une image avant le premier rendu, `nextPaint()` avant de libérer une scène) et disparaît au rappel d'image qui suit le premier rendu ; le préchauffage des shaders se fait ensuite en tâche de fond, un matériau par image ([ADR 0035](adr/0035-ecran-de-chargement-peint-et-prechauffage-progressif.md)). Le mode `prefers-reduced-motion` affiche directement le logo final.

**Depuis le 2026-12-22 (docs/154, ADR 0226)** : le Studio et le Lab n'ont plus ni Neural Boot, ni écran V5, ni carte compacte, mais une seule petite fenêtre (`src/loading/lab-loader.ts`). Ce qui suit ne vaut plus que pour le jeu.

**Deux présentations** (décision du 2026-12-01) : plein écran animé uniquement au **premier démarrage du document** ; après la première disponibilité du moteur, chaque chargement suivant (scène du Lab, essai du Studio, salle du Player, perte de contexte) utilise une **carte compacte** (`#boot.boot--compact`) au-dessus de la vue assombrie, avec le logo fixe réduit. Le fond `#070e09` est limité à l'écran de démarrage : le fond des pages n'est pas modifié.

La démonstration autonome conserve sa progression simulée et ses boutons de rejeu pour la validation esthétique uniquement. Le jeu ne simule aucun pourcentage : il conserve ses états réels et pourra afficher une jauge déterminée lorsque les mesures de progression sont disponibles.

### Transmissions internes — humour et lore

Le modal affiche une transmission fictive distincte du statut technique réel, sous le logo et les messages du moteur. Le catalogue français comprend les 15 textes humoristiques et les 10 textes de lore approuvés par le concepteur ; ni conseils de jeu ni dialogues ajoutés à ce lot.

- Plein écran : premier message immédiat ; carte compacte : premier message seulement si le chargement dure plus de 1,5 s (jamais d'attente ajoutée). Puis changement toutes les 6 secondes, fondu d'entrée de 150 ms (désactivé avec `prefers-reduced-motion`).
- Mélange sans remise des 25 textes, nouveau mélange après épuisement, sans répétition immédiate entre deux cycles. Catalogue versionné `src/content/boot-transmissions.json` (identifiants stables, `schemaVersion: 1`), inclus dans le chunk initial sans requête réseau ; schéma `src/loading/transmission-schema.ts` vérifié par les tests unitaires, hors du chunk initial.
- Arrêt du minuteur si le moteur est prêt, si une erreur est affichée ou si l'onglet est masqué ; reprise lors d'un chargement visible. L'erreur technique reste prioritaire.
- Aucune attente supplémentaire pour lire les textes, aucune modification de l'animation V5, aucune influence sur la progression réelle. Les transmissions ne constituent ni un diagnostic ni une preuve d'état du moteur.

### Extension proposée — transmissions comme support d'énigmes (TR-01, non implémenté)

**Objectif :** permettre au concepteur d'utiliser des messages du chargement comme fragments d'une énigme méta, sans rendre le hasard ni la durée du démarrage nécessaires à sa résolution. Les 25 messages d'ambiance et l'animation V5 approuvée ne changent pas par défaut. Les transmissions scénarisées sont distinctes des diagnostics réels et désactivées en l'absence de configuration de contenu.

#### Cas d'usage

| Mécanique | Exemple |
|---|---|
| Transmission corrompue | Lettres majuscules anormales dans plusieurs phrases ; extraction d'un mot. |
| Archives fragmentées | Identifiants d'archive, fragments affichés dans le désordre, reconstitution dans un terminal. |
| Valeurs cachées | Chiffres ou mots inhabituels à associer à des objets de la salle. |
| Protocole oublié | Phrases à interpréter comme une séquence d'actions sur des mécanismes existants. |
| Indice méta | « La réponse était devant toi avant même que tu puisses agir. » Le terminal invite à examiner les transmissions de démarrage. |

Ces exemples illustrent des possibilités, pas des énigmes imposées à la campagne. Les anomalies doivent rester visibles et compréhensibles en texte, y compris sans couleur ni animation.

#### Modèle de contenu proposé

Catalogue versionné, déclaré dans les données de campagne ou d'un niveau autonome, référencé par identifiants stables. Schémas Zod stricts et migrations explicites ; ne pas supposer que ces champs existent actuellement. Exemple indicatif :

```json
{
  "schemaVersion": 1,
  "transmissions": [
    {
      "id": "forgotten_protocol_03",
      "category": "secret",
      "text": "Certains souVenirs ne nous appartiennent pas.",
      "puzzleId": "forgotten_protocol",
      "fragmentIndex": 3,
      "unlockCondition": {
        "type": "terminal-read",
        "roomId": "archive",
        "entityId": "terminal_07"
      },
      "required": true,
      "channels": ["boot", "archive"]
    }
  ]
}
```

- Catégories ambiance (humour, lore) et secret ; texte et éventuelle référence visible d'archive configurables. Pas de HTML arbitraire, de JavaScript ou d'expressions évaluées.
- Groupes par `puzzleId`, ordre logique optionnel par `fragmentIndex` indépendant de l'ordre d'affichage ; détecter les doublons, références inconnues et indices indispensables sans accès garanti.
- Conditions déclaratives bornées : progression de campagne, lecture explicite d'un terminal, objet acquis ou état logique sauvegardé. Réutiliser les mécanismes et identifiants existants ; les conditions ne dépendent jamais du temps CPU, du réseau, du FPS ou de la fréquence des rechargements.
- Séparer l'éligibilité, l'apparition visuelle et la consultation volontaire. Un message affiché dans le modal ne prouve pas qu'il a été lu.
- Les messages d'ambiance actuels restent disponibles immédiatement dans le shell initial. Les fragments conditionnels sont chargés depuis les données déjà disponibles ou un petit instantané local validé de la campagne ; aucun import du renderer, aucune nouvelle requête bloquante ni lecture obligatoire d'IndexedDB avant l'affichage du shell. Si l'instantané est absent, périmé ou corrompu, afficher l'ambiance et reconstruire les droits à partir de la sauvegarde autoritative dans le jeu.

#### Distribution, archives et persistance

- Le chargement peut présenter un fragment éligible en priorité, puis reprendre la rotation sans remise de l'ambiance. Aucun temps minimal ajouté ; ne jamais retenir le joueur pour lui faire lire un indice. Le choix du message est cosmétique et ne modifie pas le monde.
- Prévoir un terminal d'archives dans le complexe, utilisant les panneaux d'interaction existants. Il présente **tous les fragments débloqués**, même ceux qui n'ont pas eu le temps d'apparaître au démarrage ; accès reproductible, historique et rejeu des messages en dehors du chargement. Les archives ne révèlent pas les fragments encore verrouillés ni leur solution. Un indice nécessaire doit pouvoir être consulté sans rechargement, sans attendre un tirage aléatoire et sans accès à un outil de développement.
- Conserver par campagne/sauvegarde les identifiants débloqués et consultés, avec version et nettoyage au reset. Réutiliser la persistance existante ; ne jamais écrire la sauvegarde de progression depuis le minuteur de chargement. Récupération des fragments éligibles si la projection locale du shell est indisponible.
- Si une énigme utilise la consultation comme déclencheur, produire une action typée explicite depuis le terminal (ou son équivalent accessible), puis appliquer au runtime au tick prévu ; prévoir un état booléen `read` ou un compteur de fragments distincts selon les ports existants. Action idempotente et compatible snapshot/rejeu. Pas de signal de progression émis par un timer DOM, un fondu, un chargement ou un message simplement aperçu.
- Arrêter la rotation sur fin de chargement, erreur ou onglet masqué ; annuler les callbacks obsolètes lors des transitions. Garder les erreurs techniques prioritaires et les préférences de mouvement réduit. Les secrets distribués dans un jeu statique restent inspectables dans ses données : il s'agit d'une énigme de découverte, pas d'un dispositif anti-triche.

#### Studio et qualification

Ajouter au Studio un panneau « Transmissions » (catalogue, groupes, conditions, association aux terminaux d'archives). Voir [contrat Studio](20-agir-studio.md). Prévisualiser le rendu V5 et les messages séparément du moteur, simuler les états de progression avec un jeu de données de test isolé, afficher les erreurs et détecter les fragments requis devenus inaccessibles. Export/import versionné avec le contenu concerné ; pas d'édition de la sauvegarde réelle en mode test.

| Lot proposé | Livrable et critères d'acceptation |
|---|---|
| TR-01a | Catalogue et validation : migration des 25 textes sans changement visuel ; groupes, identifiants stables, références et conditions validés. |
| TR-01b | Déblocage déterministe, terminal d'archives, sauvegarde et rejeu ; une scène test de fragments ordonnés ouvrant une porte par mécanisme existant. |
| TR-01c | Pont léger vers le shell : même énigme résoluble si le chargement est instantané, long, interrompu, en mode économique ou avec mouvement réduit ; erreurs prioritaires et aucun faux pourcentage. |
| TR-01d | Studio : édition, aperçu, simulation, import/export, annulation et validation des dépendances ; documentation créateur et scène reproductible. |

Tests à prévoir : catalogue invalide et références orphelines ; ordre d'apparition aléatoire sans effet sur la solution ; droits persistés et isolés par sauvegarde ; sauvegarde absente/corrompue ; lecture répétée sans double comptage ; rejeu déterministe ; absence de spoiler avant déblocage ; parcours complet sans aucun message secret visible au boot ; vérification navigateur de l'arrêt des timers, du mouvement réduit et du coût du shell sur anciens PC. Lint, typecheck, tests unitaires, build et e2e requis avant de déclarer le lot livré.

### Progression et diagnostic

Les étapes peuvent avancer en parallèle et ne doivent pas afficher un ordre fictif. Les labels sont un mapping des états réels :

| Label | Critère technique |
|---|---|
| Noyau AGI | modules runtime essentiels chargés |
| Diagnostic matériel | WebGL2 et profil initial déterminés ou fallback appliqué |
| Locomotion | robot, contrôleur, physique initialisés |
| Cartographie | JSON, géométrie et collisions essentiels prêts |
| Système optique | textures critiques, zoom, projections/ombres nécessaires et préparation GPU |
| Calibration | mécanismes, interactions, état sauvegardé et dépendances prêts |
| Autorisation | validation + premier rendu utilisable + activation réussie |

Progression : jobs critiques avec poids de coût estimés (octets, décodage, instanciation, compilation et validation), calcul de fraction achevée sur le graphe connu, mises à jour DOM au plus 4 Hz. Prévoir poids pour les étapes découvertes tardivement, monotonicité dans une même tentative et compteur plafonné à 99% avant readiness ; nouvelle tentative explicitement signalée. Transfert de taille inconnue = indicateur indéterminé sur cette étape, pas d'octets inventés. Afficher une barre déterminée seulement quand l'estimation est crédible ; distinguer téléchargement et préparation. Ne pas afficher de faux 100%, faux ETA ou faux diagnostic. P2/P3 après activation ne bloquent pas 100%. ETA facultatif uniquement si stable.

Messages d'ambiance contextuels (exemples, hors transmissions d'énigmes TR-01, sans indices ni faux diagnostics) : « Initialisation des protocoles de déplacement… », « Acquisition de la carte locale… », « Calibration optique en cours… », « Les systèmes sont opérationnels. Autorisation de déploiement. » En mode limité : « Initialisation séquentielle des systèmes — priorité à la stabilité. » Aucun clignotement rapide ; respecter prefers-reduced-motion, contraste, navigation clavier, aria progressbar et aria-live polite limité aux changements d'étape. Texte et erreurs accessibles sans couleur. Aucun délai pour profiter d'une animation.

Écran transition : « Acquisition du secteur suivant », même jauge, mode compact, possibilité de retour/annulation avant activation. Si long silence, afficher état réel (attente réseau, préparation locale, régulation), puis diagnostic/retry après timeout adapté au type de tâche ; ne pas conclure à un crash sur une seule mesure. Erreur critique : Réessayer / Revenir / Détails / Démarrer en économique lorsque cela a du sens. Échec facultatif : dégrader proprement avec message debug, pas de blocage. Incompatibilité WebGL2 : explication spécifique, lien vers retour Studio ou menu, aucune simulation de chargement.

## 9. Interfaces proposées (à adapter aux contrats existants)

- HardwareProfiler : probe(), calibrate(signal), retourne capacités optionnelles et recommandations, sans renderer persistant supplémentaire.
- LoadingScheduler : enqueue(), cancelScope(), tick(), setLimits(), observe(), queue snapshots ; aucun import de logique de salle.
- AssetManager : sélection de variante, retain/release, prepare(), cancel et dispose existants ou à compléter.
- AdaptiveQualityManager : applique profils et seuils compatibles avec renderer et criticality, sans modifier WorldState.
- RoomManager : prepare/activate/deactivate/dispose avec token et rollback.
- LoadingProgress : agrège graphe de tâches, événements typés (stage/status, doneWeight, totalWeight?, diagnostic, error, ready), reset par tentative.
- LoadingScreen : présentation DOM/SVG pure, abonnement libérable, aucun import Three.js.
- Metrics : horloge injectable et mesures/export locaux réutilisant Benchmark.

State machine : idle → probing → planning → loading → verifying → ready → active ; branches cancelled/failed, context-lost → recovery. Une seule session propriétaire, annulation idempotente, résultat tardif libéré. Erreurs typées par étape et retry borné (réseau transitoire uniquement, pas de JSON invalide). Tester sans WebGL via horloge et jobs injectés.

## 10. Studio, Lab et Benchmark

Studio : panneau « Performance / Chargement » avec profils graphiques et chargement séparés, budget assets, taille compressée et décodée estimée, nombre de variantes, coût critique/décor, textures hors limites, dépendances et avertissements. Marquage gameplay-critical des assets, LOD verrouillé et fallback explicite ; classification conservatrice si inconnue. Refuser export jouable ou signaler erreur bloquante si une variante supprime un indice nécessaire. Conserver metadata côté JSON, pas de code arbitraire. Prévisualisation Eco/Normal/Qualité dans Jouer ici avec même runtime et surcharge de profil de test ; simulation de faible parallélisme/latence par injection uniquement en debug. Retour Studio préserve travail JSON/GLB. Pas de duplication des modules.

Lab : fixture de chargement avec tâches de tailles différentes, échecs simulés, annulation, transition, GLB monolithique et variantes ; scène existante avec optique critique pour test visuel. Permettre de voir la file et budgets sans exposer le détail au joueur normal.

Benchmark : ajouter B07 « chargement adaptatif » en plus de B01–B06, sans remplacer le contrat. Mesurer temps shell visible, temps premier rendu jouable, durées par étape, p50/p95/p99 du retard main thread, nombre/durée de longues tâches, maximum simultanéité, octets réseau/cache/décodés, estimation mémoire crête, allocations, annulations, erreurs, profil et changements. CPU/GPU si disponibles, N/A sinon. Comparer rapide/auto/éco avec même scène, cache froid/chaud, réseau lent simulé, CPU throttling et machine réelle ; consigner version et contexte. Pas de télémétrie automatique.

## 11. Plan d'implémentation incrémental

A. Shell HTML léger et progression événementielle, état erreur/incompatibilité, import dynamique par route, transition minimale et tests. Intégrer au runtime actuel sans refonte de rendu.
B. Ordonnanceur coopératif, file prioritaire, limites, annulation/backpressure, instrumentation, intégration des jobs réels et mode économique.
C. Détection/calibration, cache profil, régulateur automatique, modes utilisateur et diagnostic Benchmark.
D. AssetManager, manifestes/variantes, mémoire et ownership, préparation GPU, RoomManager et rollback ; garder compatibilité GLB/JSON actuels.
E. Studio (budgets, classification, profil test), Lab, tests de non-régression des indices et des mécanismes, qualification B07 et endurance.
F. Documenter décisions structurantes en ADR, mettre à jour STATUS avec preuves, limites, résultats et tâches restantes. Chaque lot doit livrer code réellement exécutable ; éviter stubs et refontes parallèles des mêmes contrats. A/B peuvent se faire en tranche verticale, D dépend des contrats existants, ne pas dupliquer.

## 12. Critères d'acceptation

Tests unitaires : priorité et dépendances, limite de concurrence, limite en octets, découpage/yield, hystérésis, changement mode, fallback APIs absentes, poids progression et readiness, annulation/retry, ressources partagées, erreurs, cache, cycle invalidé. Horloge simulée pour mesures et régulation. Aucun job critique affamé, aucune promesse non traitée.

Intégration/e2e : accès direct/reload Player/Lab/Studio/Benchmark sous /AGI-R/ ; shell avant import du runtime ; progression et erreur visibles ; mode eco et auto fonctionnels sans deviceMemory/NetworkInformation ; fetch lent/corrompu/404, offline ou stockage refusé ; contexte perdu/restauré ; changement de salle annulé et retour Studio ; pas d'import des assets de haute qualité quand Eco suffit ; transitions répétées avec restauration inventaire/états. Test d'accessibilité et clavier. Vérifier qu'un GLB importé sans manifeste continue à fonctionner. Tests de preuve d'indices sur tous profils (photo, cryptographie visuelle, ombre, moiré, miroir, filtre, zoom), même résultat logique et lisibilité effective. Ne pas dévoiler de solution dans l'interface de chargement.

Cibles proposées de qualification B07 (non garanties, à ajuster par ADR après mesure) : shell visible sans attendre Three.js, aucun blocage attribuable au chargement >250 ms hors opération indivisible explicitement identifiée, p95 retard main thread <50 ms en mode économique sur machine cible, moins de tâches longues et crête mémoire qu'en mode rapide à contenu équivalent ; temps total potentiellement supérieur accepté. Comparer trois répétitions par mode et état du cache ; vérifier l'absence de régression du contrat 20/30 FPS en jeu. 50 allers-retours, pas de croissance monotone des ressources résidentes après échauffement. Test réel HD 520/8 Go normal et HD 4400/4600/4 Go économique selon 03-performance.md ; CI headless ne qualifie pas les performances matérielles.

Exécuter npm ci, npm run typecheck, npm run lint, npm test, npm run build, npm run test:e2e. Rapporter les résultats exacts, les scénarios non exécutés et distinguer implémenté, testé et qualifié matériel. La présente documentation ne valide aucun de ces critères.

## 13. Points à décider après essais

Les valeurs numériques, l'expiration du profil, la concurrence et les tailles de cache sont des hypothèses initiales, non des valeurs mesurées. Le mode de chargement automatique est proposé par défaut ; choix graphique indépendant. Pas de modification du contrat FPS sans accord utilisateur. Ne pas promettre de contrôle absolu sur la charge du PC ni de délai de chargement universel. Optimiser en priorité les tâches indivisibles et les données, plutôt que ralentir artificiellement une connexion rapide.
