# 06 — Journal de l'étude et reprise
Révision 0.1.

## Cadrage initial — 2026-12-15
Statut : documentation initiale créée sur study/automatiser-orchestrateur, à partir de main. Aucune modification du moteur.

### Constats sourcés
- README et guide 42 : coexistence de réactions stockées et liens d'état/câblage ; mémoires, messages, navigation depuis objets, actions caméra et robot, diagnostic et test.
- Étude 45 : l'ancienne traduction systématique vers le graphe a causé des problèmes UX ; préserver les réactions écrites telles quelles.
- Étude 46 et guide 40 : gestes simples dans Automatiser, chorégraphies/poses et courbes dans Animer ; éviter duplication.
- Étude 62 : besoin central de répondre à « qui fait quoi ? » entre ateliers.
- Docs 03 : contrat 20/30 FPS et qualification sur matériel distincte de CI.
- V13–V15 : prototypes autonomes, non intégrés ; V15 démontre interfaces robot/vue. Niveaux de preuve à vérifier.

### Décisions de cadrage proposées
D-001 : conserver coexistence sémantique réaction / état, comparer les vues ; pas de moteur supplémentaire.
D-002 : branche unique de suivi, lots réversibles, documentation UI/UX vivante.
D-003 : prioriser catalogue réel et UX avant ajout de ports ; distinguer besoins et existence.
D-004 : réutiliser arborescence, plan, historique et persistance Lab ; éviter nouvelles sources de vérité.
D-005 : validation auteur avant refonte majeure et mesures avant claims de performance.
Ces décisions sont des choix de cadrage, pas de nouveaux ADR validés. Les règles existantes restent en vigueur.

### Points non validés
Audit TypeScript et tests, catalogue exhaustif, source des prototypes à versionner si disponible, état exact des branches de développement concurrentes, mesures de référence, arbitrages de portées, choix de vue par défaut, qualification auteur/matériel.

### Prochaine reprise : O00
1. Identifier commit de départ et branches liées à Automatiser ; lire ADR et guides complets, vérifier package.json et structure.
2. Inventorier src/apps/automation-editor/, content/room.ts, wiring, reactions, terminaux, runtime/signals, robot, caméra, animation, HUD, audio, progression, sauvegarde/export, composants Lab, tests et scènes (chemins à confirmer).
3. Relever les ports et commandes réels avec preuves ; comparer V13–V15 et interface réelle ; classifier les écarts.
4. Capturer baseline UI et UX, exécuter les tests pertinents ; consigner résultats et limites.
5. Mettre à jour 01/02/03/04/05, ajouter entrée au journal et commit. O01 reste bloqué tant que les inconnues critiques ne sont pas documentées.

## Modèle à ajouter à chaque lot
- Lot / date / commit de départ et de fin / état :
- Objectif et sources exactes :
- Audit des capacités et écarts :
- Alternatives évaluées / décision / risques :
- Révision UI (02) :
- Révision UX (03) :
- Catalogue et contrat (01) :
- Maquette, captures et validation auteur :
- Fichiers et comportement modifiés :
- Tests et mesures (05) :
- Limitations et régressions :
- Gate obtenu, reste à faire et prochain lot :

## O00a — 2026-12-15
Départ 45ee94be1272dbda754ba7f4650ac560b59c6902. Statut : audit statique avancé, G0 NON FRANCHI. Ajout [O00-audit](O00-audit.md) et [catalogue de ports](O00-catalogue-ports.md). Révisions UI/UX 0.2 et périmètre : 63 mécanismes, fils bool/nombre, une sortie ; réutiliser GraphView Canvas, Plan 2D, levelLogic, test-tools, RobotCapabilities, ReactionHost, conditions stats/ZIA et export. V15 contient 24 ports candidats et une simulation autonome, aucune preuve d'intégration. Choix de conception : contrat d'affichage/adaptateur avant extension du schéma, ne pas assimiler événements/ressources aux fils. Pas de code modifié. Limitations : checkout indisponible (DNS), Node local 22 contre 24 requis, aucun test ni benchmark exécuté, pas de captures Lab ni essai auteur. Prochaine reprise O00b : compléter inventaire runtime par port, branches, tests, baseline et preuves sur environnement compatible ; voir section D de l'audit. O01 reste conditionné à G0.

## O00b — 2026-12-15
Départ 37565698cc985c1204e3ff38434b24c6e2263565. Ajout [O00b-autorites-runtime.md](O00b-autorites-runtime.md), révision cibles UI/UX et périmètre 0.3, tests S19–25. Faits : rollback collision et retry natif, distinction état/commande, lock max capsule/réaction/animation, stop non rollback, capacités distinctes session/World, stats après réactions et 0 absent, 12 propriétés typées avec impacts, Journey persiste les autres mondes. Aucun nouveau code. Node v22.16.0 et git DNS bloqué reproduits. Tests existants repérés, aucun exécuté. G0 NON FRANCHI. Reprise O00c pour complément ports mécanismes, audio/terminaux, branches et plan de qualification. Ne pas traiter les candidats d'exposition comme interfaces déjà branchées.

## O00c — 2026-12-15
Départ b28f483bda0a0c5e7cac534d69360afcf0d779ac. Ajout [O00c-mecanismes-ressources.md](O00c-mecanismes-ressources.md) et [O00c-qualification.md](O00c-qualification.md). Révisions UI/UX/périmètre 0.4, scénarios S26–S32. Points clés : registres exhaustifs natifs et mots d'action, signalKind distinct output, convoyeur.out présence, audio 13 cues vs 14 banque et variant IDs non exposés, terminaux 14 événements/16 ordres, portées variables et garde-fous, plafonds Room. CI main [49413495586](https://github.com/glloq/AGI-R/actions/runs/49413495586) réussite, code identique à la branche (diff docs uniquement) ; pas de tests relancés. 101 branches listées, candidates à auditer avant reprise code. Limites précédentes checkout/Node non résolues dans cette étude, pas de mesure UI ni matériel. G0 partiel, NON FRANCHI. Prochaine reprise : O01 étude préparatoire du contrat sur preuves O00, qualification restante bloquante avant intégration. Aucun code modifié.

## O01 — 2026-12-15
Départ df10d44c2c4d7b2f765cc96808fa605441f45ed7. Ajout O01a contrat et O01b feuilles/modules/portées. UI/UX/périmètre révision 0.5 ; scénarios S33–S42. Choix proposé C : façade d'édition sur Room et moteurs natifs, pas de graphe exécutable universel ; transaction editor.commit et validation, remplacement fil explicitement confirmé. Feuilles/cadres/sous-nœuds = projections, modèle de copie basé sur duplicateMontage/retargetReaction et audit des références, instance partagée différée. Aucun code ni migration. G0 partiel et G1 non validé, qualification locale et auteur absentes. Prochaine reprise O02a : trois maquettes comparables, mêmes scènes, parcours et mesures ; compléter O00 avant intégration O03. Ces décisions sont réversibles et doivent être validées, pas des ADR officiels.

## O02a — 2026-12-15
Départ 8764afb2eba3368952d08323c110058781886889. Ajout prototype HTML autonome et [O02a-comparatif-ui-ux.md](O02a-comparatif-ui-ux.md), révisions UI/UX/périmètre 0.6. Trois représentations, mêmes scénarios et simulateur, instrumentation gestes/erreurs/durée/abandon/export. Tests Chromium 9/9, navigation/réarmement/export et largeur 5 résolutions OK. Résultat A/B/C 11/12/13 gestes cumulés, différence due à présélection ; hybride non validé, piste choix contextuel. Pas de câblage libre, vrai Lab, moteur, performance, validation humaine ou persistance entre rechargements. Prochaine reprise O02b : scénarios plus riches, palette et navigation, comparaison équitable et revue auteur. G0/G1/G2 ouverts. Aucun code de production modifié.

## O02b — 2026-12-15
Départ a183e4ed81eac2faa98a63a51a463522f470e411. Ajout [O02b-hybride-contextuel.md](O02b-hybride-contextuel.md) et [prototype](prototypes/AGIR-Automatiser-O02b.html), UI/UX/périmètre 0.7. Douze parcours Chromium, 22 vs 28 gestes, accès direct depuis source identique ; pas de preuve humaine. Vue mixte, 5 logiques/4 feuilles, inspecteur, navigation inter-pièces, réaffectation porte simple, undo/redo, banc repliable, Focus, étude optionnelle. Tests export/recherche/resize/refus sans exception. Limites : fixture simplifiée, pas de câblage libre, vrais sous-nœuds, modules, cycle à étapes, persistance, Lab ou mesures moteur. Prochaine reprise O02c revue et consolidation ; G0/G1/G2 ouverts, aucun code de production modifié.

## O02c — 2026-12-15
Départ a526f290dbea19ec7753c8c448b98494f9f562a3. Ajout prototype HTML et script de vérification, [rapport](O02c-cablage-modules-cycles.md), [synthèse](O02-synthese-cible.md). Cibles UI/UX 0.8 consolidées (normatif en tête, historique préservé), S46–S51. Graph : fils bool/nombre, sélection multiple/rectangle, validation/replacement, groupe avec ports de bord et fan-out, modal aperçu + onglet édition, conservation zoom et copie/remappage limité, mémoire privée. Cycle compact 5 étapes visibles à 1366×768 avec banc, attente/timeout, stop/reset et chronogramme 40 échantillons max. Trois campagnes Chromium réussies, 0 exception ; fichier testé localement, pas de test Lab. Décisions candidates : O02b pour création contexte/mixte, O02c pour avancé, synthèse unique sans réutiliser moteurs HTML. Limites : pas de graphe natif, groupes imbriqués, remappage général, vraies ressources, sauvegarde native, benchmark, qualification auteur. G0/G1/G2 ouverts. Reprise O02d revue auteur et périmètre O03/O04 après gates ; pas de code de production modifié.

## O02d — 2026-12-15
Départ 315cbddcc6d91c261ead8418d3cac8af6cd061f8. Ajout O02d-consolidation-native.md, O02d-revue-auteur.md, O03-plan-integration.md ; UI/UX/périmètre 0.9, S52–S55. Diff main uniquement docs/prototypes, 14 commits avant lot. Lecture native : studio-shell/splitters, lazy mount, GraphView output unique, write(rule)/editor.commit, index et réactions/timeline, poll 250 ms et nettoyage. Rejeu O02c trois campagnes PASS maquette, empreintes des trois HTML et script identiques ; navigateur Playwright absent par défaut, Chromium système utilisé. Git DNS/Node 22 reproduits, Lab non exécuté. Décisions candidates huit, exercices auteur dix, sans réponse. O03-0 qualification ; O03a/b UI sans schéma, O03c métadonnées après étude, O04 catalogue/inspecteur. Aucun code modifié. G0 partiel, G1/G2 ouverts. Prochaine reprise : prévol et revue, ne pas inventer validation. Pas de quatrième simulateur.

## Passation Codex — 2026-12-15
Départ fc098908e73da99bf0436fd731f542217e043b45. Demande auteur : préparer le lancement complet sur Codex en réutilisant l'étude pour choisir la meilleure solution. Ajout [07-passation-codex.md](07-passation-codex.md) et [PROMPT-CODEX.md](PROMPT-CODEX.md), UI/UX 0.10. Choix recommandés D01–D08, plan O03-0/O03a–c/O04–O14, contraintes AGENTS.md relues (Node 24, 20/30 FPS, 500 ko dur/~450 cible, tests et docs/status), gates par tranche proposés dans prompt à lancer. Aucun D01–D08 déclaré accepté individuellement, aucun test nouveau, aucun code modifié. Reprise Codex sur branche au dernier HEAD : prévol, première tranche native utilisable, preuve et commit. G0/G1/G2 globaux ouverts ; validation auteur/matériel non obtenue. Pas de merge main.

### 2026-12-15 · O03-0
HEAD propre 7c79fa66, 16 commits devant main, aucun derrière. Node 24.22.3, npm 11.19.1, npm ci. G0/G1 locaux pour la coque uniquement : audit O00 A confirmé dans index.ts, GraphView et panel-columns. Préserver la sélection, la lease du plan et les préférences des splitters. G2 humain et inventaire global ouverts. Build Playwright avec tsc, budget jeu 447,8 ko gzip, boot 25,7. Contrôles longs en cours, premier délai dépassé sur automation-editor, voir bilan de reprise.

### O03a1–a2 · Intégration
GraphView fournit snapshot/restore et clamp. La grille temporaire laisse les préférences natives intactes. Aucune écriture de Room. Reprendre par les accès et onglets transitoires.

### O03a3–a4 · Navigation partielle
LogicLine fournit déjà clé et propriétaire. Réutilisation de host.open et des intentions de création existantes. Accès de révision uniquement pour éviter toute réassociation après import. Palette par domaine différée.

### O03b · Index partagé
La colonne et Mixte appellent le même index de présentation. Cache borné à la dernière identité de Room, remplacée par commit et undo du Sandbox. Lecture seule et routes LogicOpen, aucune nouvelle cadence. Maintien du défaut historique avant revue humaine.

### O03c · Feuilles globales
Room.logicSheets optionnel sans nouvelle version selon AGENTS. Limites initiales 32 feuilles, 64 caractères et 256 références par feuille. Les seules références admises sont réaction par id et règle par to/input. Le dialogue prépare une modification, validée par editor.commit. La notification du Sandbox arrive en microtâche, donc sélection après reconstruction des options. withoutEditData retire les feuilles avant la collecte des dépendances dans gameLevel, partagé par compileDraft et gamePackageOf. Les références orphelines restent réparables, jamais de recherche par titre. Portée pièce et prévention de réutilisation d’un ancien identifiant de réaction restent à étudier.

### O04 · Descripteurs de sélection
Réutilisation de ports, isOptionalInput, mechanismNames, mechanismSummary, inputName et inputRange. signalKind ne prouve pas une sortie. Les traits et champs restent gérés par leurs propriétaires natifs. Catalogue global et diagnostic en jeu ouverts.

### O05 · Fil direct
Réutilisation de refusal et de wire vers writeRule et editor.commit. Recontrôle de la révision avant confirmation. Aucune conversion automatique dans le choix d’une sortie. La barre en phrase, les combinaisons ET/OU et la palette restent en place.

### O06–O07 · Recherche dans le menu natif
Réutilisation des catalogues, des valeurs initiales de robotDefault et du chemin add de la fiche. Pas de nouveau type de Step ni de banque audio. Les capacités et le pilotage physique sont des intentions distinctes. Les contrats runtime O00b restent à qualifier.

### O08a · Frontière du montage
Projection pure de WiringEdge, aucune écriture. Le bilan ne crée pas de groupe persistant. Dessin et hit-test des sous-nœuds, ports libres et remappage de copie O08b/c restent ouverts.

### O09 · Pièces et signaux
planRoomGroups fournit la même appartenance que l’Arbre. Le filtre spatial retient les lignes qui nomment un objet du groupe. Les références sans objet restent visibles dans Toutes les pièces. Les murs partagés et la navigation de retour depuis une autre pièce restent ouverts.

### O10 · Séquences compactes
stepsText conserve les délais, les attentes et les branches. Renvoi à la ligne native plutôt que seconde fiche de paramètres. Pas de nouvel ordonnanceur ni de rollback.

### O11 · Dépendances d’objectif
Association par identifiant de l’étape et signal natif. Une référence indique une dépendance directe, sans prétendre prouver la résolution.

### O12 · Instantané du test
Lecture à la demande de World.objectiveProgress, signalValue, forcedSignals, RobotBody et RobotCapabilities. Une valeur absente reste inconnue. Aucun remplacement de TestTools ou de Session.

### O13 · 2026-12-15
Construction différée du contenu Mixte, libération en sortie. Correction du compteur après inspection des captures. Les accès sont résolus depuis la révision courante et bornés à la session du document. Voir les preuves O13 dans 05.

### O14 · 2026-12-15 · Revue intermédiaire
Parcours Complexe sans modification du niveau, guide auteur, ADR 0161 et [bilan de branche](../status/2026-12-15-o03-o14.md). Reprendre en priorité la projection O08 dans GraphView. Aucune validation auteur déduite des essais logiciels.

### O08b · 15 décembre 2026
Projection à un saut depuis le graphe complet. GraphView et les gestes clavier lisent le même sous-ensemble. Les identifiants, entrées et fils restent natifs. Le changement de document invalide la projection. Le repli multiport reste ouvert.

### O08c · 15 décembre 2026
Réutilisation de duplicateMontage, copyEntities et editor.commit. La copie native refuse les contrôleurs uniques d’animation et respecte le budget de la salle. Le remappage général des mémoires, messages, clips et ressources demeure ouvert.

### 15 décembre 2026 · Repli O08b
La projection conserve les objets de bord avec leurs entrées natives et regroupe les lignes dans GraphView. Le dessin et les clics utilisent les mêmes positions. La première capture a motivé la suppression du sélecteur d’énigme inactif pendant l’isolation et la simplification des compteurs.

### 15 décembre 2026 · Réactions locales O08c
La copie directe reste inchangée. À la demande, le dialogue prépare une variante du candidat avec les réactions locales, sans écriture avant confirmation. Réutilisation de reactionEntities, reactionConditions, walkSteps et retargetReaction. Le remappage de mémoires, messages et clips reste ouvert.

### 15 décembre 2026 · Mixte orienté objet

Point de départ 1e5def0e. Comparaison de la capture Complexe avec O02b/c. La carte et l’index répétaient un nombre d’actions sans montrer leurs cibles. Réemploi de levelLogic, objectLogic, des icônes de l’index et des choix de réaction natifs. La première inspection sur l’interrupteur a révélé une commande sans cible possible dans la colonne Logique. Les accès rapides partagent désormais reactionShortcuts. La recherche tient compte des noms des objets référencés dans Mixte. Les autres consommateurs de filterLogic conservent leur recherche historique.

### 15 décembre 2026 · UI-03
Transposition de la convention de typage du prototype O02c dans le Canvas natif. Formes partagées entre légende et ports, types tirés de WiringGraph et de portDescription. Pas de changement des coordonnées, du modèle ou des règles de connexion. La capture révèle encore un fil qui passe derrière le bloc Seuil dans Combiner et comparer. Le routage reste à revoir.

### 15 décembre 2026 · UI-04
Reprise de 22738e08. La fiche de la salle Réactions conserve les champs natifs et les trois présentations de Faire. Les accès restent hors de la zone déroulante et coûtent 33 px de hauteur sur la configuration 1024 × 600. Focus et le repli de la liste rendent davantage de place sans enregistrer une autre taille de panneau. Le premier essai après ouverture des options dépassait d’un pixel. La grille accepte maintenant de rétrécir et les libellés se replient. La capture de retour révélait aussi les boutons de création partiellement hors champ. Le changement explicite d’onglet replace la liste en haut.

### 15 décembre 2026 · UI-05
Demande auteur après UI-04 de libérer le centre et de placer la vue dans l’inspecteur. La grille de studio-shell, ses poignées et son inspecteur sont conservés. Le dialogue natif déplace le conteneur de scène avec ses écouteurs. Le mode de sélection du Lab prend temporairement la place de l’outil de transformation. Le cube occupait près de la moitié de la vignette sur la première capture, il reste dans la fenêtre agrandie. Les tests de hauteur et de largeur du partage utilisent désormais le plan 2D. Le premier essai de règle longue a dépassé la limite de 104 px de la barre. Réduction ciblée des espacements et de la largeur des listes d’actions.

### 15 décembre 2026 · UI-06
Réutilisation de roomOfPoint, roomAlone, otherStoreys, storeyElevation et cameraPreset. Le masque temporaire se combine avec les objets cachés de l’éditeur au moment du rendu et de la sélection 3D. Il reste indépendant de isHidden, de l’arborescence et des projections de règles. La sélection conserve son identifiant et la salle reste entière. La première capture de Complexe révélait des aides de saut de Construire devant la caisse. Elles sont retirées en aperçu.

### 15 décembre 2026 · UI-07a
Reprise de 0c1e6b24. La saisie reconstruisait le résumé et les commandes de câblage, et les sections fermées pouvaient masquer les résultats. Séparation de la mise à jour des résultats du rendu complet. Partage des noms par projection de levelLogic avec Mixte. Sur la première capture, le style générique du volet plaçait la case de portée au-dessus du libellé. Correction locale et contrôle Chromium. Aucune modification du document ou des capacités du moteur.

### 16 décembre 2026 · UI-07b
Suite de 1c677196. La fiche et les lignes peuvent être reconstruites après un commit. Le retour depuis la navigation retrouve la ligne de réaction dans les sections ouvertes sans conserver de référence DOM périmée. La sélection et la requête restent indépendantes.

### 16 décembre 2026 · UI-08a
Suite de 77a2498a. Les raccourcis rapides proposent une première action par défaut. Un parcours facultatif permet maintenant de choisir la cible avant tout enregistrement. Il utilise reactionShortcuts, objectTriggers, reactionObjects, commandableInputs, objectActions, planRoomGroups et reactionSentence. La fiche applique la même insertion que la création rapide, avec roomSchema puis editor.commit. La vérification de la révision et de la sélection précède l’écriture.

### 16 décembre 2026 · UI-08b
Suite de 2c1ba023. Le guide de création supposait que la sélection était le déclencheur. Le rôle de la sélection est maintenant explicite. Le contrôle avant insertion compare toujours la sélection et la révision initiales. Les événements proviennent de objectTriggers, les verbes de objectActions. La phrase, la validation et la transaction restent communes aux deux parcours. Aucun brouillon enregistré dans le niveau.

Le scénario Complexe a révélé que le haut-parleur est aussi interactif. La première version donnait priorité à son événement et masquait le choix du déclencheur. Les deux rôles disponibles ont désormais chacun leur titre explicite. Le regroupement natif des éléments details limite la place occupée. Le titre Choisir une cible remplace Créer pas à pas.

### 16 décembre 2026 · UI-08c
Suite de 7cfe05c6. Le Jingle d’accueil propose 47 déclencheurs dans Complexe. Le guide partage désormais la normalisation et la recherche par mots du menu d’actions. Les options et leurs groupes sont réutilisés pendant la saisie. Seuil de sept objets choisi pour limiter la hauteur du volet sur les petites listes, à revoir avec l’auteur. La première capture montrait un identifiant tronqué dans le sélecteur. Ajout du détail complet associé au champ. Aucun changement de Room ou des règles joueur.

### 16 décembre 2026 · UI-08d
Suite de db884baa. Dans Complexe à 1024 × 600, après Tab jusqu’au verbe, le haut du guide remontait derrière le bandeau. Un premier alignement systématique en tête de volet masquait le nom de la cible. Le cadrage final utilise scrollIntoView avec nearest et une marge basse de 5 rem. Sur le cas mesuré, le nom reste visible en même temps que les deux commandes. Seuil de 800 px choisi pour garder les espacements usuels sur les grandes fenêtres.

### 16 décembre 2026 · UI-08e
Suite de f7140ad1. La miniature de l’inspecteur restait déployée durant l’édition des propriétés. Ajout du repli volontaire sur tous les formats. Le masquage CSS est limité aux enfants de l’aperçu pour que la scène unique reste disponible lorsqu’elle passe dans le dialogue. État local au composant, aucune modification du moteur, de la caméra ou de Room.
