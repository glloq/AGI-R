# 03 — Document cible UX (vivant)
Révision 0.1 — hypothèses et objectifs à mesurer.

## Principes
Cas simple simple ; cas complexe possible. L'auteur travaille avec des objets et intentions (ouvrir, attendre, montrer), pas des ports abstraits sauf besoin. Une seule source de données par logique, plusieurs vues cohérentes. Toujours indiquer pourquoi un choix est indisponible. Aucun changement de contexte ne détruit la sélection, la logique ou le zoom sans raison. Une action destructrice est annulable ; les tests ne mutent pas le niveau édité.

## Parcours et cibles initiales
Les nombres ci-dessous sont des objectifs de conception (gestes significatifs hors saisie de texte), non des mesures ni des gates matériels. O02 mesure le point de départ et ajuste avant de figer.
| ID | Tâche auteur | Cible proposée | Critère fonctionnel |
|---|---|---|---|
| UX-01 | Bouton ouvre une porte | ≤5 gestes depuis sélection | réaction ou lien direct selon intention, pas de bloc caché |
| UX-02 | Porte ouverte tant que plaque | ≤5 gestes | fermeture au relâchement |
| UX-03 | Retrouver qui commande la porte | ≤2 gestes depuis objet | liste exhaustive des sources natives/auteur |
| UX-04 | Ajouter un port d'objet | ≤3 gestes | choix compatible, conflit expliqué |
| UX-05 | Créer une condition ET/temps | ≤6 gestes | sortie correcte et type explicite |
| UX-06 | Grouper, rouvrir et réutiliser | ≤4 gestes pour groupe | interface préservée, état instance isolé |
| UX-07 | Suivre signal vers autre pièce et revenir | ≤3 gestes | origine, destination, zoom et contexte restaurés |
| UX-08 | Trouver cause de blocage | ≤3 gestes | chaîne causale, condition concrète, accès source |
| UX-09 | Simuler un circuit | ≤2 gestes pour ouvrir banc | entrées dynamiques, reset, résultat attendu |
| UX-10 | Autoriser zoom et montrer tutoriel | comparer fiche vs graphe | capacité et autorisation distinctes |
| UX-11 | Cinématique et retour joueur | comparer deux approches | restitution sur fin et annulation |
| UX-12 | Réaction ZIA selon temps/erreurs | comparer deux approches | message joué une fois avec seuils configurables |
| UX-13 | Dupliquer un cycle pour un autre vérin | comparer remappage et module | pas de référence involontaire au premier |
| UX-14 | Sauvegarder, quitter, reprendre | flux Lab existant | comportement et données préservés |
| UX-15 | Tester niveau sans modifier édition | flux Éditer/Tester natif | réinitialisation propre, pas de fuite |

## Parcours de navigation
Créer depuis objet sélectionné (raccourcis « Quand il… » / « Le commander… » existants) ; depuis palette (glisser/clic, suggestions), depuis feuille (clic droit), depuis atelier propriétaire (ouvrir la logique associée). Revenir avec historique et état de vue. Recherche transversale affiche type, pièce, feuille et raison de correspondance. Auteur n'affiche pas de pseudo-feuilles système. Vue niveau affiche aussi les feuilles fermées. Pas de double sélection contradictoire entre 3D et arbre.

## Gestion des erreurs
Incompatibilité : expliquer avant connexion, proposer conversion seulement si explicite. Commande occupée : montrer maître et lien, ne pas voler silencieusement. Référence cassée : conserver la référence et guider réparation, ne pas remapper par nom. Suppression : aperçu des conséquences, annuler. Cycle instantané : bloquer si non pris en charge ; cycle avec mémoire/attente : analyser sémantique. Forçage : distinct de valeur réelle, reset systématique. Simulation : horloge contrôlable et journal borné, pas de faux retour moteur.

## Méthode d'étude UX
Pour chaque lot : tâche avant/après, étapes filmées ou captures, temps et gestes, erreurs, hésitations, retours arrière, scrolls et changements d'atelier, appréciation auteur et commentaire. Distinguer essai automatique et humain. Au moins une tâche simple et une complexe ; test clavier, souris, petit écran. Comparer alternatives sur mêmes données. Prioriser suppression des manipulations plutôt qu'ajout de contrôles.
Statut auteur absent = NON VALIDÉ AUTEUR, jamais déduit d'un test Playwright. Avant implémentation lourde, soumettre maquette et points de décision. En cas de révision, mettre à jour les critères, pas uniquement la capture.

## Registre de révision
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| Cadrage | 0.1 | Parcours et cibles provisoires | Aucun test auteur |
| O00+ | à remplir | Mise à jour obligatoire | mesure et décision |

## Révision O00 — 0.2 (audit statique)
UX-01/02 : conserver les parcours distincts « Quand… faire » et « Tant que », non interchangeables. UX-03 : baseline statique de l'index natif (sélection + résumé commandent/déclenche/lisent) ; compter réellement les gestes avant de proposer un gain. UX-04 : distinguer port de fil natif d'une action de réaction ; commande refusée avec raison. UX-09/15 : réutiliser test réel et forçage natifs ; scénario simulé isolé en complément, pas une seconde source de résultats. UX-10 : préserver état known/status/inUse/acquired distincts et état HUD, tester capacité cachée mais utilisable. UX-11 : réutiliser shot/camera-back et lock move/all ; vérifier reprise sur interruption. UX-12 : les stats, humeur et affection ZIA sont déjà des conditions ; étudier accès rapide plutôt que bloc nouveau. UX-06/07/13 : ne pas présumer que feuilles et modules V15 sont compatibles avec Room. Toutes cibles de gestes restent hypothèses ; pas de mesure auteur.
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O00 | 0.2 | Corrige parcours et capacités à partir de l'existant | [audit](O00-audit.md) ; baseline non mesurée |

## Révision O00b — 0.3
UX-03/08 : expliquer « demandé mais refusé » (collision/maître) et distinguer retry natif d'un fil faux. UX-09/15 : forçage temporaire explicite, halt laisse commandes déjà faites ; reset distinct. UX-10 : usage zoom doit être défini par action, pas état HUD seul. UX-11 : scénarios verrou combiné, exceptions et retour vue retenue ; ne pas forcer une deuxième personne si capsule/repli/conduit impose la première. UX-12 : signaler statistique non enregistrée, valeur dernier tick, portée temps partie/pièce/épreuve. UX-14 : distinguer reset salle World, pièce du plan et campagne ; acquisition et autres salles conservées selon Journey. UX-04/05 : éviter opérateur nouveau pour tolérance objectifs et propriétés déjà supportées. Objectif supplémentaire UX-16 : identifier en ≤3 gestes la différence entre commande, état et refus (hypothèse à mesurer). UX-17 : comprendre pourquoi caméra/contrôle n'est pas rendu (≤3 gestes, cible provisoire). [Audit](O00b-autorites-runtime.md).
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O00b | 0.3 | Parcours refus, verrou, stats et reprise | source lue, aucune mesure de gestes |

## Révision O00c — 0.4
UX-04 : ne pas proposer sortie câblable pour un simple état lisible ; libellé métier et raison d'exclusion. UX-05 : réutiliser emplacement insert/append/free et gestes natifs. UX-08 : distinguer présence sur convoyeur, marche et vitesse, état visuel et fonctionnel. UX-18 proposé : sélectionner un son existant ou ouvrir Sons depuis une action en ≤3 gestes (ne pas promettre variante directe native). UX-19 : sélectionner événement/commande terminal compatible et retrouver la cible en ≤4 gestes ; contexte programme et entité distincts. UX-20 : retrouver la provenance d'une variable terminal et sa portée en ≤3 gestes. Toutes cibles provisoires ; comparer palette permanente vs hybride sur mêmes tâches, mesure et validation auteur O02. [O00c](O00c-mecanismes-ressources.md).
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O00c | 0.4 | Accès métier, ressources et portées, réduction des doublons | audit source, baseline non mesurée |

## Révision O01 — 0.5
UX-01/02 : intention ponctuelle vs état continu explicite au choix, pas conversion automatique. UX-04/05 : remplacement fil confirmé, raison et conséquences, un undo. UX-06 : groupe/dégroupage ne modifie pas comportement, ouverture modal/onglet et retour. UX-07 : origine/destination et portée, pas de bus implicite inter-World. UX-13 : remappage des références, lire existant ou dupliquer indépendant, preview des fils externes et mémoire partagée. UX-14 : organisation sauvegardée via données d'édition natives si retenue ; vue locale seulement. UX-21 proposé : retrouver une feuille fermée et restaurer vue en ≤2 gestes. UX-22 : regrouper/dégrouper sans perdre aucun fil, afficher toutes les connexions externes en ≤2 gestes. UX-23 : choisir les références d'une copie et identifier celles partagées avant validation ; comparer sur même fixture, pas de cible de temps arbitraire. O02 compare graphe-first/réaction-first/hybride et feuilles natives/calculées/explicites. [O01a](O01a-contrat-orchestrateur.md), [O01b](O01b-feuilles-modules-portees.md).
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O01 | 0.5 | Intention, transactions, navigation et réutilisation | objectifs provisoires, non mesurés |

## Révision O02a — 0.6
UX-01/02/05 : parcours scriptés A=4/3/4, B=3/4/5, C=4/4/5 gestes significatifs, 9/9 configurations et comportements simulés conformes ; le coût supplémentaire C provient du choix d'intention initial, pas d'une preuve de moindre lisibilité. UX-03/09/21 : localisation, banc reset et fermeture/réouverture fonctionnels dans prototype. Export JSON des essais corrects/abandonnés et erreurs, durée jusqu'à configuration correcte ; aucune mesure humaine. O02b doit comparer à présélection identique, contexte réel, tâches complexes, temps et erreurs observés sur essais auteur. Les cibles précédentes restent provisoires ; aucune validation de l'interface finale. [Protocole et résultats](O02a-comparatif-ui-ux.md).
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O02a | 0.6 | Parcours élémentaires et instrumentation | gestes scriptés sur maquette, temps non exploité |

## Révision O02b — 0.7
UX-01/02/05/10/12 : six tâches, mêmes données et même source sélectionnée, contextuel 3/3/4/5/4/3 vs neutre 4/4/5/6/5/4, soit 22 vs 28 gestes d'édition ; 12/12 configurations et simulation conformes. Le gain construit par présélection n'inclut ni choix objet ni gestes réels d'ouverture menu ; pas de mesure humaine. UX-03/07/21 : localisation du voyant Atelier depuis logique Sas, fermeture/réouverture. UX-13 : copie simple vers Porte secondaire avec source partagée affichée et undo/redo ; remappage général non couvert. UX-09/15 : banc optionnel et réarmement ; essai remplace fixture uniquement, restauration démo explicite. Focus, redimensionnement et recherche testés. O02c : parcourir tâches avancées, comparer contexte réel, tester auteur ; ne pas déclarer cibles validées. [Rapport](O02b-hybride-contextuel.md).
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O02b | 0.7 | Suppression du choix d'intention redondant | gestes scriptés sur fixture, pas test auteur |
