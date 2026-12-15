# O02 — Synthèse de conception et préparation des décisions
Révision 0.8, PROPOSÉE, auteur non validé. Ce document relie les preuves O02a/b/c aux cibles UI/UX vivantes. Il ne valide pas G0, G1 ou G2.

## Architecture UI proposée
| Zone | Décision proposée | Preuve / réserve |
|---|---|---|
| Entrée atelier | même coque Lab, Éditer/Tester, aperçu/plan natifs | O00/O01 ; intégration non faite |
| Gauche | Outils contextuels, Auteur, Système, Arbre, recherche, favoris à tester | O02b |
| Centre | feuilles éditoriales et vue mixte pour vue d'ensemble ; fiche pour réaction ; graphe pour lien d'état ; séquence compacte sur sélection | O02b et O02c |
| Droite | inspecteur partagé, paramètres / dépendances / diagnostic ; édition d'une étape sélectionnée | O02c ; registres natifs à raccorder |
| Test | banc escamotable, résultat réel et consigne distincts, trace/chronogramme optionnels | O00b/O02c ; simulation réelle non qualifiée |
| Mode Focus | panneaux indépendants redimensionnables, mémoriser contexte | O02b/c |
| Sous-nœuds | projection repliable, ports de bord, modal d'aperçu + onglet d'édition | O02c ; édition dans modal à arbitrer |
| Modules | copie/remappage explicite avant instances partagées | O01b/O02c ; remappage complet non qualifié |

## Choix à valider avec auteur
1. Garder la vue mixte comme synthèse de la feuille, ou ouvrir par défaut la vue du dernier type modifié ? Comparer sur une pièce avec plusieurs réactions et circuits.
2. Préférer la palette par contexte (depuis objet, port ou étape) et maintenir un accès neutre ; mesurer depuis sélection non préparée, pas seulement 22 vs 28 gestes d'O02b.
3. Sous-nœud : le modal aperçu et onglet édition suffisent-ils, ou l'auteur veut-il câbler directement dans le modal ? Tester retour au parent et lien externe.
4. Cycle : liste compacte + inspecteur, comparer à représentation GRAFCET pour scénario parallèle et branche conditionnelle ; ne pas créer un troisième moteur.
5. Quel périmètre des fonctions Robot/Joueur/Vue/ZIA doit être visible par défaut ? Montrer les commandes réellement supportées et les états d'indisponibilité.
6. Préférer les copies indépendantes pour la première intégration des modules ; confirmer besoin de définitions partagées seulement après tests de réutilisation.

## Parcours de revue
O02a sert au comparatif initial, O02b au contextuel/mixte et aux réactions, O02c au câblage/sous-nœuds/cycle. Tester sur mêmes tâches et conditions, alterner ordre et séparer entraînement/mesure. Consigner gestes significatifs et clics réels séparément, temps, erreurs, hésitations, scroll, retours, surface et préférence auteur. Évaluer clavier, souris, 1366×768. Tester avec le véritable Lab sur même scénario dès checkout disponible. Aucune préférence humaine ne peut être déduite des essais scriptés.

## Découpage d'intégration candidat (après gates)
| Lot | Périmètre minimum | Refus de dérive |
|---|---|---|
| O03a | coque, panneau gauche, onglets, état de vue, Focus, navigation et recherche ; réutilisation de l'éditeur et du plan | pas de nouveau document fonctionnel |
| O03b | façade/index commun avec références et route vers atelier ; liste Auteur et Système | pas de moteur ni stockage de règle parallèle |
| O04 | objets et ports depuis registres natifs, inspecteur, choix compatibles et validation | pas de ports fictifs |
| O05 | conserver fiche réactions + graphe Canvas ; transactions et sélection | pas de conversion événement/état implicite |
| O06/O07 | Robot/Joueur/Vue/ZIA par autorités World/Capabilities/Session/Terminal | pas de contrôleurs dupliqués |
| O08 | cadres, projection de sous-nœuds, copie/remappage transactionnelle ; état privé | pas d'instance partagée avant preuve |
| O09–O12 | plan, signaux, cycles et progression ; diagnostic et tester | pas de bus ou ordonnanceur supplémentaire par commodité |
O13 mesure coûts et export ; O14 qualification. Définir les fichiers exacts et tests en audit du checkout avant code. Chaque lot revoit UI/UX et documente les écarts. Gate G0 : compléter audit ports et baseline ; G1 : contrat accepté ; G2 : auteur valide les choix. Aucun de ces gates n'est actuellement franchi.

## Révision 0.9 — O02d
[Cartographie native](O02d-consolidation-native.md), [revue auteur D01–D08 / A1–A10](O02d-revue-auteur.md), [plan O03/O04](O03-plan-integration.md). Cible candidate : Mixte initiale et dernière vue par feuille, priorité aux routes explicites ; auteur explicite, non classé accessible, provenance Système vérifiée. Réutilisation studio-shell, GraphView, writeRule, timeline, plan et index ; aucune fusion des simulateurs. Métadonnées persistantes séparées dans O03c après preuve ; onglets transitoires dans O03a. Aucun choix validé auteur ; gates ouverts.
