# O02d — Revue de consolidation et écarts avec le Lab natif
Date : 2026-12-15. Départ 315cbddcc6d91c261ead8418d3cac8af6cd061f8. Révision UI/UX 0.9. Cible proposée, non validée auteur. Les références de code sont celles de ce commit. Aucun changement de production.

## 1. Choix de conception après O00–O02c
L'objectif n'est plus de construire un quatrième simulateur. Les trois prototypes O02 restent des bancs d'étude distincts ; V15 apporte la sélection de ports d'objet et la vue joueur candidate, O02b l'intention et la synthèse, O02c les gestes graphiques, les sous-nœuds et la séquence compacte. Une seule interface du Lab devra réunir ces **principes**, sans fusion de leurs états, formats ou moteurs.
| Sujet | Proposition retenue pour revue | Repli / réserve |
|---|---|---|
| Accueil de l'atelier | Synthèse mixte si aucune préférence ; reprendre dernière vue pour feuille déjà visitée ; conserver accès directs Réactions/Câblage | conserver le comportement natif par défaut tant que la synthèse n'est pas validée |
| Palette | accès direct depuis objet/fil/étape, domaines repliables, recherche ; choix neutre pour création ambiguë | menus natifs actuels restent accessibles |
| Auteur | seulement feuilles explicitement créées, titres et pièces ; logiques historiques non classées visibles dans synthèse/Logique du niveau, jamais cachées | aucune attribution « native » déduite d'un titre ou type |
| Système | comportements natifs réellement identifiés, état/propriétaire et diagnostic ; autres ateliers et logiques non classées accessibles via index transversal | distinguer auteur, autre atelier, système et provenance inconnue ; ne pas créer un inventaire fictif |
| Arbre | réutiliser arbre natif, sélection et pipette ; pas de seconde arborescence d'objets | filtre contextuel non destructif |
| Vue 3D / plan | même stage ; mode normal, grand/Focus et plan existant ; garder une voie de retour | ne pas masquer automatiquement le jeu pendant Tester |
| Sous-nœud | projection réversible, modal aperçu + onglet d'édition au premier lot | édition directe dans modal après test ; imbrication différée |
| Cycle | résumé d'étapes + inspecteur ; partir des listes et timeline natives | branche/parallèle/attente et timeout à confronter au vrai modèle ; pas de GRAFCET concurrent |
| Robot/Joueur/Vue/ZIA | catégories accessibles, champs uniquement exposés par autorité ; prévisualisation réutilise session | contrat des 24 ports candidats V15 non assimilé à ports natifs |
| Copie | copie indépendante avec remappage et aperçu ; signal partagé explicite | bibliothèque/instances liées reportées |
| Diagnostic | états observés/consignes/refus/attente/forçage distincts ; chronogramme optionnel et borné | UNKNOWN si donnée non observable ; arrêt ≠ rollback |

Ces propositions ne sont pas un ADR accepté. Elles minimisent les changements pour O03/O04 tout en gardant les fonctions avancées prévues.

## 2. Cartographie précise de réutilisation
| Source native vérifiée | Existant | Décision d'intégration |
|---|---|---|
| [studio-shell.ts L138–213](../../src/apps/studio-shell.ts#L138-L213) | coque, panneau gauche, arbre, Logique, stage, inspecteur, docks, splitters 180–560 px, boutons repli, tabs clavier | étendre seulement les onglets Automatiser ; ne pas monter trois panneaux supplémentaires ; préserver ordre/focus et autres ateliers |
| [lab-editing.ts L206–233](../../src/apps/lab-editing.ts#L206-L233) | chargement différé et exclusivité entre ateliers | conserver cycle de vie, host, chargement dynamique et routes |
| [index.ts L71–112](../../src/apps/automation-editor/index.ts#L71-L112), [CSS L7–32](../../src/apps/automation-editor/automation-editor.css#L7-L32) | dock sous stage, Réactions/Câblage, plan, large/grand/repli, palette, graphe, diagnostic, compteurs | ajouter synthèse/onglets de navigation, réutiliser splitters et classes ; pas de nouvelle application |
| [index.ts L137–272](../../src/apps/automation-editor/index.ts#L137-L272) | source editor.document vs World.room, prefs, sélection partagée, GraphView hooks | vue transitoire distincte, aucun second selectedIds ; sélection de fil distincte de sélection d'objet |
| [index.ts L263–302](../../src/apps/automation-editor/index.ts#L263-L302) + [sandbox-editor.ts L1066–1117](../../src/apps/sandbox-editor.ts#L1066-L1117) | commit validation, plan et pose, writeRule/writeStack ; tirage de fil passe par write(rule) | utiliser la transaction native, pas connect direct pour tous les cas ; confirmer remplacement au point d'entrée commun de la commande |
| [index.ts L448–500](../../src/apps/automation-editor/index.ts#L448-L500) | menu palette et placement insert/append/free | déplacer/filtrer l'accès, garder insertion sur fil et ajout libre explicitement disponibles |
| [graph-view.ts L145–184](../../src/apps/automation-editor/graph-view.ts#L145-L184), [L331–356](../../src/apps/automation-editor/graph-view.ts#L331-L356) | Canvas, pan/zoom, hit test, sélection, outputPoint unique par WiringNode, destination libre préférée | O03 conserver GraphView ; O08 introduire types de projection de vue distincts et résolution endpoints ; ne pas injecter ID de groupe dans Room |
| [index.ts L776–850](../../src/apps/automation-editor/index.ts#L776-L850), [logic-index.ts L53–148](../../src/apps/automation-editor/logic-index.ts#L53-L148) | routes LogicOpen, filtre objet, commandent/déclenche/lisent, choix initial natif, recherche et index | réutiliser levelLogic, cache par document et dérivations de sélection ; route vers propriétaire, garder accès Logique du niveau |
| [reactions-panel.ts L425–438](../../src/apps/automation-editor/reactions-panel.ts#L425-L438), [L1211–1250](../../src/apps/automation-editor/reactions-panel.ts#L1211-L1250), [L1632–1705](../../src/apps/automation-editor/reactions-panel.ts#L1632-L1705) | création depuis objet, fiche, timeline, pipette, preview, test, open/openMemory/create | réutiliser les contrôles ; menu direct en contexte et inspecteur, ne pas refaire les formulaires de Step/Term |
| [index.ts L872–923](../../src/apps/automation-editor/index.ts#L872-L923) | reconstruction graphe si document/filtre/mode change ; compteur natif et alertes de limites | ajouter invalidation par feuille et cache seulement là où nécessaire ; ne pas inventer gain de performance |
| [index.ts L1300–1397](../../src/apps/automation-editor/index.ts#L1300-L1397) | polling test 250 ms, redraw si changement, pause libérée en sortie, arrêt des outils, AbortController | conserver cadence, arrêt/pause/lease, dispose, aucun nouveau polling permanent ni rAF caché |
| [room.ts L1492–1537](../../src/content/room.ts#L1492-L1537) | Room strict, links, réactions, mémoires, animation, terminaux, terminalScenarios retirés export | aucune métadonnée arbitraire ; étude stockage éditorial en O03c sur exemple natif et pipeline export/migration |

### Écarts critiques à ne pas importer des maquettes
1. Le vrai graphe dessine une sortie par WiringNode ; les groupes multi-sorties nécessitent une couche de projection (ViewNode / ViewPort / NativeEndpoint), pas seulement un CSS. Les liens source/destination sont toujours des références natives. Les data-attributes de test du Canvas doivent rester compatibles.
2. Les coordonnées graphiques sont dérivées par wiringGraph ; le déplacement de maquette ne doit jamais utiliser entity.position (position 3D, commit peut déplacer portes/structures/descendants). Métadonnées de dessin distinctes, à étudier après socle.
3. Le graphe natif possède déjà sélection rectangle et multiple, menu, recherche, zoom, insertion sur fil, duplication ; éviter de recréer les gestures.
4. Les vues de la maquette ont un modèle autonome, une validation de cycles plus stricte, et des états simulés. Le Room accepte des délais et des règles plus complexes. Réutiliser writeRule/writeStack/refusal/roomSchema et l'exécuteur, ne pas exporter des fixtures.
5. Le panneau Réactions possède déjà une timeline de prévisualisation et un journal en test : une vue séquence compacte peut les compléter, ne doit pas les supprimer. Un cycle industriel n'implique pas que vérin/pince/timeout proposés soient exposés à l'identique.
6. Les onglets de gauche natifs ont un roving tabindex et restauration inter-ateliers ; conserver le comportement, limiter les nouveaux tabs aux modes Automatiser et réutiliser composants de panneaux existants.

## 3. Contrat de navigation à proposer
Une référence fonctionnelle a son type et son ID natifs, un contexte de vue possède Room, feuille, vue, sélection, zoom/pan, filtres et état repli. Navigation vers une cible : résoudre sur document courant → ouvrir l'atelier/vue propriétaire → rétablir/choisir feuille sans créer une logique → sélectionner et localiser → focus approprié. Retour restaure seulement contexte valide ; si cible supprimée, état manquant et chemin de réparation. Les références vers la même logique sont des alias de présentation, pas des copies. Les onglets ouverts sont un état UI, distinct de la liste des feuilles. Aucune commande d'exécution ou activation dans closeTab/removeSheet.
Proposition de priorité à vérifier : demande explicite (ouvrir réaction/fil depuis objet) > dernière vue par feuille > synthèse initiale (après validation). Avant que synthèse existe, conserver currentView natif.

## 4. Preuves de reprise
- Git hash-object des fichiers locaux O02, O02b, O02c et test_o02c.py : respectivement 0b4e40370ffc73df5e511b9c9b20f5c948afd9e6, b376b78fb37905806d3728c8b4dabea798e13a23, 067b6cb0b0d8bb44f55f680ac21c15909234983c, 7f6ccf7224adeb7d5cc359008f7d25024b85e84a, identiques aux blobs versionnés.
- Rejeu O02c : `CHROMIUM_PATH=/usr/bin/chromium python test_o02c.py AGIR-Automatiser-O02c.html`. Les trois campagnes passent (câblage/cycle, copie/mémoires, rectangle/fan-out/chronogramme), aucune exception JS. Focus 1366×600, cinq étapes visibles avec banc, mêmes cinq résolutions que rapport O02c. Premier lancement sans CHROMIUM_PATH échoué car navigateur Playwright téléchargé absent ; corrigé en utilisant Chromium système. Aucun nouveau benchmark.
- Comparaison GitHub main 077df5ee1868f7ee136c4968ae8fa9932d8ebcd6...315cbddcc6d91c261ead8418d3cac8af6cd061f8 : ahead 14, behind 0, 22 fichiers, tous dans docs/automatiser-orchestrateur. CI de référence O00c toujours applicable au code de base, aucune CI nouvelle exécutée.
- Re-test checkout : Node 22.16.0, Git 2.47.3, `git ls-remote https://github.com/glloq/AGI-R.git refs/heads/study/automatiser-orchestrateur` échoue Could not resolve host. Pas de Lab réel lancé, pas de tests humains ni de mesure CPU/RAM. G0 partiel, G1/G2 non franchis.

## 5. Sortie de l'étude O02d
[Plan O03/O04](O03-plan-integration.md) et [protocole de revue auteur](O02d-revue-auteur.md) prêts. Les spécifications et les prototypes peuvent être considérés prêts pour une revue ; **pas acceptés ni intégrés**. Une validation explicite des choix de conception suffit pour définir le périmètre, pas pour déclarer G0 franchi. Le premier lot de code doit partir d'une qualification exécutable et d'un checkout de la branche, sur environnement Node 24 ; les ports non nécessaires à ce lot restent qualifiés dans leurs lots dédiés sans abandonner le suivi O00. Aucun saut de gate implicite.
