# Automatiser — étude de l'orchestrateur AGI-R

Statut : passation Codex préparée, révision UI/UX 0.10. Branche de travail : `study/automatiser-orchestrateur`. Aucun changement du moteur à ce stade.

## Objectif
Faire d'Automatiser l'atelier central de coordination du niveau et de l'expérience joueur : créer, comprendre, tester et maintenir des comportements sans programmer. Un auteur doit pouvoir répondre à « qui fait quoi, quand, pourquoi et avec quel résultat ? » depuis un seul atelier.

## Sources et limites
- [Guide actuel](../42-guide-automatiser.md), [étude ateliers](../41-etude-ateliers-du-studio.md), [blocs](../43-etude-blocs-et-palette.md), [refonte réactions](../45-audit-et-refonte-automatiser.md), [mouvements](../46-etude-mouvements-et-mise-en-scene.md), [programmation mécanismes](../62-mecanismes-faciles-a-programmer.md), [guide animations](../40-guide-animations.md), [performance](../03-performance.md), [README](../../README.md).
- Prototypes autonomes HTML V13–V15 de l'étude utilisateur, non assimilés au runtime. V15 présente notamment Robot contrôle/capacités, Vue caméra/interface et une simulation de prise en main. Les prototypes ne prouvent pas la disponibilité des ports dans le moteur.
- Les documents historiques ont été lus partiellement pour le cadrage ; les sources TypeScript, les scènes et les tests restent à auditer en lot O00. Pas de mesure de performance ni de test auteur à ce stade.

## Documents vivants (source de vérité de la cible)
| Fichier | Responsabilité |
|---|---|
| [01-perimetre.md](01-perimetre.md) | Capacités, responsabilités, catalogue et contrats |
| [02-ui-cible.md](02-ui-cible.md) | Architecture visuelle, composants, états, variantes et navigation |
| [03-ux-cible.md](03-ux-cible.md) | Parcours, gestes, mesures d'usage et critères d'acceptation |
| [04-feuille-de-route.md](04-feuille-de-route.md) | Lots ordonnés, dépendances, livrables et gates |
| [05-validation.md](05-validation.md) | Scénarios, non-régression, benchmarks et preuves |
| [06-journal.md](06-journal.md) | Décisions, révisions et reprise de travail |

## Règles de réalisation
1. Avant chaque lot, relire les six documents et les contrats de référence. Inventorier le code réel, distinguer existant/exposable/à développer.
2. Étudier au minimum deux approches quand le choix a un impact architectural ou UX ; conserver la plus simple qui satisfait les scénarios. Consigner le rejet et les risques.
3. Mettre à jour **les deux documents cibles UI et UX à chaque lot**, même si la conclusion est « inchangé », avec les raisons, impacts et identifiants. Mettre aussi à jour le catalogue, les tests et le journal selon le résultat.
4. Maquette interactive puis évaluation sur tâches, puis seulement implémentation dans le Lab si le gate est franchi. Une maquette non validée n'est pas une spécification acceptée. Pas de reconstruction intégrale du Lab.
5. Conserver les réactions Quand / Seulement si / Faire (stockées telles qu'écrites), les liens d'état Tant que, le câblage avancé, les mémoires, les messages et la navigation inter-ateliers. Ne convertir que si l'équivalence sémantique est prouvée.
6. Pas de moteur 3D supplémentaire, pas de serveur, pas de bibliothèque lourde par défaut. Ne pas modifier le contrat de performance ni les indices essentiels. Aucune logique propre à une scène dans le moteur.
7. Un lot = un ensemble cohérent de commits, état final reproductible, tests et documentation à jour ; pas de fusion sur main avant revue finale. Les autres branches restent indépendantes.
8. Statuts : PROPOSÉ, EN ÉTUDE, MAQUETTÉ, VALIDÉ AUTEUR, INTÉGRÉ, VÉRIFIÉ, BLOQUÉ. Ne jamais confondre test logiciel, validation auteur et qualification matérielle.

## Reprise
Point d'entrée actuel : [07-passation-codex.md](07-passation-codex.md) et [PROMPT-CODEX.md](PROMPT-CODEX.md). Commencer O03-0 après lancement par l'auteur. La reprise initiale O00 ci-dessous est historique. Lire le journal et la matrice des gates. Toute décision UI/UX structurante non validée reste une hypothèse réversible. L'étude peut modifier l'ordre des lots si la dépendance est documentée.

## O00 — avancement partiel
Voir [audit O00](O00-audit.md) et [catalogue des ports natifs](O00-catalogue-ports.md). Audit statique terminé pour les interfaces principales, baseline du Lab non obtenue. G0 reste ouvert ; reprendre O00b avant O01. La V15 est une maquette, pas le contrat natif.

## O00b — approfondissement des autorités runtime
[Audit O00b](O00b-autorites-runtime.md) : catalogue Robot/Joueur/Vue, 12 propriétés animation et leur impact, commande acceptée/refusée/attente, verrous, ordonnancement et sauvegarde. G0 demeure ouvert : blocage Git/Node reproduit, tests non exécutés. Reprendre O00c.

## O00c — mécanismes et ressources
[Étude O00c](O00c-mecanismes-ressources.md), [baseline CI et protocole](O00c-qualification.md). Cibles UI/UX 0.4. CI main réussie sur code identique au point de départ ; pas de CI propre à la branche ni mesure auteur/matériel. G0 partiellement satisfait, non franchi.

## O01 — étude préparatoire du contrat
[O01a architecture et contrat](O01a-contrat-orchestrateur.md) ; [O01b feuilles, modules et portées](O01b-feuilles-modules-portees.md). Orientation : façade d'édition et projections natives, aucun nouveau runtime. Révisions UI/UX 0.5. G0 et G1 non franchis ; O02 maquettes comparatives possibles comme étude, intégration bloquée.

## O02a — maquette comparative
[Comparaison et résultats](O02a-comparatif-ui-ux.md), [prototype autonome](prototypes/AGIR-Automatiser-O02.html). UI/UX 0.6. Neuf parcours scriptés réussis ; le choix d'intention neutre de C coûte un geste sur les cas présélectionnés de A/B. Ce n'est pas une validation auteur. G0/G1/G2 restent ouverts ; O02b améliore les parcours contextuels et scénarios complexes.

## O02b — création contextuelle et vue mixte
[Étude et mesures O02b](O02b-hybride-contextuel.md), [prototype](prototypes/AGIR-Automatiser-O02b.html). UI/UX 0.7, douze parcours scriptés, cinq logiques démo, panneaux et banc repliables, navigation et réaffectation limitée. O02c revue et maquette consolidée ; G0/G1/G2 ouverts.

## O02c — câblage avancé et cycles
[Rapport](O02c-cablage-modules-cycles.md), [prototype](prototypes/AGIR-Automatiser-O02c.html), [tests](prototypes/test_o02c.py), [synthèse O02](O02-synthese-cible.md). UI/UX 0.8 consolidées. Trois campagnes Chromium réussies ; choix de conception à valider, aucun code de production. O02d : revue auteur et préparation du périmètre d'intégration, qualification O00 avant code.

## O02d — revue et plan d'intégration
[Revue de consolidation](O02d-consolidation-native.md), [plan O03/O04](O03-plan-integration.md), [revue auteur](O02d-revue-auteur.md). Cibles UI/UX 0.9. Prototype O02c rejoué, empreintes vérifiées, comparaison main confirme diff documentaire seulement. G0/G1/G2 ouverts. Prochaine reprise : prévol O03-0 et décisions auteur ; aucun code de production.

## Passation Codex — point d'entrée actuel
**[07-passation-codex.md](07-passation-codex.md)** : décisions recommandées D01–D08, ordre O03-0 à O14, gates par tranche, critères de test, budget et politique de commits. **[PROMPT-CODEX.md](PROMPT-CODEX.md)** : prompt unique à transmettre à Codex. Révision UI/UX 0.10. La passation est une préparation, pas un lancement ni une validation humaine. Reprendre O03-0 lorsque l'auteur lance le prompt. Les anciennes reprises restent historiques.
