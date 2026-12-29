# AGI-R Lab — Cahier des charges technique définitif
## Atelier Personnages · V1

**Révision de cadrage 1.1 — 29 décembre 2026 :** robots mobiles (aspirateur, AGV, AGV porte-palette, transpalette) explicitement prioritaires pour les premières tranches d'intégration. Voir [étude UX](etude-ui-ux-v1.md), [maquette V1.1](maquette-ui-v1.html) et [registre de décisions / travail](plan-de-travail.md). Les huit décisions initiales, la FSM et la physique R-01 restent obligatoires pour la livraison V1 complète.

**Date :** 29 décembre 2026  
**Projet :** glloq/AGI-R · TypeScript strict, Three.js, Vite  
**Base auditée :** main, commit `09edf36286b168123fde6f3bfc382e6d60a6a7ab`  
**Référence :** [rapport AGI-R Audit Atelier Personnages, 29/12/2026 (archive)](audit-initial.md).  
**Statut :** spécification à implémenter, pas une livraison de code. Les plages de réglage et limites nouvelles ci-dessous sont des conventions techniques proposées; les valeurs historiques explicitement indiquées sont relevées dans le code. Les tests et mesures sont des critères de recette, pas des résultats acquis.

---

## 1. Décisions validées et interprétation contractuelle

Les huit décisions de l'auteur sont retenues :

1. Créer un atelier indépendant « Personnages ».
2. Inclure R-01 dans une catégorie « Joueur ».
3. Garder tous les automatismes visibles dans Orchestrer.
4. Garder les gestes, clips et séquences dans Animer.
5. Mutualiser les composants de réglage existants.
6. Réutiliser les moteurs de jeu existants en V1.
7. Ajouter dès V1 un moteur comportemental générique.
8. Permettre de modifier dès V1 les paramètres physiques de R-01.

**Arbitrage rendant 6, 7 et 8 compatibles :** le nouveau moteur comportemental est une **machine à états finis déterministe de décision et de coordination**, qui appelle les capacités et commandes des moteurs existants. Il n'implémente ni recherche de chemin, ni collisions, ni simulation physique, ni moteur de clips ou d'actions parallèle. Le moteur de conduite existant de R-01 devient paramétrable : on ne le remplace pas.

Les nouveaux réglages sont réellement exécutés par le jeu, pas uniquement visualisés. Les anciens niveaux, qui n'ont aucun profil personnalisé, gardent leurs valeurs, trajectoires, réponses et comportements historiques. R-01 reste le joueur; un PNJ peut être autonome, R-01 reste piloté par le joueur ou une séquence existante explicitement autorisée.

### Objectifs mesurables

- Créer un personnage depuis un modèle fonctionnel existant, régler sa motricité et ses réactions, construire un comportement à états, tester les transitions, sans écrire de TypeScript.
- Voir et ouvrir le même personnage, le même geste, le même événement et la même réaction depuis tous les ateliers concernés.
- Moduler la physique de R-01 dans un niveau, comparer au comportement d'origine, exporter et retrouver exactement le profil en jeu.
- Ne pas dupliquer une donnée ni déclencher deux fois la même action à cause de deux ateliers.
- Respecter les contraintes de poids, de cadence, de cohérence et de tests d'AGI-R.

## 2. Périmètre fonctionnel et propriétaires

| Atelier | Fonction propriétaire | Accès depuis Personnages |
|---|---|---|
| Construire | Instances, position, dimensions, géométrie placée, collisions, montage | Cadrer, ouvrir la fiche, choisir des références dans la vue |
| Meshs | Ressource de modèle, pièces, axes, pivots, limites mécaniques, publication | Voir le rig reconnu, ouvrir la ressource liée |
| Animer | Bibliothèque, gestes, interpolation, clés, pistes, cinématiques, mouvements programmés | Choisir/prévisualiser un geste, modifier le clip exact, créer un geste depuis le modèle |
| Orchestrer | Événements, conditions, actions, réactions, mémoires, liens et visibilité des automatismes | Éditer une règle simple, ouvrir une réaction ou une transition précise; créer des blocs d'actions |
| Personnages | Inventaire des acteurs, perception, déplacements autonomes configurables, états, contrôle des capacités, réglages physiques R-01, diagnostic | Vue principale |
| ZIA | Dialogues, informations, personnalités et voix des IA | Référencer une IA/un dialogue existant et ouvrir sa fiche |
| Sons | Création et réglages audio | Sons associés aux moments et mouvements; renvoi vers la source |
| Tester / ressources | Jeu réel, mesures, budget, vérification globale | Tester depuis la sélection; mesures de coût des acteurs |

Les champs existants peuvent être affichés à plusieurs endroits mais doivent être portés par **le même composant de réglage ou les mêmes fonctions de lecture/écriture**, par un seul document de niveau, avec règles et unités identiques. Les longues configurations comportementales ont Personnages pour point d'entrée de référence. Dans Construire, préserver les chemins de placement et une carte résumée « Régler le personnage › ». Les mécanismes de construction utiles restent modifiables dans leur atelier d'origine.

## 3. Interface utilisateur

### 3.1 Atelier principal

Sept boutons dans l'en-tête :
**Construire | Animer | Personnages | Orchestrer | ZIA | Meshs | Sons**.

- Nom et icône accessibles, état actif non ambigu. Un seul atelier actif. Un seul Tester, Charger, Exporter, Annuler/Rétablir.
- À 1366 × 768 et au-delà, préserver la contrainte de l'en-tête existant (tous les noms visibles, moins de 60 px de haut, pas de débordement horizontal). Tester également 1440, 1280, 1100, 900 px et résolution étroite. Sous le seuil compact, nom actif + icônes avec noms accessibles. Ajuster les espacements et la largeur du titre du niveau avant d'introduire un menu de débordement.
- Conserver les panneaux redimensionnables/repliables du Lab et les raccourcis existants. L'atelier s'ouvre via `?atelier=personnages` aussi bien que par les liens contextuels.
- Pas de dialogue modal séparé pour le fonctionnement courant. Pas de canvas WebGL par personnage dans la liste.

```text
┌─────────────────────┬───────────────────────────────────┬─────────────────────┐
│ Recherche / filtres │ Personnage sélectionné            │ Inspecteur           │
│ Joueur              │ Vue 3D du niveau                  │ Identité / modèle    │
│   R-01              │ Cible · regard · trajet · portée  │ Capacités actives    │
│ Hall                │                                   │ Réglage contextuel   │
│   Chien 02          │ [Vue] [Perception] [Déplacement]  │ Accès liés           │
│   AGV 01            │ [États] [Gestes] [Diagnostic]      │ Alertes / limites    │
│ Accueil             │ Contenu du volet sélectionné      │ Coût                 │
│   CLERK             │                                   │                     │
│   Slime 01          │                                   │                     │
└─────────────────────┴───────────────────────────────────┴─────────────────────┘
```

**Gauche :** liste par pièce, nom et recherche, catégorie Joueur fixe, filtres famille/capacité et relation à R-01. Une relation déclarée Amical/Neutre/Hostile est un rôle descriptif V1 : les actions réellement programmées déterminent le comportement. Jamais de poursuite automatique uniquement parce que « Hostile » est choisi. Les acteurs sans relation déclarée restent « Non classés ». Une instance peut posséder plusieurs capacités; elle n'apparaît qu'une fois.

**Centre :** vue 3D ou plan de consultation, onglets adaptés à la cible, édition des listes longues (états, transitions, réactions), superpositions commutables. Une liste d'états compacte et un schéma optionnel sont deux présentations des mêmes données; le schéma ne doit pas obliger l'auteur à gérer des nœuds pour un simple comportement.

**Droite :** champs du contexte sélectionné, valeurs effectives/unité, limites, références et liens. Ne pas répéter tous les champs au centre. Les zones de sélection et les superpositions ne sont pas sérialisées comme logique de jeu.

### 3.2 Volets obligatoires

| Volet | Contenu obligatoire |
|---|---|
| Vue d'ensemble | Identité, famille/rôle, état de configuration, capacités, liens, erreurs, cadre dans la vue |
| Perception | Les capteurs réellement existants par famille : proximité, portée de vue, occlusion, pertes de vue, suivi du regard/tête; visualisation et temporisations déjà supportées |
| Déplacement | Immobilité, trajet, vitesse, points/attentes, contournement, suivi, retour, caisse, destination, étages selon capacité; liens vers l'outil de tracé actuel |
| États et réactions | État initial, états, transitions, priorités, conditions, délais, événements, blocs d'actions existants, exécutions et réactions d'Orchestrer |
| Gestes et articulations | Gestes disponibles par modèle, piste/clip exact, aperçu, canaux de mouvement actifs; limites visibles, liens Meshs/Animer |
| Interactions | Actions réellement prises en charge (contrôle, livraison, gestes, portes, dialogue, sons); réemploi des sélections et fonctions existantes |
| Diagnostic | En mode édition : valeurs, relations et vérifications statiques. En test : état réellement actif, dernière transition, événement, cible, visibilité, objectif, prochain point, refus/coût. |

Pour R-01, remplacer les volets autonomes non applicables par **Joueur : Départ et capacités / Formes / Physique et motricité / Gestes et regard / Batterie et chute / Diagnostic**. Les sections partagées sont extraites de `robotSettings` sans perdre les contrôles existants.

Un modèle sans une faculté ne propose pas un contrôle inactif trompeur. Masquer les sections non pertinentes; lorsqu'un ordre est impossible à cause de la configuration (pas de trajet, ascenseur trop étroit, caisse trop lourde…), afficher la raison et un lien de correction.

### 3.3 Liens transversaux et état UI

| Origine | Action et destination |
|---|---|
| Construire – PNJ/R-01 | « Régler le personnage › » : Personnages sur la même cible |
| Animer – un objet compatible | « Régler le personnage › » : onglet Gestes ou Vue d'ensemble |
| Personnages – un geste | « Modifier le geste › » : clip sélectionné dans Animer |
| Orchestrer – un comportement intégré | « Régler le personnage › » : volet pertinent (Perception, Déplacement ou États) |
| Personnages – une réaction | « Voir dans Orchestrer › » : règle exacte ou filtre par acteur |
| Meshs – modèle d'une instance | Aller au personnage placé concerné; si aucune instance, proposer le placement existant, sans créer automatiquement |
| Personnages – modèle, dialogue, son | Ouvrir ressource dans Meshs, dialogue dans ZIA ou source dans Sons |
| Avertissement de vérification / ressources | Ouvrir la cible, puis le champ ou la règle pertinente |
| Tester / Éditer | Tester avec le vrai moteur; restaurer atelier, acteur, filtre, sous-volet; aucun réglage restauré depuis un cache périmé |

Utiliser les identifiants stables, jamais les noms. Ne pas créer de pseudo-entité R-01 dans le Level. L'API existante `editor.robotSelected` / `selectRobot()` est obligatoire pour le joueur; `selectedIds` exclut R-01.

Contrat de navigation (TypeScript indicatif) :
```ts
type CharacterRef =
  | { kind: 'player' }
  | { kind: 'entity'; id: string };

type CharacterTab =
  | 'overview' | 'movement' | 'perception' | 'states'
  | 'gestures' | 'interactions' | 'physics' | 'diagnostic';

type CharacterOpen = {
  at: 'character';
  actor: CharacterRef;
  tab?: CharacterTab;
  state?: string;
  transition?: string;
};
```
Étendre `LogicOpen` et ses consommateurs (`openLogic`, clés de navigation, vérifications); gérer la cible supprimée, changement de niveau, erreurs de chargement, multisélection. La sélection multiple ne modifie pas en masse des comportements hétérogènes sans opération explicite.

## 4. Architecture et découpage

Arborescence proposée (adapter le nom aux conventions réellement rencontrées, conserver le découpage) :

```text
src/apps/character-editor/
  index.ts                # cycle de vie, setOn/open/toggle/dispose
  character-list.ts       # liste, sélection, filtres
  actor-inspector.ts      # fiches et composants partagés
  behavior-editor.ts      # états, transitions, analyse
  robot-physics-panel.ts  # profil de R-01
  preview-overlays.ts     # aides sur la vue existante
  diagnostics.ts
  character-editor.css

src/content/character-capabilities.ts # façade pure d'identification
src/content/character-behavior.ts    # schémas, limites, validation, mots, refs
src/content/robot-physics.ts         # schéma, constantes, résolution du profil
src/runtime/character-behavior.ts    # FSM, famille optionnelle dédiée
src/runtime/tracked-drive.ts        # reçoit paramètres effectifs
# adaptation ciblée de World, R-01, Animer, registres et sauvegarde
```

**Ne pas recréer les composants** `companionSection`, `puppetGesturesSection`, `slimeSection`, `movementSection`, `robotSection`, `robotSettings`. Extraire les petites briques nécessaires, partager les fonctions de mise à jour et les listes/types du kit. Ne pas réécrire tous les inspecteurs d'un seul bloc.

### 4.1 Cycle de vie

- Ajouter bouton et dock dans `studio-shell.ts`, entrée d'atelier dans `lab.ts`, lazyPart dans `lab-editing.ts`.
- Factoriser l'activation exclusive (petit coordinateur, sans réécriture complète du Lab). L'ouverture la plus récente l'emporte pendant un chargement asynchrone. Une fermeture ou un changement de document annule une ouverture dépassée.
- Chaque preview, événement, minuterie, overlay, listener et contrôle clavier est désabonné à la fermeture ou au changement de niveau. Tester rend la vue et le clavier au Player. Aucun rendu concurrent.
- Les nouveaux modules d'interface ne font pas partie du Player. Déclarer une famille optionnelle `characterBehavior` dans `runtime/families.ts` (et familles réunies en tests), chargée seulement si un comportement est activé. Étendre également le prédicat et l'instanciation de `reactions` pour ce cas, même lorsque le graphe ne contient aucun bloc. Injecter une interface optionnelle de coordinateur dans le moteur existant, sans import statique de la FSM dans `Reactions` et sans import dynamique hors registre. L'absence de comportement n'entraîne ni téléchargement de la nouvelle famille ni calcul FSM.

### 4.2 Données et transactions

Source de vérité : `editor.document` / `Room`; `editor.commit()` et `editor.onChange()` existants. Lire à nouveau le document par ID avant modification et protéger les actions différées via `documentSession`. Une action utilisateur = une transaction et une étape d'annulation. Les sliders utilisent la prévisualisation provisoire existante et enregistrent à la fin. Pas de second historique d'édition ni de `characters.json` indépendant.

Données nouvelles proposées en tant que champs optionnels strictement validés :

- `entity.character` : métadonnées et comportement opt-in de l'instance.
- `room.settings.robotPhysics` : surcharges physiques effectives de R-01 pour ce niveau.
- `WorldSnapshot` : état d'exécution FSM seulement pour acteurs actifs, sous un champ optionnel; pas de journal UI persistant.
- Aucun champ obligatoire ajouté aux anciennes cartes. Selon AGENTS.md, une extension optionnelle compatible ne monte pas `ROOM_SCHEMA_VERSION`; véritable conversion éventuelle uniquement par migration explicite. Les exports de jeu gardent toute donnée qui influence l'exécution; retirent la décoration d'éditeur non nécessaire.

## 5. Registre des acteurs et capacités

La façade interroge `PUPPETS`, `puppetOf`, `mobileRobot`, `canCompanion`, mécanismes, champs et articulation existants. Ne pas déduire une capacité du seul nom d'un mesh. En V1 un modèle personnalisé peut reprendre une famille fonctionnelle reconnue et son rig; un décor non fonctionnel reste un décor (ou profil explicitement sans motricité), pas un PNJ doté par magie de capacités.

| Famille | Capacités à brancher en V1 |
|---|---|
| R-01 | Conduite et collision du Player, formes, batterie, chute, gestes/animations, regard joueur; FSM autonome non activable |
| CLERK | Moments, dossier/contrôle, portes/sorties, gestes, mouvements du rig station fixe |
| Z-PET | Réveil, proximité, interaction, moments, regard/paupières/oreilles, gestes et voix |
| Robot chien | Companion : proximité, occlusion, suivi de tête et attente; gestes; route, détour, courier lorsqu'activés |
| Aspirateur `robot-vacuum` | Route, détour, suivi/arrêt/retour si Courier activé; tourelle et brosse visuelles du kit; **aucune charge** ni nettoyage de jeu inventé |
| AGV `agv` | Route, détour, R-01 dessus, suivi/arrêt/retour, port et livraison de caisse, ascenseur si compatible |
| AGV porte-palette `pallet-agv` | Idem selon sa géométrie et capacité de charge; R-01 dessus reconnu |
| Transpalette `pallet-truck` | Route, détour, suivi/arrêt/retour, transport et livraison; pas de mode R-01 dessus ajouté |
| Drone | Route avec vol, détour à hauteur actuelle, suivi/arrêt/retour, charge et changements d'étage selon système existant |
| Slimes | Curieux/chasseur, visibilité, perte de vue, contact, patrouille, saut, ordres existants et état du moteur |
| MOD / autres / modèle importé | Reconnaissance explicite de la famille, seules capacités réellement implémentées; pas de fiche fictive |

Les contrôles de perception et de regard existants sont exposés; le système générique ne fournit pas un nouveau raycaster, suivi d'œil universel, combat, déplacement 3D autonome ou prise d'objet à une famille qui ne les possède pas. Le registre est extensible pour ces capacités ultérieures. Toute nouvelle capacité doit avoir un contrat de données, un ordre, un événement, un diagnostic et un test.

### 5.1 Robots mobiles : profil spécialisé obligatoire, motricité mutualisée

**Décision de cadrage 1.1.** L'aspirateur et l'AGV sont les deux premiers cas pilotes de motricité et du comportement générique (moindre complexité de rig). R-01 et le chien restent obligatoires : premier pour valider la conduite du joueur, second pour valider le mix locomotion/regard/gestes. CLERK, Z-PET, slime, drone, AGV porte-palette et transpalette restent couverts. Ne pas attendre la V2 pour les intégrer dans le registre.

Source vérifiée au commit de base : `content/mobile-robots.ts`, `content/route-clips.ts`, `content/couriers.ts`, `content/room.ts`, `apps/platform-panel.ts`, `apps/way-tool.ts` (par l'appel `wayTracing.start` de la fiche), `runtime/detours.ts`, `runtime/couriers.ts`, docs [133](../133-robots-mobiles.md), [217](../217-robots-qui-contournent.md), [229](../229-robots-qui-suivent-et-portent.md).

| Modèle | Vitesse nouveau trajet (m/s) | Rotation modèle (°/s) | Plus grand côté horizontal / masse maximale | R-01 dessus |
|---|---:|---:|---|---|
| `robot-vacuum` | 0,3 | 120 | Aucune charge | Non |
| `agv` | 0,6 | 100 | 0,8 m / 80 kg | Oui |
| `pallet-agv` | 0,8 | 100 | 1,3 m / 300 kg | Oui |
| `pallet-truck` | 1,2 | 90 | 1,3 m / 300 kg | Non |
| `quadruped` | 0,6 | 120 | 0,6 m / 12 kg | Non |
| `drone` | 0,8 | 160 | 0,6 m / 8 kg | Non |

Valeurs du registre `MOBILE_ROBOTS` (pas une nouvelle série de constantes). Les limites réelles de charge sont celles de `carryRefusal` : objet push-block, largeur et masse déclarée compatibles. La rotation et la rampe départ/freinage (0,5 s historique) sont des informations moteur en V1 pour PNJ mobiles ; ne pas leur appliquer le profil physique de R-01 ni les rendre modifiables sans API réellement consommée. `mobileRobot(entity)` filtre modèle/import/tilt ; ne pas en déduire une capacité depuis le nom du mesh. Un modèle personnalisé non reconnu ne reçoit aucun moteur implicite.

**Deux zones de réglage indépendantes**, regroupées dans Mouvements :
- **Déplacement** — `entity.route` : absent = pas de trajet autonome (un Courier peut néanmoins partir); `mode` cycle / signal / auto, avec `auto` (R-01 dessus) réservé à `mobileRobot.rides` pour une nouvelle config, sans effacer un ancien niveau qui le possède. Choisir le signal booléen réel (sélecteur existant), circuit fermé seulement en cycle, attente au départ/retour selon mode, vitesse, points/segments. Le robot est rendu solide en activant un trajet ou Courier, et n'est plus poussé/pris (réutiliser `travelling`, retirer le mécanisme/prise concernés selon l'actuel; expliciter avant commit). Réutiliser `movementSection` et le vrai traceur `wayTracing` / `way-tool.ts` ; **ne pas confondre avec `route-tool.ts`** (routes visuelles du décor : bandes, câbles, tuyaux…). Le clip synthétique `routeClipId` est reconstruit, pas enregistré comme geste distinct.
- **Suivre et porter** — `entity.courier` : rien (champ absent), suit R-01, porte une caisse (si possible), sur demande (`courier` présent sans start). Distance 0,3–3 m (défaut 0,8), vitesse hors trajet 0,2–2 m/s ; si omise résolue par vitesse du trajet ou du modèle, l'UI existante initialise un Courier selon le trajet ou `NEW_COURIER`. Le sélecteur de caisse/dépose utilise `carriable`, `carryPlaces`, `carryRefusal`, `storeyWords` et les sources de réaction. Pour l'aspirateur, masquer transport et dépôt impossibles, mais garder suivre, rester, retour. La caisse portée reste un vrai objet du niveau. Le Courier peut fonctionner sans trajet ; ne pas forcer une route de 2 m. Si le départ sur demande est nécessaire à un bloc, proposer de l'activer explicitement et bloquer la suppression lorsqu'une règle l'utilise. Les deux éditions ne doivent pas se remplacer.
- **Mouvements du modèle** — visualiser contrôles/canaux du rig (roues AGV, tourelle/brosse aspirateur, hélices drone, pattes chien); roue, tourelle ou brosse ne sont pas automatiquement des axes modifiables. Rien n'atteste d'un moteur de nettoyage, salissures, couverture de zone, cartographie SLAM, amarrage/recharge autonome ni yeux directionnels pour l'aspirateur : hors V1. Les canaux non indépendants restent consultables selon les données réelles disponibles.

Contracter le réglage de trajet selon le schéma actuel (bornes de l'éditeur et du JSON distinctes lorsqu'existantes) :

| Propriété existante | Contrat à reprendre |
|---|---|
| `route.points` | 1 à 12 points, hors départ implicite; offsets X/Z ±20 m, Y ±10 m; réutiliser les contrôles du traceur, pas une nouvelle grille monde |
| `route.speed` / `legs[].speed` | 0,1–3 m/s, segment hérite si absent |
| `route.dwell` / `legs[].wait` | curseur général actuel 0–10 s, schéma 0–30 s, attente par point 0–30 s; règles causales selon mode de trajet |
| `route.closed` | Circuit cycle; ouvert = aller/retour selon le moteur, fermé = boucle |
| `route.on` / `legs[].on` | Signal réel du Room; attente au feu vert sur points du cycle selon `routeClip`, ne pas suggérer une exécution active dans les modes où le moteur l'ignore |
| `route.around` | absent = arrêt/attente; activé = 1–10 m de détour max (4 m initial dans UI), ce n'est pas un rayon de capteur |

L'évitement `Detours` n'est pas Courier : arrêt 0,6 s, cherche à reprendre la route sans sauter un arrêt/signaux ou la fin, réessaie si aucun passage. Le moteur de recherche existant travaille dans un carré de 6,4 m à hauteur donnée; pas de rampe en détour, pas de raccourci aérien nouveau, collision non tournée. Courier utilise la même recherche, ne prend ni marche ni rampe; changement d'étage par ascenseur compatible, ou vol déjà géré. Les mobiles d'une chaîne de production gardent leur file et leurs priorités existantes. Exposer ces limites comme diagnostic, pas de calcul de trajectoire prédictif inventé dans l'UI.

L'éditeur de réactions ne propose que les ordres Courier `follow/stay/return/carry/drop` valides et les événements `joins/loses/takes/delivers/stuck/home/waits/storey` réellement activés. Pour l'aspirateur, pas de `carry/drop/takes/delivers`. Ne pas considérer un obstacle sur le trajet ou le début/fin d'un segment comme un événement Courier : utiliser les conditions/signaux déjà présents, et la télémétrie du trajet lorsqu'elle existe. Les automatismes (trajet, circuit, attente, signal, détour et tâche) restent listés dans Orchestrer qu'une FSM soit active ou non.

En vue centrale, le plan nominal peut afficher départ, points, segments, réglages hérités, cible réelle et superpositions de diagnostic. Un point sélectionné ouvre précisément X/Y/Z, vitesse/attente facultatives et source de signal dans le volet droit ; un ajout/suppression de point maintient le tableau legs aligné, les refs et undo. Les cliqués, glissés et aides réemploient le traceur actuel. Ne pas présenter un calcul théorique comme la distance effectivement parcourue, ni faire tourner une deuxième simulation pour la prévisualisation.

## 6. Moteur comportemental générique V1 (obligatoire)

### 6.1 Machine à états finis, déclarative

La machine décide **quand changer d'état**, choisit un bloc à exécuter à l'entrée de l'état et émet des événements propres au personnage. Elle utilise le moteur `Reactions` existant pour les actions; les moteurs de navigation et d'animation conservent leurs fonctions.

```text
Événements et signaux existants (World, capteurs, courier, companion, slime, etc.)
                             │
                             ▼
     État courant + conditions + temps passé + ordre explicite
                             │
                       Sélection FSM
                             ▼
                    Bloc d'entrée de l'état
                             │
          Reactions / ordres typés déjà existants
       ┌────────────────┬─────────────────┬─────────────────┐
       ▼                ▼                 ▼                 ▼
    Route/courier     Gestes/Animer      Interaction       Sons/ZIA
       │                │                 │                 │
       └────────────────┴─────── retours événements ─────────┘
```

Aucun langage de script, code arbitraire, eval, réseau, modèle IA externe, allocation infinie ou boucle de transition instantanée. Un comportement est modifiable depuis le Lab et exportable en JSON.

### 6.2 Modèle de données minimal

Une instance possède zéro ou une FSM. Pas de duplication des actions : les blocs référencés sont des réactions ordinaires sans déclencheur (`when: []`), accessibles dans Orchestrer. Exemple de forme normative (noms proposés à aligner sur les conventions TypeScript du dépôt) :

```ts
type StateId = string;
type ReactionId = string;
type Relation = 'friendly' | 'neutral' | 'hostile';
type CharacterEvent =
  | { family: 'companion'; event: CompanionEvent }
  | { family: 'courier'; event: CourierEvent }
  | { family: 'slime'; event: SlimeEvent }
  | { family: 'clerk'; event: ClerkEvent }
  | { family: 'z-pet'; event: ZPetEvent };

type StateTrigger =
  | { kind: 'event'; event: CharacterEvent } // acteur lui-même
  | { kind: 'condition' }                   // garde obligatoire
  | { kind: 'after'; seconds: number };

interface CharacterState {
  id: StateId;
  label: string;
  enter?: ReactionId; // bloc d'actions existant, exécuté une fois à l'entrée
}
interface CharacterTransition {
  id: string;
  from: StateId;
  to: StateId;
  trigger: StateTrigger;
  guard?: Condition;  // schéma de condition existant
  priority: number;
}
interface CharacterBehavior {
  initial: StateId;
  states: CharacterState[];
  transitions: CharacterTransition[];
  enabled?: false;    // absent = actif lorsque ce champ existe
}
interface CharacterSettings {
  relation?: Relation;
  behavior?: CharacterBehavior;
}
```

`CharacterEvent`, `Condition` et les blocs sont des types existants ou des unions de leurs valeurs; schéma Zod strict aux frontières. La V1 ne propose pas de script arbitraire à exécuter lors d'une transition. Les actions de sortie souhaitées sont composées explicitement dans le bloc d'entrée du nouvel état (par ex. annuler une poursuite, puis retour au trajet). **Un état sans action conserve ce que font les moteurs existants.** L'éditeur le dit. Depuis l'état, proposer « + Actions d'entrée » pour créer/associer un vrai bloc Orchestrer, avec le sélecteur commun des actions; les suites complexes s'ouvrent dans Orchestrer sur le bloc précis. Ne pas afficher un état nommé « Repos » comme s'il arrêtait automatiquement le robot.

Réutilisation : bibliothèque de préréglages FSM copiables (pas de lien global vivant en V1). Copier un modèle de comportement crée des IDs locaux et des blocs référencés appropriés, avec choix/remappage des cibles; ne pas relier deux instances aux mêmes actions qui commandent une instance particulière. La V1 ne requiert pas de bibliothèque persistante hors niveau ni de diplomatie inter-factions.

### 6.3 Limites et validation

| Limite V1 proposée | Valeur |
|---|---:|
| Acteurs disposant d'une FSM active par niveau | 32 |
| États par acteur | 16 |
| Transitions totales par acteur | 32 |
| Transitions sortantes par état | 8 |
| Priorité | entier 0–100, plus élevé d'abord |
| Temporisations | 0,10–600 s (simulation) |
| Transitions par acteur et par tick | 1 au maximum |
| Journal diagnostique récent | 32 entrées maximum, uniquement à la demande |

Les limites déjà applicables aux réactions demeurent (128 réactions, 64 mémoires, autres plafonds existants); les blocs ne doivent pas contourner ces plafonds. Le refus de dépassement est explicite.

- État initial obligatoire, IDs uniques et stables; source et cible existantes; pas de transition vers soi en V1. L'éditeur indique les états non atteignables par une analyse prudente. Les cycles entre états sont autorisés, mais jamais plusieurs sauts dans le même tick.
- Événement compatible avec l'acteur et ses options réellement activées; garde valide (même vocabulaire que les conditions d'Orchestrer). Déclencheur condition seul exige une garde. Temporisation + garde : le délai reste satisfait après échéance jusqu'à ce que la garde devienne vraie.
- Blocs d'entrée valides, actifs, sans déclencheur extérieur; respecter `if`, `once`, `rerun` du moteur existant, avec avertissement si une garde ou once empêche une entrée de rejouer le bloc. Aucun appel de `launch()` (outil de test qui contourne conditions/déclencheurs) en jeu : réutiliser le contrat normal d'appel d'une réaction.
- Une référence partagée vers un bloc commandant une instance précise est signalée; proposer un bloc par acteur ou l'usage des paramètres de blocs existants lorsque supporté et testé. Jamais de mutation silencieuse d'une réaction complexe.
- Activer un préréglage qui nécessite `courier`, `companion`, un trajet ou un rig ne crée/active ces paramètres qu'après action explicite et commit atomique, avec résumé des effets. Désactiver la FSM n'efface pas la configuration traditionnelle.

### 6.4 Ordonnancement déterministe et orchestration

Implémenter une famille FSM optionnelle injectée dans `Reactions`, **un seul point d'intégration au tick fixe existant de 30 Hz**. Le coordinateur est un décideur pur par rapport au monde (il renvoie des transitions/demandes, les actions passent exclusivement par Reactions et ses hosts).

1. World simule comme aujourd'hui (collisions, mécanismes, familles spécialisées et signaux).
2. À la phase actuelle des réactions, partager en lecture le lot d'événements déjà accumulé (`Reactions.events()` échange le Set `activated` une fois par tick). Le coordinateur lit la même photographie de signaux/événements que les déclencheurs. Il ne consomme ni ne republie les événements métiers des familles.
3. Traitement des FSM actives en ordre stable (ID d'instance, ordre défini indépendamment du rendu). Évaluer les transitions sortantes selon priorité puis ordre stocké. Les événements et délais exigibles sont examinés à chaque tick; les conditions seules au plus 5 Hz par acteur (phase déterministe distribuée sur 6 ticks); garde d'un événement/délai évaluée lors du test. Aucun événement bref perdu du fait de cette cadence. Une seule transition au plus par tick.
4. Au démarrage, entrer une fois dans l'état initial; ne pas en sortir au même tick. En changement d'état, mettre à jour l'état/coche temps et enregistrement de l'entrée; demander au moteur existant l'appel normal du bloc d'entrée. Démarrer les demandes de la phase FSM de manière déterministe avant exécution des actions, en utilisant le même respect des gardes, des relances et des budgets que `call`. Les autres réactions continuent de recevoir les événements. Pas de deuxième exécuteur, pas de duplication d'un Set d'événements consommé, pas d'appel récursif au tick.
5. Fin d'entrée : les actions asynchrones (attente d'un clip, transport) restent la responsabilité de la réaction appelée. Un nouvel état ne tue pas implicitement tous les blocs qui tournent; programmer l'arrêt/retour explicitement dans son bloc. Afficher les conflits possibles.
6. Un ordre explicite d'Orchestrer pour changer d'état est mis en file pour le tick suivant; il prime sur les transitions automatiques, dernier ordre valide de ce tick dans l'ordre déterministe d'exécution. Un ordre vers l'état déjà actif ne rejoue pas le bloc (no-op). Pas de saut instantané en cascade.
7. Publier des événements typés `character-state-entered` / `character-state-left` (acteur + ID d'état) au prochain tick, et une condition « personnage dans l'état X ». Ajouter action « Mettre le personnage dans l'état X », déclencheurs « Entre dans X / quitte X » et condition associée aux sélecteurs de règles existants. Les noms internes seront alignés sur `Trigger`, `Step`, `Condition` actuels. Ces événements sont exploitables par les réactions du niveau, sans être dupliqués en signaux artificiels éditables.
8. Garder la temporalité déterministe de World. Aucun `Date.now()`, aucun timer navigateur pour les décisions, aucun état dépendant de 20/30 FPS. Optimiser sur l'absence de FSM (pas de boucle ou allocation en plus). Les familles et réactions existantes ne changent pas d'ordre sans nécessité démontrée.

**Sauvegarde :** pour chaque FSM opt-in, état courant, temps de séjour en ticks (ou temps de simulation déterministe), démarrage initial effectué, ordre d'état en attente et événements FSM en file si présents. Les états des commandes/animations/navigation restent dans leurs snapshots existants. Restaurer au bord de tick sans rejouer le bloc initial ou l'entrée courante; test de parité capture→reprise. Ne jamais associer le journal de diagnostic à la logique. Les anciens snapshots sans FSM démarrent les nouveaux acteurs depuis le défaut prévu ou refusent proprement une incompatibilité de carte selon le mécanisme de version; aucun état périmé ne doit être appliqué à un ID inconnu.

### 6.5 Propriétés de mouvement et priorité

Le coordinateur commande, il ne pose pas physiquement une articulation. Maintenir les arbitrages existants d'Animer et du rig. Généraliser la notion de canaux lorsqu'une famille les possède; diagnostic des propriétaires, limites et refus. En V1, rendre effective la coexistence des canaux et le retour à l'état de base sur les familles testées.

| Canal | Autorité | Règle |
|---|---|---|
| Position / corps | World, navigation ou Player, verrouillage de cinématique | Une seule intention de locomotion; toute action respecte les collisions |
| Pattes / roues / chenilles | Animation procédurale selon vitesse réellement parcourue | Geste des pattes peut arrêter le trajet, puis le reprendre |
| Tête / yeux | Regard existant de la famille, joueur ou geste | Un geste ciblé prend la main sur ce canal et la rend avec la transition existante |
| Posture / inertie | Rig/procédural | Respect des limites et appuis; pas d'animation de position autoritaire implicite |
| Bras / pinces / charge | Moteur de prise et gestes adaptés | L'objet reste sous l'autorité du gameplay; impossible de porter un objet deux fois |
| Expression | Micro-animation ou geste local | N'interrompt pas les canaux non concernés |
| Voix et son | Sons, ZIA et gestes actuels | Ne pas perdre la voix d'un Z-PET lorsqu'un geste personnalisé remplace les clés visuelles |

Priorité fonctionnelle : contraintes physiques/limites du rig > commande explicitement verrouillée/cinématique selon les règles actuelles > action de gameplay > navigation > regard et expression sur canaux libres. Le moteur générique ne force pas une collision, ne déverrouille pas R-01, ne sort pas un robot d'un ascenseur contre une règle existante et ne change pas la physique comme effet secondaire.

### 6.6 Scénarios minimum de recette fonctionnelle

**Chien amical (cas complet avec deux systèmes spécialisés)** :

- PATROUILLE : bloc d'entrée ordonne retour au trajet, regard du chien actif.
- VOIT_R01 : sur événement `companion.arrives`, transition vers ACCOMPAGNE; bloc d'entrée fait un geste compatible puis demande suivi par courier (configuration nécessaire).
- REJOINT : sur `courier.joins`, état PROCHE; garde facultative; conserver la distance de suivi.
- RETOUR : sur perte/condition/délai choisi, bloc d'entrée ordonne retour; transition après événement de retour (`courier.home`) ou condition définie.
- Vérifier regard pendant marche, arrêt/reprise si geste des pattes, contournement et absence de commande dupliquée.

**Slime hostile (moteur existant conservé)** : états ASSOUPI, VIGILANT, RECHERCHE/RETOUR définis à partir des événements et ordres du slime (`wake`, `sleep`, `home`…), sans ajouter une trajectoire maison. Un contact déclenche une réaction visible d'Orchestrer qui décide la conséquence de jeu; la catégorie hostile seule ne la crée pas.

**Aspirateur (pilote simple, sans FSM)** : poser un robot-vacuum, circuit ouvert puis fermé, régler vitesse/attentes, obstacle avec détour désactivé puis activé; le robot attend ou reprend selon `Detours`. Vérifier animation visuelle tourelle/brosse existante, absence de transport, sauvegarde/reprise pendant détour. Tester ensuite Courier sur demande, suivi R-01, rester, retour; ne proposer aucun événement de livraison. Optionnellement copier un exemple FSM (condition du signal → ordre follow → loses/ordre retour → home), avec activation Courier explicite. Aucun état de nettoyage inventé.

**AGV neutre (pilote transport)** : départ autonome/signal et trajet point par point, attente sur signal en cycle; sur demande, condition vraie → ordre carry → livraison sur plaque ou à l'étage → ordre retour; `courier.takes/delivers/waits/storey/home` réellement disponibles. Tester refus caisse (largeur/masse), R-01 dessus seulement modèles compatibles, ascenseur et collision préservés. Contrôler que Courier reprend le trajet sans double autorité ni répéter un bloc à l'entrée.

**Variantes mobiles** : AGV porte-palette/transpalette : leurs propres limites et modèles, R-01 dessus uniquement selon rides; drone : vols/étages existants; chaîne de production : file préservée; copier une config remappe caisse, signal, destination et bloc, et refuse les capacités incompatibles.

**CLERK / Z-PET** : exemple non mobile utilisant ses événements/gestes, sans afficher Navigation inactive. Le mode capacitaire évite de donner au guichet les ordres d'un drone.

Pour toute instance sans `character.behavior`, résultat identique au comportement antérieur. Aucun moteur autonome ajouté à R-01.

## 7. R-01 — Profil physique modifiable V1 (obligatoire)

### 7.1 Présentation utilisateur

Dans Personnages › Joueur › Physique et motricité :

- Comparatif **Origine / valeur personnalisée / valeur effective**.
- Formes Compact, Tank levé, Humanoïde : paramètres communs + surcharges par forme. Les paramètres hérités montrent la valeur réellement utilisée; pas de curseur inactif ou stocké sans être lu.
- Profils du niveau uniquement, réinitialisation d'un champ, d'une forme ou du profil entier; retour exact au comportement historique. Copier vers les autres formes est une action explicite.
- Presets d'édition facultatifs « Origine », « Précis », « Souple », « Réactif », définis par chiffres transparents et matérialisés comme surcharges, pas comme réglage global caché.
- Tester avec le Player dans une piste d'essai : distance freinage, temps accélération, vitesse réelle/consigne, rotation, saut, glisse, réception, masse portée. Diagramme et afficheurs lisent les mesures du moteur, pas des estimations présentées comme réelles.
- Avertissement « ce profil peut modifier l'accessibilité ou le temps d'une énigme ». Les réglages de taille, capsule et restrictions gardent leurs mécanismes actuels.

### 7.2 Paramètres de conduite : valeurs et contraintes

Les valeurs historiques ci-dessous proviennent de `robot.ts`, `tracked-drive.ts`, `robot-body.ts` et `terrain.ts` au commit audité. Les **bornes nouvelles** sont des bornes d'édition/validation proposées pour la V1; les confirmer par les essais, ressérer si nécessaire avant fusion. Les valeurs par défaut doivent être identiques bit pour bit lorsque l'option est absente.

| Champ | Unité | Défaut historique | Bornes proposées |
|---|---|---:|---:|
| Taille | % | 100 | 50–200, règle actuelle |
| Vitesse avant de référence à taille 1 | m/s | 1,3 | 0,3–2,6 |
| Ratio marche arrière | % avant | 65 | 20–100 |
| Accélération sous commande | m/s² | 3 | 0,5–6 |
| Freinage lorsque commande relâchée | m/s² | 5 | 1–10 |
| Vitesse de rotation normale | rad/s | 1,8 (≈103°/s) | 0,5–3 |
| Accélération angulaire | rad/s² | 6 | 1–12 |
| Freinage angulaire ordinaire | rad/s² | 10 | 2–20 |
| Traction de référence hors sol neutre | m/s² | 6 | 2–12 |
| Contrôle en l'air (fraction) | 0–1 | 0,6 | 0,2–1 |
| Accélération avec boost (facteur) | × | 2 | 1–2,5 |
| Vitesse boost, par forme (facteur) | × | 1,6 / 1,8 / 1,5 | 1–2,2 |
| Adhérence par forme, hors sol neutre | × | 1,15 / 1 / 0,85 | 0,5–1,5 |
| Part d'adhérence conservée en dérive | × | 0,45 / 0,35 / 0,4 | 0,2–1 |
| Perte de vitesse en montée (coefficient) | × | 0,45 / 0,6 / 0,9 | 0–1,2 |
| Saut bref (hors restriction/plafond) | m | 0,35 | 0,15–0,6 |
| Saut chargé (idem) | m | 0,45 | 0,15–0,8; ≥ saut bref |
| Temps de charge complète | s | 2 | 0,5–3; > seuil bref 0,25 s |

Tous les champs de conduite du tableau sauf taille et saut ont un commun et une surcharge par forme. La vitesse effective normale = vitesse de référence résolue × échelle de R-01; appliquer les limitations existantes (pente, matériau, charge, boost, restrictions, perte de contrôle). La marche arrière reste un ratio. Le saut ne suit pas l'échelle historiquement et conserve cette règle. Conserver la gravité globale du monde, le test des plafonds, l'éligibilité du saut et les restrictions de gameplay.

**Paramètres visuels réellement modifiables V1**, distincts des champs de simulation :
- Intensité de l'inertie/balancement de caisse par forme : coefficient 0,5–1,5 × coefficient historique (compact/tall/humanoïde : 0,6/1/1,5 dans DriveFeel, sway propre au modèle selon rig).
- Raideur visuelle et amortissement de suspension : facteurs 0,7–1,3 (défaut 1), appliqués aux fréquences/dampings historiques des ressorts de `SuspensionRig`, et aux ressorts d'inertie de `DriveFeel` / `robot-beta` pour lesquels ce réglage est pertinent. Ne pas extrapoler une course mécanique ni doubler les offsets. Montrer les valeurs effectives des facteurs; vérifier low-poly de secours et modèle détaillé.
- Afficher position de tête et limites par forme; gestes personnalisés et cinématiques restent dans Animer. La course/l'axe mécaniques de R-01 ne deviennent pas arbitrairement modifiables dans la V1 : elles conditionnent collision, caméra, lampe et projecteur. Réduire une limite de regard ultérieurement seulement via source commune au runtime et au rendu.

**Ne pas modifier sans lot et validation supplémentaires :** gravité de tous les objets, hauteur de marche/franchissement (constante transversale `STEP_HEIGHT` 7 cm), géométrie de collision indépendante de l'échelle, masse et forces de prise/poussée, paramètres de sécurité de perte de contrôle/rotation extrême, courses mécaniques et IK. Les paramètres déjà exposés (taille, batterie, chute, formes/capacités, équilibre) restent éditables via leurs champs existants. Les valeurs avancées non exposées figurent au diagnostic comme données du moteur, pas comme faux réglages.

### 7.3 Schéma et résolution physique

Schéma proposé : `room.settings.robotPhysics`.

```ts
interface DriveOverrides {
  speed?: number; reverseRatio?: number;
  acceleration?: number; releaseBrake?: number;
  turnSpeed?: number; turnAcceleration?: number; turnBrake?: number;
  traction?: number; airControl?: number;
  boostPull?: number; boostRatio?: number;
  grip?: number; drift?: number; climb?: number;
}
interface RobotPhysicsOverrides {
  drive?: {
    common?: DriveOverrides;
    modes?: Partial<Record<RobotModeId, DriveOverrides>>;
  };
  jump?: { tapHeight?: number; fullHeight?: number; fullChargeSeconds?: number };
  visual?: {
    leanFactor?: number;
    leanByMode?: Partial<Record<RobotModeId, number>>;
    springFrequencyFactor?: number; springDampingFactor?: number;
  };
}
```

Résolution : **surcharge du mode > commun > valeur historique du mode/champ**. Pour le visuel, `leanByMode` > `leanFactor` > 1. Utiliser unités internes SI, conversion uniquement UI; bornes strictes, NaN/Inf refusés, relations inter-champs validées sur chaque profil effectif. Aucun objet vide ni valeur par défaut imposée dans un ancien niveau; normaliser les champs inutiles à l'export sans changer la sémantique. Les préférences du Lab ne changent pas la physique d'un niveau.

- Construire le profil effectif une fois par création/édition/changement de forme et le lire depuis World; pas d'objet reconstitué par tick, aucune mutation des constantes globales partagées entre sessions.
- Injecter les paramètres dans `TrackedDrive.advance()/slide()` et ses branches normales. Conserver la sémantique historique au défaut (frein relâché distinct de marche arrière, cas de perte de contrôle et freinage d'urgence). Mettre à jour seuils dérivés de rotation/vitesse selon la configuration, sans confondre vitesse boost et vitesse de référence.
- Résoudre conjointement `robotSize(scale)` et vitesse effective. Aujourd'hui `World.resize()` règle `traction.top` sur `size.speed`; d'autres chemins utilisent directement `size.speed` (boost, collisions, déplacements programmés, approche, seuils de choc). Auditer toutes les lectures de `robotDimensions.speed`, `size.speed`, `ROBOT_MODES[mode].drive`, `jumpHeight` et `jumpPower`. Une vitesse d'un mode ne doit pas modifier la taille enregistrée ni les autres instances. Introduire une source effective résolue, adaptée à chaque usage (certaines constantes nominales peuvent rester volontairement de référence, documenter chacune).
- Modifier `World.jump()` et la lecture du chargement d'entrée joueur pour utiliser le profil. Ne pas changer les propulsions des tremplins ni les sauts des slimes. Collision/charge/pouvoir du joueur restent les mêmes règles.
- Adapter `World.editRobot`, la clé de rafraîchissement du Lab, changement de mode, démarrage de salle, prévisualisation, gestes/approches Animer, reprise de snapshot, HUD/sons et diagnostics selon leur dépendance réelle. Les paramètres physiques du niveau ne dépendent pas de la qualité graphique.
- Utiliser le même profil dans le calcul visuel (`session.ts`, `DriveFeel`, `SuspensionRig`, rig détaillé et modèle de secours) lorsque le champ est visuel. Le mouvement visuel ne change jamais la géométrie physique.
- En mode édition, une modification se commit sans simuler la chute du robot en arrière-plan; le vrai test redémarre avec le profil. Les essais ne modifient pas le brouillon. Diagnostic de distance et de vitesse issu du vrai World, par phase de test.

## 8. Intégration dans Orchestrer, export, références

**Règle absolue : aucune logique cachée.** `builtinBehaviours` et `levelLogic` exposent l'automatisme intégré de l'objet; les transitions FSM deviennent des lignes/sections explicites, par personnage et état, avec condition, priorité, délai, état cible et renvoi à son bloc. Dans Schéma, montrer l'acteur, ses états/liaisons et les blocs qu'il appelle ou lister une vue filtrée accessible; ne pas créer un second graphe contradictoire. L'état actif en jeu est un diagnostic, pas une valeur à éditer dans l'auteur.

- Choix simples de gestes : utiliser `momentChoice`/`setMoment`, mêmes réactions. Si forme complexe/plusieurs règles/condition/inactive, afficher la réalité et ouvrir Orchestrer; ne pas écraser la configuration en changeant un menu.
- Les comportements intégrés non-FSM restent visibles, notamment le détour `route.around` (audit : résumé intégré à compléter pour la patrouille).
- Actions de mise en état, conditions et événements sont intégrés aux registres vocabulaire/schéma/validation de `content/reactions.ts` et à l'éditeur de choix. Les nouvelles transitions sont visibles dans « Capacités » de l'acteur, dans les phrases et dans la vérification.
- Conflits : même canal commandé par bloc FSM et une règle indépendante, duplication de gestes, état nommé incompatible avec famille, route bloquée. `levelReview` est la seule liste d'alertes commune; ne pas créer une seconde validation concurrente. Signaler prudemment (doute ≠ faute).
- Copier/reproduire un personnage, copier sa réaction FSM, renommer/supprimer états, acteurs ou blocs : mettre à jour les références typées. Étendre `entityUses`, `withoutEntities`, `copiedLogic`, retargeting, références de clips/sources et vecteurs de sauvegarde. Toute suppression d'une référence encore utilisée explique ses dépendances et permet d'ouvrir la ligne; retrait avec liens dans un seul undo, pas de cible silencieusement invalide.
- **Export jeu :** vérifier `level-reach.ts` et `game-export.ts` (qui élaguent des réactions/ressources non utilisées). Les blocs d'entrée FSM, leurs dépendances transitives, clips, sons, mémoires et cibles sont des références réelles/racines d'usage. Un bloc appelé seulement par FSM ne sera pas classé inutilisé ou élagué. Préserver les données de comportement et de physique; supprimer seulement metadata/UI non fonctionnelle selon politique d'export. Tester auteur→export→chargement→lecture→reprise.
- `Room` schema strict, sauvegarde/brouillon/export de niveau/version, chargement des familles et tests de validation adaptés. Les données existantes ne sont pas converties automatiquement.

## 9. Performance : critères chiffrés

- Cadence simulation actuelle 30 Hz; rendu 20 FPS cible, 30 FPS plafond (incluant previews). Pas de FPS à 60, pas de rendu supplémentaire par rAF, pas d'IA liée à la cadence d'image.
- Jeu : JavaScript initial cible ~450 ko, limite dure 500 ko du dépôt; note de budget si ajout > 1,5 ko; aucune dépendance lourde. L'atelier seul doit rester hors bundle jeu. Mesurer poids initial et famille ajoutée, pas seulement total brut.
- FSM : coût borné à 32 × 8 transitions sortantes maximum, événements filtrés par index, aucune recherche de chemin supplémentaire. Gardes condition seules à cadence réduite; temporisations, ordres et événements ne sont ni ralentis ni omis par profil graphique. Pas de création massive de tableaux par tick. Les profils graphiques ne changent pas la logique de jeu.
- Moniteur : diagnostic à la demande (2 Hz initialement). Mesurer séparément temps CPU FSM, décisions, transitions, appels / refus, temps navigation déjà existant, rendu et simulation. Journal circulaire borné de 32, pas de console incessante. Pas de diagnostic coûteux lorsqu'il n'est pas affiché.
- Bench avant/après sur carte identique, niveaux sans FSM et avec 1, 8, 16, 32 FSM actives, différentes familles; parcours déterministes et 3 exécutions selon `docs/03-performance.md` (échauffement 10 s puis 120 s). Cibler 20 FPS et contrat matériel low-spec; aucun coût de décision supplémentaire lorsque fonctionnalité absente. Objectif de conception supplémentaire pour la FSM seule : p95 CPU ≤ 0,5 ms/tick sur matériel cible pour le lot 32 acteurs; si non atteint optimiser/ajuster limites après mesure, sans abaisser la cadence d'une transition essentielle. Le résultat matériel doit être marqué NON QUALIFIÉ si non mesuré.
- Essai de fuites : 50 passages entre Personnages/Animer/Orchestrer/Meshs/Tester puis fermeture, absence d'accumulation monotone de listeners, textures, rendu ou mémoire après échauffement. Garder les règles de chargement du dépôt.

## 10. Stratégie de réalisation séquencée — tout fait partie de la V1

Les lots permettent des revues et tests locaux; **la V1 n'est déclarée terminée qu'après le dernier lot**. Ne pas reporter FSM ou physique R-01 à V2.

| Lot | Tâches | Livrable / critère de sortie |
|---|---|---|
| PERS-A — Navigation et socle | Coordinateur ateliers, liste, sélection R-01, route et liens, lazy-load, restauration | Tranche UI utilisable avec aspirateur et AGV (trajet), R-01 (fiche) et chien (sélection); en-tête et Tester conformes |
| PERS-B — Réglages mutualisés | Aspirateur/AGV d'abord : route, tâche Courier, variations et limites; puis chien, CLERK, Z-PET, slime, drone; gestes, perception, interactions et résumés dans Construire | Édition réciproque cohérente, anciennes cartes inchangées, aucune capacité fictive |
| PERS-C — FSM principale | Schémas stricts, machine bornée, événements/ordres/conditions, bloc d'entrée, UI états et liens, référence/export/snapshot | Pilote aspirateur et AGV puis scénarios chien/slime/CLERK/Z-PET et variantes mobiles, déterminisme et logique visible |
| PERS-D — Physique R-01 | Profil résolu, conduite, boost, traction, saut, aspect inertiel/suspension, test réel, réinitialisation | Valeurs historiques inchangées au défaut; surcharges effectives par forme et export/reprise |
| PERS-E — Coordination et diagnostic | Propriétaires des canaux, traçage, alertes, conflit de commandes, vue perception et suivi, moniteur | Démonstration marche/regard/geste/reprise et diagnostic fidèle au runtime |
| PERS-F — Recette finale | Tests intégration, compatibilité, budget, scènes Complexe, docs/ADR, nettoyage UI | Tous les critères d'acceptation atteints; pas de module fictif, ni de test sauté |

PERS-C et PERS-D peuvent être des lots autonomes après PERS-A/B (fichiers distincts si possible). Ne pas introduire de refonte hors sujet du moteur d'animation, de la physique des objets, des dialogues ou de l'architecture de ressources. Les branches et numérotations de documents suivent les règles AGENTS.md; aucune fusion automatique sans suite verte et validation du lot.

## 11. Cahier de recette (acceptation)

| ID | Test obligatoire | Résultat attendu |
|---|---|---|
| UI-01 | Sept ateliers 1366×768, titre long et tailles étroites | En-tête sans débordement; 7 noms visibles dès 1366; nom actif accessible sous seuil compact |
| UI-02 | Ouvrir rapidement A→B→Personnages, changer niveau pendant lazy-load, Cliquer Construire | Une vue active, sélection correcte, pas de réactivation tardive |
| UI-03 | Choisir R-01 depuis vue et arborescence; aller Animer/Personnages/Meshs/retour | Joueur reconnu, aucune fausse instance, sélection restaurée |
| UI-04 | Modifier portée/attente/courier depuis Personnages puis Construire/Orchestrer | Même document et même phrase, undo/redo unique |
| UI-05 | Geste associé à animation, voix ou réaction complexe/inactive | Le bon clip s'ouvre; conditions, activation, voix et règles sont préservées |
| UI-06 | Tester depuis Personnages; Éditer puis tester un autre atelier | Vrai Player, rendu/clavier corrects, acteur et volet restitués |
| MOB-01 | Aspirateur : trajet 1…12 points, cycle ouvert/fermé/signal, vitesse et attentes héritées, annuler/retirer un point | Trajet unique, legs et refs alignés, mêmes champs Construire et Animer |
| MOB-02 | Obstacle devant aspirateur/AGV, détour désactivé puis activé, sauvegarde et reprise | Attente/reprise réelles, aucun saut de point bloquant, aucune télémétrie fictive |
| MOB-03 | Aspirateur sur demande : suivi, arrêt, retour avec et sans trajet; inspecteur de transport | Courier distinct du trajet, pas de port/livraison ou de commande invalide, réglage visible Orchestrer |
| MOB-04 | Comparer AGV / porte-palette / transpalette / drone : charge compatible, largeur/masse/refus, signal, R-01 dessus, ascenseur | Limites de registre, collision et file de production préservées, conditions et refus explicites |
| MOB-05 | Copier trajet / tâche / preset FSM, changer modèle, supprimer signal/caisse, undo, export-reprise | Renvoi aux dépendances existantes, remappage atomique, pas de charge déduite par nom de modèle |
| FSM-01 | Graphe simple initial→suite, blocs d'entrée | Entrée initiale une fois, appels une fois par transition, sans moteur d'action parallèle |
| FSM-02 | Deux événements simultanés, priorités égales/différentes, temporisation et garde | Résolution stable, une transition/tick; absence d'événement perdu |
| FSM-03 | Ordre explicite pendant transition, cycle A↔B, ordre même état | Ordre au tick suivant, pas de récursion, no-op correct |
| FSM-04 | Bloc désactivé, référence manquante, garde/once, retour ou sortie | Refus/avertissement fidèle, pas de lancement hors règles |
| FSM-05 | Chien marche/regarde, geste des pattes, reprise; aspirateur suivi/retour optionnel; AGV charge/ascenseur; slime et guichet | Les familles existantes exécutent les capacités, aucun mouvement fictif ou double |
| FSM-06 | Sauvegarde/reprise à l'entrée/attente/transition | État, délai, commandes et événements repris de façon déterministe sans réexécution |
| FSM-07 | Copier personnage et blocs; supprimer état/cible/réaction | Références remappées, refus clair ou retrait atomique et undo |
| FSM-08 | Export réduit d'un bloc uniquement appelé par FSM | Bloc, clips et dépendances gardés, comportement identique |
| PHYS-01 | Carte historique sans profil comparée à état de référence | Même trajectoire/timing, sauts, gestes, collisions et état aux ticks de contrôle |
| PHYS-02 | Changement vitesse/R-01 100% puis 150%, trois modes | Vitesse effective attendue, taille/limites inchangées hors action échelle |
| PHYS-03 | Mesure accélération, freinage, rotation normale, boost et marche arrière | Valeurs modifiées réellement utilisées au tick fixe; limite connue de surface/charge |
| PHYS-04 | Adhérence sur sol glissant, pente, air; perte de contrôle | Application cohérente sans perdre règles actuelles ni faire tourner à travers des objets |
| PHYS-05 | Saut bref/chargé, plafond, chute, charge, réinitialisation | Hauteurs et contraintes correctes; ancien profil strictement rétabli |
| PHYS-06 | Inertie/suspension low-poly et modèle détaillé | Réponse visuelle différente mais continue; collision/position physique identiques; courses respectées |
| PHYS-07 | Export/reprise, changement de forme et niveau, séquence Animer | Profil du bon mode/niveau, pas de fuite de constantes globales; geste/approche cohérents |
| PERF-01 | Bench 0/1/8/16/32 FSM, mesures de poids | Respect limites et cadence; profil sans FSM ne charge pas moteur inutilement |
| PERF-02 | 50 allers-retours d'ateliers et previews | Pas de fuite ou rendu concurrent; diagnostic à la demande |
| COH-01 | Tous comportements automatiques et nouveaux champs dans Vérification/Orchestrer | Phrases exactes, liens précis, aucune logique cachée |

Tests à modifier/ajouter (noms de nouveaux tests indicatifs) :
- Tests unitaires `character-behavior.test.ts`, `character-behavior-save.test.ts`, `character-refs.test.ts`, `robot-physics.test.ts`, parité conduite et validation/schéma/export. Étendre `companion.test.ts`, `robots-courier.test.ts`, `robots-etages.test.ts`, `slime-scheduler.test.ts`, `entity-uses.test.ts`, tests robot/terrain/modes/animation appropriés.
- Playwright : `lab-ateliers-bar.spec.ts`, `test-from-ateliers.spec.ts`, `robot-inspecteur.spec.ts`, `robots-mobiles.spec.ts`, `animer-clerk.spec.ts`, `z-pet.spec.ts`, `liens-slime.spec.ts`, `tests/e2e/ui.ts` et nouveaux scénarios Personnages.
- Complexe : une zone d'essai avec aspirateur, AGV, AGV porte-palette/transpalette, chien, slime, CLERK/Z-PET et drone si compatible avec la scène; points de suivi, caisse, obstacle, ascenseur et piste de physique R-01 (sol neutre, sol glissant, pente, obstacle de saut). Respecter structure de la carte, plafonds et règles d'ajout de parties. Ne jamais modifier pour convenance un niveau de campagne validé.
- Exécuter typecheck, lint, tests unitaires, tests ciblés UI, build, `npm run budget:game`, `npm run budget:parts`, puis suite navigateur complète avant fusion. Utiliser la règle de tests ciblés du dépôt pendant les itérations. Indiquer commandes, résultats réels, défauts résiduels.
- Actualiser docs/références (Lab, capacités, logique, robot, aides et chemins UI), ADR et rapports status/couts conformément aux garde-fous du dépôt. Sur chaque évolution visible publier aperçu de branche selon le workflow existant et fournir trois gestes de recette.

## 12. Critère de livraison finale

La V1 est acceptée seulement si :

1. Le nouvel atelier est utilisable avec toutes les familles existantes prises en charge et avec R-01.
2. Un personnage à états peut être créé, exécuté et diagnostiqué depuis le Lab, et ses actions/conditions sont retrouvées dans Orchestrer.
3. Les paramètres physiques et visuels V1 de R-01 sont réellement appliqués et vérifiés dans le Player, réinitialisables et liés au niveau.
4. Les gestes restent éditables dans Animer, les ressources dans Meshs/ZIA/Sons, toutes les données d'instances dans le document commun, avec liens de navigation et historique.
5. Les anciens niveaux/exports/snapshots restent compatibles; les tests et budgets requis passent. Pas de fonctionnalités simulées, paramètres inertes, moteur concurrent ni promesse de FPS non mesurée.

## 13. Sources techniques à lire avant implémentation

Reprendre AGENTS.md et la documentation à la tête effective de main au début de chaque lot; tout écart entre documentation et code est résolu en faveur du code et documenté.

- [AGENTS.md](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/AGENTS.md), [norme Lab](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/103-norme-du-lab.md), [cohérence du Lab](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/140-coherence-du-lab.md), [architecture](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/02-architecture.md), [performance](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/docs/03-performance.md).
- [studio-shell](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/studio-shell.ts), [lab-editing](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/lab-editing.ts), [sandbox-editor](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/sandbox-editor.ts), [robot-settings](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/apps/robot-settings.ts).
- [puppets](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/puppets.ts), [clerk-moments](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/clerk-moments.ts), [reactions schema](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/reactions.ts), [runtime reactions](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/reactions.ts#L456-L499), [World : ordre du tick](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/world.ts#L4660-L4697), [familles](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/families.ts).
- [Moteur de conduite](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/tracked-drive.ts#L177-L252), [profils de forme](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/robot-body.ts#L76-L115), [dimensions/vitesse](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/robot.ts), [terrain/saut](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/terrain.ts#L7-L42), [World conduite](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/world.ts#L4418-L4495), [DriveFeel](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/drive-feel.ts), [SuspensionRig](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/rendering/suspension-rig.ts), [rig détaillé](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/rendering/robot-beta.ts).
- [Room](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/room.ts), [WorldSnapshot](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/runtime/world-snapshot.ts), [levelLogic](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/level-logic.ts), [builtinBehaviours](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/builtin-logic.ts), [game-export](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/game-export.ts), [entity-uses](https://github.com/glloq/AGI-R/blob/09edf36286b168123fde6f3bfc382e6d60a6a7ab/src/content/entity-uses.ts).

**Instruction finale d'implémentation :** livrer par tranches verticales utilisables, conserver les moteurs et comportements actuels, rendre les fonctions nouvelles réellement exécutables, et valider à la fin une V1 complète comprenant le moteur FSM et la physique R-01. Ne pas commencer par un panneau vide, et ne pas déclarer la V1 terminée avant la recette.
