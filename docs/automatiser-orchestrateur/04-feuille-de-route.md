# 04 — Feuille de route et portes de validation

> 15 décembre 2026 — [État des tranches intégrées et points ouverts](../status/2026-12-15-o03-o14.md). Les jalons historiques ci-dessous décrivent la cible. La qualification globale reste ouverte.
Révision 0.1. Tous les lots sont PROPOSÉS, sauf le cadrage documentaire initial terminé. Les changements de code sont conditionnés par les gates. Un lot peut être découpé en étude / prototype / intégration / vérification. Pas de fusion automatique.

| Lot | Objet | Dépendances | Livrable et gate de sortie |
|---|---|---|---|
| O00 | Audit réel du dépôt | cadrage | Cartographie du code, ADR, schéma, runtime, registre de ports, tests, scènes, branches concurrentes. Inventaire CAP avec preuves et état. Baseline reproductible, limites signalées. |
| O01 | Contrat d'orchestration | O00 | Typage, états vs événements, commande vs consigne, propriétaires, portées, cycle de vie, politique conflits. Choix argumentés et compatibilité des données existantes. |
| O02 | Étude ergonomique globale | O00/O01 | Comparer réaction-first, graphe-first, hybride ; parcours UX-01 à 15, métriques avant/après, captures et maquette HTML autonome. Validation auteur avant changement majeur. |
| O03 | Socle visuel et navigation | O02 | 3 panneaux natifs, Outils/Auteur/Système/Arbre, feuilles, historique, zoom, recherche, raccourcis, favoris. Tests clavier et petites résolutions. |
| O04 | Objets, ports, ateliers | O01/O03 | Adaptateur du registre réel, inspecteur, filtrage, localisation, modes natif/conditionnel/commandé si supportés, conflit explicite. Scénarios porte et convoyeur. |
| O05 | Écriture des logiques | O03/O04 | Fiches réaction et liens d'état conservés, câblage compatible, typage, multi-sélection, port labels, copier/coller, validation transactionnelle. Équivalence démontrée. |
| O06 | Robot, joueur et capacités | O04/O05 | Port catalogue réel, séparation installé/débloqué/autorisé/disponible, contrôles et restitution ; scénario capsule et zoom. |
| O07 | Vue, HUD, caméra et ZIA | O06 | Réutilisation des ressources natives, messages, priorités et annulation, aperçu léger, scénario connexion/intro/réaction conditionnelle. |
| O08 | Modules, variables et signaux | O05/O01 | Cadres, sous-nœuds à ports, fonctions et instances si retenues, portée, remappage et dépendances inter-pièces ; pas de fuites d'état. |
| O09 | Niveau et map 2D | O08 | Vue globale, filtrage pièce, feuilles fermées, objets et signaux, diagnostics localisables ; réutilisation de la map du Lab. |
| O10 | Cycles et temporalité | O05/O07/O08 | Séquenceur étudié avec modèles natifs, parallèle/attente, machines, animation/caméra, annulation et garde-fou. Pas de moteur concurrent. |
| O11 | Énigmes et progression | O06/O07/O10 | Tests formes, optique, codes, temps, méthodes alternatives, objectifs, sauvegarde et reprise ; intégration des interfaces de niveau. |
| O12 | Simulation et diagnostic | O04–O11 | Banc universel, test bloc/feuille/pièce/niveau, horloge déterministe, forçage, journal, chronogramme, scenarios enregistrés, provenance et blocages. |
| O13 | Optimisation et export | transversal, clôture après O12 | Mesures du coût éditeur/runtime, export dépouillé, vérification migration, non-régression et budget. Ne compiler que si bénéfice démontré. |
| O14 | Qualification finale | tous | Scènes de référence, tests auteurs, revue UI/UX, comparaison de mesures et compatibilité, mise à jour des docs officielles/ADR, PR de synthèse si demandée. |

## Boucle obligatoire par lot
A. Lire cible UI/UX et journal ; récupérer état réel de branche, vérifier les sources.
B. Rédiger mini-audit : faits, lacunes, options, impacts et dépendances, risques, choix provisoire. Ne pas traiter une proposition comme existante.
C. Réviser 01/02/03 et 05 selon l'étude ; reporter la différence avant/après.
D. Produire maquette légère testable quand la décision est visuelle ; conserver une démonstration reproductible, captures, tâches. Validation utilisateur pour changements structurants.
E. Implémenter seulement le périmètre validé ; réutiliser types, moteurs, composants et historique natifs. Migrations additives ou explicites, pas de réécriture opportuniste.
F. Tester cas nominal, échec, undo/redo, sauvegarde/recharge, changement d'atelier, annulation, export, ressources, compatibilité. Tests ciblés + suite pertinente. Inscrire commandes et résultats réels.
G. Mettre à jour 02-ui-cible et 03-ux-cible dans tous les cas (révision et raisons), mettre à jour le journal, indiquer statut et reste à faire. Commits petits et lisibles, sur la branche d'étude.

## Gates
G0 : preuves du code et baseline identifiées ; documentation existante conciliée.
G1 : contrat sémantique et périmètre approuvés, pas de duplication runtime.
G2 : maquette UI/UX et parcours validés par auteur (ou explicitement en attente).
G3 : intégration testée, ancien comportement conservé, conflits et migrations gérés.
G4 : scénarios et preuves de performances comparables ; matériel absent = NON QUALIFIÉ.
G5 : documentation cible finale cohérente, toutes lacunes bloquantes résolues, revue de branche. Pas de merge sans décision.

Les gates sont cumulatifs et ne sont pas un calendrier. O00 est la prochaine action. L'ordre peut être révisé avec justification. Une validation de maquette ne vaut pas validation du moteur.

## État O00 et reprise
O00a (lecture statique) documenté : [audit](O00-audit.md), [ports](O00-catalogue-ports.md). O00b (audit runtime complet, checkout, tests et baseline UI/UX) reste EN ÉTUDE/BLOQUÉ pour exécution locale ; pas de gate G0. O01 ne débute pas en implémentation tant que les inconnues critiques ne sont pas résolues. O03–O07 privilégient extension de composants natifs plutôt que remplacement ; O12 étend test-tools, O13 mesure avant optimisation et réutilise pruning/compilation actuels.

## O00b — état et décision
[O00b](O00b-autorites-runtime.md) documenté : points d'autorité robot/joueur/vue, transaction signal, propriétés, portées/sauvegarde, tests repérés. G0 NON FRANCHI. O00c : compléter mécanismes, audio/terminaux et gestion des branches ; établir un plan de qualification exécutable sur Node 24/checkout. O01 étude préparatoire possible, pas de validation ni d'intégration avant gate. O04 doit reprendre registre de propriétés ; O06–O07 distinguent World/Session/Capabilities ; O12 étudie provenance/refus/retry et ordre du tick. Pas de nouveau runtime.

## O00c — état et reprise
Étude statique [mécanismes/ressources](O00c-mecanismes-ressources.md) et [qualification](O00c-qualification.md). CI main 49413495586 réussie, diff docs uniquement, preuve logicielle de référence (pas test spécifique branche). G0 reste NON FRANCHI : port runtime exhaustif et baseline UX/matériel manquent. Prochain travail : préparer O01 comme étude de contrat et cartographie des portées, avec gate maintenu ; compléter O00 en parallèle sur checkout compatible avant intégration. O02 compare palette par intention avec palette V15 ; O04 utilise registres ; O07/O10/O12 réutilisent ressources et diagnostics ; O13 respecte plafonds natifs.

## O01 — étude préparatoire
[O01a](O01a-contrat-orchestrateur.md) : comparaison A/B/C/D, façade C candidate, contrat de présentation, arbitrage/commit. [O01b](O01b-feuilles-modules-portees.md) : feuilles, sous-nœuds visuels, modèles de copie et portées. O08 subdivisé en a projection/remappage, b modèle de copie si justifié, c instance partagée différée. G0 demeure partiel, G1 non validé. O02a peut commencer comme maquette comparative autonome, sans intégration ; prévoir validation des choix et qualification O00 en parallèle avant O03. Pas de changement de schéma/runtime sans preuve.

## O02a — comparatif initial réalisé
[Maquette et résultats](O02a-comparatif-ui-ux.md). O02b : palette contextuelle, approche hybride sans geste superflu, plusieurs feuilles/logiques, sous-nœuds, capsule/ZIA/cycles et comparaison auteur ; O02c si besoin : synthèse et validation. G0/G1/G2 non franchis, aucun passage en intégration. Réutiliser preuves O00c et compléter qualification avant O03.

## O02b — étude hybride réalisée
[Prototype et rapport](O02b-hybride-contextuel.md), révision 0.7. O02c : consolider navigation, vrais sous-nœuds visuels et édition/câblage, scénario de cycle/attentes, remappage des références ; revue auteur et limites. Préparer périmètre O03/O04, compléter qualification O00. Aucun gate franchi ; aucun développement de production.

## O02c — étude des fonctions avancées réalisée
[Rapport](O02c-cablage-modules-cycles.md) et [synthèse des décisions](O02-synthese-cible.md). O02d : revue de consolidation, essais auteur sur O02b/c et Lab, choix définitifs et périmètre minimal O03a/b/O04. G0/G1/G2 non franchis. Ne pas fusionner les simulateurs HTML ni démarrer code de production avant qualification. O08 utilise projection de sous-nœuds puis copie native/remappage complet ; O10 étudie représentation compacte sur modèle natif ; O12 trace bornée et chronogramme.

## O02d — sortie documentaire et prévol O03
[Consolidation](O02d-consolidation-native.md), [plan détaillé](O03-plan-integration.md), [revue](O02d-revue-auteur.md). O03-0 qualification et décisions ; O03a coque/navigation sans schéma ; O03b façade/index/synthèse sans stockage parallèle ; O03c métadonnées auteur après étude schéma/migration/export ; O04 catalogue et inspecteur. G0 partiel, G1/G2 non franchis. Qualification G0 par tranche UI sans ports seulement si dérogation explicitement validée, dettes O00 maintenues. Pas de code de production commencé.

## Passation — ordre opérationnel
[07-passation-codex.md](07-passation-codex.md) et [prompt](PROMPT-CODEX.md) préparés pour O03-0 → O03a/b/c → O04–O14, tranches qualifiées et commits indépendants. Délégation des décisions réversibles et qualification locale par tranche uniquement une fois le prompt lancé par auteur ; G0/G1/G2 globaux non acquis. Ne pas bloquer une tâche UI indépendante sur port futur, ni contourner baseline et tests ; blocage local documenté. Respecter AGENTS.md et pas de merge main.
