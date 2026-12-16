# O00 — Audit initial du code réel et écarts V15
Date : 2026-12-15. Statut : EN ÉTUDE, audit statique avancé ; G0 non franchi. Référence immuable : [45ee94b](https://github.com/glloq/AGI-R/commit/45ee94be1272dbda754ba7f4650ac560b59c6902), branche étude avant modification O00. Aucun code de production modifié.

## Méthode et limites
Lecture via API GitHub du registre, des schémas, des principaux exécuteurs, de l'éditeur et de l'index logique, des scripts package.json ; listing des dossiers src/apps, src/content, src/runtime, tests et tests/e2e. Lecture directe du HTML V15 (SHA-256 e65cc591b3314e6ae12b4d30f946d489b50872d26d78efd271001fc43bb04290, lignes 1041–1069). Pas de checkout local : git ls-remote échoue (DNS github.com), Node local v22.16.0 alors que package.json exige >=24 <25. Les suites du dépôt, captures de l'UI réelle et mesures de baseline n'ont pas été exécutées. L'audit ne prétend pas couvrir toutes les implémentations de World/session ni toutes les branches parallèles. La recherche de branches « automat » a retourné la branche d'étude et un curseur ; inventaire complet restant à faire.

## A. Architecture actuelle prouvée
Liens relatifs vers les fichiers de cette branche ; lignes relevées au commit de référence.

| Composant | Preuve | Conclusion |
|---|---|---|
| Atelier | [index.ts](../../src/apps/automation-editor/index.ts#L37-L112) | Deux modes réactions/câblage ; préférences de vue, largeur, zoom, colonne logique/arbre ; dock vertical, vue 3D/plan et mode grand. Ne pas supprimer le contexte spatial. |
| Graphe | [graph-view.ts](../../src/apps/automation-editor/graph-view.ts#L54) et #L295 | Canvas 2D et dessin planifié via requestAnimationFrame ; ne pas remplacer par DOM/SVG de la maquette sans preuve. |
| Gestes | markup index.ts L103–110 ; graph-gestures.ts, context-menu.ts (présence) | navigation clavier, L pour fil, F2, menu, zoom, duplication. Consolider avant ajout. |
| Logique globale | [logic-index.ts](../../src/apps/automation-editor/logic-index.ts#L15-L38), [level-logic.ts](../../src/content/level-logic.ts#L15-L56) | 7 familles : réaction, règle, animation, terminal, mémoire, message, objectif ; sélection objet, « Le commandent / Il déclenche / Le lisent », avertissements et accès à l'atelier propriétaire. Réutiliser cet index pour Auteur/Système/Arbre. |
| Monde/plan | index.ts L63–69 et L71–112 | Plan 2D natif déjà accessible et mémorisé ; réutiliser ses marqueurs et sélection. |
| Signal | [room.ts](../../src/content/room.ts#L596-L677), [signals.ts](../../src/runtime/signals.ts#L78-L123) | 63 types déclarés, booléen/nombre, une sortie par mécanisme, entrées nommées ; ordre calculé, cycle combinatoire refusé, parcours global par evaluate. Pas de fil texte/image/son/événement dans ce contrat. |
| Réaction | [reactions.ts contenu](../../src/content/reactions.ts#L184-L214), #L256–375 | Déclencheurs et étapes distincts ; fiches stockées, répétition/si et parallélisme via timing ; rerun ignore/restart/queue, once, enabled, lock move/all. |
| Exécution | [runtime/reactions.ts](../../src/runtime/reactions.ts#L31-L63), #L97, #L400–441, #L614–673 | Host natif ; compilation en ops, déclencheurs évalués au pas, actions, messages, conditions stats/ZIA ; journal borné 200 (L184). Ne pas créer un interpréteur concurrent. |
| Bus | [world-events.ts](../../src/runtime/world-events.ts#L5-L40) | signal changé, message nommé, événement terminal ; origine et correlation sur messages. Ne pas assimiler un événement à un booléen persistant. |
| Test | [test-tools.ts](../../src/apps/automation-editor/test-tools.ts#L12-L38), #L65–95 | Test réel pause, un pas, vitesse 0,25/0,5/1/2, lancement animation, forçage de nœud sélectionné ; pas d'écriture dans la salle. Étendre, ne pas refaire. |
| Capacités R-01 | [runtime/capabilities.ts](../../src/runtime/capabilities.ts#L8-L145), [level-settings.ts](../../src/content/level-settings.ts#L7-L55) | Propriétaire unique RobotCapabilities, sources start/disk/off, known, acquired, faulty, suspended, inUse ; HUD sur changement. Ne pas créer quatre booléens concurrents. |
| Robot/caméra | [animation/schema.ts](../../src/content/animation/schema.ts#L78-L99), réactions L293–310, L359–375 | 10 commandes R-01 (goto, turn, look, head, jump, lamp, interact, grip, react, gesture), plans shot/camera-back, lock move/all. Contrôles de mouvement réels et timeout pour goto/turn. |
| ZIA | réactions L71–115, L311–336, runtime ReactionHost L45–61 ; [zia-step-fields.ts](../../src/apps/automation-editor/zia-step-fields.ts#L29) | Messages, humeur, choix→message, image, direction, affection, réseau, scores ; conditions sur humeur, historique, stats, affection, mots entendus. Exploiter les champs natifs. |
| Stats | [play-stats.ts](../../src/content/play-stats.ts#L21-L48) | 22 statistiques typées : temps, essais, déplacement, batterie, interactions, photos, objectifs, pièces, ZIA. Distinction par partie vs par énigme à vérifier. |
| Sauvegarde/export | [world-snapshot.ts](../../src/runtime/world-snapshot.ts#L35), [game-export.ts](../../src/content/game-export.ts#L150-L200), [schema-version.ts](../../src/content/schema-version.ts#L1-L20) | snapshot natif, élimination de ressources inutilisées déjà présente, migrations ordonnées à partir de v98 ; liste 2 conversions à ce commit. Respecter règle merge=union et régénération, aucun nouveau format de niveau parallèle. |

### Inventaire des ports natifs
[Catalogue exhaustif des 63 déclarations de ports](O00-catalogue-ports.md), extrait de room.ts. Ce catalogue couvre le schéma, pas les preuves d'effet dans World pour chaque port. Les IDs, type, direction, optionalité et caractère delayed/interactive sont établis ; unité, défaut, propriétaire de commande réel, coût, test par port et effet gameplay restent à valider en O00b. Une sortie unique par mécanisme n'est pas une limitation graphique des futurs objets configurables mais une limite du modèle natif à respecter.

## B. Catalogue fonctionnel CAP : classification initiale
E = existant prouvé au schéma/API cités ; X = candidat à exposer via adaptateur, vérification du point d'autorité requise ; D = besoin de développement si retenu et absence confirmée ; ? = non vérifié. Aucun D ne signifie absence certaine dans tout le dépôt.

| CAP | E (natif) | X / D / ? |
|---|---|---|
| 01 Monde | zone, capsule, porte, capteurs, sortie ; propriétés animées via réactions | X sélection et localisation via plan/arbre ; ? visibilité/physique indépendante, spawn, reset par objet |
| 02 Mécanismes | catalogue ports ; door in/out, conveyor in/reverse/speed/out, articulated in/value | X exposer ports compatibles ; ? vérins/AGV spécifiques, fins de course multiples |
| 03 R-01 | commandes robot, événements capsule charging/charged, stats batterie | X batterie courante via stats, état mouvement/transport ; ? commande recharge directe |
| 04 Capacités | 8 IDs + 7 ops ; source, état, HUD et acquisition natifs | X lectures spécifiques depuis graphe, événements d'utilisation ; pas de doublon de états |
| 05 Joueur | lock move/all, stats et historique, activated sur objet | X action joueur/zoom observé ; ? restrictions par touche, inactivité |
| 06 Caméra | shot, camera-back, caméra virtuelle et commandes look | X mode/FOV/rotation via contrats caméra à auditer ; ? écriture arbitraire FOV |
| 07 HUD | say titre/note, HUD capacités, scores | X éléments existants ; ? masquage HUD/réticule, objectif texte direct, confettis/flash génériques |
| 08 ZIA | réactions zia, zia-network ; conditions et champs dédiés, terminal | X présentation centralisée ; ? contrôle moustache indépendant et priorité interruption |
| 09 Énigmes | mémoire/compteur, séquence, seuil, temporisation, capteurs optiques, objectifs | X blocs métier à partir de primitives ; ? tolérances, méthodes alternatives et métriques par épreuve |
| 10 Sons | sound(cue), speaker, sound-editor présent | X registre des recettes et IDs à auditer ; ? paramétrage runtime par réaction |
| 11 Animations | play/stop/pause/resume/rewind, wait-clip, controller 8 entrées, state/value | X sélection et provenance ; ? arbitration détaillée |
| 12 Progression | objectifs-done, mémoires keep, stats, snapshot | X vue objectifs et checkpoints ; ? opérations de progression explicites |
| 13 Données | bool/nombre, flag/counter/steps, messages et events terminaux, contrôles et listes | D seulement si retenu : nouveaux types de fils ; texte/image/son sont d'abord paramètres/références typées dans les fiches |
| 14 Environnement | animate, behave, motion, light, lamp | X lier au registre propriété ; ? effets fonctionnels vs décoratifs exhaustifs |
| 15 Export | pruning références déjà implémenté | X analyse coût et séparation métadonnées ; ? format modules et migrations |

## C. V15 contre Lab — décisions de cadrage révisées
V15 : quatre groupes d'objets virtuels (robot contrôle 7 ports, capacités 8, caméra 5, HUD 4 ; 24 candidats). Tous simulés. Le fichier porte une sauvegarde JSON propre au prototype ; ne pas importer ce format dans le jeu sans conversion prouvée.
- Robot battery : utiliser stat battery-left et vérifier cadence/conditions de lecture. moving/carrying/interaction : aucun port universel natif établi. movement/interact : lock move/all dans les réactions n'est pas une commande persistante identique. recharge : événement capsule natif, commande non confirmée.
- Capacités zoom/photo/grip : adapter respectivement zoom/camera/gripper et opérations natives enable/disable/grant ; ne pas confondre visible, installé, utilisable, actif. diskState/disk : lecteur/disquette à auditer, photoMemory n'est pas un lecteur générique.
- Caméra firstPersonState/firstPerson/fov/look/zooming : candidats ; shot et camera-back existent, aucune équivalence exacte établie avec ces cinq ports.
- HUD message : say avec durée et style, pas texte continu. hud/crosshair/hint : à vérifier, pas de port déclaré par la preuve actuelle.
- Les objets multiports de la V15 peuvent devenir des regroupements de **vues** de ports natifs et actions de réaction. Pas de cadre fonctionnel cachant plusieurs entités sans équivalence. États continus bool/number vs événements et actions restent distincts.
- La V15 privilégie graphe plein écran. Le Lab a déjà fiche de réaction, graphe Canvas, aperçu et Plan 2D. Étudier l'hybride et des modes focus ; ne pas décréter un remplacement.

## D. Plan de complément O00b
1. Checkout du commit et Node 24, inventaire des branches liées et état des tests CI ; audit complet World/session, registre des propriétés animation, bus, ZIA, terminal, objectifs, sauvegarde/export, audio, rôle des ateliers et schema des pièces.
2. Enrichir chaque port avec unités/valeurs par défaut, propriétaire, validation, effet runtime, preuve et tests. Vérifier ports joueurs proposés un par un, puis distinguer E/X/D. Examiner les tests existants pour couvrir les assertions ; pas de conclusion négative sans recherche.
3. Démarrer Lab réel sur fixtures ; capturer 1366×768 et 1440×900, compter gestes UX-01–15, noter modes de navigation, contexte de vue, contraintes sur clavier.
4. Exécuter npm ci avec Node 24, npm run typecheck, suites ciblées et tests e2e ; enregistrer commande, SHA, résultats, capture. Si échec, documenter au lieu de déclarer PASS.
5. Mesurer coût initial avant changement : bench:reactions, bench:sim, budget:game, latence éditeur, idle/rafale, mémoire. Validation auteur et matériel distinctes.
6. Revoir docs 01/02/03/04/05/06. G0 reste BLOQUÉ tant que baseline et écarts critiques ne sont pas établis. Préparer O01 sur cette base mais pas de développement majeur.

## E. Tests repérés, non exécutés
Unitaires : reactions, reaction-chaos, reaction-motions, reaction-shots, logic-blocks, state-links, wiring-graph, wiring-edit, wiring-rules, wiring-copy, rule-conversion, level-logic, capabilities, capability-hud, robot-modes, zia-game, play-stats, game-export, game-package, room-migration, schema-migration-order, signal-equivalence.
E2E : automation-editor, automatiser-plan, logique-niveau, reactions, reaction-motions, capabilities, capability-hud, robot-view, robot-start, zia-atelier, zia-jeu, why, test-from-ateliers, panneaux-trois-colonnes, game-export, fin-de-niveau.
Scripts constatés package.json L5–26 : test, typecheck, lint, build, test:e2e, bench:sim, bench:anim, bench:reactions, bench:terminals, bench:audio, audit:imports, budget:game, game:package.
