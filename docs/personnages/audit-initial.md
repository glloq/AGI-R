# AGI-R Lab — Audit d'opportunité et d'intégration de l'atelier Personnages

**État des lieux et rapport d'aide à la décision — 29 décembre 2026**  
**Périmètre :** audit statique du dépôt `glloq/AGI-R`, branche `main`, commit `09edf36286b168123fde6f3bfc382e6d60a6a7ab`. Documentation et sources TypeScript confrontées. Aucun fichier du dépôt modifié. Pas de test navigateur ni de mesure CPU/GPU exécuté dans cet audit : les risques d'ergonomie et de performance sont des points à vérifier, non des régressions mesurées.

> **Archive initiale — non normative.** Les décisions validées et la révision 1.1 figurent dans [le cahier des charges](cahier-des-charges-v1.md) et [le registre de travail](plan-de-travail.md). Correction du repère de code : le traceur de trajectoire des objets mobiles est `way-tool.ts` / `wayTracing`; `route-tool.ts` sert aux routes de décor. Les références historiques ci-dessous sont conservées.

## 1. Synthèse exécutive

**Avis : favorable à un septième atelier, à condition d'en faire une interface spécialisée sur le document et les moteurs actuels, et non un deuxième moteur d'orchestration.**

AGI-R possède déjà les briques nécessaires à une première version réellement utile : reconnaissance des personnages du kit, gestes, articulations, réactions à R-01, trajets, évitement local, suivi, transport et navigation inter-étages. Elles sont dispersées entre plusieurs inspecteurs et ateliers. La multiplication des familles et des interactions augmente le nombre de points d'entrée et les risques de conflits.

La séparation recommandée est la suivante :

- **Construire** : où est placé le personnage et quelle est son apparence physique.
- **Meshs** : de quoi est constitué le modèle, comment ses pièces s'articulent.
- **Animer** : comment se déroule un mouvement défini, un geste ou une cinématique.
- **Personnages** : comment le personnage perçoit, se déplace, réagit et combine des capacités en direct.
- **Orchestrer** : logique du niveau, événements, conditions, commandes, causalité et coordination entre objets. Tous les automatismes restent visibles ici.
- **ZIA** : textes, échanges, personnalité conversationnelle et rôle des IA.
- **Sons** : ressources sonores, synthèse, spatialisation et paramètres audio.

Le nouvel atelier doit offrir une vue transversale centrée sur un personnage et des réglages spécialisés, tout en conservant **une seule valeur enregistrée pour chaque paramètre et un seul propriétaire par domaine**. La version minimale n'exige ni nouvelle machine à états universelle ni modification des formats de niveau.

## 2. État de l'existant — sources vérifiées

| Domaine | État observé à ce commit | Conséquence pour Personnages |
|---|---|---|
| Navigation des ateliers | Six boutons dans `studio-shell.ts`, modes asynchrones et chargement différé dans `lab-editing.ts`. Bouton Construire ferme l'atelier actif via une liste de sélecteurs. | Ajouter un mode intégré, pas une fenêtre indépendante. |
| Liens transversaux | `LogicOpen` et `openLogic(target)` mènent déjà à une réaction, animation, dialogue ou objet. `levelReview` centralise les problèmes. | Étendre ces contrats à un personnage et un sous-volet. |
| Document commun | `mountSandboxEditor` expose `document`, `commit()`, `onChange()`, sélection et historique. Les éditeurs du niveau utilisent ce document. | Aucun état éditable parallèle, aucune sauvegarde privée supplémentaire. |
| Identification du joueur | R-01 passe par `robotSelected` / `selectRobot()`, `robotObject.ts`; `selectedIds` exclut le pseudo-objet R-01. | Cible joueur explicite distincte d'un identifiant d'entité. Ne pas convertir R-01 en PNJ ordinaire. |
| Personnages articulés | `PUPPETS` dans `content/puppets.ts` décrit CLERK, Z-PET et le quadrupède : gestes, moments, articulations, voix. | Registre réutilisable; ne pas en créer une copie. |
| Gestes réactifs | `clerk-moments.ts` lit et écrit de vraies réactions via `momentChoice` / `setMoment`, et crée les clips via `gestureClip`. | Excellent modèle d'intégration : un geste affiché dans deux ateliers, une seule réaction éditée. |
| Déplacement | `mobile-robots.ts`, champ `route`, `platform-panel.ts`, `route-tool.ts`; `detours.ts` et `couriers.ts` utilisent `SlimePaths`. | Réutiliser les trajets, leur outil de placement, les moteurs spécialisés et leurs contraintes. |
| Suivi/transport | `courier` : suivi, attente, retour, caisse, livraison; ascenseurs et déplacement vertical des drones. | Ne pas réimplémenter le transport, le franchissement ni le calcul de chemin. |
| Réactions du chien | `companion` : portée, regard de tête, attente; 13 gestes; temps de perte de vue; des gestes peuvent suspendre la locomotion. | Cas pilote idéal : perception + gestes + trajet + orchestration. |
| Slimes | `slime-panel.ts`, `slimes.ts`, `slime-steering.ts`, `slime-scheduler.ts`; curiosité/chasse, patrouille, saut, événements et commandes. | Exposer les facultés existantes selon le modèle, sans fusionner leurs comportements avec ceux du chien. |
| R-01 | `robot-settings.ts` centralise départ, stations, formes, capacités, batterie, chute, animations et réactions d'inactivité; `robot-pane.ts` gère les actions/gestes scénarisés. | Réutiliser les réglages existants; distinguer paramètres du niveau et paramètres du moteur. |
| Automatisme visible | `builtinBehaviours()` alimente `levelLogic()` et les phrases d'Orchestrer par les données des objets; les réactions typées existent déjà pour slime, companion, courier, CLERK, Z-PET. | Conserver ce canal, enrichir les renvois et les descriptions. |
| Chargement | `families.ts` charge à la demande les slimes, detours, couriers, companions et machines (CLERK/Z-PET). | Une UI d'édition seule ne doit pas introduire ces imports dans le jeu initial. |
| Sauvegarde | Modèles de niveau stricts dans `room.ts`; états du jeu dans `world-snapshot.ts`; snapshots spécialisés déjà présents. | Aucun changement de format en V1; préserver la séparation configuration et état instantané. |

**Lacune confirmée :** l'interface actuelle ne possède pas un inventaire commun des personnages ni un espace où comparer en direct perception, trajectoire, réaction et pose. Le référentiel des capacités indique également que le robot mobile ne choisit pas encore lui-même librement un objectif : il suit un trajet ou un ordre prévu. Ne pas confondre cette limitation avec l'absence de navigation.

**Point d'attention constaté dans le code :** `builtinBehaviours()` décrit le contournement quand un robot suit R-01, mais dans la génération des phrases du trajet il n'explicite pas le paramètre `route.around`. Vérifier et compléter ce résumé pour les détours de patrouille, sans transformer une phrase diagnostique en nouvelle logique de jeu.

## 3. Audit UI et répercussions par atelier

| Atelier | Conserver impérativement | Déplacer / recomposer | Lien contextuel recommandé |
|---|---|---|---|
| Construire | Catalogue, outil Personnages, outils Plateformes/Robots, position, dimensions, apparence, physique, collisions, fonctionnement des portes et éléments de décor. | Les longues fiches de perception, comportement, suivi, transport et gestes passent progressivement au premier plan dans Personnages. Maintenir une carte résumée et, pendant la transition, les champs actuels mutualisés. | Depuis un personnage sélectionné : « Régler le personnage › ». Dans le catalogue : placer comme aujourd'hui, puis ouvrir sa fiche. Pas de deuxième outil de placement. |
| Animer | Bibliothèque, comportements d'animation, cycles, timeline, clips, interpolation, clés de chaque articulation, volet Robot, trajets de mécanismes et caméras. | Les réglages de décision continue et de motricité ne doivent pas encombrer la timeline. Renommer éventuellement « Comportements » en « Mouvements prêts » après vérification de son sens et des chemins d'aide (décision distincte). | « Régler le personnage › » sur une sélection compatible; inversement « Modifier le geste dans Animer › » sur le clip exact. |
| Orchestrer | Toutes les règles, mémoires, conditions, commandes, phrases et schéma, y compris les automatismes intégrés. | Ajouter un filtre Personnage et des renvois plus précis. Garder les capacités et les événements. Les réglages spécialisés se font dans leur atelier propriétaire; les règles complexes restent éditables ici. | « Régler son comportement › » sur une ligne intégrée; retour « Voir les réactions › » avec le filtre de l'entité. |
| Meshs | Modèle, pivots, hiérarchie, courses, collisions, publication, édition d'une ressource réutilisable. | Aucun réglage d'instance (faction, cible ou vitesse d'un PNJ précis) dans le modèle. Montrer les capacités réellement reconnues après publication. | « Ouvrir le modèle dans Meshs › » depuis une instance. Retour à l'instance ou au catalogue de ressources, pas à une création involontaire. |
| ZIA | Dialogues, échanges, mots-clés, humeurs conversationnelles, réseau de diffusion. | Ne pas dupliquer ces champs. Un personnage peut référencer une IA/un dialogue existant; une réaction peut le lancer. | « Ouvrir le dialogue › » sur l'ID exact, retour au personnage. N'afficher ce lien que s'il existe. |
| Sons | Catalogue et création audio, réglages acoustiques, sons du joueur et des objets. | Montrer dans Personnages seulement les moments sonores, liens et échantillons utiles au comportement. | « Régler les sons › » sur le personnage, ou le volet R-01. |
| Réglages du niveau | Vérification globale, moteur, ressources, démarrage, objectifs, sauvegarde/export. | Ne pas créer de tableau de paramètres concurrent. Les réglages globaux du moteur restent des réglages globaux. | Depuis un avertissement : ouvrir le personnage et le champ précis. |
| Tester / moniteur | Test avec le vrai moteur, repères, snapshots, budget des ressources. | Ajouter des observations comportementales à la demande (mode, cible, raison, navigation). | Bouton Tester commun, retour au personnage et au sous-volet après Éditer. |

### 3.1 Architecture de l'écran recommandé

Conserver le langage du Lab : **3 colonnes, un seul bouton Tester, une seule barre d'annulation, aucune barre d'outils générale supplémentaire**. Ne pas afficher sept sous-onglets en permanence sur une petite fenêtre.

```text
Barre : Construire | Animer | Personnages | Orchestrer | ZIA | Meshs | Sons
┌─────────────────────┬───────────────────────────────────┬─────────────────────┐
│ Recherche           │ Chien 02 · pièce Hall             │ Sélection            │
│ R-01                │ Vue 3D du niveau                  │ Famille / modèle     │
│ Pièce Hall (4)      │ Cône de vision, cible, trajet     │ Capacités actives    │
│   Chien 02          │                                   │ Limites mécaniques   │
│   CLERK             │ Vue / Déplacement / Perception    │ Réglage contextuel   │
│   AGV 01            │ Gestes / Réactions / Diagnostic   │ Coût / avertissement │
│   Slime 01          │ Fiche du sous-volet sélectionné    │ Liens vers ateliers  │
└─────────────────────┴───────────────────────────────────┴─────────────────────┘
```

- **Gauche** : R-01 accessible sans le chercher dans une pièce; PNJ placés par pièce, recherche, filtres par famille et capacités. Un badge ami/neutre/hostile n'est affiché que si cette information a un sens réel; un modèle ne suffit pas à définir une faction. Un clic sur la liste choisit la même entité que Construire.
- **Centre** : vue 3D du niveau, sélection et superpositions activables (portée, champ de vision, points du trajet, dernière position vue, cible). Sous la vue ou à sa place lorsque nécessaire : sections adaptées aux capacités de l'entité.
- **Droite** : résumé, champs de la sélection, limites et diagnostics rapides. Les règles longues et listes d'états se règlent au centre, conformément à l'ergonomie d'Orchestrer. Ne pas répéter des champs au centre et à droite.
- **Pas de sélection** : état des lieux des personnages du niveau, types, capacité de navigation, alertes; ne pas charger une prévisualisation de chacun.
- **Sélection multiple** : afficher un résumé ou inviter à choisir un personnage; pas d'application implicite d'un paramètre à plusieurs familles.
- **Personnage statique** : masque Navigation, pas de paramètres de déplacement fictifs. Drone, AGV et slime ont des capacités et des limites différentes. Les refus importants sont formulés.
- **Test isolé** (option lors d'une phase suivante) : environnement de test non destructif utilisant les mêmes systèmes et non une deuxième simulation approximative.

### 3.2 Barre supérieure : régression à prévenir

`studio-shell.ts` suppose six ateliers; son observateur de l'état « Construire » contient cinq sélecteurs en dur. `style.css` compacte le titre sous 1440 px, masque les libellés inactifs sous 1100 px. Un test E2E impose à 1366 × 768 les six noms visibles et une barre de moins de 60 px. Le septième bouton peut provoquer un retour à la ligne.

Recommandation : nom **Personnages** (compréhensible, couvre aussi R-01), position après Animer, réduire au besoin les espaces horizontaux et la largeur du titre du niveau. Ne pas masquer un outil arbitrairement à 1366 px ni supprimer les commandes fichier pour gagner de la place. Vérifier 1440/1366/1280/1100/900/plus étroit : un seul atelier actif, pas de débordement horizontal, nom actif et noms accessibles, navigation clavier et focus. Sous 1100 px conserver le principe compact actuel à tester. Ce rapport ne prétend pas avoir mesuré l'encombrement réel.

## 4. Architecture d'implémentation

### 4.1 Registre de navigation et cycle de vie

Candidats principaux : `studio-shell.ts`, `lab-editing.ts`, `lab.ts`, `style.css`, `panel-columns.ts`.

- Ajouter un bouton/dock et une entrée `personnages` dans le routeur d'atelier `ATELIERS` (lien `?atelier=personnages`).
- Charger `apps/character-editor/index.ts` via le mécanisme `lazyPart` existant; aucune dépendance du Player vers ce module.
- Factoriser **l'activation exclusive** dans un petit coordinateur (ou une première extraction étroite dans `lab-editing.ts`). Aujourd'hui les cinq fonctions mode ferment chacune explicitement les autres : une sixième fonction recopiée multiplie les oublis. Éviter une refonte générale; garder les API de chaque atelier. Traiter les demandes concurrentes et changements de salle pendant le chargement : la dernière demande valide gagne, une ancienne ouverture ne doit pas se réactiver.
- Fermer correctement preview/son/overlay/hooks de pose lors d'une sortie, y compris erreur de chargement, retour Construire, ouverture d'un autre niveau, fermeture du Lab et lancement du jeu.
- Quand Tester bascule le niveau en jeu, rendre la vue et le clavier au vrai Player. En revenant à Éditer, restaurer atelier, filtre, cible et sous-volet sans réappliquer d'anciennes valeurs. Préférences locales UI uniquement; pas de chrome éditorial dans l'export.
- Vérifier le chemin `reveal(id)` du moniteur (actuellement une autre série de fermetures) et tous les appels d'ouverture depuis la vérification.

### 4.2 Un document, une transaction, un historique

Ne pas créer de `characters.json` indépendant ni de copie des données de l'objet dans le dock. Réutiliser :

- `editor.document` pour lire;
- `editor.onChange()` pour suivre sélection, annulation et changements;
- `editor.commit(updatedRoom)` pour valider/enregistrer (une manipulation terminée = une étape d'annulation; les curseurs suivent les mécanismes de prévisualisation actuels);
- `editor.documentSession` pour refuser une écriture périmée après changement de document;
- les sélecteurs et fonctions existantes, les mêmes helpers de bornes/validation;
- les répercussions liées à la sauvegarde, au draft, à la suppression et au copier/coller.

Point spécifique : `selectedIds` exclut R-01; utiliser `editor.robotSelected` et `editor.selectRobot()`. Modèle conceptuel possible :

```ts
type CharacterRef =
  | { kind: 'player' }
  | { kind: 'entity'; id: string };

// Cible de navigation UI, non sérialisée dans le niveau.
type CharacterTab = 'overview' | 'movement' | 'perception' |
                    'gestures' | 'reactions' | 'diagnostic';
// Extension proposée à LogicOpen :
type CharacterOpen = {
  at: 'character';
  actor: CharacterRef;
  tab?: CharacterTab;
};
```

Ajouter le cas à `LogicOpen`, `openLogic`, aux clés de navigation et aux consommateurs qui discriminent cette union. Ne pas router chaque appel par un clic DOM improvisé. Valider que la cible existe; naviguer vers un résumé explicite si une entité a été supprimée. Préserver la sélection globale lors des allers-retours; un lien vers un geste désigne le clip réel. Les systèmes qui demandent un seul objet ne deviennent pas multisélection par accident.

### 4.3 Registre de capacités, pas de duplication des familles

Créer éventuellement une façade **d'édition** `content/character-capabilities.ts` (nom proposé) qui agrège `puppetOf`, `mobileRobot`, `canCompanion`, mécanismes et champs existants. Un adaptateur donne les sections supportées, raisons d'indisponibilité, événements/actions réellement exposés et références vers les éditeurs propriétaires. Les réglages restent dans leurs types actuels.

| Type | Perception / réactions | Motricité | Geste / articulation |
|---|---|---|---|
| R-01 | Entrées joueur, réactions d'inactivité, modes et capacités du niveau | Moteur existant, conduite par joueur ou séquence Animer | Rig joueur, gestes, transitions |
| CLERK | Arrivée, contrôle et autres moments; conditions de sortie | Station fixe | PUPPETS, buste/tête/bras/pinces |
| Z-PET | Réveil, proximité, interaction, moments | Jouet fixe dans le fonctionnement actuel | PUPPETS, regard/paupières/oreilles/bec/corps |
| Chien | companion : portée, regard, attente, événements | Trajet, détour, courier s'il est configuré | PUPPETS, gestes et marche |
| AGV / transpalette / aspirateur / drone | Capacités spécifiques aux champs réellement présents | route, detours, courier selon aptitude; transport et étages conditionnels | Articulations du kit, roues/hélices |
| Slime | Curieux/chasseur, vue, mémoire de position, états et réactions | Patrouille, direction, évitement, saut si configuré | Animation procédurale existante |
| Autre modèle / MOD | Aucune fonctionnalité déduite d'un nom ou d'une apparence | Selon capacités déclarées et implémentées | Selon articulations reconnues |

La classification « ami, neutre, ennemi » peut initialement être un filtre descriptif fondé sur les comportements effectivement configurés. Si une réelle faction est requise, définir séparément sa sémantique (cibles, hostilité, alliances, changement d'allégeance) avant d'ajouter un champ versionné. Ne jamais présenter comme active une capacité non implémentée.

### 4.4 Propriétaires précis des données

| Information | Donnée actuelle / propriétaire | Accès depuis Personnages |
|---|---|---|
| Instance | `room.entities[id]`, Construire | Référence, cadre, ouvre la fiche |
| Forme/rig | Ressource Meshs, limites des articulations | Lecture et renvoi au modèle |
| Mouvement PNJ | `entity.route` (y compris `around`), `entity.courier`, `entity.slime` | Édition via composants communs |
| Perception / réactions chien | `entity.companion` | Édition via composant commun |
| Configuration spécifique CLERK/Z-PET | `entity.mechanism`, liens et réglages existants | Édition adaptée, renvoi logique |
| Geste programmé | `room.animations`, clip et pistes | Choisir, prévisualiser, ouvrir Animer |
| Quand faire un geste/action | `room.reactions` | Vue ciblée / choix simples, règles complexes dans Orchestrer |
| Conversation | Données ZIA | Référence et lien |
| Sons | Ressources et affectations déjà utilisées par Sons | Référence et lien |
| R-01 niveau | `room.robotScale`, `room.battery`, `room.settings` (formes, capacités, inactivité, etc.) | Réutiliser `robotSettings` par sections |
| État du jeu | World, snapshots par famille | Lecture en test; jamais enregistré comme configuration par simple observation |

Réutiliser `companionSection`, `puppetGesturesSection`, `slimeSection`, `movementSection` / `robotSection`, les sections de `robotSettings`. Extraire de petites fonctions UI et helpers purs seulement si nécessaire. Les composants qui reçoivent une fonction de mise à jour doivent relire l'entité courante par son ID au début du commit, pas contenir un snapshot obsolète. La sélection des objets du niveau (caisse, destination, porte, cible) doit utiliser les outils de choix/visualisation existants et une seule transaction atomique.

### 4.5 Garantir la transparence dans Orchestrer

- Les réactions restent dans `room.reactions` et sont modifiables depuis Orchestrer comme aujourd'hui. Les commandes et événements typés actuels sont conservés.
- `builtinBehaviours` produit les phrases des automatismes de chaque instance (pas de deuxième copie inscrite dans le fichier); `levelLogic` choisit le bon lien d'ouverture et les objets lus/commandés.
- Les cartes « Quand… faire… » de la fiche du personnage utilisent `momentChoice`/`setMoment` pour les configurations simples déjà reconnues. Une réaction composée ou modifiée dans Orchestrer doit apparaître « personnalisée » avec un lien, sans être remplacée silencieusement. Tester réactions désactivées, multiples sur un même événement, conditions supplémentaires et gestes associés à un clip/une voix; l'helper actuel reconnaît une forme structurelle limitée et peut trouver la première correspondance.
- Une éventuelle prochaine génération d'états autonomes doit publier des phrases explicites de transition et des événements/ordres réels, pas dissimuler des décisions dans un script arbitraire.
- Mettre à jour `entityUses`, `withoutEntities`, `copiedLogic`, `levelReview` et export si de nouvelles références sont introduites. Au retrait d'une cible, expliquer l'usage, proposer l'ouverture de la règle et le retrait des références avec annulation. Aucun changement de schéma pour les données existantes de la V1.

## 5. R-01 : séparation indispensable

R-01 demeure le Player. Le nouvel atelier donne un accès regroupé à ses paramètres existants, à une visualisation de son état et aux tests de ses mouvements.

**Réglages propres au niveau (V1)** : forme de départ, modes autorisés/verrouillés, taille, capacités, contrôles et restrictions, batterie, chute, réactions d'inactivité. Garder « Départ » et capsule accessibles dans Construire; ne pas déplacer la construction de station dans l'atelier.

**Réglages de moteur/rig (évolution)** : vitesse maximale par posture, accélération/freinage, rotation, inertie, suspension et transitions; limites et vitesse des articulations, interpolation du regard. Ces paramètres ne sont pas tous actuellement sérialisés comme réglages de niveau. Les exposer sans moteur réellement compatible donnerait un faux panneau. Distinguer profil moteur global, paramètre de conception stable et éventuelle surcharge de niveau explicitement autorisée. Un changement de vitesse peut modifier des timings d'énigmes et des franchissements : tester les niveaux validés avant généralisation.

**Règle de contrôle** : les commandes du joueur et le runtime continuent de décider des collisions, positions, prises et déplacements. Le clip scénarisé R-01 peut verrouiller les commandes via le mécanisme existant d'Animer. Les poses visuelles ne doivent pas devenir une autorité de collision ou de gameplay.

## 6. Combinaison des mouvements : où est le vrai chantier ?

Éviter de plaquer une timeline permanente sur chaque personnage. Il existe déjà de l'animation procédurale et des clés par articulation. Généraliser leur contrat par canal seulement après un premier diagnostic.

| Canal | Propriétaire habituel | Prise exceptionnelle et retour |
|---|---|---|
| Position / orientation du corps | Navigation / déplacement joueur, collisions du World | Ordre ou séquence explicite, suspension du trajet, reprise sûre |
| Locomotion (roues, chenilles, pattes) | Vitesse réellement parcourue, animation procédurale | Geste demandant les pattes : arrêt si nécessaire |
| Posture | Modèle/rig (inertie, appuis) | Geste ciblé dans ses limites; transition de retour |
| Regard | Cible courante, yeux et tête avec limites mécaniques | Regard scénarisé prioritaire pendant la durée convenue |
| Expression | Micro-animations, paupières, oreilles, etc. | Geste local; ne pas annuler un mouvement de locomotion non concerné |
| Bras / prise | Action de gameplay et rig de prise | Geste compatible; l'objet reste soumis à l'état physique réel |

Proposition : un arbitre léger par canal ou articulation, couche de base + intentions ciblées + propriétaire, motif de blocage et restitution. Les priorités doivent être **explicites et testées par famille**, par exemple sécurité/physique, séquence verrouillée, action de gameplay, navigation, regard, micro-animation; ne pas cumuler arbitrairement deux propriétaires sur le même axe. Ne pas réécrire tous les rigs en V1. Cas de validation : chien en marche regarde R-01, s'arrête pour donner la patte, reprend son trajet sans saut visuel; Z-PET conserve sa voix si son geste a été personnalisé.

## 7. Performances, diagnostic et sécurité d'export

Le contrat existant : simulation fixe **30 Hz**, rendu normal **20 FPS**, plafond **30 FPS** dans le jeu et les previews. Poids du jeu : cible environ 450 ko, limite dure 500 ko; note de budget si ajout au jeu supérieur à 1,5 ko. Les ateliers sont construits séparément du jeu.

- **V1 :** viser aucun ajout au poids du Player dû à l'interface, aucune fréquence de décision nouvelle et pas de deuxième boucle de rendu. Afficher des aides dans l'unique vue active; aucun canvas actif par vignette. Actualiser le diagnostic à faible fréquence (point de départ 2 Hz, inspiré du moniteur existant).
- **V2 éventuelle :** tout nouveau système runtime passe par `families.ts` et/ou `visuals.ts`; aucune logique de niveau spécifique; options absentes = coût absent. Les slimes ont déjà un ordonnanceur de décisions (budget 8 décisions admises par tick) : réutiliser les approches bornées plutôt que créer une boucle par PNJ.
- **Perception / navigation :** séparation cadence de physique et cadence des décisions. Rayon/cône/occlusion logiques, sans lecture GPU; mémoires limitées, calcul de chemin local et invalidation quand la cible ou un obstacle change. Respecter les limites actuelles (p. ex. navigation locale des couriers/detours, pas de rampe/marches pour les robots mobiles concernés).
- **Diagnostic :** état courant, dernière transition et son motif, cible, visibilité, objectif/distance, prochain point, chemin bloqué, propriétaire des canaux; distinguer les valeurs de configuration et les observations. Moniteur partagé : temps navigation/décision et nombre de recherches (instrumenter si absent), sans modifier les règles du jeu en profil économique.
- Les simulations à plusieurs niveaux et les sauvegardes/reprises doivent rester déterministes. Si un nouvel état autoritaire est ajouté, l'intégrer à `world-snapshot.ts` avec valeurs par défaut et tests de reprise sur anciens snapshots. Les données de prévisualisation ne doivent pas entrer dans les sauvegardes.

## 8. Plan de réalisation par lots

| Lot | Périmètre | Critère de sortie |
|---|---|---|
| A — Socle UI | Audit du routeur, activation exclusive, bouton et dock lazy, sélection partagée R-01/entité, liens typés, restauration après Tester. | Réutilisable par tous les ateliers, aucune régression de navigation; première fiche réellement utilisable. |
| B — Tranche verticale | Chien : portée, regard, attente, geste réactif, trajet avec renvois; R-01 : résumé et réemploi des réglages déjà implémentés. Filtre Orchestrer par entité. | Les deux interfaces peuvent modifier les mêmes valeurs, undo/redo et export identiques; test chien complet dans Complexe. |
| C — Consolider les familles | CLERK, Z-PET, slimes, robots mobiles, suivi/transport. Extraction progressive des composants partagés. Cartes résumées dans Construire et liens Animer/Meshs/Sons/ZIA. | Aucune capacité fictive, aucun champ inaccessible, liens action/événement/fonctionnement intacts; ancien niveau inchangé à l'ouverture. |
| D — Diagnostic commun | États observables, cibles, cheminement, portées, conflit de commandes, alertes de niveau communes. | États du vrai runtime, pas d'édition des snapshots, coût mesuré, pas de fuite après navigation. |
| E — Nouvelles capacités (option à valider) | Regard générique, états autonomes réutilisables, arbitre multicanal, profils/factions et R-01 motricité avancée. | Contrats explicites d'ownership, nouveaux champs seulement si nécessaires, tests de parité et mesures. |

Une nouvelle branche par lot cohérent, selon les règles du dépôt; ne pas réserver de numéro de document/ADR sans coordination. Mettre à jour `docs/reference/lab.md`, capacités, référence logique/robot si nécessaire, aide et chemins UI, ADR et rapport status du lot; `docs/couts/` si coût modifié. Expliquer comment tester dans Complexe. Pas de merge avant suite et budget verts.

## 9. Cahier de recette et matrice des risques

| Risque | Gravité | Garde-fou / recette |
|---|---|---|
| Deux sources de vérité | Critique | Modifier portée/attente dans Personnages, relire Construire et Orchestrer; retour et undo restaurent la même valeur. |
| Logique cachée | Critique | Modifier un automatisme et retrouver sa phrase et son lien précis dans Orchestrer; vérifier export et redémarrage du jeu. |
| Perte de sélection/édition R-01 | Élevée | Clic sur R-01 dans l'arborescence et la vue, ouvrir Personnages, Animer, retour; pas de faux ID d'entité. |
| Double activation asynchrone / clavier coincé | Élevée | Cliquer rapidement entre modes, changer niveau pendant lazy-load, tester puis éditer; un seul dock actif, pas de sons/previews résiduels. |
| Barre à sept onglets | Élevée | Étendre `tests/e2e/lab-ateliers-bar.spec.ts`, long titre de niveau, 1366 × 768 (<60 px, tous noms visibles), 900 px et navigation clavier. |
| Suppression ou copie de références | Élevée | Copier chien + caisse/règles et supprimer la cible citée; vérifier retargeting, avertissement et undo. |
| Écrasement d'une réaction complexe | Élevée | Plusieurs événements/conditions/actions, réaction désactivée, geste vocal et clip personnalisé : aucune perte ni duplication silencieuse. |
| Conflits navigation / gestes / scripts | Élevée | Marche + suivi tête; arrêt geste, reprise; patrouille + détour; réaction de suivi puis retour; collision et état de caisse corrects. |
| Incompatibilité ancienne carte/sauvegarde | Critique | Charger-exporter une carte non retouchée; compare sémantique, pas de migration V1; reprise slime/courier/chien selon scénario. |
| Régression FPS / charge initiale | Élevée | Comparer données et scènes de référence avant/après, aucune famille non utilisée chargée, mesurer profile normal, rendu et simulation distincts. |
| R-01 réglages physiques non maîtrisés | Élevée | Comparer niveaux validés, timings/accès/modes, pas de changement arbitraire des constantes avant une décision et un benchmark. |

Tests ciblés proposés : `lab-ateliers-bar.spec.ts`, `test-from-ateliers.spec.ts`, `robot-inspecteur.spec.ts`, `animer-clerk.spec.ts`, `construire-clerk.spec.ts`, `meshs-clerk.spec.ts`, `z-pet.spec.ts`, `robots-mobiles.spec.ts`, `liens-slime.spec.ts`, `entity-uses.test.ts`, `companion.test.ts`, `robots-courier.test.ts`, `robots-detour.test.ts`, `robots-etages.test.ts`, `slime-scheduler.test.ts`, plus nouveaux tests de cohérence entre ateliers. Adapter `tests/e2e/ui.ts` et `lab-paths.test.ts`. Puis typecheck, lint, unitaires, build et budgets, et suite navigateur complète avant fusion. Les tests cités existent ou sont explicitement proposés; ils n'ont pas été exécutés pour cet audit.

## 10. Décisions à prendre

| Décision | Option recommandée | Pourquoi |
|---|---|---|
| D1. Créer un atelier dédié ? | **Oui : Personnages**, après Animer. | Volume de paramètres réel; meilleure visibilité des interactions. |
| D2. Remplacer Construire/Animer/Orchestrer ? | Non. Carte résumée et liens précis; mutualiser les composants. | Une seule source de données et maintien des chemins actuels. |
| D3. R-01 inclus ? | Oui, section spéciale « Joueur ». | Centralise les réglages dispersés sans rendre autonome le Player. |
| D4. Nouveau moteur IA en V1 ? | Non. Exploiter les moteurs existants et leur schéma. | Risque faible, utilité immédiate, export inchangé. |
| D5. Vue principale ? | Vue 3D existante + liste et fiches adaptatives; diagnostic à la demande. | Respecte les habitudes du Lab et le budget graphique. |
| D6. Factions et profils réutilisables ? | Reporter la sémantique réelle à un lot séparé. | Éviter une classification trompeuse ou des réglages qui ne font rien. |
| D7. Physique R-01 éditable ? | D'abord paramètres existants, puis profil/bench explicite. | Préserve la continuité des énigmes et des contrôles. |
| D8. Nouveau moteur d'états et arbitration ? | Après consolidation des capacités, uniquement pour besoins non couverts. | Les systèmes spécialisés restent fonctionnels et mesurés. |

**Go recommandé : A + B, petite tranche verticale.** Ne pas commencer par une réécriture du moteur de jeu. Valider l'ergonomie, la navigation et la synchronisation du chien et de R-01 avant d'étendre aux autres familles. Si la barre d'ateliers ou le partage des contrôles ne peut être rendu satisfaisant sans refonte disproportionnée, l'alternative de repli consiste en un espace Personnages dans Construire, accessible depuis Animer et Orchestrer via les mêmes composants; on pourra le promouvoir plus tard.

## 11. Sources principales (commit audité)

Les liens ci-dessous sont figés au commit relevé; les fichiers sont la référence, les noms de nouveaux modules et les maquettes sont des propositions.

- [AGENTS.md](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/AGENTS.md), [architecture](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/02-architecture.md), [contrat de performance](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/03-performance.md), [norme du Lab](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/103-norme-du-lab.md).
- [Référence Lab](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/reference/lab.md), [capacités](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/reference/capacites.md), [cohérence du Lab](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/140-coherence-du-lab.md), [finition des onglets](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/190-finition-des-onglets.md).
- [studio-shell.ts : en-tête et docks](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/studio-shell.ts#L25-L56), [activation et openLogic](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/lab-editing.ts#L225-L379), [CSS en-tête](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/style.css#L304-L336), [test de largeur](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/tests/e2e/lab-ateliers-bar.spec.ts#L16-L25).
- [Inspector](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/object-panel.ts#L2204-L2294), [sélection R-01](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/sandbox-editor.ts#L2874-L2876), [sélection et notifications](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/sandbox-editor.ts#L2970-L3018), [robot-settings](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/robot-settings.ts).
- [Registre PUPPETS](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/puppets.ts), [moments et réactions](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/clerk-moments.ts), [LogicOpen](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/level-logic.ts#L22-L41), [automatismes](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/builtin-logic.ts#L97-L145).
- [Robot chien](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/201-robot-chien-anime.md), [robots mobiles](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/133-robots-mobiles.md), [détours](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/217-robots-qui-contournent.md), [suivi/transport](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/229-robots-qui-suivent-et-portent.md), [étages](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/232-robots-qui-changent-d-etage.md).
- [Schéma Room](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/room.ts#L1969-L2001), [familles à la demande](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/families.ts#L123-L142), [ordonnanceur slime](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/slime-scheduler.ts), [snapshot World](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/world-snapshot.ts), [usages](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/entity-uses.ts), [copie logique](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/logic-copy.ts).
