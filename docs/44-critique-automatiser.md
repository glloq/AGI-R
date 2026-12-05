# 44. Critique de l'atelier « Automatiser », et ce qu'il reste à faire pour une logique « à la Scratch » dans un dessin « à la Node-RED »

> **Suite (2026-12-05)** : audit des menus et critique du modèle lui-même — [docs/45](45-audit-et-refonte-automatiser.md) propose de remplacer la phrase qui câble par des réactions stockées.

Date : 2026-12-04. Statut : **critique validée par le concepteur (« go ») ; lots AT-13 à AT-15 faits le même jour (§ 13), puis AT-12 (§ 14), AT-16 (§ 15), AT-17 (§ 16) et AT-18 (§ 17)**. Les § 2 à 8 décrivent l'atelier **avant** ces lots et sont laissés tels quels, comme état de référence. Suite de [docs/41](41-etude-ateliers-du-studio.md), [docs/43](43-etude-blocs-et-palette.md), ADR [0071](adr/0071-atelier-automatiser.md) et [0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md). État critiqué : la branche après les lots AT-3 à AT-11 (schéma v31).

## 1. La demande

> Faire une critique de l'état de cette logique par nœuds : consommation de ressources, clarté, facilité à créer ; combine-t-elle facilement les actions de base, et permet-elle une grande complexité ? L'idée serait de viser un système autour de la logique de Scratch et du dessin de Node-RED. Lister toutes les actions possibles pour améliorer la facilité de construction de la partie automatisation sans code.

Ce qui est **mesuré** ici l'a été sur cette machine (Node, et Chromium en rendu logiciel) par des scripts jetables, non conservés. Ce qui est **compté** (gestes) l'a été sur l'interface, sans personne ni chronomètre. Le reste est un **jugement**, signalé comme tel. Aucun auteur n'a essayé l'atelier : c'est la limite principale de cette critique.

## 2. Verdict

| Critère | Avis | En une phrase |
|---|---|---|
| Consommation de ressources | **Bon** | Aucun coût mesurable en édition ; +0,3 à +0,6 point d'un cœur pendant le test ; 0,5 ms par dessin, même à la limite du format |
| Clarté | **Moyen** | Lisible sur une petite énigme ; au-delà, la fenêtre est trop petite, les nœuds ne disent pas leurs réglages, et les règles ne se relisent qu'un fil à la fois |
| Facilité, cas de base | **Bon** pour « A déclenche B », ET/OU, « pendant N s » (3 à 7 gestes) ; **faible** dès qu'il faut une mémoire, un compte ou un seuil | La phrase couvre peu de choses ; le reste passe par la palette, l'inspecteur et des fils |
| Complexité atteignable | **Moyenne** | Les automates d'énigmes courants se construisent ; rien ne se réutilise, les portes n'ont que deux entrées, et une salle est plafonnée à 150 objets et 150 fils, blocs compris |
| Proximité avec Scratch | **Faible** | Une phrase d'une condition et d'une action ; pas de pile d'actions, pas de « sinon », pas de « répéter » lisible |
| Proximité avec Node-RED | **Partielle** | Le dessin y ressemble (gauche → droite, fils, couleurs, valeurs en direct) ; il manque le glisser-déposer, le zoom, le réglage sur le nœud, le journal |

Le point fort est le socle : un seul modèle de données (des objets et des fils), déterministe, peu coûteux, qui se sauve et se rejoue. Le point faible est la **surface d'écriture** : la phrase est trop courte, et le graphe trop à l'étroit.

## 3. Consommation de ressources

### 3.1 Mesures

| Mesure | Résultat |
|---|---|
| Module de l'atelier, chargé à la première ouverture | 55,7 ko (20,0 compressés), style 6,1 ko |
| Ouverture de l'atelier (chargement compris, serveur local) | 130 à 180 ms |
| Mémoire après ouverture (après ramasse-miettes) | +0,7 à +1,7 Mo ; +550 éléments HTML |
| Processeur en édition, sans rien faire | 1,7 à 2,2 % d'un cœur, comme « Construire » (1,9 à 2,0 %) |
| Processeur pendant le test, atelier ouvert / fermé | 2,3 / 2,0 % (scène « logique », 35 nœuds) ; 5,2 / 4,6 % (« showcase », 47 nœuds) |
| Dessin du graphe, scènes du dépôt (35 et 47 nœuds) | médiane 0,4 à 0,5 ms au défilement, maximum 1,4 ms |
| Dessin du graphe, **salle à la limite du format** (140 nœuds, 126 fils, 14 énigmes) | médiane 0,5 ms, maximum 1,0 ms ; 0,6 ms en tirant un fil |
| Processeur à cette limite | 2,1 % en édition ; 3,3 % pendant le test |
| Disposition calculée (fonction pure, Node) | 0,01 à 0,4 ms sur les 34 scènes ; 1,65 ms à 140 nœuds |
| Liste des actions après « alors », à 140 nœuds (Node) | 6,2 ms pour 153 actions |
| « Relier » → graphe à jour, à 140 nœuds | 205 ms (validation de la salle, vue 3D, arborescence et graphe) |
| Moteur : un pas de simulation | 3,5 µs à 50 nœuds, 3,8 µs à 140 ; environ 0,1 µs par bloc logique |

### 3.2 Lecture

- **Le contrat de performance est tenu.** Un canevas 2D redessiné seulement sur changement, aucune boucle d'animation, aucun second rendu 3D. Pendant le test, les valeurs sont relues quatre fois par seconde.
- **Le plafond du format borne tout** : 150 objets et 150 fils par salle. Le pire cas mesuré est donc le pire cas possible, et il reste sous 2 ms.
- **Seul point à surveiller** : 205 ms entre « Relier » et l'écran à jour à la limite du format. Ce temps est celui de l'enregistrement d'une modification par le Studio, pas celui du graphe ; il serait plusieurs fois plus long sur un ancien PC. Non mesuré sur matériel réel.
- Rien n'est mesuré sur un ancien PC ni sur un autre navigateur.

## 4. Clarté

### 4.1 Ce qui marche

- **Le sens de lecture** : ce qui émet à gauche, ce qui calcule au milieu, ce qui réagit à droite ; une bande par énigme. On n'a rien à ranger.
- **Les refus sont dits avant le geste**, en mots : entrées estompées pendant qu'on tire un fil, raison dans la barre d'état.
- **Les verbes** : « Ouvrir « Porte » », « Lancer « Arrivée » », et non « porte › in ».
- **Le test en direct** : fils allumés, valeur sur chaque nœud, signal tenu d'un clic, pause et pas à pas.
- **Une seule annulation** défait une règle entière, blocs en coulisses compris.

### 4.2 Ce qui ne marche pas

1. **La fenêtre du graphe est trop petite.** À 1024 × 600, il a 197 px de haut en édition et **132 px pendant le test** : un à deux nœuds de haut. La scène « automates » (23 nœuds) fait 798 px de haut, « showcase » 2 251 px : quatre à onze écrans à faire défiler. À 1440 × 900 : 371 px et 246 px. Le réglage de hauteur est plafonné à 78 % de la hauteur disponible.
2. **Un nœud ne dit pas ce qu'il fait.** Il montre son nom et son type (« Comparateur », « Minuterie »), pas son réglage. « ≥ 3 », « pendant 4 s », « A × B » ne se lisent qu'en sélectionnant le nœud, dans l'inspecteur, à l'autre bout de l'écran. Dans la scène de qualification, c'est le nom donné à la main (« Total égal à 3 ») qui porte le sens.
3. **Une règle ne se relit qu'un fil à la fois.** Cliquer un fil donne « Quand « A ET B » est actif : Ouvrir « Porte » » : la phrase s'arrête à la première porte logique. Il n'existe aucune vue qui dise l'énigme entière en phrases.
4. **Deux endroits pour écrire « ce qui se passe quand… ».** Les conditions sont ici ; les enchaînements dans le temps (faire, attendre, faire) sont dans « Animer ». Rien ne le dit à l'auteur.
5. **Des actions sans verbe.** Une plaque propose « Envoyer à « Ouverte 4 s » », « Envoyer à « Total égal à 3 » à… » : pour les blocs de temps, de valeur et de comparaison, le verbe générique ne dit rien.
6. **Les listes deviennent longues.** Dans la scène de qualification (29 objets), une plaque propose 19 actions. À la limite du format : 126 sources et 153 actions dans deux listes déroulantes sans recherche.
7. **Le vocabulaire glisse** : « actif », « déclenché », « à chaque appui », « tant que ». La différence entre *tant que c'est actif* et *au moment où ça le devient* décide du bloc à poser, et rien ne l'enseigne.
8. **Deux noms par bloc** : la palette dit « Retenir », « Temps », « Combiner » ; le bloc posé s'appelle « Bascule », « Minuterie », « Porte ET ».
9. **Le menu de la palette couvre le graphe**, parfois le fil qu'on visait.

## 5. Facilité : combien de gestes pour les cas de base

Un geste = un clic, un choix dans une liste, une valeur saisie ou un fil tiré. Comptés sur l'interface actuelle, sans compter les défilements.

| # | L'auteur veut | Gestes | Par où | Avis |
|---|---|---|---|---|
| 1 | Le bouton ouvre la porte | 3 (ou 1 fil) | Phrase | Bon |
| 2 | … quand il **n'est pas** actif | 4 | Phrase | Bon |
| 3 | A **et** B ouvrent la porte | 6 | Deux phrases | Correct ; la seconde phrase doit viser la même action |
| 4 | Ouvrir **pendant 5 s** | 5 | Phrase + « Durée » | Bon |
| 5 | Rester **3 s** sur la plaque | 5 | Phrase + « Durée » | Bon |
| 6 | **Clignoter** toutes les 2 s | 4 | Palette, inspecteur, 1 fil | Correct |
| 7 | **Trois appuis** | 4 | Palette (« Trois fois »), 1 fil | Correct, si on trouve la variante |
| 8 | **À chaque passage**, inverser le voyant | 4 à 8 | Palette, 2 fils ; ou palette puis 2 phrases | **Faible** : sur un nœud sélectionné, le bloc se branche sur « mémoriser », pas sur « inverser » |
| 9 | Le levier **au cran 3** ouvre la porte | 6 | Palette, inspecteur, 1 fil | **Faible** : la phrase refuse un nombre vers un oui/non (« passez par un comparateur ») |
| 10 | **Compter** jusqu'à 3, avec remise à zéro | 9 environ | Palette × 2, inspecteur, 2 fils | **Faible** |
| 11 | Au **début du niveau**, lancer la cinématique | 5 | Palette, phrase | Correct |
| 12 | **Code à trois molettes** | 15 environ | 3 comparateurs, 2 portes | **Faible** |
| 13 | **Au moins 2 parmi 3** | 20 et plus | 6 blocs | **Faible** (AT-12, non fait) |
| 14 | Faire A, **attendre 2 s**, faire B | — | Dans « Animer » (séquence) | Hors de l'atelier |

Lecture : **la phrase ne sert que cinq cas sur quatorze.** Les neuf autres demandent de connaître un bloc, de le trouver dans la palette, de le régler ailleurs et de tirer des fils. Les lignes 8, 9 et 10 sont des besoins de tous les jours dans une salle d'énigmes.

## 6. Complexité atteignable

**Ce qui se construit** (joué dans le moteur par les tests du dépôt) : conditions imbriquées, mémoires, ordres, comptages, durées, clignotements, calculs sur des crans, enchaînements par « animation terminée », boucles fermées par une mémoire ou un délai.

**Les plafonds** :

| Plafond | Effet |
|---|---|
| **150 objets et 150 fils par salle**, blocs logiques compris | Un code à trois molettes coûte 5 objets et 8 fils ; « 2 parmi 3 », 6 et 9. Une salle riche atteint le plafond par sa logique |
| Portes à **deux entrées** | Quatre conditions = trois portes en chaîne |
| Le comparateur compare à une **constante** | « A plus grand que B » demande une soustraction puis un comparateur |
| **Aucun montage réutilisable** | Trois portes à code identiques = trois fois le même câblage, à la main ; ni copier-coller dans le graphe, ni bloc composé |
| **Pas de message nommé** | Un signal qui sert à quatre énigmes tire quatre longs fils et fond les quatre bandes en une seule |
| **Pas de suite d'actions** dans l'atelier | « Puis », « attendre », « répéter N fois » s'écrivent dans « Animer » |
| Un seul nombre mémorisé par compteur, **pas de texte** | Suffisant pour les énigmes relevées ; pas de score composé, pas de mot de passe calculé |
| **Pas de hasard** | Voulu (ADR 0072) : les essais se rejouent à l'identique |

Jugement : le système tient les automates d'énigmes de petite et moyenne taille. Il ne passe pas à l'échelle par **réutilisation** ni par **lisibilité**, bien avant de buter sur le moteur.

## 7. Par rapport à Scratch et à Node-RED

### 7.1 Ce que Scratch apporte, et où nous en sommes

| Scratch | Ici |
|---|---|
| Un script commence par un **événement** (« quand… ») | Oui : « Quand [quoi] [état] » |
| On **empile des actions** de haut en bas | Non : une action par phrase |
| **Si / sinon**, **répéter**, **attendre** s'emboîtent | « Depuis » et « pendant » seulement ; pas de « sinon » ; « répéter » est un bloc de la palette |
| La **forme** du bloc empêche l'erreur (un oui/non n'entre pas dans un trou de nombre) | Équivalent : les listes ne proposent que ce qui convient, les entrées refusées s'estompent |
| **Couleur par famille**, palette toujours visible | Couleur par rôle (émet, calcule, réagit) ; palette en menus |
| Tout se **lit comme un texte** | Un fil à la fois |
| **Cliquer un bloc l'exécute** | Pendant le test seulement (signal tenu, « Lancer ») |
| Variables, messages (« envoyer à tous ») | Un compteur ; pas de message |

**Une différence de fond, à garder.** Un script Scratch est une suite d'instructions qui s'exécute dans le temps et garde sa position. Notre câblage est un **circuit** : à chaque pas, chaque sortie se recalcule à partir des entrées. C'est ce qui rend la salle déterministe, peu coûteuse, sauvegardable à tout instant et explicable (« Pourquoi ? »). Ajouter un interpréteur de scripts à côté doublerait le moteur, l'état à sauver et les sources de pannes.

**Recommandation : prendre de Scratch la façon d'écrire et de lire, pas le moteur.** Une pile de phrases qui se *compile* en blocs et en fils — ce que la phrase fait déjà pour « est inactif », « depuis », « pendant », « à… ». Les suites d'actions dans le temps existent déjà comme données : ce sont les séquences d'« Animer » (attendre, émettre un signal, jouer un son, sous-animation, actions du robot).

### 7.2 Ce que Node-RED apporte, et où nous en sommes

| Node-RED | Ici |
|---|---|
| Palette à gauche, **on glisse** un nœud sur la feuille ou **sur un fil** | Menus ; le bloc se place d'après la sélection, y compris sur un fil |
| Fils de gauche à droite, tirés à la souris | Oui |
| **Double-clic** : les réglages du nœud | Non : inspecteur à droite |
| **État écrit sous le nœud** | Oui, pendant le test (valeur, ⚑ forcé) |
| Bouton **« injecter »** sur un nœud | Oui, pendant le test (clic = signal tenu) |
| **Journal de débogage** | Non |
| **Onglets** par flux, **sous-flux** réutilisables, **nœuds de lien** | Menu « Énigme » (filtre) ; ni sous-flux ni lien |
| **Commentaires**, groupes nommés | Bandes nommées automatiquement ; pas de commentaire |
| Zoom, vue d'ensemble, **recherche** | « Ajuster » à la largeur seulement |
| Copier, coller, importer un flux | Non |
| L'auteur **place** ses nœuds | Non : disposition calculée (choix de l'ADR 0071, à garder : rien à ranger, rien à stocker) |
| Nœud « fonction » (code) | Interdit par les règles du dépôt, et à ne pas ajouter |

## 8. Ce que l'auteur a aujourd'hui pour construire

Pour mémoire, rangé comme le ferait Scratch. Détail des champs : [docs/10](10-mecanismes.md).

| Famille | Ce qui existe |
|---|---|
| **Événements : le joueur agit** | Interrupteur, bouton temporisé, bouton compteur, bouton à crans, sélecteur, levier, manivelle, clavier, terminal, console IA, socle (objet posé) |
| **Événements : le jeu constate** | Plaque, plaque à poids, zone, capteur de face, capteur de lumière, récepteur laser, lecteur photo, ascenseur arrivé, convoyeur chargé, animation terminée ou en cours, début du niveau, objectifs atteints |
| **Conditions** | Toutes, au moins une, une seule, le contraire |
| **Mémoire** | Retenir (et inverser), ordre, N fois, compteur |
| **Temps** | Après N s, pendant N s, toutes les N s, délai d'un pas |
| **Nombres** | Comparer à une constante, calculer (+, −, ×, plus petit, plus grand), valeur, choisir |
| **Réactions directes** | Ouvrir, déverrouiller la sortie, allumer, projeter, filtrer, monter, faire tourner, faire coulisser, orienter un miroir ou une lentille, régler une vitesse |
| **Réactions par une animation** | Déplacer, tourner, agrandir, montrer ou cacher, changer une lumière, une couleur, une émission, une opacité, faire défiler une texture, bouger une pièce articulée, cadrer la caméra, faire agir le robot (aller, tourner, regarder, sauter, saisir, tête, lampe, interagir, réagir), jouer un son, enchaîner des sous-animations |
| **Manque** | Afficher un texte au joueur, donner ou retirer un objet, « le robot tient tel objet », son déclenché sans passer par une animation, message nommé |

## 9. Toutes les actions possibles pour faciliter la construction

Taille : **P** (petite, un jour ou deux), **M** (moyenne), **G** (grande, étude préalable). « Données » : touche au format des salles (migration). Toutes restent en HTML et en canevas 2D, sans dépendance ; aucune n'ajoute de rendu ni de boucle.

### A. La phrase — écrire et lire comme dans Scratch

| # | Action | Gain | Taille | Données |
|---|---|---|---|---|
| A1 | **Seuil dans la phrase** : « Quand [Levier] [vaut · au moins · au plus · entre] [3] » pose le comparateur | Lignes 9 et 12 du § 5 : 5 gestes, sans palette ni inspecteur | P | Non |
| A2 | **« À chaque fois » et « pour de bon »** après « alors » : « inverser » pose une mémoire sur son entrée « inverser », « et le garder » sur « mémoriser » | Ligne 8 : de 4–8 gestes à 4, sans connaître la bascule | P | Non |
| A3 | **Plusieurs conditions** dans une phrase : « + et », « + ou » (jusqu'à quatre) | Ligne 3 en une phrase ; prépare AT-12 | M | Non |
| A4 | **Plusieurs actions** : « + alors aussi » | Une source, trois effets, une phrase | P | Non |
| A5 | **« Sinon »** : l'action quand la condition est fausse | Si / sinon de Scratch | P | Non |
| A6 | **« N fois »** : « Quand [bouton] est déclenché [3] fois » | Lignes 7 et 10 | P | Non |
| A7 | **Vue « Règles »** : chaque énigme relue en phrases entières, à travers portes, durées et seuils (« Quand (A et B) depuis 3 s : ouvrir « Porte » pendant 5 s ») ; cliquer une phrase montre ses fils | Répond au § 4.2 points 1 et 3 ; lisible sur petit écran et au clavier | M | Non |
| A8 | **Modifier une règle depuis sa phrase** (durée, seuil, cible) au lieu de couper et réécrire | Retouches | M | Non (fait depuis : § 16) |
| A9 | **Verbes propres** pour les blocs de temps, de valeur, de comparaison ; entrées des blocs internes repliées par défaut | § 4.2 points 5 et 6 | P | Non |
| A10 | **Recherche dans « Quand » et « alors »**, et **pipette** : choisir la source ou la cible en cliquant dans la vue 3D ou le graphe | § 4.2 point 6 | M | Non |
| A11 | **Unité et plage** dans « à X » (cran 1 à 3, vitesse 0 à 1) | Limite connue d'AT-10 | P | Non |
| A12 | **Dire « tant que » ou « au moment où »** dans l'état (« est actif » / « devient actif ») | § 4.2 point 7 ; choisit le bon bloc à la place de l'auteur | P | Non |
| A13 | **Pile d'actions** : « alors A, attendre 2 s, B, répéter 3 fois », compilée en séquence d'« Animer » posée en coulisses | La logique Scratch complète ; ligne 14 | **G**, étude | Non (fait depuis : § 20) |

### B. Le graphe — dessiner comme dans Node-RED

| # | Action | Gain | Taille | Données |
|---|---|---|---|---|
| B1 | **Le réglage écrit sur le nœud** (« ≥ 3 », « pendant 4 s », « A × B », « 0 … 5 ») à la place du nom de type | § 4.2 point 2 : le gain de clarté le moins cher | P | Non |
| B2 | **Graphe en grand** : un bouton qui réduit la vue 3D à une vignette (ou la masque) ; plus de hauteur pendant le test | § 4.2 point 1, décisif sur petit écran | P | Non |
| B3 | **Zoom** (Ctrl + molette) et « Ajuster » en largeur *et* hauteur | Vue d'ensemble d'une grande salle | P–M | Non |
| B4 | **Glisser** un bloc de la palette vers le graphe ; lâché sur un fil, il s'y insère | Le geste de Node-RED | M | Non |
| B5 | **Palette en colonne**, toujours visible, à la place de l'arborescence dans l'atelier | Découverte des blocs ; coûte de la largeur à 1024 px | M, option | Non |
| B6 | **Couleur et pictogramme par famille** de palette sur le nœud | Repérage, comme Scratch | P | Non |
| B7 | **Même nom** dans la palette et sur le bloc posé | § 4.2 point 8 | P | Non |
| B8 | **Replier une bande** ; ordre des bandes choisi | Grandes salles | P | Préférence locale |
| B9 | **Nommer une énigme** et y mettre une **note** | Dire l'intention | M | **Oui** |
| B10 | **Réglages dans une bulle près du nœud** (double-clic) | Fin des allers-retours vers l'inspecteur | M | Non |
| B11 | **Renommer sur place** (double-clic sur le titre, F2) | — | P | Non |
| B12 | **Supprimer un bloc depuis le graphe**, en recousant le fil qu'il coupait | Symétrique d'« insérer sur le fil » | P | Non |
| B13 | **Sélection multiple, copier, coller, dupliquer** un montage avec ses fils | Trois portes identiques | M | Non |
| B14 | **Surligner l'amont et l'aval** d'un nœud au survol | Suivre un signal | P | Non |
| B15 | **Chercher un nœud** (Ctrl+F) | — | P | Non |
| B16 | **Menu du clic droit** sur un nœud ou un fil : insérer, inverser, couper, forcer | Moins de trajets vers la barre | P–M | Non |
| B17 | **Clavier** : passer d'un nœud à l'autre aux flèches, tirer un fil au clavier | Accessibilité | M | Non |
| B18 | **Menu de palette qui ne couvre pas le fil visé** | § 4.2 point 9 | P | Non |
| B19 | Placer les nœuds à la main | — | **Non recommandé** : positions à stocker et à entretenir, contre l'ADR 0071 | Oui |

### C. Les blocs — monter en complexité

| # | Action | Gain | Taille | Données |
|---|---|---|---|---|
| C1 | **« Combiner » de 2 à 4 entrées**, mode « au moins N » (AT-12) | Lignes 12 et 13 : de 5–6 blocs à 1–2 | M | **Oui** |
| C2 | **Comparer deux nombres** (seconde entrée facultative du comparateur) | « A plus grand que B » en un bloc | P | **Oui** |
| C3 | **Préréglage « Étapes »** : compteur + « l'un de », pour une énigme en phases | Machine à états sans le mot | P | Non |
| C4 | **Montage réutilisable** : enregistrer une sélection comme élément du catalogue, avec ses fils | Réutilisation | **G** | À voir |
| C5 | **Message nommé** (« émettre X » / « quand X ») | Fin des longs fils entre énigmes | M | **Oui** |
| C6 | Minuterie : **temps restant** en sortie nombre, rapport allumé/éteint | Compte à rebours affiché | P–M | **Oui** |
| C7 | Compteur : pas réglable, sortie « plein » | — | P | **Oui** |
| C8 | **Budget affiché** : « 112 objets sur 150, 96 fils sur 150 » | Voir venir le plafond | P | Non |
| C9 | Compter les blocs en coulisses **hors du plafond** des 150 objets | Lève le plafond de la logique | M, à mesurer | **Oui** |
| C10 | Hasard, expressions libres | — | **Non recommandé** (ADR 0072, règles du dépôt) | — |

### D. Essayer et comprendre

| # | Action | Gain | Taille | Données |
|---|---|---|---|---|
| D1 | **« Pourquoi ? » sur un nœud du graphe** (l'explication existe déjà dans le Studio, hors de l'atelier) | « Pourquoi cette porte reste fermée » sans quitter le graphe | P–M | Non |
| D2 | **Vérifications avant le test** : entrée jamais reliée, bloc dont la sortie ne sert à rien, règle en double ; liste cliquable | Erreurs trouvées avant de jouer | P–M | Non |
| D3 | **Journal des déclenchements**, borné (les 200 derniers changements) | Le panneau « debug » de Node-RED | M | Non |
| D4 | **Arrêt sur changement** : pause quand tel nœud change | Mise au point fine | P | Non |
| D5 | **Essayer en édition** : cliquer un capteur montre ce qui s'allumerait, sans lancer le niveau | Retour immédiat, comme cliquer un bloc Scratch | M | Non |
| D6 | **Enregistrer et rejouer** un essai, forçages compris | Limite connue d'AT-7 | M | Non |

### E. Brancher au jeu

| # | Action | Gain | Taille | Données |
|---|---|---|---|---|
| E1 | **« Jouer le son… »** après « alors » (le son existe comme événement d'animation) | Réaction courante | P–M | Non, ou peu |
| E2 | **Afficher un texte au joueur** (lot AT-5) | Histoire, indices | M | **Oui** |
| E3 | **Liste des étapes d'objectifs** dans « État du jeu » | Limite connue d'AT-11 | P | Non |
| E4 | Donner ou retirer un objet, « le robot tient… », point de reprise | À étudier avec une énigme réelle | G | **Oui** |

### F. Apprendre

| # | Action | Gain | Taille | Données |
|---|---|---|---|---|
| F1 | **Recettes** : « porte temporisée », « code à trois chiffres », « à chaque passage », « trois appuis » — posent blocs et fils, il reste à choisir les objets | Les tutoriels de Scratch | M | Non |
| F2 | **Aide du bloc** au survol d'un nœud (la ligne de la palette) | — | P | Non |
| F3 | **Graphe vide** : trois phrases d'exemple à cliquer | Premier pas | P | Non |
| F4 | Dans l'atelier, **dire où s'écrit le reste** : lien vers « Animer » pour un enchaînement | § 4.2 point 4 | P | Non |

## 10. Ordre proposé

| Lot | Contenu | Pourquoi d'abord |
|---|---|---|
| **AT-13** — clarté immédiate | B1, B2, B7, B12, A9, A11, E3, C8 | Petit, sans données ; corrige les trois défauts de lisibilité les plus visibles |
| **AT-14** — la phrase qui couvre le quotidien | A1, A2, A6, A12, puis A3, A4, A5 | Fait passer la phrase de 5 à 10 des 14 cas du § 5 ; sans données |
| **AT-15** — relire et comprendre | A7, D1, D2 | La vue « Règles » est la réponse « Scratch » à la lisibilité ; D1 et D2 évitent des essais |
| **AT-16** — le geste Node-RED | B3, B4, B13, B14, B15 | Confort ; utile surtout aux grandes salles |
| **AT-12** — données (v32) | C1, C2 | Lève les deux cas encore chers ; à faire en une seule migration |
| Études | A13 (pile d'actions), C4 (montages réutilisables), C5 (messages), E1–E4 | Chacune engage le format ou relie deux ateliers |

**Recommandation.** AT-13 puis AT-14 : c'est là que se joue « facile à créer ». AT-15 ensuite. Le glisser-déposer (AT-16) ressemble à Node-RED mais change moins la facilité que la phrase et le réglage écrit sur le nœud.

## 11. Décisions à prendre

1. **Scratch comme façon d'écrire, pas comme moteur** (§ 7.1) : la phrase s'allonge et se compile en blocs. *Recommandé.*
2. **La disposition reste calculée** (B19 écarté). *Recommandé.*
3. **Ordre des lots** du § 10. *Recommandé : AT-13, AT-14, AT-15.*
4. **AT-12** (v32) : avant ou après AT-14 ? *Recommandé : après, la phrase à plusieurs conditions (A3) dira ce qu'il faut.*
5. **Pile d'actions (A13)** : lancer l'étude ? Elle décide si « Automatiser » et « Animer » gardent chacun leur écriture. *Lancée et faite depuis (§ 20) : chacun garde son écriture, la suite d'actions est le pont.*

## 12. Limites de cette critique

- **Aucun auteur n'a essayé l'atelier.** Les avis de clarté et de facilité sont ceux de qui l'a construit ; les comptes de gestes ne disent ni le temps ni les hésitations.
- Mesures sur une seule machine, Chromium en rendu logiciel, une à trois séries ; rien sur un ancien PC.
- La liste du § 5 vient de l'étude [docs/43](43-etude-blocs-et-palette.md), pas d'un cahier d'énigmes du projet.
- Les tailles du § 9 sont des estimations, non des engagements.
- Scratch et Node-RED sont décrits de mémoire, dans leurs grandes lignes.

## 13. Suite donnée : lots AT-13 à AT-15 (2026-12-04)

Le concepteur a répondu « go » aux décisions du § 11 : les recommandations 1 à 4 sont prises ; la question 5 (étude de la pile d'actions, A13) n'a pas reçu de réponse propre et **n'est pas lancée**. Décision écrite : [ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md) (D46). Mode d'emploi : [guide](42-guide-automatiser.md). Essais et mesures : [STATUS](STATUS.md). Le format des salles n'a pas changé (schéma v31).

### 13.1 Action par action

| # | Action | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|---|
| B1 | Réglage écrit sur le nœud | **Fait** | « ≥ 3 », « pendant 4 s », « 3 fois », « A × B », « toutes », « 0 … 5 » sous le nom du nœud, pour vingt types de mécanisme |
| B2 | Graphe en grand | **Fait** | Vue 3D en vignette, hauteur gardée pendant le test, choix mémorisé |
| B7 | Même nom dans la palette et sur le bloc | **Fait** | « Toutes (ET) », « Au moins une (OU) », « Une seule », « Inverser (NON) », « Attente » |
| B12 | Supprimer un bloc depuis le graphe | **Fait** | Fil recousu quand le bloc n'avait qu'une entrée reliée et que sa source convient ; sinon retiré avec ses fils |
| A9 | Verbes propres ; entrées internes repliées | **À moitié** | Verbes : « Régler « X » (vitesse) », « Activer « X » (entrée) », entrée « mémoriser ». Les entrées des blocs internes ne sont **pas** repliées |
| A11 | Unité et plage dans « à X » | **Fait** | « en m/s, de −3 à 3 », « un cran, de 1 à 4 », « de 0 à 1 » ; « un nombre » quand le moteur n'a pas de plage |
| E3 | Liste des étapes d'objectifs | **Fait** | Proposée dans le réglage « étape » du bloc « État du jeu » (saisie libre conservée) |
| C8 | Budget affiché | **Fait** | « salle 31/150 objets, 9/150 fils », couleur d'alerte à 90 % |
| A1 | Seuil dans la phrase | **Fait** | « vaut », « vaut au moins », « vaut au plus », « est entre » ; le comparateur identique est repris |
| A2 | « À chaque fois », « pour de bon » | **Fait** | « et le garder », « en l'inversant à chaque fois », depuis « + … » |
| A6 | « N fois » | **Fait** | De 2 à 16 ; la remise à zéro est un fil à tirer sur le bloc posé |
| A12 | « Tant que » ou « au moment où » | **Autrement** | Rendu par le choix « tant que c'est vrai / pendant… / et le garder / en l'inversant » après l'action, pas par un état « devient actif » |
| A3 | Plusieurs conditions | **Fait** | Jusqu'à quatre, un seul mot (« et » ou « ou ») par phrase |
| A4 | Plusieurs actions | **Fait** | Jusqu'à quatre |
| A5 | « Sinon » | **Fait** | Une action |
| A7 | Vue « Règles » | **Fait** | Phrases entières par énigme, à travers portes, durées, seuils, mémoires ; clic = fil sélectionné ; phrases vraies marquées pendant le test. Lecture seule |
| D1 | « Pourquoi ? » sur un nœud | **Fait** | Pendant le test, panneau à côté du graphe ; mis à jour au clic, pas en continu |
| D2 | Vérifications | **En partie** | Entrée jamais reliée, ordre impossible, minuterie sans source, bloc dont le résultat ne sert à rien. La règle en double est refusée à l'écriture, pas listée. Aucune vérification des objets hors blocs logiques |

Non commencés : A8, A10, A13, B3 à B6, B8 à B11, B13 à B18, C1 à C7, C9, D3 à D6, E1, E2, E4, F1 à F4.

### 13.2 Les quatorze cas du § 5, recomptés

Même règle de compte qu'au § 5. « + … » compte pour un geste (un choix dans une liste).

| # | L'auteur veut | Avant | Après | Par où, après |
|---|---|---|---|---|
| 1 | Le bouton ouvre la porte | 3 | 3 | Phrase |
| 2 | … quand il n'est pas actif | 4 | 4 | Phrase |
| 3 | A et B ouvrent la porte | 6, deux phrases | **5**, une phrase | « + … et une condition » |
| 4 | Ouvrir pendant 5 s | 5 | 5 | « + … pendant… » |
| 5 | Rester 3 s sur la plaque | 5 | 5 | État « est actif depuis… » |
| 6 | Clignoter toutes les 2 s | 4 | 4 | Palette (inchangé) |
| 7 | Trois appuis | 4, palette | **4**, phrase | État « a été déclenché… » (3 par défaut) |
| 8 | À chaque passage, inverser le voyant | 4 à 8 | **4** | « + … en l'inversant à chaque fois » |
| 9 | Le levier au cran 3 ouvre la porte | 6, palette et inspecteur | **5** | État « vaut », valeur |
| 10 | Compter jusqu'à 3, avec remise à zéro | 9 environ | **5** si le total n'a pas à être lu ; sinon 9 | Cas 7, puis un fil sur « remettre à zéro » du bloc posé. Un total affiché ou comparé ailleurs reste un bloc « Compter » (palette, inchangé) |
| 11 | Au début du niveau, lancer la cinématique | 5 | 5 | Palette puis phrase (inchangé) |
| 12 | Code à trois molettes | 15 environ, 5 blocs à connaître | **13**, une phrase | Trois fois (source, « vaut », valeur), deux « + … et », action, Relier |
| 13 | Au moins 2 parmi 3 | 20 et plus | 20 et plus | AT-12 : voir le § 14 |
| 14 | Faire A, attendre 2 s, faire B | — | — | Dans « Animer » |

**La phrase sert neuf cas sur quatorze** (1 à 5, 7, 8, 9, 12), contre cinq, et la moitié d'un dixième. Le § 10 annonçait dix : le cas 10 (compter avec remise à zéro) demande encore un fil tiré à la main, et la palette dès que le total doit être lu. Le gain en gestes est modeste (cas 3, 9, 12) ; le gain réel est qu'aucun de ces neuf cas ne demande plus de connaître un bloc, de le chercher dans la palette ni d'ouvrir l'inspecteur. Cela reste un compte de gestes fait par qui a construit l'outil, pas une mesure sur un auteur.

### 13.3 Ce que ces lots coûtent

- **En jeu : rien de nouveau.** Aucun type de bloc, aucun évaluateur ; une règle coûte ses blocs ([ADR 0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md)).
- **Dans le plafond de la salle** : une phrase « Quand A est actif et B est actif depuis 3 s : ouvrir pendant 5 s, sinon allumer » pose quatre blocs (une porte, deux minuteries, un inverseur) et sept fils. Le budget affiché (C8) le rend visible ; le plafond lui-même n'a pas bougé (C9 non fait).
- **Dans le Studio** : le module de l'atelier passe de 55,7 à 80,5 ko (20,0 à 28,3 ko gzip), chargé à l'ouverture de l'atelier seulement. Le dessin du graphe reste à la demande ; mesures dans STATUS.
- **En hauteur d'écran** : chaque ligne de phrase prend sur le graphe. À 1024 × 600, la phrase la plus longue (quatre conditions, deux actions, un « sinon ») laisse 69 px au graphe, hors « Graphe en grand ».

### 13.4 Ce qui reste, dans l'ordre du § 10

1. **AT-12** (schéma v32) : « Combiner » à quatre entrées et « au moins N », comparer deux nombres. **Fait depuis : § 14.**
2. **AT-16** : zoom, glisser un bloc, sélection multiple, amont/aval, recherche.
3. **A8** (modifier une règle depuis sa phrase) : c'est la limite la plus visible de la vue « Règles ». Elle demande de reconnaître dans le câblage ce qu'une phrase aurait posé — faisable pour une durée ou un seuil, à étudier pour le reste.
4. **Études** : A13 (pile d'actions), C4, C5, E1 à E4. Aucune n'est lancée.
5. **Un essai par un auteur**, sur une vraie énigme : aucune des conclusions de ce document n'en a.

## 14. Ce qui a été fait ensuite : AT-12 (2026-12-04)

Lancé par le concepteur (« continuer les améliorations et capacités des nœuds »). Le format des salles passe en **v32**, sans changement de contenu pour une salle existante. Décision : [ADR 0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md) (D47). Détail des données : [docs/43 § 11](43-etude-blocs-et-palette.md). Essais et mesures : [STATUS](STATUS.md).

| # | Action | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|---|
| C1 | « Combiner » de 2 à 4 entrées, « au moins N » | **Fait** | Entrées `c` et `d`, comptées une fois reliées ; `or.atLeast` de 1 à 4 ; « une seule » sur trois ou quatre entrées. Variante « Au moins 2 » dans la palette ; « Au moins 2 », « Au moins 3 » dans la liste de la barre |
| C2 | Comparer deux nombres | **Fait** | Entrée `with` du comparateur, pour « égal », « au moins », « au plus ». Pas pour « entre » ni « l'un de » |
| A3 | Plusieurs conditions | **Complété** | Une seule porte par phrase ; « ou — N au moins » à partir de trois conditions ; « vaut (au moins, au plus) autant que… » un autre nombre |
| A9 | Entrées internes repliées | **Fait** | Entrées libres au-delà de `b` d'une porte, entrée « comparé à », entrées d'un bloc « Ordre » que ses pas ne nomment pas. Un fil lâché sur le nœud prend la suivante |
| D2 | Vérifications | **Complété** | « X demande N entrées actives et n'en a que M de reliées » |

**Les cas 12 et 13 du § 5, recomptés** (même règle de compte) :

| # | L'auteur veut | Avant AT-12 | Après | Par où |
|---|---|---|---|---|
| 12 | Code à trois molettes | 13 gestes, 5 blocs posés | 13 gestes, **4 blocs** | Même phrase ; une porte à trois entrées au lieu de deux portes en chaîne |
| 13 | Au moins 2 parmi 3 | 20 et plus, 6 blocs | **8 gestes, 1 bloc** | Trois sources, deux « + … ou une condition », « ou — 2 au moins », l'action, Relier |

**La phrase sert dix cas sur quatorze** (1 à 5, 7, 8, 9, 12, 13). Restent hors d'elle : le clignotement (6) et le début du niveau (11), qui passent par la palette ; le compte lu comme un nombre (10) ; la pile d'actions (14), qui s'écrit dans « Animer ». Comme au § 13, c'est un compte de gestes fait par qui a construit l'outil.

**Coût.** En jeu : une porte de plus de deux entrées lit au plus quatre valeurs par pas au lieu de deux ; une phrase à quatre conditions pose **une** porte au lieu de trois, donc deux objets et deux fils de moins dans le plafond de la salle. Dans le Studio : voir STATUS.

**Reste**, dans l'ordre : AT-16 (gestes du graphe ; fait depuis, § 15), A8 (modifier une règle depuis sa phrase), les études (A13, C4, C5, E1 à E4), et un essai par un auteur.

## 15. Ce qui a été fait ensuite : AT-16, les gestes du graphe (2026-12-04)

Même demande que le § 14. Rien n'est écrit dans la salle : le zoom est une préférence locale, le chemin d'un signal et la recherche sont calculés sur le graphe affiché. Mode d'emploi : [guide](42-guide-automatiser.md). Essais et mesures : [STATUS](STATUS.md).

| # | Action | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|---|
| B3 | Zoom | **Fait, sauf un point** | Ctrl + molette autour du pointeur, boutons − / + et pourcentage dans la ligne d'état, touches + − 0 ; de 40 % à 160 % ; mémorisé. « Ajuster » reste en largeur : **pas d'ajustement en hauteur** |
| B4 | Glisser un bloc de la palette | **Fait** | Sur un fil : inséré ; sur un nœud qui émet : branché à sa sortie ; ailleurs : « Non reliés ». La cible s'allume et la barre d'état dit le résultat avant le lâcher ; Échap abandonne. Souris et stylet seulement |
| B14 | Amont et aval au survol | **Fait** | Après un quart de seconde sur un nœud : son amont, son aval et leurs fils ressortent, le reste s'estompe. Pas au doigt (aucun survol) |
| B15 | Chercher un nœud | **Fait** | Champ dans la ligne d'état, Ctrl+F ; par nom, réglage ou type, sans accents ni majuscules ; Entrée et Maj+Entrée parcourent les nœuds trouvés. Porte sur l'énigme affichée |
| B13 | Sélection multiple, copier, dupliquer | **Non fait** | — |

**Où sont les commandes.** La barre n'a plus de place à 1024 px (§ 4.2, point 1). Un premier essai les posait en surimpression sur le coin du graphe : dès que l'on défilait, le bandeau couvrait le titre d'un nœud de la troisième colonne, là où s'écrit sa valeur pendant le test. Elles sont dans la **ligne d'état** ; en échange, dans un panneau de moins de 1 000 px, le compteur ne garde que le budget de la salle (« 29/150 objets, 16/150 fils »). Hauteurs de la barre et du graphe inchangées.

**Coût.** Aucune boucle : le graphe se redessine une fois quand le zoom, le nœud survolé ou la recherche change. Le survol ne calcule rien tant que le pointeur ne s'arrête pas sur un nœud.

Non commencés après ce lot : A8, A10, A13, B5, B6, B8 à B11, B13, B16 à B18, C3 à C7, C9, D3 à D6, E1, E2, E4, F1 à F4.

## 16. Ce qui a été fait ensuite : AT-17, retoucher une règle depuis sa phrase (2026-12-04)

Demande : « continuer », après le compte rendu des lots AT-12 et AT-16 qui plaçait A8 en tête de ce qui restait. Décision écrite : [ADR 0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md). Mode d'emploi : [guide](42-guide-automatiser.md#modifier-une-règle-depuis-sa-phrase). Essais et mesures : [STATUS](STATUS.md).

Le § 12 notait qu'A8 « demande de reconnaître dans le câblage ce qu'une phrase aurait posé ». Ce n'est pas la voie prise : la relecture sait déjà **de quel bloc** vient chaque nombre qu'elle dit. La phrase est maintenant rendue en pièces, et une retouche est une retouche de ce bloc. Rien n'est stocké, rien n'est « reconnu ».

| Retouche | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|
| Durée (« depuis », « pendant », « toutes les ») | **Fait** | Case à la place du nombre, de 0,1 à 120 s |
| Seuil | **Fait** | La comparaison (vaut, au moins, au plus) et sa valeur ; les deux valeurs d'« entre ». La tolérance et « l'un de » restent dans l'inspecteur |
| « N fois », « au moins N de… », « à X (sinon Y) » | **Fait** | — |
| Cible | **Fait, bornée** | Vers une entrée **libre** d'un objet ou d'une animation ; jamais « à la place » d'une autre règle, jamais vers un bloc logique |
| Supprimer la règle | **Fait** (non demandé par A8, découle du même besoin) | Le fil et les blocs en coulisses qui ne servaient qu'à lui, en remontant ; « Couper le fil » ne retirait que le fil |
| Source, « est inactif », « et » / « ou », une condition de plus ou de moins, « et le garder » | **Non fait** | Chacune ajoute ou retire des blocs : c'est récrire la règle |

**Le point délicat : un réglage partagé.** « Quand le levier vaut au moins 2 : allumer la lampe » et « …: allumer le spot », écrites l'une après l'autre, partagent un comparateur (la même question posée au même nombre reprend le même bloc, ADR 0073). C'est exactement le câblage d'**une** règle à deux actions : rien ne les distingue. La retouche change donc le bloc, et les deux phrases ; l'atelier le dit avant (case soulignée, note dans le formulaire) et après (barre d'état). Une copie du bloc « pour cette règle seulement » n'est pas proposée.

**Ce que cela change pour une retouche.** Passer « ouvrir pendant 4 s » à 6 s : par l'inspecteur, quatre gestes, à condition de savoir **quel bloc** porte la durée et de le trouver dans le graphe ; en coupant et en récrivant, six gestes et un bloc orphelin en reste. Depuis la phrase : quatre gestes aussi (« Règles », le crayon, la valeur, Entrée), trois si la vue est ouverte — le gain n'est pas dans le nombre de gestes, il est de ne pas avoir à chercher le bloc, et de lire le résultat dans la phrase elle-même. Compte fait par qui a construit l'outil, pas une mesure sur un auteur.

Non commencés après ce lot : A10, A13, B5, B6, B8 à B11, B13, B16 à B18, C3 à C7, C9, D3 à D6, E1, E2, E4, F1 à F4.

## 17. Ce qui a été fait ensuite : AT-18, plusieurs nœuds à la fois (B13)

Même demande (« continuer ») : B13 venait après A8 dans ce qui restait. Mode d'emploi : [guide](42-guide-automatiser.md#sélectionner-plusieurs-nœuds-dupliquer-un-montage). Essais et mesures : [STATUS](STATUS.md). Pas d'ADR : aucun format, aucune interface du moteur ne change ; une duplication est un changement ordinaire de la salle, une étape d'historique.

| Geste | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|
| Sélection multiple | **Fait** | Maj+clic (ou Ctrl+clic) ajoute ou retire un nœud ; Maj+glisser sur le fond encadre. C'est la sélection de l'éditeur : la vue 3D et l'arborescence la partagent. Au clavier et « tout sélectionner » : faits depuis (§ 18) |
| Dupliquer | **Fait** | Bouton « Dupliquer » et Ctrl+D : les nœuds, les pièces attachées, les fils entre eux ; les fils venus d'ailleurs sont gardés, les fils sortants non |
| Copier, coller | **Fait, dans la salle ouverte** | Ctrl+C puis Ctrl+V sur le graphe : le presse-papiers de « Construire », collé avec les fils. Pas de collage d'une salle à l'autre |
| Retirer plusieurs blocs | **Fait** (non demandé par B13, même sélection) | Suppr ou « Retirer N blocs » : chaque bloc logique comme s'il était seul ; les objets de la salle restent |
| Dupliquer un contrôleur d'animation | **Refusé, avec la raison** | Une animation n'a qu'un contrôleur ; l'animation se duplique dans « Animer » |

**Quels fils suivent la copie.** Trois réponses étaient possibles pour un fil qui traverse le bord de la sélection. Celle retenue vient de ce qu'une entrée ne reçoit qu'un fil, et une sortie autant qu'on veut :

- un fil **entrant** (d'un nœud laissé de côté vers un nœud copié) est **gardé** : la copie lit la même source. Copier « minuterie + porte » sans la plaque donne une seconde porte sur la même plaque, qui marche tout de suite ;
- un fil **sortant** (d'un nœud copié vers un nœud laissé de côté) n'est **pas copié** : l'entrée visée a déjà son fil, celui du modèle. Le copier serait un second fil sur la même entrée, que le format refuse ; le déplacer casserait le modèle.

L'autre choix — ne copier aucun fil qui traverse le bord — laissait des copies inertes, à recâbler à la main : le cas d'usage (« trois portes identiques ») y perdait l'essentiel. La barre d'état fait le compte des trois sortes de fils après chaque duplication, pour que rien ne soit copié ou laissé en silence.

**Le nom des copies.** « (copie) », « (copie 2) », sur tous les nœuds copiés, blocs en coulisses compris. Un premier essai laissait leur nom aux blocs en coulisses ; la vue « Règles » lisait alors « Quand « Total des appuis » vaut 3 » pour le modèle **et** pour la copie, deux compteurs différents sous un seul nom. Le nom qu'une règle a donné à son bloc suit toujours son réglage quand on retouche la règle (AT-17), « (copie) » compris.

**Défaut trouvé en ajoutant le bouton, et corrigé : la barre changeait de hauteur.** Un bouton de plus faisait passer la barre sur trois lignes à 1280 px de large. En cherchant, un défaut plus ancien est apparu, **mesuré sur le commit précédent** : sélectionner un bloc « Combiner » ajoutait sa liste à la barre, qui gagnait une ligne **et décalait le graphe de 32 px sous le pointeur** à 1366, 1280 et 1024 px de large (pas à 1440 ni à 1920). La liste est dans la barre depuis les lots AT-9 à AT-11 ; chaque bouton ajouté depuis a rapproché le seuil. C'est la famille du défaut trouvé par la CI au lot AT-13 (§ 13), en édition cette fois. Trois corrections, dans la feuille de style : la liste d'un « Combiner » prend **la place** des familles de la palette (repliées dans « + Bloc » tant qu'une porte est sélectionnée), et celle du menu « Énigme » dans un panneau de moins de 820 px ; la phrase a **sa propre ligne à toute largeur** (au-delà de 1 320 px de panneau la barre se repliait d'elle-même selon ce qu'elle contenait : une fois les familles repliées, elle passait de deux lignes à une à 1920 px) ; « Couper le fil » perd ses mots plus tôt (1 100 px de panneau au lieu de 820). Mesuré après : barre de 71 px de 1024 à 2560 px de large, rien de sélectionné, un objet, un bloc, une porte, plusieurs nœuds. Un parcours navigateur le vérifie à 1024 et à 1440 px.

**Un rafraîchissement, pas un par nœud.** La sélection de l'éditeur s'ajoutait nœud par nœud, et l'éditeur rafraîchissait l'inspecteur, la poignée et le contour 3D à chaque fois : un Maj+clic coûte 8 à 12 ms ici, un cadre de onze nœuds en aurait coûté onze fois autant. L'éditeur reçoit `selectGroup` (plusieurs objets, un rafraîchissement) : le cadre de onze nœuds se mesure à 9 ms.

**Ce que cela change.** Une seconde porte temporisée, câblée comme la première (plaque → « pendant 4 s » → porte). Par la phrase : poser une plaque et une porte dans « Construire », puis choisir la source, l'action, « pendant », la durée, et « Relier » — cinq gestes dans l'atelier, après la pose. En dupliquant : un clic, deux Maj+clic, Ctrl+D — quatre gestes, **objets posés compris**, sans rien régler de nouveau ; il reste à mettre les copies à leur place. L'écart grandit avec le montage : un cadre puis Ctrl+D, deux gestes quel que soit le nombre de nœuds. Compte fait par qui a construit l'outil, pas une mesure sur un auteur.

Non commencés après ce lot : A10, A13, B5, B6, B8 à B11, B16 à B18, C3 à C7, C9, D3 à D6, E1, E2, E4, F1 à F4.

## 18. Ce qui a été fait ensuite : AT-19, le graphe sans souris, ses menus, ses repères

Demande : « on va chercher à finaliser les évolutions de la partie automatiser et animer ». Lue comme : finir ce qui reste de petit et de sans données dans la liste du § 9, en commençant par ce qui manquait le plus à l'atelier — il ne se pilotait qu'à la souris. Mode d'emploi : [guide](42-guide-automatiser.md#le-graphe-au-clavier-le-clic-droit-renommer-sur-place). Essais et mesures : [STATUS](STATUS.md). Pas d'ADR : aucun format, aucune interface du moteur ne change.

| Action | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|
| B17 — clavier | **Fait** | Flèches de nœud en nœud (le signal à gauche et à droite, le dessin sinon), Maj + flèche et Ctrl+A pour la sélection, Entrée pour parcourir les fils d'un nœud, L pour tirer un fil vers une entrée choisie aux flèches. Pendant le test : flèches, puis Espace pour forcer. On ne retire pas un nœud d'une sélection au clavier |
| B16 — clic droit | **Fait** | Menu d'un nœud, d'un fil, du fond, et du nœud pendant le test ; aussi par la touche Menu et Maj+F10. Chaque ligne porte sa touche ; une ligne indisponible dit pourquoi. Pas au doigt (pas d'appui long) |
| B11 — renommer sur place | **Fait** | F2, double-clic, ou le menu : un champ sur le nom du nœud |
| B6 — repère de famille | **Fait** | Une forme et une couleur par famille, sur le bouton de la palette et devant le nom des blocs. Les objets de la salle gardent la couleur de leur rôle, sans repère |
| F2 — aide du bloc | **Fait** | La bulle du nœud survolé, et la barre d'état quand on y arrive au clavier : la ligne de la palette pour un bloc, « émet / reçoit » pour un objet |
| B18 — le menu ne couvre plus le fil visé | **Fait** | Le menu de la palette passe du côté du panneau qui laisse en vue le fil ou le nœud sélectionné |

**Un défaut ancien, trouvé en écrivant le clavier.** L'éditeur écoute le clavier pour toute la page tant qu'il est sur un canevas : les flèches et Page préc./suiv. **déplaçaient l'objet sélectionné dans la salle** d'un pas de grille (5 cm par défaut), R le tournait, K le liait à un autre, quand le clavier était sur le graphe et sans que le graphe ne montre rien (lu dans le code de l'éditeur ; l'effet n'a pas été mesuré avant correction). Les flèches parcourent maintenant le graphe ; R, K et les deux touches de page y sont sans effet, et la barre d'état le dit. Le parcours navigateur compare l'objet avant et après.

**Suivre le signal, ou le dessin ?** Les deux. À droite d'un capteur, l'auteur attend ce qu'il commande, pas le nœud qui se trouve en face par hasard : la flèche suit le fil quand il y en a un dans ce sens. Sans fil (un nœud non relié, la fin d'une chaîne), elle va au nœud le plus proche de ce côté du dessin, sinon rien ne serait atteignable. Le test unitaire vérifie que tous les nœuds d'un graphe s'atteignent depuis le premier avec les quatre touches.

**Le fil au clavier ne propose que ce que la salle accepte.** Les entrées d'un autre type, celles qui fermeraient une boucle sans mémoire, le nœud lui-même : écartés avant d'être proposés, par la même règle que le fil tiré à la souris. L'entrée suivante d'une porte « Combiner », qui n'est pas dessinée, est proposée aussi.

**Défaut trouvé à l'essai, corrigé : les repères faisaient repasser la barre sur deux lignes.** Cinq repères de 15 px ont suffi à rouvrir le défaut corrigé au lot précédent, à 1280 px de large, puis à 1312 et 1324 px une fois la première correction faite. La palette se resserre maintenant sous 1050 px de panneau et se replie dans « + Bloc » sous 960 px (820 avant). Balayage de 1024 à 1560 px de fenêtre, tous les 6 px, dans trois états (rien de sélectionné, une porte, un fil) : 71 px partout. Le lot précédent n'avait vérifié que six largeurs ; celles d'entre elles n'avaient pas été mesurées.

**Ce que cela change.** Relier une plaque à une porte sans souris : flèches jusqu'à la plaque, L, flèches jusqu'à l'entrée, Entrée. Inverser un fil : clic droit, « Inverser » — deux gestes, contre quatre (sélectionner le fil, ouvrir « Conditions », choisir « Inverser », viser la bonne ligne). Comptes de gestes, non chronométrés ; aucun auteur ne l'a essayé.

Non commencés après ce lot : A10, A13, B5, B8 à B10, C3 à C7, C9, D3 à D6, E1, E2, E4, F1, F3, F4.

## 19. Ce qui a été fait ensuite : AT-20, le pont avec « Animer » (F4, reste d'AT-4)

Troisième et dernier lot de la finalisation annoncée au § 18. Les deux ateliers se partagent un sujet — une animation et ce qui la déclenche — mais on ne passait de l'un à l'autre que par la barre du haut, en retrouvant soi-même l'animation ou le bloc de l'autre côté. Mode d'emploi : [guide](42-guide-automatiser.md#passer-à--animer--et-en-revenir). Essais et mesures : [STATUS](STATUS.md). Pas d'ADR : aucun format, aucune interface du moteur ne change, et rien n'est retiré.

| Action | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|
| F4 — dire où s'écrit le reste | **Fait** | Sous les blocs de « Temps » (et sous « + Bloc ») : « Un enchaînement — faire, attendre, faire — s'écrit dans « Animer » », avec le bouton qui y mène ; il ouvre l'animation du contrôleur sélectionné, s'il y en a un |
| D'un nœud à son animation | **Fait** | Menu du contrôleur ou du bloc de lecture (clic droit, touche Menu) : « Ouvrir « … » dans « Animer » ». En édition seulement |
| D'une animation à son câblage (reste d'AT-4) | **Fait, sans rien retirer** | L'onglet « Logique » ouvre sur les règles de l'animation en phrases — celles qui la commandent, puis celles qui la lisent, même à travers des portes — et sur « Voir dans « Automatiser » ». Une phrase cliquée y mène, sur le bloc que la règle commande. Les cartes d'édition restent dessous |
| Les mêmes mots des deux côtés | **Fait** | Un contrôleur sans fil sur « Démarrer » est signalé dans « À vérifier » avec la phrase du diagnostic d'« Animer ». Pendant l'essai, l'état d'un contrôleur se lit comme dans ce diagnostic (« attend « Bouton vert » (actionnez-le, ou forcez ce signal) » au lieu de « attend : signal go ») |

**Pourquoi l'onglet « Logique » garde son édition.** L'étude (docs/41 § 5.1) prévoyait qu'il devienne un résumé, « à décider après essai ». Aucun auteur n'a encore essayé les deux ateliers : retirer une façon de faire qui marche, sur une hypothèse, aurait été une régression sans preuve. Le résumé est ajouté au-dessus ; si l'essai montre que les cartes font doublon, les retirer est un lot d'une heure, sans donnée à migrer.

**Pas pendant l'essai.** Ouvrir un atelier ramène à l'édition (c'est le cas depuis AT-3) : proposé pendant que le niveau joue, le lien aurait arrêté la partie qu'on est en train d'observer. Le menu du nœud ne le propose donc qu'en édition ; pendant l'essai, c'est l'état du contrôleur qui est dit avec les mots d'« Animer ».

**Ce que cela change.** Trouver pourquoi une séquence ne part pas : depuis le diagnostic d'« Animer », « Relier « Démarrer » » puis « Voir dans « Automatiser » » — le graphe s'ouvre sur son contrôleur. Avant : changer d'atelier, puis chercher le bloc par son nom. Comptes de gestes, non chronométrés ; aucun auteur ne l'a essayé.

Non commencés après ce lot : A10, A13, B5, B8 à B10, C3 à C7, C9, D3 à D6, E1, E2, E4, F1, F3.

## 20. Ce qui a été fait ensuite : AT-21, la suite d'actions (A13)

Demande : « implémenter A13 ». C'était l'étude laissée ouverte au § 11, point 5, et le seul des quatorze cas du § 5 que l'atelier renvoyait ailleurs (ligne 14 : « Faire A, attendre 2 s, faire B »). Décision écrite : [ADR 0077](adr/0077-une-suite-d-actions-est-une-sequence.md). Mode d'emploi : [guide](42-guide-automatiser.md#enchaîner-des-actions--une-suite-dactions). Essais et mesures : [STATUS](STATUS.md). Le format des salles n'a pas changé (schéma v32) ; le moteur de jeu n'est pas touché.

**Réponse à la question du § 11.** Les deux ateliers gardent chacun leur écriture. « Animer » écrit ce qui bouge (poses, courbes, caméras) ; « Automatiser » écrit les conditions et, depuis ce lot, les enchaînements d'actions sur des objets. La suite d'actions n'est ni un troisième langage ni un second moteur : c'est une **séquence d'« Animer »** que la phrase écrit et que l'atelier sait relire en étapes. Le principe du § 7.1 — Scratch comme façon d'écrire, pas comme moteur — vaut maintenant pour le temps.

| Ce que demandait A13 | État | Ce qui est fait, ce qui ne l'est pas |
|---|---|---|
| « alors A, attendre 2 s, B » | **Fait** | « alors **une suite d'actions…** » ouvre un panneau d'étapes à côté du graphe : actions sur les objets (allumer, éteindre, ouvrir, fermer…), impulsions vers les mémoires et les compteurs, attentes (une durée, un signal, la fin d'une animation), lancer ou arrêter une animation, jouer un son. « Relier » écrit tout en une étape d'annulation |
| « répéter 3 fois » | **Fait, pour la suite entière** | « Répéter » : une fois, 2 à 99 fois, sans fin. C'est la boucle de la séquence : rien n'est déroulé. Répéter une partie seulement : non |
| « compilée en séquence d'« Animer » posée en coulisses » | **Fait** | Une piste de signal par entrée commandée, une piste d'événements, un bloc de lecture par piste, le contrôleur que la règle démarre |
| Relire | **Fait** | « Règles » redit la suite dans la phrase qui la lance (« Lancer la suite « Sas » — allumer…, attendre 1 s, ouvrir… ») et nomme chaque entrée qu'elle commande (« Quand la suite « Sas » le demande : Ouvrir « Porte du sas » ») |
| Modifier | **Fait** | « Modifier la suite… » (crayon de la phrase, menu du contrôleur) rouvre les étapes ; « Enregistrer la suite » réécrit la séquence et ses blocs, la règle qui la lance n'est pas touchée |
| Supprimer | **Fait** | « Supprimer la règle » emporte la suite et ses blocs quand rien d'autre ne la lance ni ne la lit |
| Régler un nombre dans une étape, brancher au milieu d'une suite | **Non fait** | Une étape commande un oui/non. Limites à l'ADR 0077 |

**Comment la suite est reconnue.** Rien n'est stocké : `readStack` relit les étapes depuis la séquence, les recompile et compare. Une séquence retouchée à la main dans « Animer » — une clé déplacée, une piste de mouvement — redevient une séquence ordinaire, qui se règle là-bas. C'est la contrepartie du choix : pas de migration, pas de second modèle à garder d'accord avec le premier ; en échange, une suite ne se retouche que d'un côté à la fois.

**Le cas 14 du § 5, recompté.** Avant : hors de l'atelier (créer la séquence dans « Animer », deux pistes de signal, deux blocs de lecture, deux fils, puis la règle — une quinzaine de gestes dans deux ateliers, à condition de connaître le bloc de lecture d'un canal). Après : **8 gestes dans la phrase** — la source, « une suite d'actions… », l'action A, « + Étape », « Attendre… » (2 s par défaut), « + Étape », l'action B, « Relier ». Compte de gestes sur l'interface, non chronométré ; aucun auteur ne l'a essayé. **La phrase sert maintenant les quatorze cas**, le cas 10 gardant sa réserve (§ 13.2).

**Ce que cela coûte dans une salle.** Une animation, un contrôleur, et un bloc de lecture et un fil par entrée commandée — une porte « OU » de plus quand l'entrée était déjà commandée. La scène de référence (`?scene=suites`) : deux suites, 6 blocs et 6 fils en coulisses. C'est le coût qu'aurait la même séquence écrite à la main dans « Animer ».

**F4, revu.** La ligne sous les blocs de « Temps » disait qu'un enchaînement s'écrit dans « Animer ». Elle dit maintenant : dans la phrase, « alors une suite d'actions… » ; un mouvement s'écrit dans « Animer ».

Non commencés après ce lot : A10, B5, B8 à B10, C3 à C7, C9, D3 à D6, E1, E2, E4, F1, F3.
