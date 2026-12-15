# 02 — Document cible UI (vivant)
Révision 0.1 — hypothèses, non validées. À reprendre à chaque lot.

## UI-01 : structure
Conserver les composants Lab, thème, trois panneaux redimensionnables/repliables, en-tête fichier et Éditer/Tester communs. Pas d'en-tête d'application parallèle.
```text
┌ AGI-R Lab | fichier | Annuler/Rétablir | Éditer/Tester | ateliers ┐
├ Outils / Auteur / Système / Arbre ┬ Espace de travail ┬ Inspecteur ┤
│ recherche et filtre contextuels   │ mode et outils   │ contexte   │
│ catégories / pièces / références │ onglets ouverts  │ paramètres │
│ liste compactée et favoris        │ vue principale   │ connexions │
│                                  │ volet test opt.  │ diagnostic │
└──────────────────────────────────┴ état / erreurs / ressources ─┘
```
Gauche Outils : blocs par thème (Monde, Logique, Énigmes, Robot/Joueur/Vue, ZIA, Scène, Médias, Signaux, Modules ; regroupement final après audit). Recherche globale locale et raccourci de recherche, favoris/récents, suggestions par port. Aucun scroll vertical obligatoire pour passer de famille. Ne pas afficher un catalogue de modèles permanent.
Auteur : uniquement logiques créées par l'auteur, hiérarchie niveau global → pièce → feuilles et sous-modules ; filtrer/rechercher, ajouter, renommer, rouvrir ; croix au survol ET focus pour fermer une vue, sans supprimer. Suppression distincte avec avertissement de dépendances et undo.
Système : automatismes natifs, états, propriétaires et explications en lecture seule ; lien vers atelier propriétaire. Arbre : réutiliser l'arborescence existante, objets et ressources avec recherche/filtre par compatibilité. Sélection monde synchronisée.

## UI-02 : vues centrales à comparer
- Circuit : graphe typé, opérateurs compacts, feuilles, groupes, fils, connexions, sélection rectangle/ajout/retrait, alignement, distribution, accrochage optionnel, routage et coudes, auto-cadrage explicite, zoom/pan conservés par feuille.
- Réaction : fiche Quand / Seulement si / Faire, édition simple sans graphe obligatoire, actions simultanées et après, liste/chronologie si déjà supportées.
- Niveau : vue globale des feuilles et dépendances ; réutiliser plan 2D et sélection pièce, jamais un second moteur 3D. Ne pas fusionner automatiquement les logiques.
- Séquence : vue spécialisée sur le modèle de réaction/animation existant ; étudier si onglet autonome est réellement utile.
- Signaux : table filtrable de sources/destinations, types, état, portée et conflits ; clic pour localiser.
- Tester : banc de test généré depuis les ports exposés, journal et chronogramme à la demande. Vue joueur flottante optionnelle SVG/HTML ou aperçu moteur existant, non simulée comme réelle.
Limiter les modes visibles à ceux utiles au contexte ; préférer des vues secondaires repliables/modal aux nouvelles barres permanentes. Comparer graphe-first vs réaction-first en O02. Conserver une voie courte pour les cas simples.

## UI-03 : langage graphique
Port gauche = entrée, droite = sortie ; couleur ET forme pour type, libellé et unité au zoom approprié. État continu et événement visuellement distincts. Opérateur compact ; bloc temporel avec progression ; objet configurable avec ports sélectionnés ; signal distant avec provenance ; module avec ports externes et accès interne ; cadre non fonctionnel. Pas de rendu animé quand vue cachée. Sélection et focus distincts de l'état actif. Erreur, indisponibilité, forçage, lecture seule et conflit explicites, pas seulement couleur.
Double clic objet : paramètres ; module : modal interne + option ouvrir onglet. Clic droit contexte ; fil tiré dans le vide : menu compatible. Fermer modal revient au même cadrage. Les ports reliés restent visibles.

## UI-04 : inspecteur
Onglets/sections Paramètres, Connexions, Diagnostic ; informations principales en haut, détails avancés repliés. Objet : nom, pièce, ports, provenance, natif/auteur, propriétaire, localiser/ouvrir atelier. Fil : source et destination + type, débrancher/reconnecter. Bloc : paramètres, valeurs, justification. Module : interface, instances, édition de définition. Multisélection : actions communes. Pas de formulaire dupliquant l'atelier propriétaire.
État vide utile : créer une logique, choisir objet, consulter niveau. État chargé/erreur/absence de données/port non supporté/objet supprimé explicitement représenté.

## UI-05 : robot et expérience
Rubriques Robot contrôle, capacités, Joueur, Vue caméra/HUD, ZIA ; regrouper selon fréquence d'usage. Visualiser installé/débloqué/autorisé/disponible distinctement ; afficher propriétaire du contrôle et possibilité de restitution. Prévisualiser HUD, caméra et messages à partir des états simulés, étiquette SIMULATION ; mode réel réutilise le moteur du Lab.

## UI-06 : dimensions et accessibilité
Cibles de revue 1366×768, 1440×900, 1920×1080 ; panneau latéral repliable, aucun bouton crucial hors écran, focus clavier visible, libellés accessibles, tooltips, navigation clavier et raccourcis sans conflit avec saisie ou jeu. Préserver zoom navigateur. Contraste et tailles vérifiés sur captures et usage.

## Registre de révision
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| Cadrage | 0.1 | Cible initiale | Discussion + docs historiques ; aucun test auteur |
| O00+ | à remplir | Mise à jour obligatoire à chaque lot | capture, lien commit, résultat |

## Révision O00 — 0.2 (audit statique)
UI-01 : les deux panneaux natifs Logique/Arborescence et le dock Réactions/Câblage existent ; conserver l'index transverse et l'accès propriétaire. Outils/Auteur/Système/Arbre = organisation à tester, pas remplacement immédiat. UI-02 : réutiliser Canvas 2D (GraphView), Plan 2D natif, aperçu réel et préférence de grand graphe ; maquette plein écran = mode focus candidat. UI-03 : ports booléen/nombre uniquement dans les fils natifs ; événement/texte/ressource restent actions et paramètres de réaction tant qu'aucune extension n'est validée. UI-04 : utiliser levelLogic (7 familles et commandent/déclenche/lisent) pour inspecteur et dépendances. UI-05 : afficher états et opérations de RobotCapabilities, champs ZIA existants ; les ports FOV/HUD/recharge V15 non prouvés sont marqués candidats. Le banc natif pause/pas/vitesse/forçage est la base de Tester. Pas de duplication SVG pour le graphe réel. 
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O00 | 0.2 | Réutilisation des composants natifs et correction du contrat des ports | [audit](O00-audit.md), pas de captures réelles |

## Révision O00b — 0.3
UI-03/04 : état demandé / état réel / refus / attente (si source disponible) / forçage distincts ; entrée maître fil ou réaction, alerte animation/fil, bouton localiser source. Inspecteur des propriétés généré depuis animation/properties avec badge textuel « Visuel », « Jeu », « Selon solidité », limites, raisons indisponibles. UI-05 : séparer panneau Robot physique (batterie directe, mode, tête, inventaire et pince), Capacités (statut, connu, acquis, actif), Vue (vue joueur retenue, plan actif, FOV session), Contrôle (none/move/all + provenance si exposée), Joueur stats (enregistrée ou non, unité, portée). Montrer simulation vs monde réel. Éviter les interrupteurs booléens donnant une impression de contrôle de commandes non exposées. UI-02 : chronogramme ordonné par tick, inclure état refusé/pending si observable, stats après réactions. [Preuves et limites](O00b-autorites-runtime.md).
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O00b | 0.3 | Séparer commande/état, contrôle/vue, impact des propriétés | audit statique, aucune maquette Lab validée |

## Révision O00c — 0.4
UI-01/02 : tester palette hybride par contexte Quand/Seulement si/Faire/Relier puis famille, sans remplacer wiring-palette. UI-03 : état lisible ≠ sortie câblable ; sorties métier libellées (convoyeur « présence sur bande », ascenseur « en haut », imprimante « imprimé »). UI-04 : inspecteur fondé sur mechanismFields/Traits/Summary, champs custom/elsewhere orientent vers atelier ; afficher réglage natif, consigne, mesure, garde et unité séparément. UI-05/07 : sélecteurs de sons natifs, commandes/événements terminal ciblés, aperçu de file via diagnostic natif ; variante audio directe candidate explicitement marquée non exposée. Ajouter compteurs de limites et avertissement avant dépassement ; ressources référencées par ID. [Étude](O00c-mecanismes-ressources.md).
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O00c | 0.4 | Palette orientée intention, inspecteur sur registres, audio/terminaux et limites | lecture source, hypothèse non testée auteur |

## Révision O01 — 0.5
UI-01 : façade commune sans nouvelle source fonctionnelle ; Auteur affiche feuilles créées, Système index natif, Arbre monde/ressources. UI-02 : feuille = projection éditoriale, éventuellement vue mixte réactions/circuit ; onglet ferme la vue, supprimer feuille ne supprime pas logique, breadcrumb et zoom par feuille. UI-03 : cadre pure présentation ; sous-nœud de bord calculé, fan-out préservé, ouvrir modal ou onglet. Une carte multiports ne crée pas de nouveaux ports natifs. UI-04 : inspecteur généré selon rôle et contexte ; affichage pourquoi indisponible, état de révision, prévisualisation remplacement/destruction, origine diagnostic. UI-07 : modèles de copie avec écran remappage, entrées/sorties/mémoires/ressources et limites, instance partagée différée. UI-08 : table Signaux distingue instant/état et Room/pièce/campagne, navigation vers source. [O01a](O01a-contrat-orchestrateur.md), [O01b](O01b-feuilles-modules-portees.md).
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O01 | 0.5 | Façade, feuilles, sous-nœuds et remappage | étude de contrat, aucune maquette Lab validée |

## Révision O02a — 0.6
UI-01/02 : [prototype comparatif](prototypes/AGIR-Automatiser-O02.html) trois panneaux et onglets A/B/C, fiche ou cartes avec menus natifs simulés. 851 px centre à 1366×768, 925 à 1440×900 ; aucune barre horizontale au niveau document, centre scrolle. Les barres de mesure sont propres à l'étude. Pour O02b : contexte explicite Quand/Tant que, accès direct depuis sélection/port/étape, éviter choix initial systématique, panneaux et banc repliables, mode focus. UI-04 : inspecteur de provenance et lien localiser, test visuel réussi ; poursuivre vraie sélection et références. UI-03/07/08 : sous-nœuds, modules, signaux et carte plus réaliste restent à maquetter. [Mesures](O02a-comparatif-ui-ux.md).
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O02a | 0.6 | Comparatif initial et surface utile | Chromium, prototype seul ; pas de Lab ni validation auteur |

## Révision O02b — 0.7
UI-01 : [prototype O02b](prototypes/AGIR-Automatiser-O02b.html), Outils/Auteur/Système/Arbre, recherche, palette par objet et intentions Quand/Tant que, accès neutre si nécessaire ; filtrage des actions compatibles de fixture. UI-02 : vue Mixte/Réactions/Circuits, cinq logiques sur quatre feuilles, filtre par feuille, fermer/réouvrir et localiser ; stage 846×595 à 1366×768 sans banc, 846×460 avec banc ; panneaux 160–400 px, Focus centre 1366 px, étude/test masqués par défaut. UI-04 : inspecteur source/cible et références inter-pièces, navigation sans copier la logique. UI-05/07 : scénarios capsule/zoom/vue/HUD et ZIA, édition ordonnée, prévisualisation réaffectation simple. Sous-nœuds à ports, graphe libre Canvas et vrai plan restent à faire ; carte repliable ne change pas comportement. [Mesures](O02b-hybride-contextuel.md).
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O02b | 0.7 | Vue hybride, contexte, espace utile et inspecteur | Chromium autonome, pas Lab ni auteur |
