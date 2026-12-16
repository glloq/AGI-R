# 05 — Validation, scénarios et mesures
Révision 0.1. Tous les tests cibles restent à exécuter. Ne pas marquer PASS sans preuve sur commit identifié.

## Scénarios de référence
| ID | Situation | Assertions minimales |
|---|---|---|
| S01 | Bouton ouvre une porte | réaction ponctuelle, maintien et fermeture intentionnelle ; undo |
| S02 | Plaque maintient porte ouverte | lien d'état, retour à faux, conflit de commande refusé |
| S03 | Capsule R-01 | batterie/charge, caméra, prise de main, HUD ; restitution après interruption |
| S04 | Connexion ZIA | proximité, disquette, dialogue, message unique ; ressource absente signalée |
| S05 | Tutoriel zoom | capacité débloquée, restriction locale, action observée ; progression valide |
| S06 | Formes | solution directe vs tri classique, compteurs, tentatives, réactions adaptées |
| S07 | Optique | laser, couleur, motif/photo ; indice essentiel intact sur tous profils |
| S08 | Cycle manutention | vérin, pince, capteur, convoyeur, fin ; timeout et réarmement |
| S09 | AGV et transport | destination, arrivée, interruption et reprise selon support réel |
| S10 | Maintenance | défaut simulé, acquittement, retour état défini |
| S11 | Cinématique | parallèle et attente, son, caméra, verrou commandes, restitution |
| S12 | Réaction conditionnelle ZIA | seuils de temps, erreurs, variantes déterministes |
| S13 | Fin de niveau | objectifs, récompenses, effets, sauvegarde et reprise sans double déclenchement |
| S14 | Modules et signaux distants | ports externes, remappage, deux instances indépendantes, renommage/suppression |
| S15 | Anciennes scènes | fixtures issues du dépôt ; comportement inchangé et export compatible |
| S16 | Gestion de conflits | deux écritures, référence supprimée, boucle instantanée, action annulée |
| S17 | Navigation et persistance | feuille fermée ≠ supprimée ; restauration zoom, selection, undo, fichiers |
| S18 | Test isolé | banc simulé sans mutation édition, reset, forçage annulé, rejeu déterministe |

Les scénarios peuvent être décomposés ; un besoin non disponible en natif est À DÉVELOPPER ou NON SUPPORTÉ, pas PASS.

## Matrice de preuves à compléter
Chaque résultat : ID, lot, SHA commit, fixture/scène, navigateur/profil/résolution, préconditions, commande de test, résultat attendu/réel, capture/log, PASS/FAIL/BLOQUÉ/NON EXÉCUTÉ, correction, date. Séparer preuves unitaires, intégration, navigateur, essai humain et matériel.

## UX
Mesurer les tâches du document 03 sur les mêmes fixtures et résolutions avant/après : gestes significatifs, durée, erreurs, scrolls, changements d'atelier, réussite sans aide ; consigner le protocole. Cibles ajustables après baseline. Pas de qualification auteur sans essai réel.

## Technique
Vérifier typage TS, tests unitaires existants, tests E2E des ateliers concernés, chargement/édition/export des anciennes scènes, migration et données inconnues, fonctionnement offline, sauvegarde native, annulation et restauration. Utiliser les scripts existants après vérification de package.json. Éviter les doublons de données et de moteurs.

## Performance
Contrat officiel [03](../03-performance.md) : 20 FPS nominal, max 30, simulation 30 Hz, DPR ≤1, anciens PC 4–8 Go. Ne pas modifier sans accord. Mesurer séparément :
- éditeur : temps d'ouverture, pan/zoom, sélection, création, recherche, latence p50/p95, DOM et mémoire après ouverture/fermeture répétée ;
- runtime : coût CPU logique par pas, dispatch par événement, nombre de circuits actifs, échéances, charge inactive, mémoire et taille export avant/après (brut, gzip et artefact joueur si disponible).
- campagnes comparables : fixture petite/moyenne/grande (proposer 50/250/1000 nœuds, ajuster après inventaire), idle et rafale ; même seed, machine, navigateur, profil, commit et résolution. Budget logique initial à décider après baseline, pas de chiffre inventé.
- respect du protocole B01–B06 de docs/03 pour qualification matérielle : 10 s chauffe + 120 s mesure, 3 runs, GPU/CPU/pilote. CI logiciel ne qualifie pas le matériel. Aucune régression significative sans explication et accord.
- l'export joueur n'embarque pas le DOM/graphique du Lab, captures, historique ou outils de simulation. N'éliminer aucune logique nécessaire sous prétexte d'optimisation.

## Critères finaux
Aucun échec bloquant non résolu ; tous les besoins retenus reliés à une preuve ; docs UI/UX révisées ; état réel des ports et limites explicites ; aucun changement non documenté du contrat natif ; PR révisable. Qualification matérielle et validation humaine non obtenues restent signalées.

## O00 — registre de preuves initial
| Élément | Résultat | Preuve / limite |
|---|---|---|
| Inventaire 63 déclarations de ports | E-SCHEMA | [catalogue](O00-catalogue-ports.md) au commit de référence |
| Code UI, exécuteurs et types principaux | LU PARTIELLEMENT | [audit](O00-audit.md) |
| Checkout Git | BLOQUÉ | git ls-remote : DNS github.com indisponible |
| Node | BLOQUÉ | local 22.16.0, exigence package.json >=24 <25 |
| Typecheck/tests unitaires/E2E | NON EXÉCUTÉS | commandes et suites repérées dans audit |
| Captures UI réelle, temps/gestes UX | NON MESURÉS | O00b |
| Benchmark CPU/RAM/poids/PC cible | NON QUALIFIÉ | O00b et O13 |
| Validation auteur | NON VALIDÉ | O02 |

Aucun scénario S01–S18 marqué PASS sur la base de cette lecture. Ajouter preuves d'équivalence réaction/lien, test du statut capacité cachée mais utilisable, port optionnel non connecté, restauration de caméra/contrôle, messages et statistiques, export et migration. Les fixtures et commandes seront identifiées sur checkout.

## O00b — assertions supplémentaires (NON EXÉCUTÉES)
| ID | Assertions |
|---|---|
| S19 | porte bloquée par robot/caisse : transaction refusée, état inchangé, retry natif, résultat après libération ; source du diagnostic à définir |
| S20 | réaction halt : clips possédés stoppés, commande durable reste ; reset séparé |
| S21 | verrou capsule + réaction + animation, exceptions natives, reprise après arrêt, vue retenue si mode replié |
| S22 | stat non enregistrée distincte d'un vrai zéro dans l'UI ; ordre réaction puis stats, conditions cohérentes au tick |
| S23 | rotation/opacité/visible décoratifs vs light.on fonctionnel et motion.offset solide ; pas d'indice essentiel supprimé |
| S24 | reset World actif, autres mondes et capacités acquises gardés ; distinction pièce du plan / salle campagne |
| S25 | inventaire transporté ≠ pince physique, activité HUD zoom ≠ événement de capture |
Tests sources repérés et titres dans [O00b §6](O00b-autorites-runtime.md). Pas de PASS : git ls-remote DNS impossible et Node 22.16.0 vs 24. Baseline toujours non mesurée.

## O00c — preuve CI et scénarios supplémentaires
[CI 49413495586](https://github.com/glloq/AGI-R/actions/runs/49413495586) SUCCESS au SHA main 077df5ee, code identique à la branche avant O00c (diff docs). Lint, typecheck, unitaires, build, budget et 10 shards navigateur réussis selon jobs. Aucun test nouveau exécuté ; aucun S déclaré PASS individuellement. Protocole : [qualification](O00c-qualification.md).
| ID | Assertions (à exécuter) |
|---|---|
| S26 | conveyor.out présence, pas marche ; vitesse négative, marche native, approche, état et consigne distincts |
| S27 | signalKind avec input.in sans output : lisible mais non câblable ; port secondaire optionnel |
| S28 | animation trigger/follow, front vs niveau, progress lié, output playing vs done |
| S29 | son cue autorisé, variante son-* non proposée comme action native ; si extension, export conserve dépendances/crédits et remappage |
| S30 | terminal événement détaillé, topic, ordre valide, programme vs entité, messages au tick suivant sans écho propre |
| S31 | variable terminal session/terminal/game, mémoires Room distinctes, portée et reprise |
| S32 | limites Room 500/150, réactions/terminaux/audio ; aucune régression d'indice critique |
Corriger campagne de stress : 50/250/500 entités max et 150 liens par Room ; 1000 uniquement hors schéma natif ou multi-World, clairement identifié.

## O01 — scénarios de contrat complémentaires (NON EXÉCUTÉS)
| ID | Assertions |
|---|---|
| S33 | même logique référencée dans deux feuilles : édition unique, fermeture/suppression feuille sans effet fonctionnel, restauration vue |
| S34 | groupe/dégroupage : entities/links identiques, ports externes typés, fan-out, cycle retardé, port optionnel ; undo |
| S35 | copie/remappage : entrants conservés ou remappés explicitement, sortants non volés, état privé indépendant, mémoire partagée annoncée, ressources valides |
| S36 | remplacer fil occupé : aperçu et confirmation, commit atomique, undo, refus collision/optique/réaction sans mutation |
| S37 | descripteur obsolète après undo/suppression : recalcul compatibilité, aucune commande de cible erronée |
| S38 | état vs événement : bouton ouvre durablement, plaque suit niveau, animation trigger/follow, pas de double déclenchement |
| S39 | export : aucune métadonnée feuille/cadre/sélection, résultat gameplay équivalent tick à tick ; migration/roundtrip édition |
| S40 | pièce de plan vs World, message Room, scopes terminal, pas de liaison inter-World artificielle |
| S41 | cache index invalidé au commit/undo/redo et changement de Room, aucun recalcul par frame en édition inactive |
| S42 | erreur certaine vs avertissement vs inconnue ; commande refusée/pending, diagnostic source non inventé |
Les preuves de référence CI restent celles de O00c ; aucun test de la cible ni benchmark exécuté.

## O02a — preuves de maquette (pas du runtime)
[Résultats détaillés](O02a-comparatif-ui-ux.md). Chromium local, HTML autonome : T1/T2/T3 × A/B/C 9/9 configurations et comportements simulés corrects ; gestes A 4/3/4, B 3/4/5, C 4/4/5. Fermeture/réouverture, reset, erreur/abandon, localisation, export JSON OK. 5 résolutions sans débordement horizontal document. Aucune exception JS. Scénarios S01–S42 restent non qualifiés sur le vrai moteur ; aucun test UX humain ni benchmark AGI-R. Les temps scriptés ne sont pas comparables à des durées auteur.

## O02b — preuves de maquette (NON runtime)
[Rapport](O02b-hybride-contextuel.md) : Chromium, six tâches × deux variantes 12/12, 22 vs 28 gestes contextuel/neutre ; valeurs capsule/zoom/vue/HUD, ZIA avec garde stat proposée, porte, convoyeur. Navigation inter-pièces, copie porte, undo/redo, refus, export JSON 12 entrées, recherche, repli et resize/Focus vérifiés ; 5 résolutions sans débordement horizontal document, zéro exception JS. Aucun S01–S42 marqué PASS dans moteur. S43 proposé : même source et même choix, accès direct économise uniquement étape d'intention ; mesurer parcours humain complet. S44 proposé : mode Focus/resize conserve préférences après repli, pas de destruction de logique. S45 proposé : édition actions ordonnées et modification atomique, refus de références/maître, état simulé distinct. Les vrais sous-nœuds et le cycle complexe restent à tester.

## O02c — preuves de maquette et nouveaux scénarios
[Rapport](O02c-cablage-modules-cycles.md), [script reproductible](prototypes/test_o02c.py). Trois campagnes Chromium réussies (câblage et cycle ; copie et mémoire ; rectangle, boucle, fan-out et chronogramme), zéro exception JS ; Node --check du JS extrait réussi. Mesures : cinq étapes entièrement visibles avec banc à 1366×768, 5 résolutions sans débordement horizontal. Aucun test runtime nouveau ; aucun S marqué PASS sur moteur.
| ID | Assertions cible (à exécuter dans le Lab) |
|---|---|
| S46 | câblage clic/glisser, palette compatible et choix d'entrée, remplacement/annulation atomiques, validation native incluant cycles retardés |
| S47 | projection de groupe avec deux types d'entrée, fan-out, sortie supplémentaire, retrait branche, onglet et zoom conservé, dégroupage fonctionnellement identique |
| S48 | copie groupe avec remappage de chaque référence, refus double destination, mémoires privées et ressources, limites et undo |
| S49 | cycle compact 5 étapes visibles, sélection et édition inspecteur ; comportement natif avec attente, timeout, arrêt/reprise et reset |
| S50 | chronogramme borné, source et cadence des échantillons, lecture sans changer l'état ; vérifier coût de trace active/inactive |
| S51 | sélection multiple/rectangle, pan/zoom, position graphique distincte de la 3D, conservation contexte et undo |
Limites : O02c refuse tous cycles dans fixture, n'exécute pas moteur, copie seulement blocs logiques et bascules, aucune persistance ni mesure humaine. G0/G1/G2 ouverts.

## O02d — reproduction et scénarios d'intégration
Empreintes des trois HTML et test_o02c.py identiques aux blobs du repo. Rejeu `CHROMIUM_PATH=/usr/bin/chromium python test_o02c.py AGIR-Automatiser-O02c.html` : trois campagnes PASS maquette, zéro exception, Focus et cinq étapes visibles, cinq résolutions. Premier lancement sans chemin navigateur échoué, corrigé avec Chromium système. Git DNS inaccessible, Node 22 vs 24 requis ; aucun test Lab. Diff main 22 fichiers documentaires, 14 commits avant O02d ; CI historique O00c reste preuve base uniquement. [Revue et plan](O02d-consolidation-native.md).
| ID | Assertions cible supplémentaires (à exécuter) |
|---|---|
| S52 | quitter/revenir Automatiser et autres ateliers ; un seul stage/inspecteur, splitters et focus restaurés, aucune fuite de polling/pause/lease |
| S53 | onglets transitoires vs feuille persistante ; navigation directe propriétaire, contexte conservé, logiques non classées toujours visibles |
| S54 | métadonnées de placement graphique distinctes de entity.position ; zéro changement physique, save/load, migration et export parité |
| S55 | palette réorganisée conserve insert/append/free, raccourcis, timeline et diagnostics natifs ; confirmation remplacement par vrai write(rule) |
Aucun S01–S55 déclaré PASS moteur. Revue auteur A1–A10 en attente, qualification matérielle non obtenue. Les tâches existantes sont mappées aux suites dans O03-plan-integration.md.

## Passation — règles de preuve
La matrice S01–S55 conserve ses assertions et ses statuts historiques. [07-passation-codex.md](07-passation-codex.md) donne un ordre d'affectation indicatif par lot ; vérifier chaque assertion exacte avant PASS. Baseline, typecheck/lint/unitaires, E2E ciblés/voisins puis suites complètes aux grandes étapes selon AGENTS.md, build et budget. Séparer preuves maquette/CI/Lab/auteur/matériel. Aucun test ni benchmark nouveau exécuté durant la passation. G0 global partiel, G1/G2 ouverts. Ne pas déclarer la qualification locale d'un lot UI comme validation globale.

### O03-0 · Référence 7c79fa66
Test mesure-o03.spec.ts, Chromium système et SwiftShader, une passe en concurrence avec la suite ciblée. Ouverture avec chargement 15 302 ms, clic câblage 83 ms, recherche 174 ms. Captures JPEG dans les sorties Playwright. Largeurs document 1366/1440/1920/1024, panneaux 740×457, 814×555, 1294×674, 724×289. Ce ne sont ni des seuils ni une qualification matérielle.

### O03a1–a2 · S52 partiel
Deux tests mesure-o03 sur build séparé, Chromium système avec délais CI, réussis. Largeurs inchangées hors Focus, agrandissement puis restauration, retour avec zoom et focus clavier, sortie vers Construire. Pas encore de preuve pan après redimensionnement, de fuite mémoire ou de qualification des autres ateliers.

### O03a3–a4 · S53 partiel
Test accès temporaires de mesure-o03 réussi sur build Vite séparé. Réaction → mémoire → réaction, fermeture au clavier et réouverture depuis la ligne toujours présente. Reste à vérifier les fils, la conservation au fil des commits et S55.

### O03b · S37/S41/S53 partiels
Typecheck et lint réussis. Cinq tests mesure-o03 réussis avec délais CI sur preview du build isolé. Recherche vide de résultat, Ctrl+F, 13 lignes dont 6 réactions, aller-retour fiche Alarme et règle pulse-door/in. Chargement 24877 ms, câblage 410 ms, recherche 70 ms sous charge concurrente, sans conclusion de gain. Vitest level-logic vérifie une lecture sur quatre recherches, invalidation après changement et retour.

### O03c · S33/S39/S54 partiels
Vitest logic-sheets et level-logic, 6 réussites. Rejet des doublons, clés supplémentaires, titre blanc, référence incomplète et dépassements. Aller-retour JSON, export gameLevel identique octet pour octet, snapshots comparés à chacun des 120 ticks sur reactionsLabRoom. Playwright feuille auteur a révélé une sélection trop tôt après commit. Après correction, test réussi, y compris annulation, renommage, fermeture, suppression, undo et redo. Reste à qualifier fichier .agir réel avec ressources, portée pièce et restauration des préférences.

### O04 · S16–19 et S37 partiels
Vitest automation-ports réussi pour porte, voyant, capsule, convoyeur, comparateur et huit entrées d’animation. Playwright connexions de la sélection réussi sur lampe. Coûts dans docs/couts/lab.md. Aucune conclusion sur refus ou commande en attente dans World.

### O05 · S38/S55 partiels
Playwright fil posé réussi. Porte libre reliée à Interrupteur libre, remplacement par Interrupteur jaune annulé par Échap puis confirmé. Une annulation restaure le premier fil, la suivante revient à Aucun fil. Reste à qualifier le dialogue directement à la souris et avec L dans le Canvas et les écritures composées.

### O06–O07 · Actions natives, qualification partielle
Playwright recherche d’action réussi. Absence de résultat, refus caméra sans caméra virtuelle, sélection clavier de k:zoom/grant, son shutter et deux annulations. Ne qualifie pas le déblocage durable, la batterie, le HUD, le verrou caméra ou le dialogue ZIA en jeu.

### O08a · Frontière du montage
S47/S51 partiels. Vitest automation-boundary valide les deux types, le fan-out et la restitution des arêtes. Playwright bilan du montage réussit sur lampe avec Ctrl+A et Maj+F10, sélection et fil conservés.

### O09 · Pièces et signaux
Deux tests automatiser-synthese réussis. Filtrage réversible et références de message exactes. S40 partiel, aucun essai inter-World.

### O10 · Séquences compactes
Playwright Résumé réussi à 1366×768. Sept lignes présentes, édition de 1 à 2 s, annulation à 1 s puis retour à la chronologie. Visibilité simultanée de cinq lignes et cycles industriels complets non qualifiés.

### O11 · Dépendances d’objectif
Playwright objectifs réussi sur réactions. Deux étapes avec valeurs opposées sur hall-door et une mémoire alarm-raised liée à sa réaction. Formes, laser, Journey et checkpoints restent à qualifier.

### O12 · Instantané du test
Playwright Bilan réussi sur réactions avec lecture de quatre objectifs et de Zoom, actualisation, zéro forçage et conservation de la pause. Lint réussi, typecheck réussi après correction du type de verrou. Le chronogramme et les commandes en attente restent ouverts.

### O13 · Chromium logiciel, salle réactions

17 scénarios réussis en 4,9 min sur les fichiers mesure-o03, automatiser-synthese et automatiser-qualification. Export du fichier puis relecture du JSON, renommage et annulation, changement d’atelier, repli et retour de Focus vérifiés. Largeurs sans débordement horizontal.

| Fenêtre | Mixte | Focus | Captures de référence et de la nouvelle vue |
|---|---|---|---|
| 1366×768 | 740×397 | 1332×397 | [Réactions](preuves/reactions-1366.jpg) · [Mixte](preuves/mixte-1366.jpg) |
| 1440×900 | 814×495 | 1406×495 | [Réactions](preuves/reactions-1440.jpg) · [Mixte](preuves/mixte-1440.jpg) |
| 1920×1080 | 1294×614 | 1886×614 | |
| 1024×600 | 724×229 | 990×229 | |

Chargement, navigation et recherche en ms sur la scène de mesure initiale, de 15302 / 83 / 174 à 12771 / 336 / 61. Navigation plus lente sur ce relevé isolé, à reproduire sous charge contrôlée. Aucune conclusion sur les FPS.

### O14 · Complexe
Scénario Complexe du fichier automatiser-qualification réussi en 17,8 s sur Chromium logiciel. La première pièce (Accueil) donne 13 lignes sur 45, toutes issues du niveau. Après retrait du filtre les 45 identifiants reviennent dans le même ordre. [Capture](preuves/complexe.jpg) et [bilan des tests](../status/2026-12-15-o03-o14.md).

### O08b · Isolation partielle de S47
Vitest wiring-graph contrôle les branches, les références de ports, les positions bornées, les identifiants invalides et le graphe original intact. Chromium sur lampe augmentée vérifie deux nœuds isolés, le clic via coordonnées Canvas puis la restitution de tous les ports après zoom. [Bilan](../status/2026-12-15-o08b.md).

### O08c · Aperçu partiel
Sur lampe, Playwright vérifie les noms de copie et le fil interne annoncé, annule, rouvre, confirme et vérifie que le nombre de fils passe de un à deux puis revient à un en une annulation. [Bilan O08c](../status/2026-12-15-o08c.md).

### O08b · S47, bloc multiport
Vitest vérifie deux entrées, deux sorties, types numérique et booléen, conservation des identités de fils, détail inchangé et absence de ports inventés sur un montage fermé. Playwright coupe par clic une des deux branches, annule et retrouve trois fils après dépliage. [Compte rendu](../status/2026-12-15-o08b-repli.md).

### O08c · Réactions locales et indépendance des copies

Vitest montage-reactions vérifie la répétition imbriquée, les cibles externes, les verrous, le plafond et la présence de nouveaux identifiants. Deux exécutions de World avec interaction sur l’interrupteur source puis sur sa copie donnent respectivement les valeurs [vrai, faux] et [faux, vrai] sur les deux lampes après 35 ticks. Playwright sur lampe adaptée vérifie l’option initialement décochée, la confirmation, les deux réactions dans Mixte puis le retour en une annulation à une réaction et au nombre initial de nœuds. [Compte rendu](../status/2026-12-15-o08c-reactions.md).

### Mixte · 15 décembre 2026

Sur Complexe à 1366×768, comparaison des captures [avant](preuves/complexe.jpg) et [après](preuves/complexe-mixte.jpg) avec Accueil. Six cartes complètes visibles contre quatre, pour les mêmes 13 lignes sur 45. Dans la salle réactions, [le rôle de l’interrupteur](preuves/sas-mixte.jpg) mène à « Ouvrir le sas ». La recherche retrouve aussi cette ligne par le voyant commandé. [Vue 1024×600](preuves/mixte-1024.jpg).

| Fenêtre | Zone Mixte | En Focus |
|---|---|---|
| 1024×600 | 724×229 | 990×229 |
| 1366×768 | 740×397 | 1332×397 |
| 1440×900 | 814×495 | 1406×495 |
| 1920×1080 | 1294×614 | 1886×614 |

Contrôles Playwright sur le Lab avec Chromium logiciel. Aucun débordement horizontal du panneau dans les quatre formats testés. Retour de Focus, remise à zéro, absence de commande sur l’interrupteur, création depuis la sélection puis annulation vérifiés. Aucun résultat de performance matérielle ni d’acceptation auteur déduit de ces contrôles.

### UI-03 · Preuve Canvas
Dans la salle Combiner et comparer, deuxième énigme à 1366×768 en Focus à 100  0e zoom. Le test Playwright mesure les quatre coins de l’entrée numérique et de la sortie booléenne du comparateur par rapport à leur centre. Quatre correspondances sur le carré, zéro sur le disque. [Capture](preuves/ports-comparateur.jpg). Cette mesure ne qualifie pas tous les zooms.

### UI-04 · Fiche et clavier

Sur le build intermédiaire, Vitest 4 297 réussis et 2 ignorés, puis 10 parcours Chromium réussis en 3,6 min (Mixte quatre formats, ports, clavier, hauteur, Résumé, retour Focus, quatre parcours Réactions). Après ajustement des libellés, du défilement et du CSS, TypeScript, lint, build Vite, budget et les deux parcours clavier et hauteur ont réussi (27,2 s). [Fiche à 1024](preuves/fiche-1024.jpg) et [retour à 1366](preuves/fiche-1366.jpg). Restauration de la taille avec Options ouvertes, visibilité de la création, annulation du glisser et retour par les onglets contrôlés. Lecteur d’écran, matériel ancien et validation auteur restent ouverts.

### UI-05 · Centre et caméra

Les [trois colonnes](preuves/centre.jpg) et la [fenêtre 3D](preuves/camera.jpg) utilisent le même canevas. Chromium logiciel a contrôlé le déplacement par poignée et flèches, Échap, Fermer, la conservation de la fiche, le cadrage d’une porte, sa sélection au clic, le refus de Suppr dans le dialogue et la restauration de Déplacer dans Construire. Le test de suppression d’un objet référencé passe après déplacement du contrôle de refus dans Construire. Suppr dans la vignette laisse la sélection intacte.

Mixte sans débordement horizontal sur les quatre formats testés. À 1024 × 600, la hauteur utile de Mixte passe de 229 à 407 px en disposition ordinaire. La largeur passe de 724 à 386 px car l’inspecteur reste ouvert. Focus donne 978 × 437 px. La fiche de réaction passe à 978 × 404 px en Focus liste masquée. Les commandes de hauteur, d’élargissement et de réduction de la scène partagée sont testées avec Plan 2D.

Après correction de la largeur de la phrase, la palette restait repliée à 802 px. Les cinq familles conservent leurs noms à partir de 711 px. Les deux parcours historiques de câblage (création et coupe d’un fil, règle longue et graphe en grand) sont passés sur le build commun avec l’isolation de la vue. La limite existante de 104 px pour la barre est conservée.

### UI-06 · La 3D suit la pièce, les règles restent globales

[Complexe, salle rouge](preuves/piece.jpg). La caisse cadre la salle rouge. Le terminal de sortie cadre l’étage de ZIA avec un centre à plus de 2 m. Le scénario compare les identifiants de toutes les lignes de Mixte et les valeurs de toutes les options de cible du câblage avant et après le changement de pièce. Il vérifie le retour au nombre initial d’objets masqués avec Voir tout puis en quittant l’atelier. Il ne crée pas un nouveau circuit interétage.

Node 24.22.3, TypeScript, lint, build et budget réussis. Vitest complet avec 393 fichiers, 4 299 réussis et 2 ignorés. Après le réglage des tracés, les deux tests de projection ont aussi été rejoués séparément. Trois parcours Playwright sans relance sur le dernier build en 46,7 s (centre et fenêtre, sélection et restauration de l’outil, Complexe). Les autres parcours ciblés sont consignés en UI-05. La suite intégrale navigateur et la qualification sur matériel ancien restent ouvertes.

### UI-07a · Recherche dans le volet Logique
[Recherche « alarme » après élargissement au niveau](preuves/logique-recherche.jpg). Sous Node 24.22.3, TypeScript, ESLint ciblé, Vite et budget réussis. Neuf tests Vitest réussis dans level-logic, logic-sheets et automation-preview. Cinq scénarios Chromium sans relance couvrent la recherche au clavier, le filtre de sélection, le menu de la vue, l’import et la création annulable dans Mixte. Les deux scénarios de liste et de clavier ont été rejoués après ajustement de la case de portée (28,8 s). Le test contrôle aussi l’identité du bouton de création avant et après saisie. Pas de suite intégrale ni de mesure FPS pour cette tranche.

### UI-07b · Retour clavier
Trois parcours Chromium réussis en 49,3 s sur le build Vite de reprise. Recherche, ouverture du panneau replié, aller-retour sur une réaction, renommage, annulation faisant disparaître le résultat et retour au champ. Les deux autres scénarios couvrent la fiche à 1024 et 1366 px, la hauteur du panneau avec plan et l’annulation du glisser. Contrôles TypeScript et ESLint ciblé réussis pendant la tranche. Aucune qualification avec lecteur d’écran.

### UI-08a · Guide de création
[Aperçu avant enregistrement](preuves/guide-creation.jpg). Node 24.22.3, TypeScript, ESLint ciblé, Vite et budget réussis. 29 tests Vitest réussis dans level-logic, reaction-words, reactions, automation-preview et logic-sheets. Sept parcours Chromium sur le build de revue, sans relance. La recherche, le filtre du volet et les créations directes depuis Mixte et Réactions sont conservés. Le guide vérifie l’absence d’écriture avant confirmation, Annuler, la phrase créée, l’annulation en une étape et le cas sans entrée libre dans Lampe. Dans Complexe, création et annulation de l’impulsion depuis l’interrupteur de la dalle vers le jingle d’accueil, portes câblées exclues et étage affiché inchangé. Le scénario vérifie la configuration, sans mesure de restitution sonore.

### UI-08b · 16 décembre 2026 · [Guide inverse](preuves/guide-inverse.jpg)

Node 24.22.3. TypeScript, ESLint des fichiers TS modifiés, build Vite et budget jeu réussis. Vitest complet avec trois workers et délai de 30 secondes par test, 4 300 réussites et 2 tests ignorés sur 393 fichiers en 136,42 s. Aucun test désactivé dans la tranche.

Chromium logiciel sur build, fichier logique-niveau.spec.ts. Lors des premiers passages en parallèle de Vitest, les deux scénarios Complexe ont dépassé les 10 s d’attente du champ de recherche initial. Les quatre autres scénarios sont passés.

Après Vitest, le test inverse a révélé le rôle double du Jingle et l’absence du champ Objet déclencheur. Après correction des deux parcours, 6/6 scénarios Chromium réussis en 1,3 min sans nouvelle tentative automatique et avec les délais initiaux. Recherche au clavier, création directe et annulation, cibles interétages et entrées câblées, lampe sans cible, porte avec effacement du déclencheur et annulation en une étape, bascule entre les deux rôles du Jingle avec Échap et vue conservée sur Accueil. La suite Vitest complète précède cette dernière correction. Après correction, 29/29 tests Vitest ciblés réussis (level-logic, reaction-words, reactions, automation-preview, logic-sheets), TypeScript, ESLint ciblé, Vite et budget vérifiés. Suite navigateur complète, ancien PC, FPS, lecteur d’écran et validation auteur restent à vérifier.

### UI-08c · 16 décembre 2026 · [Filtre et identifiant dans Complexe](preuves/guide-filtre.jpg)

Node 24.22.3. TypeScript, ESLint ciblé, Vite et budget jeu réussis. Vitest ciblé avec deux workers, 30 tests réussis dans automation-search, level-logic, reaction-words, reactions, automation-preview et logic-sheets. Homonymes, mots combinés et accents inclus.

Chromium logiciel sur build, 7/7 réussis en 1,5 min sans relance automatique dans logique-niveau et mesure-o03. Recherche au clavier, création et annulation, cibles libres de Complexe, lampe câblée, parcours inverse depuis la porte et depuis le Jingle, recherche d’action. Contrôles de sélection unique, filtre vide, résultat introuvable, description accessible, maintien du choix après effacement et portée entre étages. Nouvelle exécution du scénario Jingle réussie après recadrage de la capture. Ni lecteur d’écran ni ancien PC testés.

### UI-08d · 16 décembre 2026 · [Avant](preuves/guide-600-avant.jpg) et [après](preuves/guide-600-apres.jpg)

Complexe à 1024 × 600, Jingle d’accueil, déclencheur zia-interrupteur-piege, focus sur Faire. Sur db884baa le titre sortait du volet, constat reproduit par l’échec du contrôle de visibilité. Hauteur du guide mesurée par getBoundingClientRect de 427,1 px avant à 374,1 px après resserrement. Sur le build final, contrôle de visibilité intégrale du guide et des boutons après Entrée et deux tabulations, clic sur Annuler, retour du focus, réouverture à 1280 × 720, choix de l’impulsion et fermeture par Échap.

Node 24.22.3, TypeScript, ESLint ciblé, Vite et budget jeu réussis. Vitest ciblé avec deux workers, 30/30 tests dans automation-search, level-logic, reaction-words, reactions, automation-preview et logic-sheets. Playwright Chromium logiciel sur build, logique-niveau.spec.ts, 7/7 scénarios en 1,5 min sans relance automatique (guide compact, création guidée, guide inverse, absence de cible libre, recherche au clavier). Suite navigateur complète, lecteur d’écran et ancien PC non qualifiés.

### UI-08e · 16 décembre 2026 · Inspecteur repliable

Dans Complexe avec Jingle d’accueil sélectionné, différence de position verticale du champ Nom avant et après repli, en pixels CSS sous Chromium logiciel.

| Fenêtre | Aperçu | Inspecteur replié | Hauteur récupérée |
|---|---|---|---|
| 1024 × 600 | [Ouvert](preuves/inspecteur-600.jpg) | [Replié](preuves/replie-600.jpg) | 174,5 px |
| 1280 × 720 | [Ouvert](preuves/inspecteur-720.jpg) | [Replié](preuves/replie-720.jpg) | 200,9 px |

Node 24.22.3, TypeScript, ESLint ciblé, Vite et budget jeu réussis. Vitest avec deux workers, 30/30 tests dans automation-search, level-logic, reaction-words, reactions, automation-preview et logic-sheets. Playwright sur build, automatiser-qualification.spec.ts, 4/4 en 1,1 min sans relance automatique. Scène unique, déplacement de la fenêtre, sélection sans modification, restauration des outils, portée des cibles, repli clavier et souris, fermeture par Échap et bouton, changement d’étage pendant le repli. Aucun test matériel ancien ou lecteur d’écran.
