# O00b — Autorités, contrats runtime et comportements du joueur
Date : 2026-12-15. Référence : 37565698cc985c1204e3ff38434b24c6e2263565. Audit statique complémentaire. G0 reste NON FRANCHI : ni checkout, ni exécution Lab, ni benchmarks. Les tests cités existent et ont été repérés par lecture de leurs titres, non exécutés. Aucun changement de production.

## 1. Sémantique à conserver (constats vérifiés dans le code)
| Domaine | Autorité / preuve | Comportement établi | Conséquence UI |
|---|---|---|---|
| Signal / entrée | [World](../../src/runtime/world.ts#L1782-L1854), [SignalGraph](../../src/runtime/signals.ts#L78-L123) | signalValue lit la valeur propagée ; inputValue suit une source ; force est un override de test, non sauvegardé ni rejoué | afficher valeur mesurée, source, consigne et forçage séparément ; pas de deuxième registre de signaux |
| Validation des fils | [room.ts](../../src/content/room.ts#L1679-L1698) | sortie/type compatibles, une seule connexion par entrée ; cycles combinatoires et dépendances optiques contrôlés | menu compatible et diagnostic avant commit ; ne pas interdire tous les cycles sans considérer le modèle natif |
| Réaction | [validateReactions](../../src/content/reactions.ts#L540-L568) | set/toggle/pulse/set-number valident type, existence, objet non logique, refus si entrée déjà câblée | une entrée a un maître de type fil ou réaction ; ne pas prétendre qu'une seule réaction peut commander une entrée : audit de la suite et des écrivains requis |
| Commande physique | [commitOutputs](../../src/runtime/world.ts#L3742-L3769) | transaction, rollback des valeurs/signaux/optique si collision robot ou bloc ; événements et objectifs seulement après commit | distinguer demandé/accepté/refusé ; ne pas afficher « ouvert » sur simple envoi |
| Attente de commande | [Reactions.flush](../../src/runtime/reactions.ts#L708-L722) | réessaie les entrées en attente aux ticks suivants ; si batch refusé, essaie les commandes individuellement | statut EN ATTENTE (si observable), explication et provenance ; pas de retry supplémentaire de l'éditeur |
| Conflit animation/fil | [levelLogic](../../src/content/level-logic.ts#L265-L295) | avertissement explicite « ce qui écrit en dernier l’emporte » | ne pas afficher protection absolue ; lister toutes les sources, proposer correction |
| Ordonnancement | [World](../../src/runtime/world.ts#L3130-L3195) | capteurs/temps/clocked avant réactions ; terminaux après réactions ; messages de ce tick entendus au prochain ; flush bus, activité, statistiques après | chronogramme en ticks, pas de propagation événementielle instantanée inventée |
| Arrêt réaction | [Reactions](../../src/runtime/reactions.ts#L267-L296) | halt arrête exécution et clips possédés (behave jusqu'à fin), les commandes déjà faites restent ; lock calculé sur réactions en cours | « arrêter » ≠ « annuler les effets » ; reset explicite selon système |
| Forçage | [World.force](../../src/runtime/world.ts#L1805-L1823) | accepte un mécanisme existant, force sa valeur, déclenche commit ; non sauvegardé | filtrer strictement les types à l'UI ; distinguer test du jeu |
| Objectifs | [World.checkObjectives](../../src/runtime/world.ts#L897-L914), [room.ts](../../src/content/room.ts#L1591-L1604) | étapes sur bool/nombre/mémoire, tolérance numérique, ordre, observation par changement | réutiliser objectifs existants, pas de bloc parallèle ; tolérance existe |
| Export | [game-export](../../src/content/game-export.ts#L150-L200), [level-container](../../src/content/level-container.ts#L19-L43) | pruning natif, conteneur .agir JSON + bin | exporter les données du Lab via pipeline ; pas de nouveau format V15 |

## 2. Robot, joueur, caméra et HUD — catalogue exploitable
E-RUNTIME = lecture d'un point d'autorité, existence du comportement établie par source ; X = candidat à exposer, pas un port déjà raccordé ; E-REACTION = action/déclencheur natif ; ? = interface complète à vérifier.
Les IDs ci-dessous sont des identifiants documentaires, pas de nouveaux IDs runtime.

| ID | Lecture / action | Type/unité et garde | Autorité | Exposition |
|---|---|---|---|---|
| R01 | Batterie charge | charge null si aucune règle ; sinon capacité × startPercent/100 (défaut 100) ; level 0..1, sans règle 1 | [RobotBody](../../src/runtime/robot-body.ts#L135-L173) | X lecture directe ; distincte de stat battery-left |
| R02 | Batterie vide | bool, charge non null et <=0 ; actions alimentées refusées | [World.apply](../../src/runtime/world.ts#L1282-L1301) | X lecture ; jamais bypass |
| R03 | Recharge capsule | événement charging/charged, à l'arrêt, capsule ouverte, sur contacts, hors chute, réserve | [World.stepCapsules](../../src/runtime/world.ts#L757-L792) | E-REACTION ; commande recharge arbitraire non prouvée |
| R04 | Position / cap / mouvement | position native X,Y,Z ; heading et moving ; pose anime expose turning | [World](../../src/runtime/world.ts#L2178-L2261) | X lecture ; moving inclut transport par convoyeur, pas preuve de commande joueur |
| R05 | Mode robot | mode autorisé, refus off/space/battery ; repli batterie <=5% selon règle | [World.modeRefusal](../../src/runtime/world.ts#L2847-L2887) | X lecture + commande candidate via validation ; ne pas inventer un mode « normal » |
| R06 | Lampe | bool ; allumage soumis à capacité et surchauffe, extinction toujours possible dans perform | [World.perform](../../src/runtime/world.ts#L1303-L1330) | E-REACTION robot lamp ; puissance boost 0/1 via WorldAction, X pour auteur |
| R07 | Tête / visée | aim radian WorldAction ; commandes look en degrés, clamp mode ; head +/- par pas | [World.animationHost](../../src/runtime/world.ts#L2240-L2260) | E-REACTION look/head ; inspector unités explicites |
| R08 | Saut | power 0..1, garde native | [WorldAction](../../src/runtime/world-snapshot.ts#L210-L220) | E-REACTION jump |
| R09 | Interaction / pince | interact entity, grip toggle ; action peut échouer | [World.animationHost](../../src/runtime/world.ts#L2240-L2255) | E-REACTION ; ne pas promettre commande saisir/relâcher absolue |
| R10 | Objet transporté | carriedItem / carriedCount = inventaire ; pince physique distincte (gripper.held) | [World](../../src/runtime/world.ts#L1740-L1747), [syncActivity](../../src/runtime/world.ts#L1266-L1273) | X lectures distinctes |
| R11 | Photo / mémoire | photo content géométrique, pas pixels ; memorize, photo-undo, projector change, contrôle capacité | [WorldAction](../../src/runtime/world-snapshot.ts#L190-L205), [perform](../../src/runtime/world.ts#L1346-L1363) | X action auteur candidate ; pas dans robotCommandSchema actuel |
| R12 | Disquette / console | console power/insert/eject ; terminal et réponse séparés | [WorldAction](../../src/runtime/world-snapshot.ts#L178-L232) | X pour auteur ; utiliser validation et ressources existantes |
| R13 | Capacités | 8 IDs ; can/status/known/installed/active ; off ne peut être contourné | [World](../../src/runtime/world.ts#L1753-L1768), [RobotCapabilities](../../src/runtime/capabilities.ts#L44-L145) | E-REACTION ops, X lecture avancée |
| R14 | Déplacement scripté | goto/turn avec timeout ; look/head/jump/lamp/interact/grip/react/gesture | [robotCommandSchema](../../src/content/animation/schema.ts#L78-L99) | E-REACTION ; ne pas téléporter pour simuler |
| R15 | Verrou joueur | none/move/all ; maximum capsule/cinématique/réaction | [controlLock](../../src/runtime/world.ts#L888-L895) | X état et provenance ; pas de sliders priorité arbitraires |
| R16 | Exceptions verrou | apply refuse actions si verrou, move laisse aim ; ZIA et sortie terminal ont exceptions ; batterie vide traitée avant | [World.apply](../../src/runtime/world.ts#L1282-L1301) | X diagnostic exact ; « move » n'est pas seulement interdiction de translation |
| V01 | Première personne | firstPerson session ; entrée/sortie conserve orientation tête ; heldView capsule/conduit/repli restaure vue précédente | [session.ts](../../src/apps/session.ts#L1120-L1129), [L1227-L1240](../../src/apps/session.ts#L1227-L1240) | X observation / commande à étudier ; n'est pas état de World |
| V02 | Zoom/FOV | session viewZoom, binoculars, limites LENS et 12..38 pour jumelles ; capacité zoom | [session.ts](../../src/apps/session.ts#L247-L248), [L1791-L1795](../../src/apps/session.ts#L1791-L1795) | X état de présentation, pas fil natif |
| V03 | Plan cinématique | shot, camera-back, caméra virtuelle ; pose cinéma prioritaire sur vue joueur | [reactions.ts](../../src/content/reactions.ts#L293-L310), [session.ts](../../src/apps/session.ts#L1069-L1105) | E-REACTION ; test reprise/annulation |
| V04 | Activité HUD | session met active camera/zoom/jump/notebook/photoMemory, World lamp/projector/gripper ; flush sur changement | [session.ts](../../src/apps/session.ts#L894-L911), [World](../../src/runtime/world.ts#L1266-L1273) | X observation, pas autorisation ni trigger fiable sans contrat |
| V05 | Message HUD | say texte 1–200, 0,5–30 s, title/note ; même texte remplacé, expiration au tick | [reactionHost](../../src/runtime/world.ts#L854-L885), [schema](../../src/content/reactions.ts#L256-L268) | E-REACTION ; pas texte continu |
| V06 | Réticule/HUD global/effets | aucun contrat auteur complet établi dans les passages lus | session et HUD natifs à examiner | ? ; ne pas maquiller comme opération réelle |
| J01 | Temps/essais/batterie/photos/etc. | 22 stats, unités natives ; value renvoie 0 si absente ; mises à jour après réactions | [PlayStats](../../src/runtime/play-stats.ts#L64-L121), [World](../../src/runtime/world.ts#L3173-L3195) | E-REACTION condition stat ; X avertissement si non enregistrée |
| J02 | Temps par pièce | roomTimes si time enregistré ; identifiant world.room via ZIA roomAt | [PlayStats](../../src/runtime/play-stats.ts#L99-L115) | X lecture par pièce/énigme ; pas de condition native prouvée |
| J03 | ZIA | post, réseau, humeur, affection, heard, histoire ; réponses message ; attente réseau | [reactionHost](../../src/runtime/world.ts#L854-L885), [World tick](../../src/runtime/world.ts#L3173-L3187) | E-REACTION ; X diagnostic attente réseau |

Note importante : le statut « active » de caméra peut signifier vue robot, et celui de zoom une vue zoomée ou jumelles ; cela ne prouve pas une capture ni un événement d'utilisation. La condition d'un tutoriel doit définir précisément l'action observée.

## 3. Propriétés du monde : 12 propriétés déclarées
Source [animation/properties.ts L29–174](../../src/content/animation/properties.ts#L29-L174). Ce registre contient unités, bornes, pas, contrôle, neutralité, interpolation, additive, impact et raison d'indisponibilité. Il doit alimenter l'inspecteur, sans dupliquer les limites.
| ID | Type / bornes | Domaine | Conséquence |
|---|---|---|---|
| motion.offset | vec3, -50..50 m, pas .05 | selon solidité | collision possible, garde native |
| transform.rotation | vec3, ±36000°, pas 1 | visuel | collision ne tourne pas |
| transform.scale | vec3, .01..20, pas .05 | visuel | collision inchangée |
| light.on | bool | fonctionnel | capteurs et indices ; refus si déjà commandé |
| light.intensity | 0..4 ×, pas .05 | visuel | capteurs inchangés |
| light.color | couleur | visuel | pas d'effet optique fonctionnel établi |
| material.emission | 0..4 ×, pas .05 | visuel | lueur seulement |
| material.color | couleur | visuel | apparence |
| material.opacity | 0..1, pas .05 | visuel | solide reste obstacle |
| visible | bool | visuel | ne pas masquer indice nécessaire |
| uv.offset | vec2 ±1000 tours, pas .05 | visuel | défilement, aucun déplacement géométrique |
| model.part | 0..1, pas .01 | visuel | modèle importé articulé |

Attention à ne pas confondre visible propriété d'animation et World.visible (inventaire, marquages et coulisses). Afficher « visuel » / « jeu » / « selon solidité » au choix, avant l'écriture. La définition exacte d'indice critique doit rester celle du projet.

## 4. Portées et sauvegarde
[Journey](../../src/runtime/journey.ts#L99-L146) garde des World par salle de campagne et partage acquired/globals via worldOptions ; checkpoint v3 inclut snapshots de tous les mondes, tentatives, arrivées, sac, carnet, photos. [enter/restartActive](../../src/runtime/journey.ts#L304-L355) transfère objets et crée un World neuf pour le nouvel essai de la salle active, autres salles conservées, capacités acquises conservées. Ne pas confondre pièce du plan dans un Room et salle World de campagne. Aucune hypothèse de bus inter-World instantané ni de tick des salles inactives. Vérifier la gestion des mémoires keep et des variables globales séparément. Un identifiant de feuille UI ne définit pas la durée de vie runtime.

## 5. Hypothèses UX à éprouver
- Vue objet : état, consigne, source, propriétaire, commande pending/refusée, mode test, impact visuel/fonctionnel.
- Vue R-01 : identité physique et états de capacité natifs ; commandes groupées par intention, lecture de la batterie directe distincte de stats ; mode autorisé/refusé avec raison.
- Vue caméra : deux couches (vue joueur retenue et plan actif) ; verrou combiné et raison capsule/cinématique/réaction. Expliquer « arrêter » vs « restaurer ». L'exposition de pending et des propriétaires détaillés est à étudier, pas présumée accessible.
- Vue progression : filtre par portée explicite, distinguer stats activées/désactivées, instant présent/dernier tick, temps partie/pièce/épreuve, objectifs et mémoires.
- Simulation : au pas réel, montrer ordre capteurs → logique → réactions → terminal → bus → stats. Pas de faux résultat après commande qui échoue.

## 6. Tests existants repérés (NON EXÉCUTÉS)
| Fichier | Tests présents / couverture déclarée par titres |
|---|---|
| [reactions.test.ts](../../tests/reactions.test.ts#L39-L201) | maître unique, relance, messages au pas suivant, garde-fou, sauvegarde attente, commandes persistantes |
| [capabilities.test.ts](../../tests/capabilities.test.ts#L30-L149) | off même acquis, disk, snapshot, campagne et nouvel essai |
| [capsule.test.ts](../../tests/capsule.test.ts#L57-L275) | plein en 8 s dans fixture, réserve, recharge interrompue en roulant, événements, façade et vue robot |
| [play-stats.test.ts](../../tests/play-stats.test.ts#L21-L91) | stats sélectionnées, sauvegarde, ZIA après cinq chocs |
| [reaction-shots.test.ts](../../tests/reaction-shots.test.ts#L27-L79) | cadrage, obstacles, cas impossible |
| [level-logic.test.ts](../../tests/level-logic.test.ts#L13-L77) | index des systèmes et contrôles croisés |
| [automatiser-plan.spec.ts](../../tests/e2e/automatiser-plan.spec.ts#L7) | plan et sélection |
| [robot-view.spec.ts](../../tests/e2e/robot-view.spec.ts#L5-L157) | caméra/zoom/photo/mémoire et capacité |
| [game-export.test.ts](../../tests/game-export.test.ts#L30-L167) | parité monde tick à tick, élimination, données éditeur |

Compléments nécessaires : conflit entre réactions et animation, diagnostic commande refusée/pending/retry, arrêt avec commande durable, verrou combiné capsule/réaction/cinématique + interruption, stat absente vs vraie valeur 0 et décalage d'un tick, usage zoom distinct du HUD, propriété visuelle sans effet puzzle, passage pièce/World et reset, ports optionnels et erreurs. Couverture existante à confirmer dans corps des tests et CI, sans doublons.

## 7. Reprise et limites
Nouvelle tentative locale : node v22.16.0, git 2.47.3 ; git ls-remote https://github.com/glloq/AGI-R.git refs/heads/study/automatiser-orchestrateur → Could not resolve host: github.com. Node 24 exigé. Aucun test exécuté. Aucun coût chiffré sans mesure. Les preuves détaillées ci-dessus complètent O00a mais ne couvrent pas encore les 63 mécanismes port par port (défauts, unités, gardes, coûts), audio/terminaux/animation arbitrage complet, toutes branches, ni baseline UX. Prochaine action : O00c, audit ciblé mécanismes et audio/terminaux, préparer script de qualification sur checkout compatible ; O01 peut être esquissé mais non validé tant que G0 ouvert.
