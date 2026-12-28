# Réglages du niveau : données et capacités

Ce que garde le bloc `settings` d'un niveau et comment une capacité du robot est donnée, obtenue ou interdite. Fenêtre : [Le Lab](reference/lab.md#réglages-du-niveau). Décision : [ADR 0033](adr/0033-capacites-par-niveau-et-disquette.md). Parties de décembre retirées (audit, lots, tests) : voir [HISTORIQUE](HISTORIQUE.md). Les numéros de section n'ont pas changé.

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
