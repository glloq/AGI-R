# O02b — Étude de création contextuelle et interface mixte
Date : 2026-12-15. Départ a183e4ed81eac2faa98a63a51a463522f470e411. Révision UI/UX 0.7. Prototype autonome, sans dépendance, 30159 octets (29,45 Kio). Aucun code du Lab ou du jeu modifié. G0/G1 non franchis ; G2 en attente de validation auteur.

## 1. Objet et méthode
[Prototype O02b](prototypes/AGIR-Automatiser-O02b.html), Git blob attendu b376b78fb37905806d3728c8b4dabea798e13a23. O02a conservé comme référence. O02b compare deux parcours de création au sein de la même présentation hybride : depuis le même objet déjà sélectionné, commande contextuelle Quand/Tant que vs Nouvelle logique puis choix d'intention. Même configuration, même source, même simulateur et même nombre de champs. Aucun comparatif graphe libre vs fiche natifs ni mesure de compréhension humaine. Le choix contextuel est explicite par le libellé de la commande, pas une conversion automatique d'un type à l'autre.

## 2. Fonctionnalités effectivement présentes
- Palette de sources contextuelle, recherche textuelle, quatre onglets Outils/Auteur/Système/Arbre. Les rôles d'une source filtrent les intentions disponibles ; Capsule chargée et Objectifs terminés sont des événements, pas des sorties de câblage. Les menus d'action sont limités au type réaction/lien ; temps enregistré réservé à réaction. Catalogue de fixture seulement.
- Quatre feuilles nommées (Global, Sas de départ, Atelier, Validation ZIA) ; cinq logiques de démonstration ; plusieurs réactions et un lien dans Sas ; filtre Mixte/Réactions/Circuits par feuille. Fermer un onglet ne détruit pas les logiques, réouverture depuis Auteur. Historique de retour et localisation ; vue Plan schématique, pas le vrai floorPlan. Feuilles fixes, pas de création/renommage, pas de zoom/pan.
- Fiche d'édition d'une réaction avec plusieurs actions ordonnées, ajout/suppression et remontée d'action ; lien limité à une destination, condition facultative, carte de projection, pas de câblage libre. Enregistrement de modèle simplifié, undo/redo et refus d'une commande concurrente fil/réaction (règle de maquette conservatrice, pas validation complète du Room). Réarmement automatique des valeurs de test après modification du document.
- Inspecteur objet/logic, références commandées/lues, localisation inter-pièces ; voyant Atelier commandé par Code valide dans Sas, sans bus supplémentaire. Carte logique repliable, pas un vrai sous-nœud de plusieurs blocs à ports de bord.
- Réaffectation limitée : copie de la commande Porte sas vers Porte secondaire, source explicitement partagée et cible distincte, aucun état privé dans la fixture. Pas de bibliothèque de modules ni remappage général de mémoire/ressource.
- Panneaux redimensionnables à la souris (160–400 px), repli indépendant, mode Focus, étude UX et banc masqués par défaut. Ctrl+F recherche, Échap annule le brouillon, restauration de focus sur contrôle recréé lorsqu'identifiable. Pas de qualification accessibilité complète.
- Banc manuel : bouton, présence, code, plaque, événements capsule/objectifs, temps, statut statistique enregistrée, sorties et trace bornée à 20. Simule une sémantique simplifiée ; pas de physique ni ordonnancement natif, verrou ou caméra 3D. La garde de statut statistique absente est une hypothèse cible (O00b indique que la lecture native renvoie 0 si absente). Le simulateur ne prouve pas cette garde dans AGI-R.
- Mode Étude UX : six tâches, deux variantes ; Nouvel essai remplace les logiques de la démo, source présélectionnée à l'identique. Compteur de gestes significatifs jusqu'à première configuration correcte, erreurs et abandons, export JSON, Démo initiale restaure les cinq logiques en conservant historique de session. Pas de persistance entre rechargements ; pas de format Room.

## 3. Scénarios et résultats scriptés
Chromium local Playwright Python, viewport 1366×768, page.set_content du HTML exact. Sélection de scénario/approche et Nouvel essai exclus du comptage, source identique présélectionnée. Un geste = clic de création, choix d'intention supplémentaire en neutre, modification de condition, ajout d'action, sauvegarde. Chaque menu select compte un changement, pas ses clics physiques d'ouverture. Le nombre de gestes pour choisir l'objet et les tests en jeu n'est pas compté. Aucune durée humaine mesurée.
| Scénario | Contextuel | Neutre | Assertions fonctionnelles simulées |
|---|---:|---:|---|
| T1 ouverture ponctuelle | 3 | 4 | appui ouvre, relâchement conserve |
| T2 présence maintenue | 3 | 4 | ouverture présence, fermeture départ |
| T3 présence ET code | 4 | 5 | présence seule insuffisante, code autorise, départ ferme |
| T4 capsule / vue | 5 | 6 | événement chargé → zoom, retour caméra, instruction ; reset |
| T5 réaction ZIA rapide | 4 | 5 | stat absente ou 20 s : aucune réaction ; 10 s : une réaction |
| T6 convoyeur / plaque | 3 | 4 | marche présence, arrêt départ |
| Total | 22 | 28 | 12/12 configurations et assertions de simulation conformes |
Un geste économisé par scénario (6/28 = 21,4 % sur ces tâches à contexte présélectionné). Différence construite par l'accès direct, pas preuve de gain réel sur le Lab ni de préférence humaine. O02a n'avait pas la même présélection pour toutes variantes : ne pas agréger les résultats.

Autres assertions exécutées : 3 logiques Sas initiales (2 réactions + 1 lien), voyant inter-pièces suit code ; Arbre→voyant→localisation Sas ; duplication Porte secondaire et activation des deux portes ; undo/redo ; fermeture/réouverture ; refus d'une commande de porte déjà commandée ; restauration démo ; export JSON de 12 essais ; repli/dépli carte ; recherche Ctrl+F et filtre Système ; redimensionnement 240→300 px et conservation après Focus ; zéro exception JavaScript. Le test d'export vérifie le nombre de résultats et la lecture JSON, pas tous champs. Les essais abandonnés et erreurs sont instrumentés ; leur couverture complète est à reprendre. Aucune exécution du Lab ni test du dépôt dans cette étape.

## 4. Surface mesurée
| Résolution | Centre par défaut | Débordement horizontal document |
|---|---:|---:|
| 1366×768 | 846 px | 0 px |
| 1440×900 | 920 px | 0 px |
| 1920×1080 | 1400 px | 0 px |
| 800×600 | 390 px | 0 px |
| 390×844 | 390 px (empilé) | 0 px |
1366×768 : stage 846×595 px sans outils d'étude/test, 846×460 avec banc, 846×410 avec banc+étude. Focus : centre 1366 px, +520 px (+61,5 %) par rapport aux panneaux ouverts. 800 px reste étroit ; Focus utile ; mobile non qualifié pour édition. Pas de benchmark FPS/CPU. Capture inspectée à 1366×768 sur prototype avant petite correction de l'alignement des boutons ; mesures et tests relancés sur fichier final.

## 5. Conclusion et suites
Hypothèse retenue pour revue O02c : hybride explicite orienté objet, action, port ou étape ; une création depuis un objet ne demande pas à nouveau le type si le verbe l'identifie. Le menu générique neutre reste disponible. Éviter les barres permanentes d'étude/test, offrir repli indépendant et Focus. Les cartes mixtes facilitent une lecture synthétique ; le véritable graphe Canvas, son zoom, son câblage et les sous-nœuds à ports restent indispensables pour circuits complexes. Le mockup ne remplace ni V15 ni le Lab natif.
 
O02c : revue des besoins restants et maquette consolidée — naviguer par pièce/objet avec sélection native, gestes de câblage, sous-nœuds réels de projection avec ports de bord et fan-out, séquence de machine avec conditions/attentes plutôt qu'un simple convoyeur, remappage complet et mémoire, tests auteur à ordre alterné et baseline Lab. Examiner le coût d'une palette toujours visible vs menu compatible. Prioriser un périmètre d'intégration minimal O03/O04, ne pas accumuler prototypes sans gate. Aucun choix structurel validé par utilisateur à ce stade. G0/G1/G2 non franchis ; qualification restante bloque intégration.
