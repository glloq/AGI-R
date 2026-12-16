# 02 — Document cible UI (vivant)
Révision **0.10** — synthèse actualisée après O02d, hypothèses non validées auteur. Les révisions historiques ci-dessous sont conservées comme preuves ; en cas d'écart, cette partie est la cible proposée actuelle. [Synthèse O02](O02-synthese-cible.md).

## UI-01 : structure
Conserver la coque, les composants, le thème et le flux Éditer/Tester du Lab. Trois panneaux repliables indépendamment, redimensionnables, Focus restaure les dimensions précédentes, pas de deuxième application.
- Outils : accès par intention et contexte d'objet/port/étape, domaines métier, recherche, favoris/récents à étudier ; menu neutre si intention ambiguë. Port sélectionné filtre les types compatibles et explique refus ; un choix explicite si plusieurs entrées compatibles. Réutiliser palette native.
- Auteur : uniquement feuilles/logiques créées, hiérarchie global Room → pièce du plan → feuille → groupe. Fermer onglet (croix au survol ET focus) ne désactive ni ne supprime. Supprimer présentation distinct de supprimer fonction ; référence partagée, pas copie.
- Système : automatismes natifs, états/propriétaires, index et provenance ; lecture seule et accès à l'atelier. Arbre : arborescence et ressources natives, sélection synchronisée, filtrage/compatibilité. Plan 2D natif, pas second moteur 3D.
- En-tête et barre d'état compacts ; étude UX de maquette n'est pas une barre permanente dans le Lab.

## UI-02 : vues centrales
Vue mixte de feuille = synthèse des réactions et liens d'état, filtre Réactions/Circuits. Fiche Quand/Seulement si/Faire pour réaction ponctuelle, graphe natif Canvas pour états continus, sans conversion implicite. Séquence : résumé compact (action, attente, délai, état actif), paramètres seulement dans inspecteur ; étudier correspondance native et branches/parallèle. Niveau = carte et dépendances par pièce, feuilles fermées visibles ; Signaux = source, destination, type, portée, provenance et accès. Tester = banc escamotable, réel via outils natifs, pause/pas/vitesse/forçage et trace. Aperçu joueur existant en priorité ; simulation autonome clairement identifiée.
Onglets, breadcrumb, retour, sélection et zoom/pan mémorisés par feuille ou sous-nœud ; cadrage automatique seulement à première ouverture ou action explicite. Panneaux ajustables, modes spécialisés seulement lorsque pertinents.

## UI-03 : langage graphique
Port gauche entrée, droite sortie ; forme et couleur distinctes bool/nombre, libellé et unité. Événement/texte/ressource dans les réactions/paramètres, pas de fil supplémentaire sans contrat validé. Opérateurs compacts, objet ports sélectionnés depuis registre, fils et dépendances réels. État demandé/mesuré/refus/attente/forçage distincts. Clic ou glisser pour connecter ; sortie vers vide propose compatibles ; sélection rectangle/Maj+clic, déplacement, alignement/distribution et accrochage à étudier, branche de fil sélectionnable séparément. Remplacement fil avec aperçu/confirmation et undo atomique ; cycles selon validation native (y compris délais autorisés).
Cadre pure présentation ; sous-nœud avec ports de bord calculés, liens internes repliés et fan-out conservé, sorties internes explicitement exposables, tous ports raccordés visibles. Modal aperçu avec option onglet édition, édition directe dans modal à arbitrer. Sous-nœud n'est pas module exécutable ; aucune modification physique ou runtime lors de repli/déplacement. Imbrication et routage à étudier. Réutiliser Canvas en production, maquette DOM/SVG ne prescrit pas implémentation.

## UI-04 : inspecteur
Paramètres / connexions / diagnostic, priorité aux champs utiles ; objet, fil, bloc, étape, feuille, groupe, sélection multiple. Générer depuis registres (mechanismFields/Traits/Summary, properties, reactionWords, ports et levelLogic). Distinguer réglage natif, consigne, mesure, garde, visuel/fonctionnel, raison indisponible et propriétaires. Ouvrir atelier et localiser source/destination. Étape sélectionnée : formulaire et déplacement/suppression, séquence compacte reste visible. Ressource : référence typée et accès atelier, pas édition spécialisée dupliquée. Erreur, référence manquante, lecture seule et conflit explicites, pas seulement couleur.

## UI-05 : robot et expérience
Robot physique (World/RobotBody), capacités (RobotCapabilities), Joueur et statistiques, Contrôle (none/move/all et raisons), Vue caméra/HUD (Session et plan actif), ZIA/terminaux. Réutiliser états/commandes natifs et montrer candidat non supporté comme tel. Distinguer statut, connu/acquis/actif, caméra joueur retenue et plan actif ; usage effectif ≠ icône HUD. Statistique non enregistrée distincte de zéro, provenance si observable. Ressources et effets via ateliers. Pas de contrôleur parallèle.

## UI-06 : dimensions et accessibilité
Revue 1366×768, 1440×900, 1920×1080, écran réduit ; panneau repliable, focus visible, boutons accessibles, raccourcis sans conflit, contraste et labels. O02c : centre 846×600 px à 1366×768 sans banc, Focus 1366×600 ; cinq étapes de cycle entièrement visibles avec banc. Absence de débordement document sur cinq résolutions, mobile non qualifié. Mesurer dans le Lab avant figer. Pas de rendu animé quand vue cachée ; trace à la demande.

## UI-07 : réutilisation
Cadre, projection de sous-nœud, puis copie/remappage de logique native. Prévisualiser sources conservées/partagées, cibles libres, état privé, références ressources et limites. Pas de vol de commande ni copie d'état de test. Module partagé différé jusqu'à besoin démontré. Réutiliser duplicateMontage et retargetReaction ; compléter remappage des références selon type.

## UI-08 : signaux, diagnostic et test
Table Signaux distingue état et événement, Room/pièce/campagne/terminal, source et destinations, valeur réelle ou inconnue, conflits. Localiser sans copier la logique. Test séparé de l'édition, réarmement explicite ; trace bornée et chronogramme échantillonné à la demande, pas de surveillance permanente. Afficher arrêt ≠ rollback, refus/attente native si observable, contrainte, état réel. Pas de nouveau bus ou moteur ; compteurs selon limites natifs et budgets officiels.

## Précisions d'intégration 0.9
Réutiliser studio-shell/splitters natifs, dock/stage et GraphView ; la plage 160–400 px de maquette n'est pas prescriptive. Demande explicite > dernière vue de feuille > Mixte initiale proposée, fallback currentView natif. Auteur = feuilles explicites ; conserver logiques non classées dans index transversal, Système = provenance vérifiée. Onglets transitoires O03a, synthèse O03b, métadonnées auteur O03c après étude ; aucune mutation runtime ni entity.position pour une opération graphique. Modal aperçu + onglet édition en première étape. Préserver fiche/timeline, insertion sur fil, diagnostics et routes natives. [Plan](O03-plan-integration.md), [revue](O02d-revue-auteur.md).

## Passation 0.10 — référence de réalisation
Les décisions techniques D01–D08 recommandées, les replis et l'ordre des lots figurent dans [07-passation-codex.md](07-passation-codex.md). Le prompt envoyé par l'auteur déclenche la délégation et la réalisation progressive ; aucune validation humaine n'est présumée. Préserver les fonctions natives et les critères de cette cible, documenter tout écart après confrontation au code. Aucune nouvelle mesure ni changement de production à cette révision.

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

## Révision O02c — 0.8
Cible consolidée en tête du document. Graphe, sélection, liens typés, groupe de projection, fan-out et copie limitée éprouvés sur fixture. Cycle : les cinq étapes visibles avec banc à 1366×768 après déplacement des formulaires dans inspecteur. Chronogramme échantillonné à la demande. [Rapport](O02c-cablage-modules-cycles.md). La maquette DOM/SVG ne remplace pas Canvas. O02b reste référence fiche/mixte/robot. G2 non validé auteur.
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O02c | 0.8 | Cible consolidée, câblage, sous-nœuds, copie et séquence compacte | trois campagnes Chromium maquette, captures inspectées |

## Révision O02d — 0.9
Consolidation : UI-01 utiliser studio-shell et splitters natifs 180–560 (les limites 160–400 de la maquette ne sont pas prescriptives) ; préserver tabs accessibles, dock/stage et chargement différé. UI-02 ordre proposé demande explicite > dernière vue par feuille > Mixte initiale après validation ; garder currentView natif en repli. Auteur = feuilles explicites, non classées visibles dans index ; Système = provenance vérifiée, ne pas classer par nom/type. UI-03 : GraphView existant et ports de projection futurs, pas de position 3D modifiée. UI-04 : réutiliser fiche et timeline natives. UI-06 : Focus sur demande et restauration de stage, test réel prioritaire. O03a/b : onglets transitoires, synthèse et index sans schéma ; O03c : persistance auteur après ADR et preuve export. [Consolidation](O02d-consolidation-native.md) et [plan](O03-plan-integration.md).
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| O02d | 0.9 | Cartographie native et périmètre d'intégration minimal | sources et rejeu O02c, auteur non validé |

## Passation Codex — 0.10
D01–D08 recommandées comme référence de réalisation dans [07-passation-codex.md](07-passation-codex.md) : Mixte initiale et dernière vue, contexte, modal aperçu + onglet, cycle compact/timeline, robot/vue natifs, copie indépendante, feuilles auteur après O03c, Focus et stage natif. Réutiliser coque/Canvas/plan et inspecteur ; si option native meilleure, documenter écart. Aucune nouvelle maquette ni code. L'autorisation d'exécuter vient du prompt envoyé par l'auteur ; G2 humain reste ouvert.
| Lot | Révision | Changement UI | Preuve |
|---|---|---|---|
| Passation | 0.10 | Décisions recommandées et ordre d'intégration | synthèse des preuves O00–O02d, non test humain |

### O03-0 · Lab de référence
Dans salles/reactions, panneau central de 740 × 457 à 1366 × 768 et 814 × 555 à 1440 × 900. Comparer Focus à cette géométrie réelle. Conserver les deux modes et les splitters natifs.

### O03a1–a2 · Coque intégrée
Focus dans la barre du panneau dégage la largeur sans déplacer la scène. La flèche de retour précède les vues. Les commandes de hauteur, Plan 2D et grand format restent indépendantes.

### O03a3–a4 · Accès temporaires
Dans Logique, jusqu’à six raccourcis vers réactions, mémoires et règles. La croix reste visible au clavier. Arborescence et menus du Canvas conservés. Quand et Commander restent accessibles sur un objet déjà programmé.

### O03b · Mixte
Mode explicite du panneau central. Les cartes des sept familles indiquent leur provenance et leur détail. Le filtre Circuits conserve les liens d’état, Réactions les événements. Tout montre aussi les lignes sans groupe. La vue demandée et les choix historiques restent prioritaires.

### O03c · Feuilles de niveau
Dans Mixte, Niveau entier conserve toutes les lignes. + Feuille crée une vue nommée. Modifier propose les réactions et circuits identifiés par leurs clés. Les références absentes sont signalées et peuvent être décochées. Fermer ramène au niveau entier.

### O04 · Connexions objet
Dans Logique, sélectionner un mécanisme puis développer Connexions. Chaque entrée indique son type, sa plage numérique native et le fil qui la pilote. La sortie indique les destinataires. Les paramètres restent dans l’inspecteur du Lab.

### O05 · Choix de source
Dans Connexions, sélectionner l’entrée native puis une sortie du même type. La liste est construite au dépliage. Le dialogue de remplacement affiche cible, entrée, ancienne et nouvelle sources. Annuler reçoit le focus initial.

### O06–O07 · Recherche de commandes
Le champ du menu + action filtre les familles et les motifs de refus. Les choix précis sont dérivés des capacités et opérations, des gestes de R-01, des sons natifs, clips et caméras de la salle. Les commandes ZIA gardent leurs fiches typées.

### O08a · Frontière du montage
Le menu contextuel d’une sélection multiple propose Connexions du montage. La boîte détaille les entrées, les sorties par émetteur et les fils internes repliés.

### O09 · Pièces et signaux
Mixte propose les pièces du plan et les mémoires et messages déclarés dans la logique. Chaque carte indique les pièces de ses objets, hors coulisses.

### O10 · Séquences compactes
Faire propose Résumé entre Liste et Chronologie. Une ligne par action racine, avec numéro, simultanéité et libellé complet au survol.

### O11 · Dépendances d’objectif
Le filtre de signal propose les étapes avec la valeur attendue et le nom de la source.

### O12 · Instantané du test
Le bouton Bilan du test affiche objectifs, signaux, commandes de la sélection, forçages, mode, batterie, verrou de contrôle et capacités. Actualiser relit le monde courant.

### O13 · Espace disponible
Le compteur de Mixte reste dans le flux des filtres, sans recouvrir la recherche. Focus élargit la surface centrale. Le repli conserve la vue active.

### O14 · Lecture sur Complexe
[Mixte à 1366×768, pièce Accueil](preuves/complexe.jpg). Examiner la lisibilité des cartes, le compteur et la place du plan avec un auteur.

### O08b · Isolation dans le Canvas
Le menu de sélection multiple propose « Isoler le montage et ses voisins ». GraphView affiche les membres et leurs voisins directs sur une seule bande, avec les colonnes vides retirées. « Quitter le montage » restitue la vue précédente.

### O08c · Aperçu de copie native
Le menu multiple ouvre un dialogue de correspondances entre noms originaux et copies. Les fils internes copiés, entrées conservées et sorties omises ont chacun leur compteur.

### O08b · Bloc multiport
Après isolation, Replier rassemble les lignes des objets de bord dans un bloc. Les compteurs indiquent les entrées, les sorties distinctes et les fils internes. Le sélecteur d’énigme disparaît pendant l’isolation. [Capture](preuves/montage-replie.jpg).

### O08c · Réactions locales
Dans l’aperçu, une case décochée liste les réactions locales proposées. Une ligne distincte nomme les réactions liées aux objets mais exclues. Si la limite de réactions empêche une copie complète, le dialogue affiche le refus et laisse disponible la copie simple.

### UI-01/02 · Mixte et objet sélectionné · 15 décembre 2026

Les études O02b et O02c placent les outils par intention près du travail en cours. Dans le Lab, la recherche rejoint la ligne des feuilles. La barre des filtres reste visible au défilement. Les cartes reprennent les pictogrammes de Logique et distinguent les familles par une bordure, une icône et un nom. Une seule carte occupe la largeur. Les cibles d’une réaction apparaissent sous le résumé lorsque celui-ci ne les nomme pas.

Choisir un objet affiche son nom, un sélecteur de rôle et les créations réellement disponibles. Le menu 3D, la colonne Logique, Mixte et la création dans la fiche partagent la vérification des actions et des déclencheurs. La sélection seule laisse la synthèse entière visible.

### UI-03 · Formes des ports · 15 décembre 2026
Le rond turquoise indique un signal oui/non et le carré bleu un nombre. La légende occupe le bandeau existant quand le graphe présente un nombre et dispose de la largeur nécessaire. Connexions reprend ces formes à côté des libellés. [Comparateur](preuves/ports-comparateur.jpg).

### UI-04 · Espace de la fiche
Les quatre onglets latéraux occupent deux rangées. Une barre fixe au-dessus de la fiche permet de replier la liste et de rejoindre cinq sections. À partir de 940 px de largeur disponible dans la fiche, Quand et Seulement si partagent une ligne. Faire conserve toute la largeur. Focus réserve 110 px à la scène en édition 3D et respecte la hauteur ordinaire du plan 2D hors mode grand.

### UI-05 · Le centre est réservé à l’orchestration
Cette décision remplace la bande 3D de UI-04. En édition ordinaire, le centre s’étend du bandeau au bas du Lab. À gauche restent Logique et Arborescence. À droite, la scène de l’inspecteur propose Cadrer et Agrandir la vue 3D. Une seule scène passe de cette vignette au dialogue de navigation. Le cube et les curseurs restent dans la grande vue. En dessous de 681 px de largeur centrale, la liste des réactions passe au-dessus de la fiche. Le partage vertical reste disponible avec le plan. Le jeu retrouve sa place pendant le test.

### UI-06 · Pièce et étage dans la vue 3D
L’inspecteur et le dialogue présentent la pièce, l’étage et Voir tout dans une commande commune. Isoler réactive le suivi. Aucun contrôle supplémentaire dans la barre du graphe. Les aides de saut et les poignées de trajet de Construire disparaissent dans cet aperçu.

### UI-07a · Recherche dans le volet Logique
Le titre porte le compteur des lignes trouvées sur le total du niveau. La recherche suit directement le titre. La case de portée et le nom de l’objet forment une seule ligne lorsque la place le permet. Pendant la saisie, seuls les résultats et le choix de portée restent affichés. Les raccourcis, commandes de l’objet et avertissements retrouvent leur place à l’effacement.

### UI-07b · Passage du volet à la fiche
Le bouton Nom sert de point d’entrée au clavier. Son infobulle et la description accessible de la navigation indiquent le retour par Échap. Une activation depuis Logique déplie aussi le panneau central si nécessaire.

### UI-08a · Créer pas à pas
Le résumé Logique d’un déclencheur compatible propose un guide replié. Trois listes natives présentent événement, objet du niveau et action. Les objets sont classés par pièce lorsqu’un plan existe, avec leur identifiant pour distinguer les homonymes. La phrase et les commandes de confirmation restent dans le volet gauche. La fiche centrale prend le relais après création.

### UI-08b · Choisir un déclencheur depuis la cible

Dans le volet Logique, une cible avec entrée libre affiche **Choisir un déclencheur**. Le même volet présente Déclencheur, Quand, Faire puis la phrase annoncée et les boutons de confirmation et d’annulation. Le titre du résumé identifie la cible. Aucun panneau supplémentaire ne recouvre le centre.

### UI-08c · Listes longues du guide

Au-delà de six objets, un champ de recherche et un compteur annoncé accompagnent le sélecteur natif. Les groupes vides disparaissent pendant le filtrage. Sous la sélection, la pièce connue et l’identifiant complet sont lisibles sur plusieurs lignes et reliés au contrôle par aria-describedby. La liste courte garde ce détail sans champ de recherche.

### UI-08d · Guide sur écran bas
À 800 px de hauteur de fenêtre ou moins, le guide resserre les intervalles entre les champs et l’interligne du détail et de la phrase. Les sélecteurs occupent 30 px et les boutons de confirmation conservent au moins 30 px. Le contour de focus de Logique s’applique aussi aux listes déroulantes.

### UI-08e · Inspecteur repliable
Le bouton Replier rejoint Agrandir la vue 3D et Cadrer. En position repliée, une seule ligne conserve Agrandir la vue 3D et Afficher l’aperçu. La scène, le cadrage et le filtre de pièce restent disponibles dans la fenêtre déplaçable. Les propriétés remontent dans le volet de droite sans redimensionner le centre.
