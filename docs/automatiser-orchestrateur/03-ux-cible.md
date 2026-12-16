# 03 — Document cible UX (vivant)
Révision **0.10** — synthèse proposée après O02d, non validée auteur. Les révisions historiques sont conservées ; les principes et critères ci-dessous priment comme cible. [Synthèse O02](O02-synthese-cible.md).

## Principes
Cas simple simple ; cas complexe possible. Créer depuis un objet, un port, une étape ou l'atelier propriétaire, en déduisant l'intention uniquement si le verbe l'identifie. Menu neutre disponible. Une logique native, plusieurs vues, aucun changement de sémantique par changement d'affichage. Ne jamais cacher la provenance d'une commande, ni détruire la sélection ou le contexte sans raison. Une opération fonctionnelle validée = un undo ; tester ne modifie pas document. 
L'auteur doit comprendre un cycle sans scroller au travers des formulaires ; résumé des étapes et inspecteur sur sélection. Une projection repliée doit afficher tous les raccordements externes et permettre d'atteindre l'intérieur et les branches. Une copie doit expliciter ce qui est partagé ou privé.

## Parcours et cibles
Gestes significatifs hors saisie ; objectifs provisoires, pas mesures humaines. Les scénarios O02 sont scriptés et ne remplacent pas le Lab. Toutes les cibles gardent leur sens métier et devront être mesurées depuis un contexte identique.
| ID | Tâche auteur | Cible proposée / vérification |
|---|---|---|
| UX-01 | Bouton ouvre une porte | ≤5 gestes depuis sélection, réaction ponctuelle |
| UX-02 | Porte ouverte tant que plaque | ≤5, retour faux au relâchement |
| UX-03 | Retrouver qui commande l'objet | ≤2 depuis objet, toutes sources et lien atelier |
| UX-04 | Ajouter port compatible | ≤3, expliquer incompatibilité, état lisible ≠ sortie |
| UX-05 | Condition ET/temps | ≤6, types et temps explicites, opérateurs natifs |
| UX-06 | Grouper, rouvrir, réutiliser | ≤4 pour groupe après choix des membres, aucun changement de logique |
| UX-07 | Suivre signal vers autre pièce et revenir | ≤3, source/destination, scope et retour au cadrage |
| UX-08 | Identifier condition bloquante | ≤3, commande vs état/refus, provenance |
| UX-09 | Simuler | ≤2 pour ouvrir banc, reset et trace |
| UX-10 | Autoriser zoom + tutoriel | distinguer statut capacité/usage, comparer fiche/graphe |
| UX-11 | Cinématique et retour joueur | verrou combiné, fin/interruption, vue retenue |
| UX-12 | Réaction ZIA selon performance | stat absente distincte, seuil et déclenchement unique |
| UX-13 | Dupliquer cycle vers autre vérin | aperçu remappage, références et mémoire indépendante |
| UX-14 | Sauvegarder/reprendre | flux Lab existant, comportement et données préservés |
| UX-15 | Tester sans modifier édition | flux natif, reset sans fuite |
| UX-16 | Comprendre demande/état/refus | ≤3, état observable et provenance |
| UX-17 | Comprendre verrou caméra/contrôle | ≤3, causes et restitution |
| UX-18 | Sélectionner son ou ouvrir Sons | ≤3, ressources réellement supportées |
| UX-19 | Sélectionner commande terminal | ≤4, cible programme/entité et événement compatibles |
| UX-20 | Origine et portée variable terminal | ≤3 |
| UX-21 | Rouvrir une feuille fermée | ≤2, contexte conservé |
| UX-22 | Retrouver les ports externes d'un groupe | ≤2 ; fan-out et types, dégroupage exact |
| UX-23 | Réaffecter une copie | distinguer sources partagées, état privé, sorties libres ; mesurer sans imposer temps arbitraire |
| UX-24 | Comprendre un cycle de 5 étapes | 5 étapes lisibles à 1366×768 avec banc ouvert ; 1 sélection pour paramètres |
| UX-25 | Remplacer ou retirer une branche de fil | aperçu et accord explicites, une transaction, autres branches intactes |
| UX-26 | Diagnostiquer attente/timeout d'un cycle | étape, capteur attendu, délai, commande conservée ; chronogramme à la demande |
 
## Navigation et erreurs
Rechercher, localiser dans l'arbre/plan, accéder depuis objet ou lien, revenir avec vue précédente ; Auteur ne liste pas de pseudo-feuilles système. Vue niveau inclut feuilles fermées. Une action ciblant une référence supprimée est refusée avec cause ; remappage par choix explicite, jamais par nom. Entrée occupée : montrer maître et remplacement avant commit ; cycles selon règles natives ; conditions/événements et fils distincts. Arrêter un cycle n'annule pas ses effets passés ; reset séparé. Forçage et valeurs simulées toujours distincts de l'état réel.

## Méthode d'étude
Comparer alternatives avec même source, sélection, tâches et préconditions. Séparer gestes significatifs et clics physiques, temps auteur, erreurs, hésitations, scrolls, retours et préférence ; alterner ordre des variantes et séparer entraînement/mesure. Au moins une tâche simple et complexe ; clavier, souris et petit écran. O02b : 22 vs 28 gestes depuis objet présélectionné ; O02c : assertions fonctionnelles et mesure de surface, pas de nouveau comparatif de durée/gestes humains. Le prototype O02c reste indépendant du Lab et O02b. Statut auteur absent = NON VALIDÉ AUTEUR. Avant changement lourd, revue et qualification ; aucun PASS moteur sur simple simulation HTML.

## Précisions d'intégration 0.9
Navigation explicite prioritaire, référence résolue sur document courant, retour au contexte si valide. Pas de masquage de logiques historiques non classées, distinction onglet transitoire/feuille persistante. Préserver gestes et éditeurs natifs, y compris timeline, insertion sur fil et clavier ; aucune perte de fonctions au profit de synthèse. Huit décisions et dix exercices dans [revue auteur](O02d-revue-auteur.md) à réaliser avant acceptation ; mesures depuis objet non préparé, temps et gestes séparés. Rejeu O02c seul ne valide pas Lab ni auteur.

## Passation 0.10 — référence de réalisation
Les décisions techniques D01–D08 recommandées, les replis et l'ordre des lots figurent dans [07-passation-codex.md](07-passation-codex.md). Le prompt envoyé par l'auteur déclenche la délégation et la réalisation progressive ; aucune validation humaine n'est présumée. Préserver les fonctions natives et les critères de cette cible, documenter tout écart après confrontation au code. Aucune nouvelle mesure ni changement de production à cette révision.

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

## Révision O02c — 0.8
Cible consolidée en tête du document. UX-06/22 : Maj+clic/rectangle, groupe et dégroupage, ports externes et fan-out conservés. UX-13/23 : copie limitée avec sources explicites, cibles libres, mémoire indépendante, refus de doublon. UX-24 : 5 étapes entièrement visibles avec banc à 1366×768 (contre 2 entièrement dans premier dessin). UX-25 : remplacement/annulation et retrait branche isolée ; UX-26 : attente, timeout, arrêt et chronogramme. Aucune mesure humaine, aucun temps de création nouveau. [Rapport](O02c-cablage-modules-cycles.md). O02d revue auteur et baseline Lab.
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O02c | 0.8 | Critères avancés et cible consolidée | assertions DOM et état de simulation, 5 résolutions |

## Révision O02d — 0.9
UX-03/07/21 : navigation typée, demande explicite prioritaire, retour contexte valide ; aucune logique historique cachée si non classée. UX-06/22 : modal aperçu + onglet édition en première étape, édition modale à valider. UX-14 : onglets transitoires ≠ feuilles sauvegardées ; aucun nouveau format avant étude persistance. UX-25 : confirmer au vrai chemin write(rule), conserver clavier, insertion sur fil et règles. UX-24 : cycle compact + timeline existante, pas de perte de fonctions. [Revue auteur](O02d-revue-auteur.md) : huit décisions et dix exercices à partir de contexte non présélectionné, pas de réponse humaine inventée. Rejeu O02c réussi ; cibles de gestes et gain global Lab non mesurés. [Plan O03](O03-plan-integration.md).
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| O02d | 0.9 | Revue des parcours et intégration progressive | tests maquette reproduits, auteur en attente |

## Passation Codex — 0.10
Conserver critères UX-01–26 et exercices A1–A10. Les décisions D01–D08 sont des choix techniques recommandés, à éprouver sur Lab ; ne pas confondre délégation de choix et résultat auteur. [Passation](07-passation-codex.md) : mesurer parcours depuis objet non préparé, gestes et temps séparément, focus et non-régression, consigner écarts. Révision UI/UX à chaque tranche même si inchangé. Pas de mesure supplémentaire ici.
| Lot | Révision | Changement UX | Mesure / preuve |
|---|---|---|---|
| Passation | 0.10 | Priorités, replis et critères de reprise | études existantes, validation humaine en attente |

### O03-0 · Parcours mesuré
Ouvrir directement Automatiser sur salles/reactions, passer à Câblage avancé, chercher « alarme » et retrouver le message. Une action par transition après chargement. Le temps Playwright inclut ses attentes.

### O03a1–a2 · Retour
Entrée ou Espace sur Focus masque puis restitue les colonnes. Retour remonte les 16 derniers changements de mode et replace le focus clavier sur la vue. Zoom, ajustement et défilement du Canvas sont restaurés dans les limites du dessin. Sortie et passage en test effacent cet historique.

### O03a3–a4 · Revenir à une fiche
Ouvrir une ligne, puis une autre. Le premier raccourci rouvre sa fiche. Fermer rend le focus à la liste ou au champ de recherche. Les accès disparaissent à la révision suivante, au changement de mode édition/test ou à la sortie. Aucune feuille créée.

### O03b · De la synthèse au propriétaire
Choisir Mixte, puis Ctrl+F. Chercher alarme, ouvrir la réaction et revenir par la flèche. La recherche du niveau reste indépendante du filtre objet dans la colonne. Un clic sur une règle ouvre sa phrase, sans conversion.

### O03c · Organiser sans dupliquer
Nommer, cocher et enregistrer. Échap abandonne. Une même réaction peut figurer dans plusieurs feuilles. Renommer garde l’identifiant. Supprimer demande une confirmation et ne retire que la feuille. Annuler et Rétablir utilisent l’historique de la salle. Recherche et choix de famille restent communs à Mixte pour le moment.

### O04 · Lire une commande
Sélectionner Lampe centrale puis Interrupteur de la lampe dans la scène lampe. La première reçoit la commande et ne propose aucune sortie. Le second indique sa destination. Vérifier en test l’état effectivement atteint.

### O05 · Remplacer un fil
Une source déjà reliée est exclue de la liste de remplacement. Une boucle refusée affiche son motif et bloque Relier. Échap abandonne. Le geste direct du graphe et le sélecteur empruntent la même route. Le mode de combinaison de la phrase garde son comportement natif.

### O06–O07 · Préciser une intention
Chercher installer zoom puis flèche bas et Entrée crée Installer sur Zoom dans la réaction. Chercher son obturateur choisit le signal sonore natif. Aucun essai joueur ni effet immédiat. Les résultats incluent les actions indisponibles avec leur motif.

### O08a · Frontière du montage
Sélectionner plusieurs nœuds, Maj+F10, Connexions du montage. Échap revient au même graphe. Le bilan lit les arêtes complètes, même si une énigme est filtrée.

### O09 · Pièces et signaux
Dans conduit, choisir local pour isoler le voyant. Toutes les pièces retrouve les autres circuits. Sur réactions, le message alarme montre ses deux fiches liées et sa provenance.

### O10 · Séquences compactes
Choisir Résumé sur Ouvrir le sas, puis la deuxième action pour éditer son attente dans la liste native. Le mode Chronologie garde son éditeur de clés.

### O11 · Dépendances d’objectif
Choisir une étape pour retrouver les lignes qui citent son objet ou sa mémoire. Deux étapes successives sur la même porte restent distinctes.

### O12 · Instantané du test
Marquer une pause pour inspecter un instant stable. Les objectifs distinguent valeur attendue, valeur lue et preuve acquise. Fermer rend la main sans changer la vitesse ni la pause.

### O13 · Session du document
Les six accès récents suivent le renommage et son annulation. Réimporter même un niveau de même identifiant réinitialise recherche et accès. Les feuilles restent dans le JSON auteur.

### O14 · Parcours de revue
Dans Complexe, restreindre à Accueil puis revenir au niveau. Vérifier ensuite avec un auteur le passage du signal à la fiche et le retour au contexte de départ. [Guide](../42-guide-automatiser.md).

### O08b · Inspection locale
Maj+flèche étend la sélection, Maj+F10 ouvre les actions. Les entrées déjà occupées restent occupées même si leur source est hors champ. Choisir un objet câblé extérieur depuis la scène quitte le filtre. Les règles restent celles de la salle.

### O08c · Confirmation
Annuler ferme la proposition. Confirmer applique le candidat affiché via le commit de la salle. Un changement de session ou de document invalide la proposition. Ctrl+D garde son comportement direct.

### O08b · Travailler sur les branches
Replier masque les fils internes. Chaque branche extérieure reste sélectionnable et annulable séparément. Déplier restitue le cadrage détaillé. Sans branche extérieure, le titre et le compteur restent disponibles. Quitter le montage revient au graphe initial.

### O08c · Copie sur demande
La case applique tout le lot admissible avec les objets dans un seul commit. Les identifiants sont réaffectés par retargetReaction. Les déclencheurs, conditions et étapes imbriquées doivent rester locaux. Les actions autorisées sont set, set-number, wait, repeat et if. Les verrous sont exclus. Les autres ressources restent partagées.

### UX · Remonter d’un effet à sa cause dans le jeu

Dans Mixte, chercher « Voyant du sas » retrouve la réaction qui le commande, même lorsque son résumé dit « 7 actions ». Choisir la porte du sas puis « Le commandent » retrouve également cette réaction. Si l’auteur sélectionne ensuite l’interrupteur, le filtre reste sur le même rôle. Choisir « Il déclenche » montre le départ du mécanisme. Les nombres du sélecteur décrivent les relations dans le niveau. Le compteur de résultats tient compte de la feuille et de tous les filtres.

« Effacer » remet à zéro recherche, rôle, type, pièce et signal, conserve la feuille et replace le focus dans la recherche. Les créations utilisent la fiche Réactions et l’historique ordinaires. L’ajout à une feuille reste une opération explicite.

### UX · Lire un comparateur
Suivre les deux carrés à gauche pour retrouver les nombres comparés. Le rond à droite donne le résultat oui/non qui commande le voyant. Les points de saisie et le rayon de détection restent identiques. Pendant un test, la forme reste lisible quand la couleur du fil indique son activité.

### UI-04 · Se déplacer sans perdre la réaction
La liste se replie indépendamment de Focus. Ctrl+F la restaure. Les accès de section déplacent le focus avant la saisie et ouvrent Options si nécessaire. Un seul arrêt de tabulation par groupe d’onglets ou de présentations de Faire, avec sélection par flèches horizontales, Début et Fin. La poignée annonce la hauteur en pixels et restaure le réglage de départ sur annulation du pointeur.

### UI-05 · Vérifier une cible sans quitter sa règle
Depuis Logique, ouvrir une réaction replie la liste redondante. Afficher la liste ou Ctrl+F la restaure. Depuis l’arborescence, choisir une cible puis Cadrer dans l’inspecteur. Vue 3D ouvre la même caméra, même en Focus. Glisser la poignée ou utiliser ses flèches pour déplacer la fenêtre. La scène permet de sélectionner et naviguer. Les transformations restent dans Construire. Fermer ou Échap rend la scène à son volet. Plan 2D et Test reprennent leurs dispositions dédiées.

### UI-06 · Conserver les cibles du niveau
Le suivi est actif à l’entrée sur un document. Lorsque l’objet appartient à une pièce identifiable, la caméra cadre cette pièce à la bonne altitude. Un autre choix dans la même pièce conserve le point de vue. Sans sélection exploitable, la caméra retrouve le contexte initial. Voir tout suspend le suivi. La recherche, le filtre de pièce explicite, les listes de câblage et les règles conservent leurs propres critères. On peut ainsi relier un déclencheur du rez-de-chaussée à une action à l’étage.

### UI-07a · Parcourir les résultats
Les termes peuvent désigner les noms d’objets dans les deux vues. Flèches haut et bas pour parcourir, Entrée pour ouvrir, Échap pour revenir au champ puis effacer. Les résultats apparaissent même dans une section repliée. En cas de recherche vide sur l’objet, une commande élargit la portée au niveau sans modifier le texte ni la sélection 3D. Le filtre sur la sélection peut être réactivé par la case.

### UI-07b · Retour au résultat
Entrée sur une réaction des résultats rejoint Nom sans commencer une saisie. Depuis les boutons de navigation de la fiche, Échap rend d’abord la main au sélecteur ou à la pipette actifs. Sinon, il retrouve le résultat par son identifiant ou rejoint la recherche si le résultat n’est plus visible. La requête est conservée.

### UI-08a · Lire avant de créer
La cible est initialement vide. L’auteur choisit une entrée libre au moyen du verbe proposé par le jeu. La phrase décrit le réglage initial, y compris les valeurs par défaut. Les paramètres détaillés se règlent ensuite dans la fiche. Échap ou Annuler abandonne les choix. Une réaction est validée et enregistrée en une seule opération. Les raccourcis directs restent disponibles.

### UI-08b · Partir de l’effet souhaité

L’auteur garde sa cible dans l’inspecteur. Les objets ayant un événement sont proposés à l’échelle du niveau, regroupés par pièce si le plan le permet. Changer de déclencheur reconstruit uniquement les événements et préserve le verbe choisi sur la cible. Revenir au choix vide désactive l’événement et la création. Échap referme le guide et rend le focus à son titre. Les objets ayant les deux rôles proposent Choisir une cible et Choisir un déclencheur dans un accordéon natif. Ouvrir un autre parcours abandonne les choix non confirmés.

### UI-08c · Homonymes et navigation entre pièces

Le filtre local du guide accepte les mots du libellé, de la pièce du plan et de l’identifiant sans tenir compte de la casse, de l’ordre ou des accents. Entrée passe au sélecteur et choisit l’unique résultat éventuel. La confirmation reste séparée. Échap efface d’abord la recherche non vide, puis ferme le guide. Une sélection encore visible conserve ses paramètres. Si elle disparaît, le guide efface ce choix et désactive la création. La recherche de Logique et le cadrage de l’inspecteur restent indépendants.

### UI-08d · Cadrage du guide
À l’ouverture du formulaire, le volet défile du minimum nécessaire pour montrer le guide et réserver de la place à la pièce, à l’identifiant et à la phrase. Aucune reprise de focus ni recentrage forcé à chaque frappe. Le défilement natif reste disponible pour les textes longs ou une fenêtre plus petite.

### UI-08e · Libérer de la hauteur pour les propriétés
L’aperçu démarre ouvert. Entrée ou un clic sur Replier conserve le focus sur le bouton dont le libellé et aria-expanded suivent l’état. Le repli concerne uniquement la miniature. Sélectionner un autre objet conserve le suivi de pièce de la fenêtre. Fermer ou Échap rend la scène à son emplacement précédent tout en respectant le repli. Aucun choix n’est écrit dans le niveau.
