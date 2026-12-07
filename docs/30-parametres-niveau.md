# Paramètres globaux du niveau — contrat Studio / Lab / Player

Statut : IMPLÉMENTÉ en partie le 2026-12-01 (LS-1, LS-2, LS-3 ; voir STATUS et [ADR 0033](adr/0033-capacites-par-niveau-et-disquette.md)) ; LS-4 (diagnostics auteur), LS-6 et LS-7 restent à faire. Non qualifié matériel.
Audit de main : a2bc44fb95433f564815282b668e716a3f0a51fd, 2026-12-01.
Interface : depuis le 2026-12-02, ces réglages sont dans le modal « Réglages niveau » ([docs/33](33-modal-reglages-niveau.md)) ; LS-4 (diagnostics auteur) y est couvert en partie par l'onglet Vérification.
Dépendance : ce socle doit précéder l'intégration de Ghost Protocol ([31-ghost-protocol.md](31-ghost-protocol.md)).
Objectif : un seul document Room, un seul moteur, un panneau de configuration de niveau commun aux éditeurs existants. Ne pas créer de nouvel éditeur ni de deuxième format de salle.

## 1. Audit et décisions

| Existant | Décision |
|---|---|
| src/content/room.ts, ROOM_SCHEMA_VERSION=10, roomDocumentSchema strict | Conserver id, title, spawn, lighting, battery, entities, links, floorPlan ; ajouter seulement les champs réellement nécessaires. |
| room.lighting : ambient 0..4, ambientColor, ground, sun, key (intensité/couleur/azimut/élévation), fill, contact, reflections | Réutiliser sans changer les unités, valeurs par défaut ou semantics. |
| room.battery : capacity, perMetre, perRadian, lampPerSecond, perAction, idlePerSecond | Réutiliser ; absence = comportement illimité existant. |
| floorPlan.ambience : level, shadows | Sert à générer les lumières du plan ; applyFloorPlan réapplique actuellement ambient depuis le plan. Clarifier propriété et synchronisation pour ne pas écraser l'ambiance éditée. |
| apps/lighting-panel.ts : ambienceControls, shadowSummary, mountLightingPanel | Réutiliser composants, previewLighting et commit existants ; le panneau lumière détaillé reste accessible. |
| apps/studio-shell.ts : bouton Éclairage, dialogue Réglages du joueur | Ajouter bouton Niveau distinct en mode édition. Ne pas mélanger profil, chargement, modèle du robot, son et métriques utilisateur avec Room. |
| apps/lab.ts : mountSandboxEditor, mountLightingPanel, plan 2D et fichiers | Monter panneau commun sur le document de l'éditeur existant. |
| apps/sandbox-editor.ts : data-room-settings, commit, undo/redo, needsRebuild | Réutiliser la transaction validée ; ne pas créer un état concurrent. Rebuild actuellement si battery, spawn ou mécanismes light changent. Étendre proprement pour changements de configuration qui l'exigent. |
| apps/studio-editor.ts / studio.ts : plan 2D, JSON, draft IndexedDB | Même contrat et édition partagée lorsque pertinent, sans importer Three.js pour le plan 2D. |
| runtime/world.ts : apply, perform, drive, readPhoto, photoMemory, restore | Autorité sur les actions simulées, règles et état ; certaines méthodes publiques sont appelables directement. Vérifier tous les chemins et pas seulement les touches. |
| apps/session.ts : clavier, souris, HUD, capture différée, projection, carnet | Contrôles de capacités non simulées et feedback ; mêmes gardes pour tous les points d'entrée. |
| rendering/view.ts et robot-photo.ts : PhotoProjection créée systématiquement, canvas/texture/spot ; RobotPhoto partagé entre salles | Optimisation distincte après validation fonctionnelle ; ne pas détruire la mémoire photo de campagne. |
| content/light-budget.ts, rendering/room-lights.ts | Plan de lumières par profil avec emplacement réservé à la lampe R-01, spot à ombre = indice garanti ; pas de désactivation globale aveugle. |
| runtime/journey.ts, apps/play.ts | La campagne porte routes, progression, carnet et photo ; tous les World sont créés au démarrage. Aucun refactor global du chargement des salles dans ce chantier. |

Références : docs/03-performance.md, docs/14-adaptive-loading.md, docs/19-terminal-interactif.md, docs/20-agir-studio.md, docs/25-inspecteur-apparence.md, AGENTS.md. L'audit ne vaut pas exécution des tests.

## 2. UX : un menu Niveau, distinct de Réglages

Dans la barre existante du Studio 3D/Lab, ajouter « Niveau » accessible en édition, même sans sélection. Le panneau ne dépend pas de l'objet sélectionné. Conserver « Réglages » pour les préférences locales du joueur, « Éclairage » pour l'édition détaillée des sources et le plan pour la géométrie. Le panneau Niveau peut accueillir les réglages ambiants existants ou ouvrir leur section dédiée ; pas de deux implémentations du même curseur. L'inspecteur garde les propriétés d'objets et les connexions.
Proposition d'onglets :

1. Général : titre, identifiant stable (lecture seule après création ou renommage explicite avec analyse des références), position d'apparition X/Y/Z avec bouton « utiliser le point du robot » si fiable ; résumé de structure, nombre d'objets/étages, accès au plan. Description auteur/difficulté facultatives en phase ultérieure, pas de nouveau champ sans usage.
2. Ambiance : contrôles existants ambient, couleurs ciel/sol, source principale, fill, contact, reflets ; synthèse des ombres Eco/Normal/Qualité ; lien vers chaque source lumineuse. Pas de réglage FPS/résolution ici.
3. Robot : source de chaque capacité Début / Disquette / Interdite / héritée de la campagne (§ 3 bis ; héritage par défaut = comportement existant) ; batterie avec capacité et consommations existantes. Afficher état effectif et raison du blocage.
4. Règles : visibilité du carnet, politique de redémarrage (à étudier, pas d'interdiction tant que le joueur peut se retrouver bloqué), résumé des sorties et signaux requis, indices existants. Ne pas dupliquer Journey ni SignalGraph ; les sorties et les conditions restent définies par mécanismes et liens. 
5. Ghost Protocol : activation par niveau, message par défaut, état de publication des archives en outil auteur, liste des terminaux configurés et accès à leur inspecteur. Aucune réponse réelle/leurre globale.
6. Validation : incompatibilités, avertissements, ressources prévues, test dans le moteur, lien vers les objets concernés. Données calculées, non stockées.

Afficher seulement les options disponibles. Une fonctionnalité future (laser du robot, vitesse variable, portée paramétrable, particules, audio d'ambiance) ne doit pas être présentée comme déjà opérationnelle. Préférer une interface compacte aux onglets remplis de réglages sans moteur.

## 3. Contrat de données minimal

Conserver le format Room versionné, pas de fichier settings séparé ni de doublon lighting/battery. Ajouter un bloc facultatif settings au document Room :
```json
{
  "settings": {
    "capabilities": {
      "camera": "start",
      "projector": "disk",
      "lamp": "off",
      "jump": "disk"
    },
    "ghostProtocol": {
      "enabled": true,
      "message": "Code d'une ancienne installation."
    }
  }
}
```
Extrait illustratif, pas une salle complète. Les valeurs sont optionnelles ; absence de settings ou d'une clé conserve strictement le comportement existant. ghostProtocol absent = désactivé. Pas de matérialisation systématique des valeurs par défaut dans les JSON anciens, pour limiter les migrations et le poids. TypeScript strict, zod/mini strict ; aucun champ arbitraire, aucune exécution de code depuis les données.
- camera = capture photo, PAS vue subjective ni visée.
- projector = projection de dernière photo ou mémoire, ajustements, lecture photo-reader. Ne désactive pas les émetteurs optiques de la salle.
- lamp = lampe robot, pas lumières de salle ; état effectivement éteint à l'entrée, logique des capteurs cohérente.
- gripper = saisir/poser/rotation de pince ; ne bloque pas E ni les objets transportés par inventaire ; traiter une pince déjà chargée avant interdiction, ne jamais coincer un objet nécessaire.
- zoom = zoom de lentille/jumelles, pas zoom orbital d'éditeur ni navigation caméra normale ; conserver lisibilité des indices.
- jump = saut, pas locomotion, gravité, escaliers, ascenseurs.
- photoMemory = permission locale de consulter/enregistrer/choisir la photo mémorisée (préciser accès vs écriture en MVP ; retenu : interdire mémorisation et sélection du slot mémoire, ne pas effacer l'image). Avec la source `disk` (défaut, comportement actuel), porter la disquette photo reste requis ; `start` l'en dispense (§ 3 bis). Si le slot interdit est sélectionné, choisir une dernière photo autorisée si disponible, sinon aucune. Le fallback actuel RobotPhoto.projected ne doit pas contourner l'interdiction.
- notebook = ouverture/consultation de l'interface locale (traité comme une capacité, mêmes sources que les autres) ; par défaut les notes continuent à être enregistrées et conservées pour éviter de perdre des indices entre salles. Le réglage n'efface rien.
- Ne pas introduire restart=false au MVP : batterie vide implique un moyen de recommencer. Une politique ultérieure doit toujours assurer récupération et sauvegarde. Aucun blocage artificiel du joueur.
- Source de chaque capacité (« dès le début », « par disquette », « interdite ») : voir § 3 bis, qui remplace les booléens de la proposition initiale. Interdiction du niveau prioritaire ; une autorisation locale ne contourne jamais une disquette requise.
- Ghost : room.settings.ghostProtocol.enabled est la seule activation de runtime. Configuration terminal.ghost.answers et message facultatif définie par Ghost Protocol. Message terminal > message niveau > message générique. Si niveau désactivé, codes leurres traités comme incorrect ; les configurations restent éditables et conservées. Refuser toute intersection normalisée réel/leurre. Le choix de publier les archives est un réglage d'export/build, pas un état logique ou une requête runtime. Pas d'archives téléchargées automatiquement.

## 3 bis. Source des capacités : dès le début ou par disquette (décision du 2026-12-01)

Décision du concepteur : **chaque type de capacité** du robot doit pouvoir être disponible dès le début du jeu ou débloqué par une disquette. Capacités concernées : `lamp`, `jump`, `camera`, `projector`, `zoom`, `gripper`, `photoMemory`, `notebook`.

Valeur d'une capacité (même énumération partout) :

| Valeur | Effet |
|---|---|
| `start` | Disponible d'emblée. **Défaut** quand la clé est absente : comportement actuel conservé. |
| `disk` | Indisponible tant que la disquette de capacité correspondante n'a pas été installée. |
| `off` | Interdite dans ce niveau, même si elle a déjà été acquise (l'acquisition n'est pas perdue). |

Deux niveaux de déclaration, résolus par une fonction pure `resolveCapability(cap, room, campaign, acquired)` :

1. **Campagne** — nouveau bloc facultatif `capabilities` dans le manifeste (`src/content/connection-campaign.json`, schéma `manifestSchema` de `runtime/journey.ts`). C'est ici que l'auteur dit « dès le début du jeu » (`start`) ou « à débloquer » (`disk`) pour toute la partie.
2. **Niveau** — `room.settings.capabilities` surcharge la campagne pour cette salle. Hors campagne (Lab, Studio-test, salle autonome), la salle seule fait foi.

Résolution : `valeur = room ?? campagne ?? 'start'` ; `off` → indisponible ; `start` → disponible ; `disk` → disponible si la capacité est dans l'ensemble `acquired`.

**Disquette de capacité.** Le schéma possède déjà `disk.kind: 'capability'` (`content/room.ts`), sans effet à ce jour. Ajouter `disk.grants: <capacité>` (permis seulement pour `kind: 'capability'` ; facultatif, car le Studio permet déjà de créer des disquettes de capacité : sans `grants`, elles restent décoratives comme avant v12, et le diagnostic auteur l'avertit). Acquisition **permanente** quand la disquette est insérée dans une console AGI-R alimentée qui l'accepte (action typée existante `console` / `insert`, donc déterministe et rejouable) ; éjecter ensuite la disquette ne retire pas la capacité. Raisons : ne pas occuper l'inventaire limité, et ne pas bloquer le joueur qui poserait la disquette ailleurs.

**`photoMemory` après la fusion avec les lots optiques O0–O7.** Sur main, la photo gardée est enregistrée sur une disquette photo portée, que le projecteur lit (`RobotProjector`, ADR 0027). `photoMemory` désigne donc l'usage de ces disquettes : sans la capacité (`off`, ou `disk` non installée), le projecteur ne voit aucune disquette photo portée (rien enregistré, aucun emplacement mémoire, rien projeté depuis elles). Avec la capacité, la disquette photo reste le support nécessaire. Défaut : `start`, comme les autres capacités (comportement de main inchangé).

**État et sauvegarde.** L'ensemble `acquired` est un état de partie (contrairement aux réglages, qui sont du contenu) :
- dans le World : champ d'instantané pour l'installation faite dans la salle (rejeu et restauration déterministes) ;
- dans Journey : un seul ensemble partagé par toutes les salles de la visite ; chaque instantané de salle le contient (champ facultatif), si bien que la sauvegarde de campagne n'a pas de champ supplémentaire (absent = vide). Décision d'implémentation, voir [ADR 0033](adr/0033-capacites-par-niveau-et-disquette.md) ;
- recommencer une salle ne retire pas une capacité déjà installée (jamais de blocage) ; nouvelle partie = ensemble vide.

Résolution une fois à l'entrée de salle et à chaque installation, jamais par frame. Le HUD et les raccourcis suivent l'état effectif ; une capacité non encore débloquée affiche un motif court (« Module saut non installé »).

**Modes du robot (2026-12-06, [ADR 0092](adr/0092-modes-du-robot.md)).**
- `settings.robotModes = { allowed, start? }` (v44) : tank compact (tête rentrée, robot à 28 cm, vue robot en tangage seul), tank debout (le robot actuel, par défaut), humanoïde (yeux à 76 cm). Absent : le tank debout seul.
- Deux modes ou plus : un sélecteur d'icônes en haut à gauche, avant la barre des capacités (touche M, clic). Un changement est refusé s'il n'y a pas la place de se redresser.
- Les modèles 3D définitifs des modes restent à faire ; en attendant, le cou télescopique porte la tête à la hauteur du mode.

**HUD des capacités et états dynamiques (2026-12-05, [ADR 0087](adr/0087-hud-des-capacites.md)).**
- Une barre d'icônes en haut à gauche montre seulement les capacités que le niveau propose (« Dès le début », « Par disquette », ou en panne au départ) et que le joueur connaît : disponible, active, coupée (gris), défaillante, verrouillée (cadenas). « Défaut » laisse la capacité utilisable sans l'afficher ; « Désactivée » la retire de la barre. L'infobulle donne le nom, l'état et la touche (révision du 2026-12-06).
- `settings.capabilityStates.<id>` (`hidden`, `faulty`, v40) règle les états de départ.
- L'action de réaction « Capacité du robot » (`do: 'capability'` : faire connaître, cacher, mettre en panne, réparer, couper, rétablir, installer) les change en jeu.
- Une panne ou une coupure est refusée à son point d'autorité, comme `off`, qui reste prioritaire.

**Studio.** Onglet Robot du panneau Niveau : pour chaque capacité, sélecteur Début / Disquette / Interdite / (hérité de la campagne), avec l'état effectif affiché. Inspecteur d'une disquette `capability` : liste « Accorde ». Pas d'éditeur de manifeste de campagne au premier lot : le bloc se règle dans le JSON validé.

**Validation auteur.**
- Erreur : `grants` sur une disquette qui n'est pas de capacité, ou capacité inconnue (refusées par le schéma).
- Avertissement : disquette de capacité sans `grants` (décorative).
- Avertissement (salle autonome) : capacité en `disk` sans disquette qui l'accorde ou sans console qui l'accepte dans la salle.
- Avertissement (campagne) : capacité en `disk` sans disquette qui l'accorde dans aucune salle accessible, ou disquette accessible seulement après une salle qui exige la capacité.

Un module léger content/level-settings.ts (nom proposé) résout une configuration effective immuable à partir de Room et, à terme, contexte campagne. Pas d'import rendering/DOM. Résoudre une fois à la construction du World / session, et réévaluer aux événements explicites (changement de niveau, acquisition d'équipement si nécessaire). Pas de parsing JSON ni construction d'objets à chaque frame. Distinguer réglages d'auteur, capacités effectives, besoins des mécanismes et profil utilisateur.

## 4. Éclairage et ombres : aucune régression d'énigme

L'actuel spot avec shadows=true est un indice garanti (room.ts refuse plusieurs spots à ombre). Il ne faut pas ajouter un simple bouton qui supprime toutes les ombres, car cela peut casser le gameplay. MVP : réutiliser contact, sun, fill et choix par source. Proposer ultérieurement un mode « ombres décoratives automatiques / désactivées » distinct des ombres fonctionnelles. Les ombres de projecteur servent notamment à l'occlusion et ne doivent pas disparaître par une option cosmétique.
Le profil graphique garde son autorité sur le budget, avec préservation des indices. Le plan de lumières peut récupérer le slot lampe robot si celle-ci est interdite, mais seulement après mesure et test du budget ; aucun changement silencieux de l'ordre des indices.
Floor plan : définir room.lighting comme valeur d'exécution de référence ; lors d'une édition d'ambiance, synchroniser la valeur de génération floorPlan.ambience.level si présente (ou ne la réappliquer que lorsque l'utilisateur change explicitement l'ambiance du plan). Le champ shadows du plan concerne les lumières générées, pas toutes les ombres. Préserver les overrides de sources existantes lors d'un rebuild géométrique ; caractériser le comportement actuel et prévoir tests. Ne pas migrer brutalement tous les anciens plans.
Preview « travail / toutes lampes / départ » = outil éditeur uniquement, ne change pas la logique en Player.

## 5. Application des capacités et transitions

Le World refuse les actions simulées interdites à leur point d'autorité, pas uniquement dans le clavier. Auditer apply/perform, interact, toggleGrip/rotation, jump, readPhoto et les appels directs ; conserver guards de batterie, portée, collision et propagation. Les méthodes publiques appelables par les tests ou autres chemins ne doivent pas contourner la règle ; préserver leurs signatures si possible. Rejeu utilisant le même World, résultat déterministe.
Session contrôle les opérations de présentation (capture, zoom, projection, sélection des slots, carnet) : chaque raccourci clavier, bouton HUD, molette, menu contextuel, capturePending différée et tick de read-photo respecte la même permission. Les contrôles sont masqués ou désactivés avec motif concis, pas seulement cachés. Pas de modification de la physique quand l'on désactive le saut.
À l'entrée dans une salle restrictive : annuler capture en attente, charge de saut, projection active et ajustements si nécessaire ; lampe éteinte ; reset zoom interdit ; fermer panneau devenu indisponible. Garder inventaire, disquettes, carnet et mémoire de campagne ; ne pas effacer la photo partagée entre sessions. Les règles locales ne détruisent ni les données ni une capacité acquise.
À la sortie : rétablir les permissions de destination, pas automatiquement les actions actives. Cas objet tenu / pince interdite : si le moteur ne garantit pas de transfert sûr, refuser une configuration qui crée un blocage et prévoir une sortie/pose sûre plutôt que jeter un objet.
Sauvegarde : pas de nouvelle clé d'état pour les settings ; ils appartiennent au contenu versionné. Seul l'ensemble des capacités acquises par disquette est un état sauvegardé (§ 3 bis). Lors d'un restore d'un snapshot d'ancienne configuration, appliquer invariants de capacités (lampe off etc.) sans perdre objets ; documenter les incompatibilités véritables. Vérifier le contrat fingerprint JSON, migrations v10 et exports. Même règle pour Lab/Studio-test et Player. L'édition ne doit pas modifier la campagne du joueur.
Modifier les réglages en édition uniquement ; preview lighting en live comme aujourd'hui, changement des règles = redémarrage de l'essai sur document validé. Ne pas interrompre une session à chaque frappe. Rebuild seulement si nécessaire ; groupement des edits et undo/redo transactionnel. L'annulation laisse la session et le document cohérents.

## 6. Besoins fonctionnels vs ressources allouées

Créer dans une phase distincte un plan de besoins dérivé (nom indicatif RoomRequirements) à partir des mécanismes, capacités, données de campagne nécessaires et profil. Aucun champ manuel permettant de déclarer faussement qu'une ressource nécessaire est inutile.
- Camera désactivée : éviter capture, encodage, calculs de cadres photo et HUD correspondants lorsque inutiles ; ne pas supprimer la caméra 3D.
- Projector désactivé : View construit actuellement PhotoProjection (SpotLight, deux canvas, texture 512, cible et shadow). Après le MVP fonctionnel, rendre cette ressource optionnelle/lazy, sans créer un faux objet lourd de remplacement. Garder optique de salle, photo de campagne et fonctions de debug. Vérifier dispose, context lost/restored, preview et transition ; aucun canvas supplémentaire automatique.
- Lamp désactivée : supprimer son éclairage effectif et éventuellement réserver moins de ressources dans le plan de lumière ; conserver les éclairages de salle et capteurs fonctionnels.
- PhotoMemory désactivée : ne pas effacer/dupliquer la mémoire persistante, éviter prévisualisations et conversions inutiles ; mesurer allocations réelles. Un canvas créé n'implique pas que sa texture soit déjà résidente GPU.
- Ghost : aucun asset, worker, polling, import, shadow ou draw call supplémentaire ; zéro requête archives ; un contrôle seulement à la soumission.
- Audio : préférence globale utilisateur déjà disponible, ne pas introduire un deuxième bouton global de son auteur au MVP ; une ambiance de niveau sera un chantier séparé.
- Ne pas implémenter une séparation dynamique de tous les bundles ou un nouveau système de chargement des salles. Profiter de docs/14 et de la séparation route existante.
Objectif : moins de ressources si et seulement si la capacité est inutilisable ET que les besoins fonctionnels sont satisfaits. Les données de sauvegarde peuvent subsister sans ressource de rendu active.

## 7. Validation auteur

Utiliser roomSchema / diagnostics existants et ajouter validateLevelSettings pure. Différencier erreurs déterministes (format, conflits certains) et avertissements de risque ; ne pas prétendre prouver la solvabilité d'un graphe arbitraire.
Exemples :
- Erreur : valeur hors énumération (start/disk/off) ou non booléenne, clé inconnue, collision réelle/leurre, activation Ghost avec configuration invalide.
- Avertissement : photo-reader avec projecteur interdit, photo-clue avec capture interdite (une photo peut venir d'une salle précédente), disquette photo présente mais mémorisation interdite, objet grippable indispensable présumé avec pince interdite, trajet pouvant exiger saut, texte trop petit sans zoom, salle sombre sans lampe, carnet interdit pour une énigme multi-salles.
- Avertissement : Ghost activé sans terminal configuré ; réponses leurres enregistrées avec Ghost désactivé (configuration volontairement dormante).
- Erreur de publication si un indice déclaré fonctionnel ne peut pas être rendu dans un profil supporté, ou si un parcours de test obligatoire échoue ; ne pas déduire une impossibilité du seul type d'objet.
- Montrer raison, référence d'entité, action « sélectionner »/« ouvrir le réglage ». Le bouton Tester utilise le même runtime, les mêmes restrictions, pas un simulateur alternatif.
- Prévoir scènes Lab minimales : capacités désactivées, optique de salle sans projecteur robot, lampe interdite avec spot-indice, transition photo mémoire conservée, Ghost OFF/ON. Un preset ne doit changer que les champs visés ; aperçu et undo en une seule transaction. Presets plus tard : exploration libre, chambre obscure, optique, manipulation, archives fictives.

## 8. Lots d'implémentation et réception

LS-0 : ré-audit HEAD/branches (le projet évolue rapidement), cartographier chemins d'action et UI, baseline tests et benchmarks. Décider migration versionnée selon politique existante ; ne pas écraser les branches concurrentes.
LS-1 : contrat settings facultatif + résolveur + tests migration/export, pas de nouveaux toggles sans effet. Préserver comportement/fingerprint des anciennes salles.
LS-2 : panneau Niveau réutilisant lighting, battery, spawn et contrôles existants ; commit/undo/redo, plan 2D et roundtrip room bundle. Séparer préférences utilisateur. Corriger la propriété de l'ambiance floorPlan.
LS-3a : `lamp` et `jump` avec les trois sources (start/disk/off), `disk.grants`, installation par console, ensemble `acquired` (World + Journey, dans les instantanés), HUD et scène Lab « module à installer ». Gardes dans World.perform.
LS-3b : `camera`, `projector`, `zoom` (contrôles de session, HUD, capture différée).
LS-3c : `gripper`, `photoMemory` (disquettes photo inertes pour le projecteur sans la capacité), `notebook` ; transitions, objet tenu, mémoire photo conservée.
Pas de faux switch : une capacité dont les gardes ne sont pas implémentées n'apparaît pas dans le panneau.
LS-4 : diagnostics auteur, scènes de qualification, validation de sauvegarde, rejeu, transitions, profils Eco/Normal/Qualité. Règles supplémentaires uniquement si mécanisme et tests réels.
LS-5 : Ghost Protocol GP-1 à GP-4, activé par niveau, terminal spécifique, archives séparées. Voir [31-ghost-protocol.md](31-ghost-protocol.md).
LS-6 : optimisation conditionnelle des ressources (PhotoProjection en premier), mesures avant/après, préserver toute ressource d'indice. Peut être un lot parallèle après LS-3 stabilisé.
LS-7 : presets, finition UX, ADR et STATUS ; uniquement après validation.

Tests unitaires : anciennes salles, valeurs héritées, invalides, actions directes et via apply, snapshots/replay, batterie et capteurs, mémoire/permissions, plan/lighting roundtrip, sérialisation et import. Tests navigateur : clavier AZERTY/QWERTY, clic HUD, molette, contextmenu, contrôle refusé, mode édition sans restriction de caméra éditeur, undo/redo, retour Studio 2D/3D, export/import, transitions Player, restauration et context loss. Couvrir Ghost OFF/ON.
Performance : 20 FPS nominal / 30 max, zéro requête d'archives au boot, zéro parsing/résolution de réglages par frame, zéro nouvelle dépendance. Objectif proposé surcoût JS compressé du socle <= 4 Kio (hors UI auteur chargée uniquement dans les routes éditeur), documenter mesure ; budgets Ghost séparés à <= 2 Kio. Mesurer via tools/benchmark-loading.mjs et diagnostics existants ; comparer mêmes profils, cache et build ; signaler p50/p95, draw calls, textures, temps de boot, allocations observables. Les objectifs ne sont pas des résultats acquis.
Exécuter npm ci, npm run typecheck, npm run lint, npm test, npm run build, npm run test:e2e ; noter résultats et qualification réelle dans STATUS. Pas de merge automatique, pas de déploiement, pas de backend, pas de refonte hors périmètre.

## 9. Décisions restant ouvertes

- Capacités acquises : tranché (§ 3 bis, source start/disk/off). Restent ouvertes les règles de progression avancées (capacité retirée en cours de partie, disquettes à usage limité).
- Ombres décoratives globales vs indices : conserver contrat actuel en MVP ; extension distincte.
- Conditions de réussite et difficulté : synthèse des mécanismes existants ; pas de nouveau moteur d'objectifs.
- Granularité finale photoMemory lecture/écriture et capacités liées au matériel du robot : confirmer à l'usage, préserver le comportement historique par défaut.
- Optimisation GPU : vérifier mesures ; aucune économie promise avant implémentation.
