# O03 — Plan d'intégration incrémental dans le Lab

> 15 décembre 2026 — [État des tranches intégrées et points ouverts](../status/2026-12-15-o03-o14.md). Les jalons historiques ci-dessous décrivent la cible. La qualification globale reste ouverte.
Révision 0.1. Préparé en O02d, non commencé. Cible UI/UX 0.9. Référence 315cbddcc6d91c261ead8418d3cac8af6cd061f8. Ne pas importer les fichiers HTML comme runtime. Ne pas modifier main. Les chemins nouveaux ci-dessous sont **proposés**, les fichiers existants ont été vérifiés.

## Prévol O03-0 (aucun code fonctionnel)
- Récupérer study/automatiser-orchestrateur, vérifier SHA, diff main, état de travail propre, Node 24 ; lire README, 01 à 06 et O02d. Ne pas écraser un changement concurrent. Vérifier les ADR applicables.
- Exécuter installation, lint, typecheck, tests, build, budget et E2E ciblés sur checkout ; capturer le Lab actuel à 1366×768 et 1440×900. Mesurer les parcours de référence et noter tous les échecs. O00c-qualification.md détaille la suite. Les anciens résultats CI ne sont pas une exécution de ce nouveau lot.
- Obtenir les décisions auteur de O02d ; documenter les exceptions et ports encore non qualifiés. Gate G0/G1/G2 à enregistrer, aucun passage en production sans décision explicite. Proposer validation de G0 par tranche si audit complet non réalisable immédiatement : limiter strictement aux changements UI sans extension de ports, garder G0 global ouvert et le registre de dettes. Cette dérogation n'est pas approuvée actuellement.

## O03a — Coque et navigation, sans schéma ni runtime
| Ordre | Travail | Fichiers natifs / points d'entrée | Vérification |
|---|---|---|---|
| a1 | scoper modes, Focus, panneaux, restaurer état inter-ateliers | studio-shell.ts, panel-columns.ts (vérifier API), automation-editor.css, index.ts, lab-editing.ts | repli, largeur, sortie de l'atelier, focus clavier, Construire/Animer/ZIA/Sons/Meshs inchangés |
| a2 | navigation commune, retour et vue courante ; extraire état de présentation si utile | index.ts, graph-view.ts ; nouveau view-state.ts proposé | conserver GraphView, exposer snapshot/restore pan+zoom+fit sans accès aux positions 3D, clamp en cas de taille changée |
| a3 | réorganiser accès Outils/Arbre et menus compatibles, conserver palette, raccourcis et filtres natifs | studio-shell.ts, index.ts, graph-gestures.ts, context-menu.ts, view-menu.ts, wiring-palette.ts (lecture/réutilisation) | création existante, règle en phrase, fil et insertion sur fil, recherche, clavier, sélection |
| a4 | onglets de navigation transitoires vers une réaction/fil/composante, fermeture ≠ suppression ; pas encore feuilles sauvegardées | index.ts, view-state.ts proposé, reactions-panel.ts | ouvrir/fermer/retour conserve logique et contexte ; état local validé, pas mutation du Room |
Lot a : aucune modification Room/schemaVersion, runtime, sauvegarde fonctionnelle, export ou données des niveaux. Préférences locales bornées et versionnées avec fallback, aucune référence inventée. Si une fonctionnalité exige stockage de feuilles, reporter en c ; ne pas la simuler comme persistante. Un onglet de navigation automatique n'est pas une feuille Auteur créée.

## O03b — Façade et index de synthèse, sans modèle fonctionnel parallèle
| Ordre | Travail | Fichiers | Vérification |
|---|---|---|---|
| b1 | adapter LogicLine/LogicOpen en référence de présentation, index par document/objet | content/level-logic.ts, automation-editor/logic-index.ts ; presentation-index.ts proposé | index identique et origines accessibles, messages/mémoires/animations/terminal/objectifs |
| b2 | vue Synthèse mixte en lecture et navigation ; cartes résumé et accès éditeurs natifs | index.ts, reactions-panel.ts, rules-view.ts, CSS ; mixed-view.ts proposé | réaction et lien côte à côte, ouvrir propriétaire, pas de conversion ni duplication |
| b3 | Auteur/Système/Logique du niveau et recherche transverse, provenances honnêtes | studio-shell.ts, logic-index.ts, mixed-view.ts | Auteur explicite seulement, non classé visible, aucune perte d'ancienne scène ; filtrage et recherche séparés de runtime |
| b4 | conserver routes et priorités de navigation | index.ts, lab-editing.ts, view-menu.ts | ouverture depuis Construire/Plan/Animer/ZIA, retour sans état résiduel, test réel conservé |
Cache sur identité/révision du document et filtre, ne pas reconstruire levelLogic sur chaque frappe si document identique ; pas de cadence supplémentaire. Tester par compteur d'appels et mesure, pas de gain annoncé d'avance. Les anciens modèles et conversions natives restent accessibles ; supprimer bouton permanent « Modèles » seulement au profit d'une action contextuelle équivalente, pas suppression de fonctionnalité.

## O03c — Métadonnées auteur, seulement après revue du schéma
Étudier mécanismes existants de persistance d'édition, Room strict, studio-draft, export et migration. Choix à formaliser :
- session uniquement pour onglets, zoom/pan, sélection, filtre et dimensions ; éventuellement préférence locale bornée.
- feuille créée, cadre, noms de groupe et positions de dessin = métadonnées auteur à sauvegarder avec projet si validé ; jamais avec données joueur. Identifier support natif exact avant ajouter une clé optionnelle validée, version/migration si nécessaire. terminalScenarios est un précédent de donnée Lab retirée à l'export, pas un champ à réutiliser pour les feuilles.
- référence stable typée, id indépendant du titre, règle par to/input ; vérifier Room.id et identité du document ; changement de scène/import ne doit pas réassocier une préférence d'un autre document.
- supprimer feuille = métadonnée seulement ; supprimer logique = commit fonctionnel explicite. Vérifier undo/redo et invalidation des refs ; références manquantes explicites, pas de remappage par nom. Conserver anciennes scènes et save/load. Test parité export et replay tick à tick. Si impossible sans modification invasive, limiter à navigation transitoire jusqu'à ADR accepté.
Ce lot ne contient ni projection multiport ni moteur. G3 propre à c exige migration et export vérifiés.

## O04 — Objets, catalogue et inspecteur
1. Descripteurs typés par rôle (trigger/condition/action/wire-in/wire-out/resource) à partir de mechanismFields, mechanismTraits, mechanismSummary, reactionWords, ports, animation/properties, palette ; importer types natifs. Source d'autorité et raisons d'indisponibilité, unité et default distincts. Etat lisible ≠ sortie.
2. Objet sélectionné via Arbre/Plan/Graph : inspecteur commun de provenance, paramètres natifs via contrôles existants, dépendances levelLogic ; références à ateliers. Ne pas créer de nœud physique dupliqué. Vérifier porte/convoyeur/capsule, compare, animation avec ports secondaires.
3. Choix compatibles depuis port/objet/étape, confirmation de remplacement sur route native write(rule), validation roomSchema + helpers ; un commit/undo ; annulation sans mutation. Ne pas interdire une boucle retardée native. Ne pas émettre un signal depuis un port sans output.
4. Contrat test : consigne/état/refus/pending/forçage et source si observable ; UNKNOWN sinon. Réutiliser TestTools et World, pas simulateur HTML. Les commandes R-01/Session/ZIA non confirmées restent O06/O07.
5. Évaluer coût du catalogue et index sur 50/250/500 entités max et 150 liens. Ne pas changer les plafonds. Régression mécanique et export, compatibilité anciennes scènes.
Fichiers à relire : content/room.ts, mechanism-fields.ts, mechanism-traits.ts, mechanism-summary.ts, reaction-words.ts, wiring-graph.ts, wiring-palette.ts, animation/properties.ts, level-logic.ts ; automation-editor/index.ts, reactions-panel.ts, reaction-step-fields.ts, zia-step-fields.ts, logic-index.ts, graph-gestures.ts, graph-view.ts, test-tools.ts et inspecteur Sandbox existant. Les extensions de contrat sont séparées par ADR et lot métier.

## O05/O08 — gardes d'architecture anticipées
Ne pas étendre le modèle natif de fil à une sortie fictive de groupe. O08a : projection pure typée, clé ViewPort→NativeEndpoint, groupes et fan-out, tests de roundtrip avant interaction ; O08b : placement/hit-test/dessin Canvas (GraphView utilise outputPoint unique actuellement), sans changer entity.position ; O08c : remappage de copie natif après inventaire refs. Imbrication et instances partagées seulement après preuve. O05 conserve fiche et câblage, améliore édition transactionnelle et raccourcis. Le cycle O10 réemploie Step/Condition/timeline et contrats disponibles, pas le simulateur 1 s de O02c.

## Tests de non-régression repérés dans le code
Titres/présence vérifiés, pas relancés ici :
- [automation-editor.spec.ts L25, L457, L632, L941, L1234, L1381, L1603, L1700, L1845](../../tests/e2e/automation-editor.spec.ts) : graphe, insertion, règles, diagnostic, zoom, copie, clavier, Animer, séquence, trois colonnes.
- [logique-niveau.spec.ts L13–217](../../tests/e2e/logique-niveau.spec.ts) : index, liens état, conversion explicite, Pourquoi, Je veux, mémoire, copie, menu objet.
- [automatiser-plan.spec.ts](../../tests/e2e/automatiser-plan.spec.ts), [reactions.spec.ts](../../tests/e2e/reactions.spec.ts), [panneaux-trois-colonnes.spec.ts](../../tests/e2e/panneaux-trois-colonnes.spec.ts), test-from-ateliers.spec.ts, lab-ateliers-bar.spec.ts.
- Commencer par ces suites existantes, conserver data-* selectors ou les adapter avec justification. Ajouter des tests ciblés pour nouvelles fonctions, pas recopier tous les anciens.
Gate de sortie par sous-lot : lint/typecheck/unitaires, E2E concernés, test UI 1366×768, navigation/clavier, undo si mutation, save/reload si métadonnées, build/budget, diff export si nécessaire ; log SHA et résultats. Mesures avant/après, aucune qualification matérielle déduite de CI. Actualiser 02/03/05/06 et commit indépendant. Pas de merge main.
