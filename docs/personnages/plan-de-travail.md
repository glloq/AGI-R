# Personnages AGI-R — registre de décision et plan de travail

**Révision 1.1 · 29/12/2026** · Branche `personnages-v1-cadrage`

Ce fichier indexe le cadrage et la suite du chantier. Il ne remplace pas le cahier des charges et ne marque aucune fonctionnalité moteur comme livrée.

## Références de travail

- [Audit initial archivé](audit-initial.md) — état des lieux historique avant décisions; corrections et arbitrages dans le cahier actuel.
- [Cahier des charges V1](cahier-des-charges-v1.md) — contrat fonctionnel et technique, limites, recette.
- [Étude UI/UX V1.1](etude-ui-ux-v1.md) — parcours, organisation de la page, benchmark, adaptation mobile.
- [Maquette UI V1.1](maquette-ui-v1.html) — document autonome HTML/CSS/JS (ouvrir le fichier localement dans un navigateur), données exemples locales.
- [Test logique de la maquette](maquette-ui-test.cjs) — `node docs/personnages/maquette-ui-test.cjs` depuis la racine. Test JS sur DOM minimal, pas un test de rendu ou du jeu.

## Décisions

| ID | Décision | Statut |
|---|---|---|
| D01 | Atelier Personnages indépendant | Validé auteur |
| D02 | R-01 inclus, catégorie Joueur | Validé auteur |
| D03 | Automatismes visibles dans Orchestrer | Validé auteur |
| D04 | Gestes/clips/séquences dans Animer | Validé auteur |
| D05 | Mutualiser les composants de réglage | Validé auteur |
| D06 | Réutilisation des moteurs actuels V1 | Validé auteur |
| D07 | FSM générique de décision et coordination obligatoire V1 | Validé auteur |
| D08 | Physique R-01 modifiable V1 | Validé auteur |
| D09 | Page dédiée avec volets gauche/droite | Validé auteur |
| D10 | Intégrer explicitement aspirateurs et AGV; considérer aussi les variantes mobiles du registre | Demandé auteur |
| D11 | Ordre de réalisation recommandé : aspirateur + AGV en pilotes simples; ensuite chien + R-01 + autres familles; toutes les fonctions V1 restent obligatoires | Proposition de mise en œuvre issue de D10 |
| D12 | Quatre modes Fiche, Mouvements, Réactions, Diagnostic; sous-vues par capacités | Proposition UX matérialisée |
| D13 | Déplacement (route) et Suivre et porter (courier) restent deux modules indépendants; aucune FSM requise pour un trajet simple | Réemploi du code, proposition de conception |
| D14 | Liste d'états par défaut + schéma complémentaire; matrice des canaux; diagnostic réel | Proposition UX à valider dans le vrai Lab |

D01–D10 sont les choix exprimés par l'auteur; D11–D14 précisent la réalisation, à confronter à la maquette et au premier lot. Les réglages V1 ne doivent pas promettre nettoyage, SLAM, pathfinding nouveau, contraintes IK universelles ni physique PNJ configurable arbitrairement.

## Statut du cadrage

- [x] Audit réalisé et archivé, cahier V1 initial déposé (code source consulté au commit de base).
- [x] Benchmark UI/UX des outils de référence.
- [x] Maquette V1.1 : 10 instances exemples, filtres, profils aspirateur/AGV/variantes/drone, édition locale des points et segments, tâches, vues réactives et R-01.
- [x] Audit ciblé code : `mobileRobot`, `movementSection`, `wayTracing`, `routeClip`, `courierFold`, `carriable`, `Detours`, `Couriers`.
- [x] Test de syntaxe et 14 groupes de vérification logique de la maquette (Node/VM, DOM minimal).
- [ ] Relecture et choix UX avec l'auteur; test visuel réel en navigateur (non exécuté ici, Chromium indisponible).
- [ ] Vérifier faisabilité et réemploi des vues/outils dans le vrai Lab, résolution 1366×768 et plus étroit.
- [ ] Implémentation PERS-A à PERS-F, aucune ligne moteur ou Lab intégrée par cette révision documentaire.

## Ordre de mise en œuvre

| Lot | À réaliser | Démonstration / preuve minimale |
|---|---|---|
| PERS-A | Dock exclusif, trois colonnes, sélection/retour, R-01 distinct, liste par pièce et filtre famille, liens | Aspirateur, AGV, chien et R-01 accessibles depuis Construire ; sans renderer parallèle, undo unique |
| PERS-B1 | Adapter l'UI `movementSection` et `way-tool`, affichage plan/3D, choix de route, points/segments, around, signal, liens Animer | Aspirateur patrouille sans FSM; AGV réglé à partir du même document; undo insertion/suppression, champs confirmés dans Construire/Animer |
| PERS-B2 | Mutualiser `courierFold`, commandes/événements et filtres de charge; variantes AGV/palette/transpalette/drone | Aspirateur suit/revient sur demande sans transport; AGV livre sur plaque; refus largeur/masse et modèle, retraversée de niveau, priorité production préservées |
| PERS-B3 | Modules de perception, canaux/propriétaires, gestes/moments/liaisons, familles chien, slime, CLERK, Z-PET et autres | Chien regarde/marche puis geste et reprise; fixe n'a pas de trajet; liens exacts de clips et réactions |
| PERS-C | FSM bornée opt-in, état/transition/listes, schéma, blocs Reactions, conditions, visibilité Orchestrer, refs et reprise | FSM optionnelle aspirateur (signal/follow/return) et AGV (signal/carry/delivers/return) ; tous scénarios du cahier ; aucune duplication des effets |
| PERS-D | Profil physique R-01 (commun / formes / valeurs effectives), prévisualisation et test réel | Défauts historiques inchangés, surcharges exportées/reprises, test locomotion |
| PERS-E | Instrumenter diagnostic réel route/courier/canaux/FSM, overlays à la demande | Détour vs blocage, point de reprise, propriétaire, raison mesurée ou non observé; état et transition fiables |
| PERS-F | Recettes e2e et unitaires, compatibilité/sauvegarde/export, bench cadence et poids, documentation et revue | Tous critères du cahier, scène de test dédiée dans Complexe, 20 FPS cible, pas de tests sautés |

B1/B2/B3 sont des sous-lots de PERS-B, pas des versions incomplètes de la V1. PERS-C/D peuvent avancer après socle adapté selon le code. Respecter les règles de branche, tests et validation du dépôt, ne pas fusionner automatiquement.

## Garde-fous et arbitrages à vérifier

- Route d'objet ≠ route de décor (`way-tool.ts` ≠ `route-tool.ts`); le clip de route est généré, jamais dupliqué.
- Les limites du modèle mobile doivent provenir de `mobileRobot` et des filtres Courier, pas de la maquette.
- La fenêtre Tester exécute le vrai moteur; la maquette n'est ni un moteur de jeu ni une preuve de performance.
- Ne pas faire d'un départ en cycle, d'un obstacle ou d'une animation visuelle de brosse un événement Courier inventé.
- Choix final des proportions des volets, du placement de la liste de points, de la vue plan/3D et des capacités réellement observables à valider dans PERS-A/B/E.
- Aucun changement sur main demandé; branche dédiée au cadrage, intégration moteur dans une branche/lots d'implémentation après validation.

## Sources de vérité internes supplémentaires

[Robots mobiles](../133-robots-mobiles.md), [Détours](../217-robots-qui-contournent.md), [Courier](../229-robots-qui-suivent-et-portent.md), sources du registre et panels répertoriées au §5.1 du cahier.
