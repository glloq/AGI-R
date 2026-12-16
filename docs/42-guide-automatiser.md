# 42. Guide de l'auteur : réactions et câblage dans l'atelier « Automatiser »

Date : 2026-12-04. Pour qui : la personne qui construit une salle dans le Studio. Référence technique : [ADR 0078](adr/0078-les-reactions-sont-stockees-et-jouees.md) (réactions), [ADR 0071](adr/0071-atelier-automatiser.md), [ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md), [ADR 0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md), [ADR 0077](adr/0077-une-suite-d-actions-est-une-sequence.md), [docs/41 § 5](41-etude-ateliers-du-studio.md), [docs/10 Mécanismes](10-mecanismes.md), [docs/35 Signaux en crans et nombres](35-signaux-crans-et-nombres.md).

L'atelier montre **ce qui déclenche quoi** dans la salle, en un seul dessin, et permet de le changer. Il n'ajoute rien à la salle que vous ne pouviez déjà écrire dans l'inspecteur : ce sont les mêmes liaisons, vues d'ensemble.

## Retrouver un mécanisme dans Mixte

1. Dans Complexe, ouvrez **Automatiser → Mixte**, puis choisissez **Accueil** dans « Pièce du plan ». La liste se réduit aux lignes qui citent des objets de cette pièce. Un message peut encore être reçu ailleurs. Effacez le filtre de pièce pour suivre ce signal à travers le niveau.
2. Choisissez **Réactions** pour chercher un événement ou **Circuits** pour un lien continu. Cliquez sur une ligne pour ouvrir son éditeur. Utilisez **Focus** pour gagner de la largeur puis cliquez de nouveau pour retrouver les colonnes.
3. Avec **+ Feuille**, nommez un ensemble et cochez des réactions ou des liens à retrouver ensemble. **Fermer** revient au niveau. **Modifier** permet de revoir le classement. Supprimer la feuille conserve les mécanismes. Le fichier auteur sauvegarde les feuilles. Le jeu exporté les omet.

Dans **Mixte**, choisissez un objet de la scène et utilisez **Le commandent**, **Il déclenche** ou **Le lisent**. La recherche reconnaît aussi le nom d’un objet visé par une action. **Effacer** conserve la feuille en cours. Les boutons de création ouvrent une réaction préremplie selon les possibilités du mécanisme. Ctrl+Z annule sa création.

Pendant un test, ouvrez **Bilan** puis actualisez pour lire le nouvel état du monde. Cette lecture reste ponctuelle. Elle ne permet pas de reconstituer les événements entre deux lectures.

## Logique du niveau : tout ce qui programme le niveau, en une liste

Dans « Automatiser », la colonne de gauche s'ouvre sur l'onglet **Logique** ([docs/62](62-mecanismes-faciles-a-programmer.md), lot PM-1) ; l'arborescence reste à un clic, et l'atelier retient l'onglet choisi. La liste réunit ce que les ateliers ont écrit : **réactions**, **liens d'état** (le câblage), **animations** (ce qu'elles bougent, ce qui les lance), **terminal** (ce qu'il écrit et envoie), **mémoires** (écrites par, lues par), **messages** (envoyés par, reçus par) et **objectifs**. Un clic ouvre la ligne là où elle se modifie : la fiche dans « Réactions », la règle dans « Câblage avancé », l'animation dans « Animer », la page « Terminaux », les objectifs des réglages du niveau.

- **Un objet choisi dans la vue** : en tête, « Le commandent », « Il déclenche », « Le lisent », et la liste ne garde que ce qui le nomme (avec les mémoires et messages en jeu). Décochez « Seulement… » pour revoir tout. Un objet que rien ne programme propose « + Quand il est actionné… » et « + Le commander… ».
- **À vérifier** : ce qui ne se voit qu'entre ateliers — un message envoyé que rien n'attend (ou l'inverse), une mémoire écrite que rien ne lit (ou lue que rien n'écrit), une animation de mécanisme que rien ne lance, un objet commandé à la fois par un fil et par une animation.

## Liens d'état : « … tant que … »

Une réaction **fait** quelque chose à un instant, et ce qu'elle fait reste fait. Un **lien d'état** dure : « Ouvrir « Porte », tant que « Plaque » est actif » — quand la plaque se relâche, la porte se referme. Onglet **Liens d'état** de la liste (à côté de Mémoires), puis **+ Lien d'état** : choisissez ce qui est commandé, puis après « tant que » ce qu'il suit (un objet, actif ou inactif ; un nombre, tel quel ou comparé à une valeur ; l'état d'une animation). « + condition » en ajoute jusqu'à trois, toutes ou au moins une. Le lien est un fil du circuit, posé comme le ferait le graphe : il apparaît aussi dans « Câblage avancé » et dans « Règles », où se règlent les détails (pendant N s, et le garder…). Une entrée commandée par une réaction n'est pas offerte : une entrée a un seul maître.

**Convertir en réaction.** Une règle qui dit un événement — « … et le garder », « … en l'inversant à chaque fois », « … pendant N s » — ou une suite d'actions se lit mieux en réaction. Sa fiche (dans « Règles » ou dans « Liens d'état ») propose alors **Convertir en réaction** : la réaction écrite fait la même chose au jeu, sans bloc en coulisses, et s'ouvre aussitôt. Ctrl+Z revient à la règle. Le bouton n'apparaît que si la conversion est exacte.

## Clic droit sur un objet de la vue

Dans Automatiser, un clic droit sur un objet de la vue 3D le choisit et ouvre un petit menu : **Nouvelle réaction quand il …** (s'il est actionné ou détecte quelque chose), **Le commander…** (s'il obéit à une action), et **Ce qui le commande, ce qu'il déclenche**, qui ouvre « Logique » filtrée sur lui. Un glisser du bouton droit tourne toujours la caméra, sans menu. Échap ferme le menu.

## Copier une logique

Dans **Câblage avancé**, sélectionnez plusieurs nœuds avec Maj et les flèches. Ouvrez le menu avec Maj+F10.

- **Isoler le montage et ses voisins** affiche la sélection et les objets qui y sont directement reliés. Cliquez sur **Quitter le montage** pour retrouver le cadrage précédent. Utilisez **Replier** pour masquer les fils internes. Une sortie peut conserver plusieurs branches. Cliquez sur un fil pour le couper, puis sur **Déplier** pour retrouver les détails.
- **Aperçu de la copie** présente les objets et les fils que la duplication va produire. Les entrées venant de l’extérieur gardent leurs sources. Les sorties vers le reste du circuit ne sont pas recopiées, car les destinations sont déjà occupées. Annulez pour ne rien modifier ou confirmez puis utilisez Ctrl+Z pour retirer la copie entière. Ctrl+D conserve la duplication directe.
- Cochez **Copier les réactions locales** pour que les copies réagissent entre elles. Par exemple, la copie d’un interrupteur commande la copie de sa lampe. Les réactions qui dépendent d’un objet extérieur, de mémoires, de messages ou de commandes du joueur sont exclues. Vérifiez la liste avant de confirmer.

**Pour d'autres objets.** Dans la fiche d'une réaction, le bouton **Copier pour d'autres objets** (icône de branche) liste chaque objet qu'elle nomme et propose les objets du même genre de la salle (un interrupteur pour un interrupteur, une porte pour une porte). Choisissez ce que devient chacun, puis **Créer la copie** : la nouvelle réaction fait la même chose aux nouveaux objets, et son nom suit (« Ouvrir Porte A » devient « Ouvrir Porte B »). Ctrl+Z revient.

**Des actions d'une fiche à l'autre.** **Copier les actions** (en tête de fiche) copie toute la liste « Faire » ; Ctrl+C sur une action n'en copie qu'une. Sous chaque liste d'actions, **Coller** les ajoute à la fin ; Ctrl+V sur une action les insère juste en dessous.

## Réactions : « Quand… seulement si… faire… »

L'atelier s'ouvre sur l'onglet **Réactions** ([docs/45](45-audit-et-refonte-automatiser.md), [ADR 0078](adr/0078-les-reactions-sont-stockees-et-jouees.md)). Une réaction dit **ce qui se passe** : *quand* quelque chose arrive, *seulement si* c'est le moment, *faire* une liste d'actions, dans l'ordre. Elle est enregistrée telle que vous l'écrivez : aucun bloc caché n'est posé dans la salle. Le graphe des fils reste dans l'onglet **Câblage avancé** (la suite de ce guide). Une salle qui n'a encore que des fils s'ouvre sur lui, tant que vous n'avez pas choisi un onglet ; l'atelier retient ensuite votre choix.

**À gauche, ce qui est écrit.**
- En haut, trois boutons : **+ Réaction**, **+ Mémoire**, **Modèles…**.
- Deux onglets, **Réactions** et **Mémoires**, avec leur nombre.
- **Les réactions** sont rangées par **énigme** (un nom que vous donnez dans la fiche). Un clic sur le nom d'une énigme la replie.
- **Chaque ligne** montre une icône de ce qui la lance (main : un objet ; horloge : le temps ; drapeau : le niveau…), son nom et un résumé (« Quand on actionne « Bouton » → 3 actions »).
- **Les pastilles** : « 1× » pour une réaction qui ne joue qu'une fois par partie, « ! » pour une réaction à vérifier.
- **L'interrupteur** de chaque ligne l'active ou la désactive sans ouvrir sa fiche ; une réaction désactivée est barrée.
- **En bas, « À vérifier »** : une boucle sans attente, un message que personne n'attend, une mémoire que rien ne lit, une réaction désactivée. Un clic ouvre la fiche concernée.

**L'objet sélectionné dans la vue** (ou l'arborescence) apparaît dans un bandeau ambre en tête de liste :
- son nom ;
- le nombre de réactions qui le nomment, un bouton qui ne montre plus qu'elles ;
- **+ Quand il est actionné…** (ou « détecte… ») : une réaction qu'il déclenche ;
- **+ Le commander…** : une réaction qui l'ouvre, l'allume ou le règle.

Les réactions qui le nomment portent aussi un trait ambre dans la liste.

**Au clavier, dans la liste** : ↑ ↓ passent d'une ligne à l'autre, Suppr supprime, Ctrl+D duplique, F2 renomme (Ctrl+Z revient).

**À droite, la fiche** de la réaction choisie.
- **En tête** : son nom (cliquez pour le changer), l'interrupteur **Active**, **▶ Essayer**, **Dupliquer** et **Supprimer**. **▶ Essayer** lance le test du niveau et la réaction aussitôt, sans attendre son déclencheur.
- **La phrase** redit exactement ce qui est enregistré. Les objets qu'elle nomme sont soulignés : un clic les montre dans la vue.

Puis trois blocs de couleur :

- **Quand** (orange) : un instant, jamais un « tant que ». Choisissez d'abord la source, puis ce qui arrive :
  - une commande du joueur **est actionnée** (E, un cran choisi, un code tapé, une bonne réponse), **passe à oui** ou **à non** ;
  - un capteur **détecte**, **ne détecte plus**, **détecte depuis…** N s ;
  - un nombre **change** ou **atteint…** une valeur ;
  - une animation **commence** ou **se termine** ;
  - le niveau **commence**, ou il **est résolu** (tous les objectifs) ;
  - une mémoire **change**, **atteint…** une valeur ou **passe à l'étape…** ;
  - un **message** est envoyé ;
  - **toutes les…** N s.

  « + ou quand… » ajoute un déclencheur (jusqu'à quatre) : l'un ou l'autre lance la réaction.
- **Seulement si** (bleu, facultatif) : des états lus au moment du déclenchement. Ce sont un objet (« détecte », « est à oui », « vaut au moins 3 »), une mémoire ou une animation (« est en cours »). Avec plusieurs conditions, il faut **toutes**, **au moins une** ou **au moins N** d'entre elles.
- **Faire** (vert) : la liste des actions, numérotée, avec une icône par famille. Chaque ligne commence par son sujet, puis son verbe :
  - un **objet** : Ouvrir, Fermer, Allumer, Éteindre, Basculer, Donner une impulsion ; pour un nombre, Régler à… ;
  - le **temps** : Attendre N s, Attendre que… (une condition) ;
  - une **mémoire** : Mettre à oui ou à non, Basculer, Ajouter, Retirer, Mettre à…, Passer à l'étape… ;
  - une **animation** : Jouer, Attendre la fin de, Arrêter, Mettre en pause, Reprendre, Remettre au début ;
  - **Sons et textes** : Jouer un son, Afficher un message au joueur (un sous-titre de N s) ;
  - **Messages** : Envoyer un message ;
  - **Contrôle** : Répéter N fois (ou sans fin), Si… sinon…, Arrêter une réaction.

  « Répéter » et « Si » ont leur propre liste, en retrait, trois niveaux au plus.

  **+ action** ouvre un menu par famille :
  - **Objets** : commander un objet ;
  - **Temps** : attendre, attendre que… ;
  - **Déroulement** : répéter, si… sinon, arrêter une réaction ;
  - **Joueur** : afficher un message, jouer un son ;
  - **Mémoires et messages** : changer une mémoire, envoyer un message, une animation.

  L'objet sélectionné dans la vue y est proposé en premier, s'il se commande. Une famille impossible dit pourquoi (« créez d'abord une mémoire »).

  Les outils d'une ligne apparaissent au survol :
  - ↑ ↓ (ou Alt+↑ / Alt+↓) la déplacent ; on peut aussi la **glisser** par sa poignée ⋮⋮ ;
  - **+** insère une action en dessous ;
  - **Dupliquer** la copie juste après ;
  - la corbeille la retire.
- **Options** (repliées, résumées en une ligne) : relancée pendant qu'elle se déroule, la réaction est **ignorée**, **recommencée** depuis sa première action, ou **rejouée ensuite** ; **une seule fois par partie**.

**Désigner un objet.** Le bouton à flèche à côté d'un objet, puis un clic sur l'objet dans la vue 3D ou dans l'arborescence : le champ le prend s'il convient (sinon l'atelier dit pourquoi). Échap annule.

**Chaque changement est enregistré aussitôt**, en une étape d'annulation (Ctrl+Z). Une fiche incomplète le dit en rouge (« À compléter — … ») et attend que vous la complétiez ; rien n'est enregistré entre-temps.

**Une entrée, un seul maître.** Une entrée déjà reliée par un fil (dans le câblage avancé) n'est pas proposée aux réactions : soit elle suit un état par son fil, soit elle obéit aux réactions. Pour mêler les deux, passez par une mémoire. Une action commande, elle ne dure pas : une porte ouverte le reste jusqu'à une action qui la ferme.

**Mémoires.** « + Mémoire » en crée une, dans l'onglet **Mémoires**. Sa sorte se choisit parmi trois cartes :
- un **drapeau** oui/non ;
- un **compteur**, entre deux bornes, avec une valeur de départ ;
- des **étapes nommées** (« fermé, armé, ouvert »).

Une mémoire se lit dans les conditions et les déclencheurs, s'écrit par les actions, et un objectif du niveau peut l'observer (Réglages niveau, Objectifs). Sa fiche dit quelles réactions l'utilisent (un clic les ouvre) ; **+ Réaction quand elle change…** en écrit une qu'elle déclenche.

**Modèles.** « Modèles… » ouvre une carte par énigme, avec les objets qu'elle demande. Un clic écrit l'énigme en vraies réactions, avec les objets de la salle qui conviennent : la sélection d'abord, puis le type demandé (une porte pour « Porte »), un objet que rien ne commande encore, le plus proche. Les modèles sont : un bouton ouvre une porte, un interrupteur va-et-vient, une porte ouverte 5 secondes, trois appuis ouvrent, deux plaques ensemble, une alarme qui clignote, un message au début du niveau, une fin quand tout est résolu. Changez ensuite les objets dans la fiche si ce ne sont pas les bons. Une salle sans réaction en propose trois, cliquables.

**Pendant l'essai** (« Tester ») :
- la fiche ne se modifie plus ;
- la réaction en cours porte un point vert dans la liste, avec son action courante ;
- dans la fiche, l'action en cours est surlignée et reste en vue, avec le temps d'attente restant ;
- les mémoires montrent leur valeur ;
- le **journal**, à droite, note chaque lancement, action, fin ou condition fausse ; un clic sur une ligne ouvre sa fiche ;
- **▶ Lancer maintenant** lance la réaction sans attendre son déclencheur ni lire sa condition, **■ Arrêter** l'interrompt.

**Garde-fou.** Une réaction en cours fait au plus 256 actions dans un même instant : « Répéter sans fin » sans attente s'arrête aussitôt, le journal et « À vérifier » le disent.

### Faire bouger, filmer, faire agir R-01 (v35)

Depuis le schéma v35 ([docs/46](46-etude-mouvements-et-mise-en-scene.md), [ADR 0082](adr/0082-mouvements-des-reactions-mise-en-oeuvre.md)), la fiche décrit aussi **comment ça bouge**, sans passer par « Animer ». La scène **Mouvements** (`?scene=mouvements`) montre chaque cas.

**Ensemble ou l'une après l'autre.** Devant chaque action, une pastille :
- **↓** : elle part **après** la précédente (comme avant) ;
- **⇉** : elle part **avec** la précédente. Un clic change la pastille. Un champ « s plus tard » permet de la décaler (« avec, 0,3 s plus tard »).

Des actions qui partent ensemble forment un groupe ; l'action suivante attend la fin de la plus longue. La phrase le dit : « Animer « Grille » … (2 s), avec : Clignotement de « Voyant » pendant 2 s, avec, 0,3 s plus tard : Jouer le son… ». Au plus 16 actions partent ensemble.

**+ action, famille Mouvement.**
- **Déplacer** (de x, y, z mètres), **Tourner** (de N degrés, autour d'une charnière : centre, bord gauche, bord droit, haut, bas), **Agrandir ou rétrécir** (d'un facteur), **Apparaître ou disparaître** (en fondu), **Lumière en fondu**, **Changer la couleur**. Chacune se règle par ses champs : de combien, en combien de secondes, avec quelle **allure** (régulière, douce, qui démarre, qui freine, avec un rebond).
- Ces mouvements sont **relatifs** : ils partent de là où est l'objet au moment où la réaction les joue.
- **Poser des clés** : le mouvement se montre dans la vue (ci-dessous).
- **Mouvement continu** : clignoter, pulser, vibrer, tourner sans fin… pendant N s ou **jusqu'à la fin de la réaction**.
- **Mouvement enregistré** : rejouer un mouvement de l'onglet « Mouvements » sur un objet.
- **Arrêter le mouvement** : l'objet revient en place.

Ce qui ne se peut pas est grisé dans le menu, avec la raison donnée par le registre des propriétés d'« Animer » (le même que dans l'atelier). Une rotation et une taille restent visuelles : les collisions ne suivent pas (docs/39 § 14).

**+ action, famille Caméra et R-01.**
- **Montrer un objet** : un plan **large**, **moyen**, **serré**, qui **suit** l'objet ou **tourne autour**, pendant N s. Le plan est calculé depuis la salle, de préférence du côté du départ du joueur. Si un mur ou un meuble solide cache l'objet, la caméra tourne autour de lui, puis descend, puis s'approche, jusqu'à une place d'où rien de solide ne le cache (toujours la même pour la même salle). *Limites* : seul le centre de l'objet est visé (un bord peut rester caché) ; un décor non solide ne compte pas ; la place est choisie pour l'objet là où il est posé (un plan qui le suit ou tourne autour n'est pas revérifié en route). Si rien ne convient, posez une caméra dans « Animer » et choisissez **Depuis une caméra**.
- **Montrer R-01** : la caméra le suit.
- « glisser depuis le plan précédent » fait un mouvement de caméra au lieu d'une coupe.
- **Rendre la vue** : la caméra revient au joueur sans attendre la fin du plan (sinon elle y revient à la fin de ses N s).
- **Faire agir R-01** : aller à un point (la pipette le prend dans la vue), tourner, regarder, bouger la tête, sauter, lampe, interagir avec un objet, réagir (oui, non, réponse, erreur, surprise, victoire, fausse piste, objet saisi, découragé, choc, fier, hors de portée, démarrage, soulagé, curieux, peur : docs/36 § 12.8). « si bloqué » dit quoi faire si R-01 n'y arrive pas : continuer, ou arrêter la réaction.
- **Afficher un message** a maintenant un style : sous-titre, **en titre** (grand, au centre) ou **en note**.

**Prendre la main.** Une réaction qui filme ou fait agir R-01 propose « prendre la main ? » : **le déplacement** (le joueur regarde, sans bouger) ou **tout (une cinématique)**. La main revient au joueur à la fin de la réaction. Une cinématique de réaction ne se passe pas encore.

**La vue « Chronologie ».** Au-dessus de « Faire », deux boutons : **Liste** et **Chronologie**. Ce sont les mêmes actions, placées dans le temps :
- une ligne par objet, puis Caméra, R-01, Sons, Textes et Logique (attendre, mémoires, messages) ;
- une barre par action ; une action sans durée (ouvrir, allumer) est un losange ; une durée qu'on ne connaît pas d'avance (R-01 qui marche, « Attendre que… ») est en pointillés ;
- **glisser une barre** change son départ (la fiche écrit « avec, N s plus tard ») ; **tirer son bord droit** change sa durée ;
- cliquer la règle place la **tête de lecture** : la vue 3D montre la salle à cet instant de la réaction (un aperçu des mouvements et de la caméra, pas de la physique ni de la logique) ;
- **Vue du plan** : la vue regarde par la caméra du plan sous la tête de lecture ;
- **+ action à N s** ajoute une action qui part à la tête de lecture.

**Poser des clés dans la vue.** Le geste demandé : *déplacer l'objet, poser une clé 5 s plus tard, le mouvement entre les deux poses est créé, taille et rotation comprises.*
1. Sélectionnez l'objet dans la vue (ou l'arborescence). Dans la chronologie, **◆ Clé sur « Caisse »** : sa pose actuelle devient la clé de départ d'une nouvelle action, à la tête de lecture. Vous êtes en mode **Enregistrer** (barre rouge).
2. Avancez la tête de lecture (le champ, ou la règle) : par exemple 5 s plus loin.
3. Déplacez, tournez ou redimensionnez l'objet dans la vue (souris, Page préc./suiv., R). **La salle ne bouge pas** : la pose est « en attente », montrée en orange.
4. **◆ Clé** (ou K, ou Entrée) écrit les propriétés qui ont changé comme clés à la tête de lecture. La barre montre ses losanges ; la phrase dit « monte de 0,2 m, tourne de 10° (2 clés, 5 s) ».
5. Continuez (autre instant, autre pose, ◆ Clé), ou **■ Terminer** (Échap).

« Retirer la clé ici » retire les clés à la tête de lecture. **Auto** pose une clé à chaque geste. Ctrl+Z reprend une clé à la fois. Une clé posée à moins de 0,025 s d'une autre la remplace. Plafonds : 32 clés par propriété, 6 propriétés par mouvement. Hors du mode Enregistrer, déplacer un objet le déplace dans la salle, comme toujours. *Une seule pose à la fois : l'objet de l'action en cours.*

Une action à clés se lit dans la liste « Animer « Caisse » : ◆ 2 clés · 5 s » ; changer la durée étire toutes les clés.

**Retoucher une clé dans la chronologie.** Chaque losange se **glisse** à la souris (au dixième de seconde), ou se choisit au clavier (Tab) : ← → le déplacent de 0,1 s, Maj+← → d'une seconde, Suppr le retire. Une clé ne se pose pas sur une autre (c'est dit, rien ne change) ; la dernière clé ne se retire pas (retirez l'action). Chaque geste est un pas d'annulation : Ctrl+Z, même quand le losange ou la barre a le focus.

**« Montrer l'arrivée ».** Sur une action « Animer » ou « Mouvement », dans la liste, ce bouton montre la salle à la fin de l'action (la tête de lecture y est posée) : on voit où l'objet arrive sans lancer l'essai. Rien n'est changé dans la salle ; un second clic revient. Pour *régler* l'arrivée, c'est « Poser des clés ».

**Mouvements enregistrés.** Sur une action Mouvement, l'outil **Enregistrer comme mouvement** la range dans l'onglet **Mouvements** (à côté de Réactions et Mémoires) ; l'action le joue désormais. Un mouvement enregistré est relatif : il se rejoue sur n'importe quel objet, depuis là où il est. Sa carte dit son geste, sa durée, son allure et **qui le joue** ; le modifier change toutes ces réactions. Il ne se supprime que lorsque rien ne le joue. Plafond : 32 par salle.

**Passer à « Animer » et en revenir.**
- **Affiner dans « Animer »** (sur une action à clés) : le mouvement devient une animation de la salle, avec courbes et plusieurs objets ; la fiche la joue et attend sa fin.
- **Simplifier en action** (sur « Jouer une animation ») : une animation faite de clés sur un seul objet redevient une action de la fiche, sans perte. Sinon, l'outil dit pourquoi.
- Les séquences et animations existantes ne sont pas converties d'office.

**Depuis « Construire ».** L'inspecteur d'un objet a un groupe **Ambiance** (replié tant que l'objet n'en a pas, son nom dans le titre sinon) : un effet en boucle (clignoter, pulser, néon, gyrophare, ventilateur…) choisi dans une liste ; les effets impossibles pour cet objet sont grisés, avec la raison. « Seulement » : **toujours**, **tant que** un autre objet est allumé, ou **jamais au départ** (une réaction la lance par « Jouer »). Le coût (économe, modéré, continu) est dit dessous. C'est une animation ordinaire de la salle : « Animer » l'ouvre comme les autres. Le groupe « Fonctionnement », sous « Connexions », liste les **réactions** qui le nomment et ce qu'elles en font (« la déclenche », « est vérifié », « est commandé »). Un clic ouvre la fiche dans « Automatiser ». **+ Quand il est actionné…** et **+ Le commander…** en écrivent une nouvelle. Une entrée tenue par une réaction s'y lit « ← réaction « Ouvrir le sas » », et aucun fil n'y est proposé.

**Supprimer un objet** nommé par une réaction est refusé dans « Construire » tant qu'une réaction le nomme ; le message dit lesquelles.

**Limites.**
- Pas encore de « suit tant que » dans la fiche : ce qui dure (« ouverte tant que la plaque est pressée ») s'écrit par un fil, dans le câblage avancé.
- Les suites d'actions déjà écrites restent des séquences du câblage avancé.
- « Pourquoi ce nœud ? » ne suit pas les réactions. Dupliquer un objet ne copie pas ses réactions.
- Plafonds : 64 réactions, 32 mémoires, 4 déclencheurs, 6 conditions et 48 actions par réaction.
- Mouvements : pas de pose sur plusieurs objets à la fois, pas de décalage « chenillard » d'un mouvement enregistré, pas de trajet dessiné ; la tête de lecture ne suit pas l'essai (l'action en cours est surlignée).

La scène **Réactions** (`?scene=reactions`) en montre quatre : un sas, trois appuis, une alarme, un message d'arrivée. La scène **Mouvements** (`?scene=mouvements`) : une grille qui monte avec son voyant et son son, un plan et une note ; une présentation qui filme R-01 sous un titre ; une caisse qui salue ; une caisse libre pour poser des clés.

## Câblage avancé

La suite de ce guide décrit l'onglet **Câblage avancé** : le circuit des signaux de la salle, en graphe, tel qu'il existait avant les réactions.

## Ouvrir l'atelier

En édition, dans la barre du haut : **Automatiser** (à côté de « Construire » et « Animer »). La fenêtre se réorganise : l'arborescence à gauche, la vue 3D réduite en haut, l'inspecteur de l'objet à droite, et le graphe en bas. Le catalogue et le plan d'étage sont retirés tant que l'atelier est ouvert ; **Construire** les ramène.

![L'atelier « Automatiser » en édition](assets/automatiser/01-graphe.jpg)

## Lire le graphe

- **De gauche à droite** : ce qui émet un signal (en vert : bouton, plaque, capteur), ce qui calcule (en violet : portes logiques, mémoires, délais, comparateurs), ce qui réagit (en orange : porte, lampe, convoyeur).
- **Un nœud** = un objet de la salle. Son nom en titre ; dessous, **son réglage** quand il en a un (« ≥ 3 », « pendant 4 s », « 3 fois », « A × B », « toutes », « 0 … 5 »), sinon son type ; puis la liste de ses entrées s'il en a plusieurs. Un contour en pointillé : le bloc est **en coulisses** (il calcule, le joueur ne le voit pas).
- **Un repère devant le nom d'un bloc** dit de quelle famille de la palette il vient, par sa forme et sa couleur, les mêmes que sur le bouton de la famille : losange bleu (Conditions), carré évidé rose (Mémoire), cadran jaune (Temps), dièse ambre (Nombres), drapeau vert (Jeu). Les objets de la salle n'en ont pas.
- **Le pointeur posé sur un nœud** fait venir une bulle qui dit ce qu'il est : pour un bloc, la ligne de la palette (« Retenir : reste actif une fois déclenché… ») ; pour un objet, ce qu'il émet et ce qu'il reçoit.
- **Un fil** part du point à droite d'un nœud (sa sortie) et arrive sur le point à gauche d'un autre (une entrée). Un port rond turquoise transporte un signal oui/non. Un port carré bleu transporte un nombre ou un cran. Les mêmes formes figurent dans Connexions. En pointillé : un fil qui **revient en arrière**, vers une mémoire ou un délai.
- **Une bande** = une **énigme** : un groupe d'objets reliés entre eux, nommé d'après ce qu'il commande. La bande « Non reliés » range les objets qui ont un port mais aucun fil. Le menu **Énigme** n'affiche qu'une bande.
- **Un contrôleur d'animation** ne montre que « démarrer » et « arrêter », plus ce qui est relié ; la ligne « + 6 autres commandes » rappelle le reste (remettre à zéro, pause, autoriser, inverser, vitesse, avancement). Le bouton **Toutes les entrées**, à droite de la barre, les déplie pour y tirer un fil ; la phrase « Quand… alors… » les propose toujours.
- **Une porte « Combiner »** a jusqu'à quatre entrées (a, b, c, d) ; elle ne montre que **a**, **b** et celles qui ont un fil. Un fil relâché sur le corps de la porte ouvre l'entrée suivante. De même, un **comparateur** ne montre son entrée « comparé à » que si un nombre y est relié — et il écrit alors le nom de ce nombre à la place d'une valeur (« ≥ Seuil »). Un bloc **Ordre** ne montre que les entrées que ses pas nomment, et « remettre à zéro ». **Toutes les entrées** les déplie toutes.
- **Un clic sur un nœud** sélectionne l'objet dans la vue et dans l'arborescence, et ouvre ses réglages à droite. Dans l'autre sens, sélectionner un objet dans la vue ou l'arborescence amène le graphe sur son nœud.

Vous ne placez pas les nœuds : la disposition est calculée, et se refait quand le câblage change.

## Relier : la phrase

La barre au-dessus du graphe se lit comme une phrase :

> **Quand** [quoi] [dans quel état] **alors** [faire quoi] **+ …** — **Relier**

![Une règle vers une animation, écrite en phrase](assets/automatiser/03-regles.jpg)

1. **Quand** : choisissez ce qui déclenche. La liste est rangée en trois groupes : les *objets de la salle* (bouton, plaque, capteur…), les *animations, cinématiques, robot* (chaque animation de la salle), les *blocs logiques*.
2. **L'état** : ce que vous demandez à cette source. La liste dépend de ce qu'elle émet (tableau ci-dessous).
3. **alors** : choisissez l'action. Elle est dite par ce qu'elle fait : « Ouvrir « Porte nord » », « Allumer « Lampe » », « Faire tourner « Convoyeur » », « Lancer « Arrivée » (cinématique) », « Arrêter « Chenillard » (animation) ». La liste ne propose que ce que cette condition peut commander ; une action déjà commandée le dit (« déjà : … »).
4. Si l'action oui/non est déjà commandée, un menu de plus apparaît :
   - **ET ce qui la commande déjà** : il faudra les deux ;
   - **OU ce qui la commande déjà** : l'un des deux suffit ;
   - **à la place** : l'ancienne source est remplacée.
5. **Relier**.

### Ce qu'on peut demander à la source

| La source émet | États proposés | Ce qu'il faut saisir |
|---|---|---|
| Un **oui/non** (bouton, plaque, capteur, porte logique) | **est actif** · **est inactif** | — |
| | **est actif depuis…** · **est inactif depuis…** | la durée, en secondes : la source doit rester ainsi tout ce temps (« quand la plaque est active depuis 3 s ») |
| | **a été déclenché…** | le nombre de fois, de 2 à 16 (« quand le bouton a été déclenché 3 fois ») |
| Un **nombre** (levier, sélecteur, compteur, calcul) | **par sa valeur** | — : le nombre commande une entrée nombre telle quelle |
| | **vaut** · **vaut au moins** · **vaut au plus** | la valeur à atteindre (« quand le levier vaut 3 ») |
| | **est entre** | les deux valeurs |
| | **vaut autant que…** · **vaut au moins autant que…** · **vaut au plus autant que…** | **l'autre nombre**, choisi dans une liste (« quand le levier vaut au moins autant que le seuil ») |
| Une **animation** | **est terminée** · **n'est pas terminée** · **est en cours** · **n'est pas en cours** | — |

Un nombre comparé à une valeur — ou à un autre nombre — devient un oui/non : il peut alors ouvrir une porte, allumer une lampe, entrer dans une phrase à plusieurs conditions.

### Allonger la phrase : le menu « + … »

À droite de l'action, **+ …** ajoute un morceau à la phrase. Ce qui ne convient pas à la phrase en cours est grisé.

![Une phrase à deux conditions, avec « sinon »](assets/automatiser/08-phrase.jpg)

| Dans « + … » | Ce que cela ajoute | Limites |
|---|---|---|
| **et une condition** · **ou une condition** | une source de plus, avec son état. Le mot (« et », « ou ») vaut pour toute la phrase : le changer sur une condition le change sur toutes. À partir de **trois** conditions, la liste du mot propose aussi **ou — 2 au moins** (et **3 au moins** avec quatre conditions) : « deux de ces trois plaques suffisent » | quatre conditions, toutes différentes ; chacune doit être un oui/non (donnez une valeur à atteindre aux nombres) |
| **pendant… (une durée)** | l'action dure ce temps à chaque déclenchement, même si la condition retombe (« ouvrir la porte pendant 5 s ») | action oui/non |
| **et le garder (pour de bon)** | une fois déclenchée, l'action reste (« allumer et le garder ») | action oui/non |
| **en l'inversant à chaque fois** | chaque déclenchement change l'état : allumé au premier passage, éteint au second | action oui/non |
| **et une autre action** | la même condition commande une chose de plus | quatre actions |
| **sinon, une action** | ce qui se fait quand la condition est fausse | une seule ; condition oui/non |

Les trois choix de durée (« pendant », « le garder », « en l'inversant ») s'appliquent à **la dernière action** avant « sinon » ; une fois demandés, le menu **tant que c'est vrai / pendant… / et le garder / en l'inversant à chaque fois** reste à côté de chaque action et se change sur place. Sans rien demander, l'action suit la condition : elle tient **tant que c'est vrai**.

Le **×** à droite d'une condition ou d'une action ajoutée la retire. Après **Relier**, la barre revient à une condition et une action.

**Régler un nombre par un oui/non.** Une condition oui/non propose aussi les entrées nombre (la vitesse d'un convoyeur, une entrée d'un calcul), dites « Régler « Convoyeur » (vitesse) ». Deux cases apparaissent : la valeur **quand la condition est vraie** (« à »), et la valeur **sinon**. Sous les cases, ce que l'entrée attend : « en m/s, de −3 à 3 », « un cran, de 1 à 4 », « de 0 à 1 ».

![La phrase avec une durée](assets/automatiser/07-duree.jpg)

### Ce que le Studio pose en coulisses

La phrase n'est pas un second langage : elle écrit des **blocs** et des **fils**, les mêmes que ceux de la palette, en un geste. Vous les voyez aussitôt dans le graphe, vous pouvez les régler, les couper, en tirer d'autres fils.

| Vous écrivez | Le Studio ajoute |
|---|---|
| … alors **Lancer** (ou **Arrêter**) une animation que rien ne commandait | son **contrôleur** (« Contrôle · nom ») |
| Quand une animation **est terminée** | un **lecteur d'état** (« Fin · nom ») ; « est en cours » se lit sur le contrôleur s'il existe |
| Quand … **est inactif**, **n'est pas** … | un **inverseur** (« Inverse · nom »), une fois par source |
| Quand … **vaut**, **vaut au moins**, **vaut au plus**, **est entre** | un **comparateur**, nommé par ce qu'il demande (« Levier = 3 », « Total ≥ 3 ») ; la même question posée au même nombre reprend le même bloc |
| Quand … **vaut (au moins, au plus) autant que** un autre nombre | un **comparateur** dont l'entrée « comparé à » reçoit l'autre nombre (« Levier ≥ Seuil ») |
| Quand … **a été déclenché N fois** | un bloc **Ordre** réglé sur N fois le même pas (« 3 fois · nom ») |
| … **depuis** N s | un bloc **Temps** réglé « après la durée » (« Depuis 3 s · nom ») |
| A **et** B **et** C, A **ou** B **ou** C (plusieurs conditions) | **une seule porte**, quel que soit le nombre de conditions, une entrée par condition (« A ET B ET C », « A OU B ») |
| **ou — N au moins** | la même porte, réglée sur le nombre d'entrées qu'il faut (« Au moins 2 de 3 · A… ») |
| … **pendant** N s | un bloc **Temps** réglé « pendant la durée » (« Pendant 5 s · nom ») |
| … **et le garder** | un bloc **Retenir**, la condition sur son entrée « mémoriser » (« Garde · cible ») |
| … **en l'inversant à chaque fois** | un bloc **Retenir**, la condition sur son entrée « inverser » (« Bascule · cible ») |
| … **à** X (sinon Y) | un bloc **Valeur** (« Valeur · cible ») |
| … **sinon** … | un **inverseur** de la condition, qui commande l'action « sinon » |
| … **ET** / **OU** ce qui la commande déjà | une porte **ET** ou **OU** |
| … alors **une suite d'actions…** | une **séquence** d'« Animer » au nom de la suite, son **contrôleur**, et un **bloc de lecture** par entrée commandée (« Sas · sortie 1 ») — voir [Enchaîner des actions](#enchaîner-des-actions--une-suite-dactions) |

Un bloc **Retenir** posé par « et le garder », un bloc **Ordre** posé par « N fois », n'ont rien sur leur entrée « remettre à zéro » : tirez-y un fil si l'état doit pouvoir s'effacer.

La barre d'état, sous le graphe, redit la règle écrite et ce qu'elle a posé : « Quand « Alarme » est actif : Arrêter « Chenillard » (animation) (bloc ajouté en coulisses : « Contrôle · Chenillard »). Ctrl+Z pour revenir. » **Ctrl+Z** défait la règle entière en une fois, quel que soit le nombre de blocs.

Trois choses à savoir sur les animations :

- **Lancer** une animation qui démarrait avec le niveau la fait attendre votre signal : « Démarre avec le niveau » est décoché du même geste, et la barre d'état le dit. **Arrêter** n'y touche pas.
- Une **cinématique**, une **action du robot**, une **séquence** se lancent comme une animation : ce sont des animations (leur nature est rappelée entre parenthèses).
- Une règle que la salle refuse le dit ici (« Refusé — … ») et ne change rien. Exemple : allumer par un signal une lumière qu'une animation allume déjà.

### Ce que la phrase refuse

| Message | Quoi faire |
|---|---|
| Cette action attend un oui/non, la source émet un nombre : donnez-lui une valeur à atteindre | Choisissez « vaut », « vaut au moins »… au lieu de « par sa valeur » |
| Plusieurs conditions : chacune doit être un oui/non | Donnez une valeur à atteindre à la condition qui émet un nombre |
| « Sinon » ne vaut que pour une condition oui/non | Même remède |
| « pendant », « et le garder » et « en inversant » ne valent que pour une action oui/non | Une entrée nombre se règle par « à X sinon Y » |
| « N fois » : de 2 à 16 fois | — |
| Une règle prend au plus quatre conditions | Écrivez-en une partie vers un bloc, puis reprenez ce bloc comme source |
| La même condition est écrite deux fois | Retirez l'une des deux (le **×**) |
| « Au moins N » : de 2 à une de moins que le nombre de conditions | « au moins 1 » est « ou », « toutes » est « et » : choisissez ce mot-là |
| Choisissez le nombre auquel comparer | La liste à côté de « autant que… » est restée vide |
| Un nombre ne se compare pas à lui-même · « Entre » compare à deux valeurs écrites, pas à un autre nombre | — |
| Cette règle existe déjà | Rien à faire : le fil est déjà là |

## Enchaîner des actions : une suite d'actions

Une règle ordinaire fait **une** chose tant que sa condition est vraie. Pour faire **plusieurs choses l'une après l'autre** — allumer, attendre une seconde, ouvrir, attendre trois secondes, refermer — choisissez, après **alors**, le premier choix de la liste : **une suite d'actions…**. Il est proposé quand la condition est un oui/non.

Un panneau s'ouvre à droite du graphe : **Nouvelle suite d'actions**.

![La phrase « alors une suite d'actions… » et son panneau d'étapes](assets/automatiser/26-suite-d-actions.jpg)

1. **Nom** : « Suite 1 » par défaut. Donnez-lui celui de ce qu'elle fait (« Sas », « Alarme ») : c'est lui que les phrases et le graphe rediront.
2. **Les étapes**, de haut en bas. Chaque ligne est une liste, rangée par groupes :

   | Groupe | Ce qu'une étape peut être |
   |---|---|
   | **Attendre** | **Attendre… (secondes)** : une durée, de 0,05 à 300 s · **Attendre que…** : un objet ou un bloc de la salle, « soit actif » ou « soit inactif » · **Attendre la fin de** « une animation » |
   | **Objets de la salle** | Les mêmes verbes que la phrase, par paires : **Allumer** / **Éteindre** « Lampe », **Ouvrir** / **Fermer** « Porte »… Une entrée déjà commandée le dit (« — déjà : … ») |
   | **Mémoires et compteurs** | Une **impulsion** : « Compter +1 dans « Total » », « Mémoriser dans « Garde » », « Effacer « Garde » »… |
   | **Animations** | **Lancer** ou **Arrêter** une autre animation de la salle |
   | **Sons** | **Jouer le son** « clic », « réussite », « erreur »… |

3. **↑ ↓ ×** à droite d'une ligne la montent, la descendent, la retirent. **+ Étape** en ajoute une à la fin (24 au plus).
4. **Répéter** : *une fois*, *plusieurs fois…* (de 2 à 99), ou *sans fin*.
5. **Relier**, dans la barre, écrit la suite **et** la règle qui la lance, en une seule étape d'annulation. **×** ou **Échap** referme le panneau sans rien écrire.

**Ce qu'il faut savoir du temps.**

- **Une action ne prend pas de temps** : deux actions qui se suivent sans attente se font au même instant. Seule une étape « Attendre » fait passer du temps.
- **Ce qui est allumé le reste** jusqu'à l'étape qui l'éteint — ou jusqu'à la fin si aucune ne le fait : une suite « allumer, attendre 2 s, ouvrir » laisse la lampe allumée et la porte ouverte.
- **Une impulsion dure 0,2 s** (compter, mémoriser). Deux impulsions de suite sur la même entrée sont espacées d'elles-mêmes : le compteur les voit toutes les deux.
- **La condition lance la suite, elle ne la tient pas** : la suite part quand la condition devient vraie et va jusqu'au bout, même si la condition retombe. Si la condition redevient vraie pendant qu'elle joue, la suite **repart de sa première étape**.
- **Répéter rejoue la suite entière.** Chaque tour repart du début : ce que la première étape ne commande pas est relâché entre deux tours. Quand c'est le cas, la barre d'état le dit en écrivant la suite.
- « pendant… », « et le garder » et « en l'inversant » ne s'appliquent pas à une suite : c'est elle qui dit combien de temps les choses durent. « et une autre action » et « sinon » restent possibles à côté d'elle.

**Relire et modifier.** Dans **Règles**, la phrase qui lance la suite la redit en entier, et chaque objet commandé a sa ligne :

> Quand « Interrupteur du sas » est actif : Lancer la suite « Sas » — allumer « Voyant du sas », attendre 1 s, ouvrir « Porte du sas », attendre 3 s, fermer « Porte du sas », attendre 0,5 s, éteindre « Voyant du sas »
>
> Quand la suite « Sas » le demande : Ouvrir « Porte du sas »

![Les suites relues dans « Règles »](assets/automatiser/27-suite-en-phrases.jpg)

Le crayon de la phrase qui lance la suite montre **Modifier la suite…** ; le clic droit sur son contrôleur, dans le graphe, aussi. Le panneau se rouvre avec ses étapes : changez-les, changez leur ordre, le nombre de tours ou le nom, puis **Enregistrer la suite**. La règle qui la lance n'est pas touchée ; les blocs de lecture devenus inutiles sont retirés, ceux qui manquent sont posés.

![Une suite rouverte](assets/automatiser/28-suite-rouverte.jpg)

**Supprimer.** « Supprimer la règle » sur la phrase qui lance la suite retire aussi la suite et ses blocs en coulisses, si rien d'autre ne la lance ni ne la lit ; la barre d'état les compte, Ctrl+Z les rend. Supprimer la ligne d'un objet (« Quand la suite « Sas » le demande : Ouvrir… ») retire de la suite les étapes qui commandaient cet objet.

**Ce que le Studio a posé.** Une suite est une **séquence d'« Animer »** : vous la trouvez là-bas sous son nom, avec une piste de signal par entrée commandée et une piste d'événements pour les attentes, les sons et les autres animations. Dans le graphe, chaque entrée commandée reçoit un bloc de lecture (« Sas · sortie 1 »). Le Studio ne retient pas qu'il s'agit d'une suite : il la **reconnaît à sa forme**. Si vous changez la séquence à la main dans « Animer » — une clé déplacée, une piste de mouvement ajoutée, une vitesse — elle reste jouable, mais ce n'est plus une suite : elle se règle désormais là-bas, et « Modifier la suite… » disparaît.

**Limites.**

- Une étape commande un **oui/non** : pas de « régler la vitesse à 0,8 » dans une suite.
- Pas de « si… sinon » au milieu d'une suite, pas de répétition d'une partie seulement. Pour une branche, écrivez deux suites et deux règles.
- Deux actions **au même instant** sont relues dans l'ordre des objets, pas forcément celui que vous avez écrit ; le jeu est le même. Pour garder un ordre visible, séparez-les d'une courte attente.
- Arrêter une suite (« Arrêter la suite « Sas » », dans une autre règle ou dans une autre suite) **relâche tout ce qu'elle tenait**.
- Une suite coûte à la salle une animation, un contrôleur, et un bloc et un fil par entrée commandée, sur les 150 objets et 150 fils d'une salle.
- Dans une petite fenêtre (1024 × 600), le panneau montre environ cinq lignes et défile ; **Graphe en grand** lui rend de la hauteur.

| Message | Quoi faire |
|---|---|
| Choisissez ce que fait chaque étape, ou retirez celle qui est vide (×) | Une ligne est restée sur « Choisir… » |
| Une suite fait au moins une chose : ajoutez une action | Elle ne contient que des attentes |
| « Attendre » : de 0,05 à 300 secondes | — |
| « Répéter » : de 2 à 99 fois, ou sans fin | — |
| « … » tourne sans fin : la suite l'attendrait pour toujours | « Attendre la fin de » ne vaut que pour une animation qui finit |
| Une suite ne se lance ni ne s'attend elle-même : pour recommencer, utilisez « Répéter » | — |
| Une suite compte au plus 24 étapes | Lancez une seconde suite depuis la première, ou écrivez la séquence dans « Animer » |
| Cette suite a été changée dans « Animer » : c'est désormais une séquence, qui se règle là-bas | Elle a été retouchée à la main pendant que le panneau était ouvert |

Scène d'essai : `?scene=suites` (« Suites d'actions » dans le catalogue du Lab) — un sas, un clignotant compté, et un interrupteur, un voyant et une porte libres pour écrire la vôtre.

## Relier : le fil

Appuyez sur le point de sortie d'un nœud, tirez, relâchez sur une entrée. Pendant le geste, les entrées qui ne conviennent pas s'estompent ; survolez-en une et la barre d'état dit pourquoi. Relâcher sur le corps d'un nœud prend sa première entrée libre qui convient ; sur une porte « Combiner » dont les entrées montrées sont prises, c'est l'entrée suivante (c, puis d) qui s'ouvre.

Ce qui est refusé, et quoi faire :

| Message | Cause | Solution |
|---|---|---|
| Un objet ne se commande pas lui-même | Sortie et entrée du même nœud | Passez par une mémoire ou un délai si c'est voulu |
| … passez par un comparateur | Un nombre vers une entrée oui/non | Écrivez la règle par la phrase (« vaut », « vaut au moins »…), ou posez un bloc « Comparer » entre les deux |
| … passez par un bloc « Valeur » | Un oui/non vers une entrée nombre | Posez ce bloc entre les deux, ou écrivez la règle par la phrase (« à… ») |
| Ce fil fermerait une boucle sans mémoire ni délai | Le signal dépendrait de lui-même dans le même pas | Mettez une mémoire ou un délai dans la boucle |

## Poser un bloc : la palette

Entre une action et une réaction, on met des **blocs**. La barre les range en cinq familles, par ce qu'ils servent à dire :

| Famille | Bloc | Pour dire | Variantes, réglages |
|---|---|---|---|
| **Conditions** | **Combiner** | « il faut les trois », « l'un suffit », « deux sur trois suffisent », « un seul » | Toutes (ET) · Au moins une (OU) · Au moins 2 · Une seule. De deux à quatre entrées |
| | **Inverser (NON)** | « quand ce n'est pas… » | — |
| **Mémoire** | **Retenir** | « une fois déclenché, ça reste » ; « à chaque appui, ça change » | Entrées : *mémoriser*, *remettre à zéro*, *inverser* |
| | **Ordre** | « A puis B puis C » ; « trois fois » | Dans l'ordre · Trois fois (les pas se règlent à droite) |
| | **Compter** | « 3 fusibles posés sur 5 », un score | Entrées : *compter +1*, *compter −1*, *remettre à zéro*. Réglages : minimum, maximum, « reboucle » |
| **Temps** | **Temps** | « rester 3 s sur la plaque » ; « ouvert pendant 5 s » ; « clignote toutes les 2 s » | Après N s · Pendant N s · Toutes les N s |
| **Nombres** | **Comparer** | « le levier est au cran 3 », « le total vaut au moins 3 », « le levier vaut autant que le seuil » | Égal, au moins, au plus, entre, l'un de. Entrée *comparé à* : un autre nombre à la place de la valeur écrite |
| | **Calculer** | « la somme vaut 7 », « l'écart », « le plus grand des deux » | A + B · A − B · A × B · le plus petit · le plus grand |
| | **Valeur** | « la vitesse vaut 0,8 si…, sinon 0,2 » ; un nombre fixe | Valeur si actif, valeur sinon |
| | **Choisir** | « l'une ou l'autre, selon un oui/non » | Entre deux nombres · Entre deux oui/non |
| **Jeu** | **État du jeu** | « au début du niveau » ; « quand les objectifs sont atteints » | Début du niveau · Objectifs atteints (une étape précise : à droite) |

Un clic sur une famille ouvre ses blocs, chacun avec une ligne qui dit ce qu'il fait. Un bloc qui a des variantes les montre en boutons sous son nom : cliquez celle que vous voulez. Sous « Temps », à part, le **Délai d'un pas** : il ne sert qu'à fermer une boucle. Dans une fenêtre étroite, les cinq familles tiennent dans un seul bouton **+ Bloc**.

![La palette, ouverte sur un fil sélectionné](assets/automatiser/05-palette.jpg)

**Le bloc se place d'après ce qui est sélectionné**, et le menu le dit avant que vous ne choisissiez :

| Vous avez sélectionné | Le bloc… | Il reste à tirer |
|---|---|---|
| **Un fil** | **s'insère sur ce fil** : la source entre dans le bloc, le bloc entre dans la cible | rien (ou sa seconde entrée, pour un bloc à deux entrées) |
| **Un nœud qui émet** | est **branché à sa sortie** | le fil de sa sortie |
| Rien, ou un nœud qui n'émet pas | attend dans « Non reliés » | ses entrées et sa sortie |

**Ou glissez le bloc.** Appuyez sur un bloc du menu, tirez-le vers le graphe (son nom suit le pointeur, le menu se ferme) et relâchez :

- **sur un fil** : le bloc s'y insère ;
- **sur un nœud qui émet** : il se branche à sa sortie ;
- **ailleurs dans le graphe** : il attend dans « Non reliés ».

Le fil ou le nœud visé s'allume, et la barre d'état dit ce qui va se passer **avant** que vous ne relâchiez (« Relâchez : « Pendant N s » s'insère sur le fil… », ou « … ne convient pas ici : relâché, il attendra dans « Non reliés » »). **Échap**, ou relâcher hors du graphe, abandonne sans rien changer. Un simple clic garde son sens : le bloc se place d'après la sélection. Le glisser se fait à la souris ou au stylet, pas au doigt.

![Un bloc glissé de la palette vers un fil](assets/automatiser/16-glisser.jpg)

Un bloc ne s'insère que s'il convient au fil : un comparateur lit un nombre, il ne s'insère pas sur un fil oui/non. Le menu l'indique (« s'insère sur le fil », « se branche à la sortie », ou rien). Tout se fait en **une** étape : **Ctrl+Z** retire le bloc et rend le fil.

Le bloc naît **en coulisses** (calculé, jamais dessiné en jeu), sélectionné, ses réglages à droite. Pour qu'il soit visible du joueur, décochez « En coulisses » dans l'inspecteur ([guide des animations § 7](40-guide-animations.md#blocs-logiques--en-scène-ou-en-coulisses)).

**Changer un « Combiner » sur place.** Sélectionnez une porte ET, OU ou « une seule » : une liste apparaît dans la barre (« Toutes », « Au moins une », « Au moins 2 », « Au moins 3 », « Une seule »). Elle prend la place des familles de la palette, qui se replient dans **+ Bloc** tant que la porte est sélectionnée (dans un panneau étroit, elle prend celle du menu « Énigme ») : la barre garde sa hauteur, le graphe ne bouge pas sous le pointeur. Le bloc change de règle, ses fils restent ; un nom comme « Porte ET » ou « A ET B » suit. Le nombre d'entrées qu'il faut se règle aussi à droite, dans l'inspecteur (« Entrées actives qu'il faut », de 1 à 4).

**Combiner, de deux à quatre entrées.** Les entrées **a** et **b** comptent toujours : une porte « Toutes » dont **b** n'a pas de fil n'est jamais active. Les entrées **c** et **d** ne comptent qu'une fois reliées. « Toutes » demande toutes celles qui comptent ; « Au moins N », N d'entre elles ; « Une seule », exactement une. La scène **« Combiner et comparer »** du Lab (`?scene=combinaisons`) montre les trois lectures de trois interrupteurs, et un bouton à crans comparé à un seuil qui bouge.

![La scène « Combiner et comparer » relue en phrases](assets/automatiser/12-combiner.jpg)

**Comparer deux nombres.** Un fil sur l'entrée **comparé à** d'un comparateur réglé « égal », « au moins » ou « au plus » remplace la valeur écrite : le bloc compare ses deux entrées. La tolérance d'« égal » reste celle du bloc. « Entre » et « l'un de » gardent leurs valeurs écrites. L'entrée est repliée tant qu'elle est libre : pour y tirer un fil, relâchez le second nombre sur le corps du comparateur (sa première entrée étant prise), dépliez **Toutes les entrées**, ou écrivez « vaut autant que… » dans la phrase.

![« vaut au plus autant que… » dans la phrase](assets/automatiser/13-autant-que.jpg)

Les blocs d'une animation (contrôleur, lecteur d'état) ne sont pas dans la palette : la phrase les pose (« Lancer… », « est terminée »).

Sous les blocs de **Temps** (et tout en bas de **+ Bloc**), une ligne rappelle qu'un **enchaînement** — faire, attendre, faire — n'est pas un bloc : dans la phrase, c'est « alors **une suite d'actions…** » ([Enchaîner des actions](#enchaîner-des-actions--une-suite-dactions)) ; un mouvement s'écrit dans « Animer », où mène son bouton ([Passer à « Animer » et en revenir](#passer-à--animer--et-en-revenir)).

### Les blocs de temps, de mémoire et de nombres, en détail

![La scène « Temps, mémoire et nombres » dans l'atelier](assets/automatiser/06-blocs.jpg)

La scène **« Temps, mémoire et nombres »** du Lab (`?scene=automates`, ou Studio › scène « automates ») montre chacun de ces blocs dans un montage à jouer.

- **Temps, « après N s »** : la sortie s'allume quand l'entrée est restée active N secondes ; elle retombe avec l'entrée. C'est « depuis » dans la phrase.
- **Temps, « pendant N s »** : chaque déclenchement de l'entrée allume la sortie N secondes, même si l'entrée retombe avant, même si elle reste active après. Un nouveau déclenchement pendant ce temps relance la durée entière.
- **Temps, « toutes les N s »** : la sortie s'allume la première moitié de chaque durée, s'éteint la seconde. **Sans fil sur son entrée, il tourne dès le début du niveau** ; avec un fil, seulement tant que l'entrée est active, et il repart du début à chaque fois.
- **Retenir, entrée « inverser »** : chaque déclenchement change l'état — une plaque qui allume au premier passage, éteint au second. « Remettre à zéro » l'emporte sur « mémoriser », qui l'emporte sur « inverser ».
- **Compter** : le total part du minimum, monte de 1 par déclenchement de « compter +1 », descend de 1 par « compter −1 », s'arrête aux bornes (ou reboucle, si coché). Tant que « remettre à zéro » est actif, il vaut le minimum. Pour en faire un oui/non : un bloc **Comparer** à sa sortie.
- **Valeur** : sans fil sur son entrée, c'est un nombre fixe (la valeur « sinon ») à brancher sur un calcul ou une vitesse.
- **État du jeu** : « Début du niveau » est actif dès le premier instant et le reste ; « Objectifs atteints » le devient quand le dernier objectif du niveau est prouvé. Pour une **étape** précise des objectifs, choisissez « Une étape des objectifs » dans ses réglages et donnez l'identifiant de l'étape (Réglages niveau › Objectifs).

Ces blocs comptent des **déclenchements** : le passage d'inactif à actif. Une plaque sur laquelle le robot reste ne compte qu'une fois.

## Couper un fil, retirer un bloc

Cliquez sur le fil (il s'épaissit) : la barre d'état le relit comme une règle (« Quand « Plaque » est actif : Ouvrir « Porte » »). Puis **Couper le fil** ou la touche **Suppr**. Le bloc logique qui reste sans fil n'est pas supprimé : il retourne dans « Non reliés ». Pour retirer la règle **avec** les blocs qui ne servaient qu'à elle, passez par [« Supprimer la règle »](#modifier-une-règle-depuis-sa-phrase) ; la touche **Entrée**, sur un fil qui commande un objet, y mène.

Sélectionnez un **bloc logique** : le même bouton devient **Retirer le bloc** (la touche **Suppr** aussi, quand le graphe a le clavier). Le bloc est supprimé avec ses fils, et **le fil qu'il coupait est recousu** quand c'est possible : retirer un bloc « Temps » posé entre une plaque et une porte relie de nouveau la plaque à la porte, et la barre d'état le dit (« « Plaque » commande de nouveau « Porte » directement »). Rien n'est recousu quand le bloc avait plusieurs entrées reliées (une porte ET), ni quand sa source ne convient pas à ce qu'il commandait (un comparateur entre un nombre et un oui/non) : il est alors retiré avec ses fils, et la barre d'état en donne le nombre. **Ctrl+Z** rend le bloc et ses fils.

Les objets de la salle (bouton, porte, lampe) ne se retirent pas d'ici : supprimez-les dans « Construire ».

Avec **plusieurs nœuds sélectionnés** (voir ci-dessous), le bouton devient **Retirer N blocs** : chaque bloc logique de la sélection est retiré comme s'il l'était seul, fil recousu compris ; les objets de la salle restent, et la barre d'état le dit. Le tout fait une seule étape pour **Ctrl+Z**.

## Sélectionner plusieurs nœuds, dupliquer un montage

Trois portes qui s'ouvrent de la même façon : câblez la première, puis **dupliquez-la avec ses fils**.

**Sélectionner.**

- **Maj+clic** (ou Ctrl+clic) sur un nœud l'**ajoute** à la sélection ; le même geste sur un nœud déjà pris l'en **retire**.
- **Maj+glisser** sur le fond trace un **cadre** : les nœuds qu'il touche s'ajoutent à la sélection. Sans Maj, glisser le fond déplace toujours la vue.
- Un clic simple sur un nœud ne garde que lui ; un clic sur le fond vide tout.

Les nœuds pris sont entourés ; le nœud **actif** — le dernier cliqué — a le contour le plus épais : c'est lui dont les réglages sont à droite. Un cadre ajoute des nœuds sans changer le nœud actif. La sélection est la même que dans la vue 3D et dans l'arborescence (Maj+clic y marche aussi) : seuls les objets qui ont un nœud dans le graphe comptent ici. La barre d'état dit combien de nœuds sont pris et ce qu'on peut en faire.

![Trois nœuds sélectionnés](assets/automatiser/19-selection.jpg)

**Dupliquer.** Le bouton **Dupliquer** de la barre (deux carrés), ou **Ctrl+D** quand le graphe a le clavier. Un seul nœud se duplique aussi.

| Ce qui est copié | Ce qui ne l'est pas |
|---|---|
| Les nœuds sélectionnés, et les pièces qui leur sont attachées (comme « Coller » dans « Construire ») | Un **contrôleur d'animation** : une animation n'a qu'un contrôleur. La duplication est refusée, et dit lequel retirer de la sélection |
| Les fils **entre** deux nœuds sélectionnés | Les fils qui **sortent** de la sélection : l'entrée qu'ils commandent a déjà son fil |
| Les fils qui **viennent d'ailleurs** : la copie lit la même source que son modèle | Les pistes d'animation d'un objet animé |

Autrement dit : sélectionnez la plaque, la minuterie et la porte, et la copie est une seconde porte avec sa propre plaque ; sélectionnez seulement la minuterie et la porte, et la seconde porte obéit à **la même** plaque. Dans les deux cas le montage copié fonctionne tout de suite.

Les copies sont posées **25 cm plus loin** dans la salle, portent le nom de leur modèle suivi de « (copie) » — blocs en coulisses compris, pour qu'une phrase ne nomme pas deux compteurs de la même façon — et restent **sélectionnées** : passez dans « Construire » pour les mettre à leur place. La copie d'un bloc en coulisses reste hors de la vue 3D, comme son modèle. La barre d'état fait le compte (« 3 nœuds dupliqués avec 2 fils entre eux ; 2 fils venus d'ailleurs sont gardés… »). Une seule étape pour **Ctrl+Z**.

![Le montage dupliqué, relu en phrases](assets/automatiser/20-duplique.jpg)

**Copier, coller.** **Ctrl+C** puis **Ctrl+V**, le clavier sur le graphe : même résultat que « Dupliquer », sur ce qui a été copié — chaque collage 25 cm plus loin que le précédent. C'est le presse-papiers de « Construire » : collé dans la vue 3D, le même contenu arrive **sans** ses fils, comme avant ; collé sur le graphe, **avec**.

La duplication est refusée, avec le chiffre, si la salle dépasserait 150 objets ou 150 fils.

## Le graphe au clavier, le clic droit, renommer sur place

Cliquez le graphe (ou amenez-y le clavier avec Tab) : il se pilote alors **sans souris**. La barre d'état dit à chaque pas où vous êtes.

| Touche | Ce qu'elle fait |
|---|---|
| **Flèches** | Vont de nœud en nœud. À gauche et à droite, elles **suivent le signal** quand un fil part dans ce sens (la source de la première entrée, le nœud commandé le plus proche) ; sinon, et vers le haut ou le bas, elles vont au nœud voisin du dessin. Le nœud atteint est sélectionné, et le graphe vient sur lui |
| **Maj + flèche** | Ajoute le nœud atteint à la sélection ; il devient le nœud actif |
| **Ctrl+A** | Sélectionne tous les nœuds affichés (toute la salle, ou l'énigme choisie) |
| **Entrée** | Sur un nœud : prend son premier fil. Les flèches haut et bas passent alors d'un fil à l'autre (ceux qui entrent, puis ceux qui sortent) ; gauche et droite vont à un bout du fil. Sur un fil : ouvre sa règle. **Suppr** le coupe |
| **L** | **Tire un fil** depuis la sortie du nœud. Les flèches choisissent parmi les entrées **qui l'acceptent** (les entrées libres d'un nœud d'abord ; « à la place du fil déjà là » quand l'entrée est prise) ; **Entrée** relie, **Échap** abandonne |
| **F2** | Renomme le nœud, là où son nom est écrit. Entrée garde le nom, Échap l'abandonne |
| **Menu** ou **Maj+F10** | Ouvre le menu de ce qui est sélectionné |
| **+**, **−**, **0**, **Ctrl+F**, **Ctrl+D**, **Ctrl+C**, **Ctrl+V**, **Suppr** | Comme avant : zoom, recherche, dupliquer, copier, coller, retirer |

![Un fil tiré au clavier : l'entrée visée est en surbrillance, la barre d'état compte les entrées possibles](assets/automatiser/21-fil-au-clavier.jpg)

Pendant le test, les flèches choisissent un nœud **sans le forcer** (ses commandes viennent dans la barre) ; **Espace** ou **Entrée** le force ou le relâche, comme un clic.

**Sur le graphe, le clavier ne déplace plus rien dans la salle.** Dans « Construire », les flèches et Page préc./suiv. déplacent l'objet sélectionné d'un pas de grille, R le tourne, K le lie à un autre ; ces touches agissaient aussi quand le clavier était sur le graphe, sans que rien ne le montre. Ici, les flèches parcourent le graphe et les autres sont sans effet (la barre d'état le dit).

**Le clic droit** ouvre le menu de ce qui est sous le pointeur, chaque ligne avec la touche qui fait la même chose :

- sur **un nœud** : Renommer, Tirer un fil de sa sortie, Brancher un bloc à sa sortie…, Dupliquer avec ses fils, Montrer dans la salle, Retirer le bloc ;
- sur **un fil** : Insérer un bloc…, Inverser (insérer un NON), Modifier sa règle, Couper le fil ;
- sur **le fond** : Ajouter un bloc…, Tout sélectionner, Chercher un nœud…, Taille réelle ;
- pendant le test, sur un nœud : Pourquoi ce nœud ?, Forcer ou commander.

Une ligne grisée ne fait rien et dit pourquoi dans sa bulle (« Un objet de la salle se supprime depuis « Construire » »). Le menu se parcourt aux flèches ; Échap le ferme.

![Le menu d'un nœud](assets/automatiser/22-menu-du-noeud.jpg)

**Renommer sur place** : F2, un double-clic sur le nœud, ou « Renommer » dans son menu. Le nouveau nom est celui de l'objet partout : arborescence, inspecteur, phrases de « Règles ».

**Le menu de la palette ne cache plus ce qu'il vise.** Ouvert pour un fil ou un nœud sélectionné, il se place du côté du panneau qui le laisse en vue.

## Relire la salle en phrases : « Règles »

Le bouton **Règles**, à droite de la barre, remplace le graphe par la liste de tout ce que la salle fait, **en phrases entières**, énigme par énigme. Chaque phrase traverse les blocs : portes, durées, seuils et mémoires sont redits en mots.

![La vue « Règles »](assets/automatiser/09-regles.jpg)

> Quand (« Plaque » est actif et « Levier » est inactif) depuis 2 s : Allumer « Lampe » pendant 5 s
>
> Quand au moins 2 de ces 3 conditions sont vraies : « Plaque A » est actif, « Plaque B » est actif, « Plaque C » est actif : Ouvrir « Porte »

- **Cliquez une phrase** : le graphe revient, son fil est sélectionné — prêt à être coupé, ou à recevoir un bloc.
- **Le crayon**, à droite de chaque phrase, l'ouvre pour la [modifier](#modifier-une-règle-depuis-sa-phrase) (en édition seulement).
- **À vérifier**, en tête, liste ce qui semble inachevé ; le nombre est rappelé en pastille sur le bouton. Cliquez une ligne : le bloc est montré dans le graphe.
- **Pendant le test**, les phrases dont la condition est vraie sont marquées d'un trait turquoise.

Ce que « À vérifier » signale :

| Message | Ce que cela veut dire |
|---|---|
| « X » : son entrée « … » n'est pas reliée | Un bloc attend un signal qu'il ne recevra jamais (une porte à une seule entrée reliée, un comparateur sans nombre) |
| « X » attend l'entrée « … », que rien ne commande : l'ordre ne peut pas être fait | Un bloc « Ordre » dont un pas n'a pas de fil |
| « X » : son entrée n'est pas reliée, il ne se déclenchera jamais | Un bloc « Temps » (après, pendant) sans source |
| « X » ne commande rien : son résultat ne sert à aucune règle | Un bloc dont la sortie n'est lue ni par un fil ni par un objectif |
| « X » demande N entrées actives et n'en a que M de reliées : il ne sera jamais actif | Une porte « Au moins 3 » qui n'a que deux fils |
| « X » a un contrôleur (« … »), mais aucun signal n'arrive sur « Démarrer » : elle ne jouera jamais | Une animation qui ne démarre pas avec le niveau et dont le contrôleur n'a qu'« arrêter » ou « autoriser » de relié. La même remarque est dans le diagnostic d'« Animer » |

Ce sont des **remarques**, pas des erreurs : la salle se joue quand même. Un bloc « Temps » réglé « toutes les N s » sans entrée n'est pas signalé (il tourne dès le début du niveau, c'est voulu), ni le contrôleur d'une animation dont personne ne lit la sortie.

### Modifier une règle depuis sa phrase

Cliquez le **crayon** d'une phrase : elle devient son propre formulaire, avec les mêmes mots. Ce qui se règle y est une case, à l'endroit où la phrase le dit.

![Une règle ouverte dans « Règles »](assets/automatiser/17-modifier.jpg)

| Dans la phrase | Ce qui se change | Bornes |
|---|---|---|
| « depuis **3** s », « pendant **5** s », « toutes les **2** s » | la durée du bloc « Temps » | de 0,1 à 120 s |
| « **vaut au moins** **3** » | la question du comparateur (vaut, vaut au moins, vaut au plus) et sa valeur | — |
| « est entre **2** et **4** » | les deux valeurs ; la première reste au plus égale à la seconde | — |
| « a été déclenché **3** fois » | le nombre de fois | de 2 à 16 |
| « au moins **2** de ces 3 conditions » | le nombre de conditions demandées. À 1, la phrase se relit « ou » ; au nombre de conditions, « et » — la case n'y est plus : Ctrl+Z, ou le choix du bloc « Combiner » dans le graphe, y ramène | de 1 au nombre de conditions |
| « à **0,8** (sinon **0,2**) » | les deux valeurs du bloc « Valeur » | de −9999 à 9999 |
| l'action (« Ouvrir « Porte » ») | ce que la règle commande : une liste des **entrées libres** qui conviennent à son signal | — |

- **Chaque changement est appliqué tout de suite** (Entrée, ou en quittant la case) et compte pour **une** étape d'annulation. La barre d'état relit la règle telle qu'elle est devenue. Une valeur hors bornes est refusée, la barre d'état dit pourquoi, et la case reprend la valeur de la salle.
- **Le nom du bloc suit** quand c'est le Studio qui l'avait donné (« Manette ≥ 2 » devient « Manette ≥ 3 ») ; un nom que vous avez choisi est gardé.
- **Changer ce que la règle commande** déplace le bout de son fil : la condition, la durée, la mémoire ne bougent pas. Seules les entrées **libres** d'objets et d'animations sont proposées : déplacer une règle ne coupe jamais celle d'une autre. Si la liste est grisée, rien d'autre n'est libre — supprimez d'abord la règle qui tient l'entrée voulue.
- **Supprimer la règle** coupe son fil **et retire les blocs en coulisses qui ne servaient qu'à elle**, en remontant : la minuterie, la mémoire, la porte, le comparateur, et jusqu'à un compteur si plus rien d'autre ne le lit. La barre d'état les nomme. Un bloc qu'une autre règle ou un objectif lit encore est gardé, comme un bloc logique posé dans la salle (visible en 3D). **Ctrl+Z** rend tout. « Couper le fil », dans le graphe, ne retire que le fil.
- **Montrer** revient au graphe, le fil de la règle sélectionné. **Terminé** ou **Échap** referme le formulaire. Dans le graphe, **Entrée** sur un fil sélectionné qui commande un objet rouvre sa règle ici.

**Un réglage partagé.** Le Studio ne retient pas quelle phrase a posé quel bloc : la case que vous changez **est** le réglage du bloc. Quand deux règles lisent le même bloc — le même seuil posé au même nombre, une règle à deux actions — elles changent **ensemble**. La case est alors soulignée de pointillés, le formulaire le dit avant, la barre d'état après (« Règle modifiée, et une autre avec elle (même bloc « … ») »).

![Un réglage lu par deux règles](assets/automatiser/18-partage.jpg)

Pour donner à une seule des deux règles un seuil à elle : supprimez-la et récrivez-la par la phrase avec la nouvelle valeur — une question différente pose un comparateur différent.

Ce qui ne se change pas d'ici : la **source** d'une condition, « est actif » en « est inactif », « et » en « ou », l'ajout ou le retrait d'une condition, « et le garder » en « pendant… ». Pour cela, récrivez la règle par la phrase, ou retouchez le montage dans le graphe.

## Essayer et commander le jeu

**Tester** lance le niveau sans quitter l'atelier : le jeu prend toute la fenêtre et le panneau se replie en une barre (2026-12-06). Le bouton de repli, à droite de la barre, déplie le graphe dessous pour suivre les signaux ; chaque nouveau test repart replié. **Éditer** rouvre l'atelier comme il était.

![Le graphe pendant que le niveau joue](assets/automatiser/02-test.jpg)

- Un fil **allumé** porte un signal ; un fil sombre n'en porte pas. La valeur de chaque nœud est écrite à droite de son nom (actif, inactif, cran, nombre).
- On ne modifie pas le câblage pendant le test : **Éditer** ramène à l'atelier.
- **Règles** reste disponible : les phrases dont la condition est vraie y sont marquées.

La barre de la règle laisse la place aux **commandes du jeu** :

![Les commandes du jeu pendant le test](assets/automatiser/04-test-commandes.jpg)

| Commande | Effet |
|---|---|
| **Pause** / **Reprendre** | Fige le jeu ; le graphe garde ses valeurs. Forcer un signal reste possible pendant la pause |
| **Un pas** | Pendant la pause : avance d'un seul pas de simulation, pour suivre un enchaînement |
| **× 0,25 … × 2** | Vitesse du jeu, pour ce test seulement |
| **Lancer…** | Fait partir tout de suite une animation, une cinématique ou une action du robot |

**Cliquez un nœud** : ses commandes viennent dans la barre, avec sa valeur. La barre ne change pas de hauteur pour autant, et le graphe ne bouge pas sous le pointeur : dans une fenêtre large, tout tient sur une ligne ; dans une fenêtre plus étroite, les commandes du nœud ont leur propre ligne, présente dès le début du test.

- Un objet **oui/non** (capteur, bouton, mais aussi porte ou lampe) : le clic le **force** dans l'autre sens (drapeau ⚑), un second clic le relâche. Dans la barre : **Actif**, **Inactif**, **Relâcher**. Forcer une lampe « active », c'est l'allumer à la main, quoi que disent ses entrées.
- Un objet qui émet un **nombre** (levier, sélecteur, coulisse) : entrez la valeur, puis **Tenir** (ou Entrée). **Relâcher** la rend au jeu. C'est la valeur brute du signal : un cran pour un levier ou un sélecteur, des radians pour un miroir, 0 à 1 pour une coulisse.
- Le **contrôleur d'une animation** : **Lancer**, **Arrêter**, **Pause**, **Début**, et son état (en attente, en cours à 1,2 s, en pause, terminée, ce qu'elle attend).

**Lancer à la main, c'est faire arriver le déclencheur.** Si un contrôleur retient l'animation — elle attend « démarrer », ou « autoriser » est faux —, le Studio tient *actif* ce qui la commande (drapeau ⚑ sur ce nœud), au lieu de la faire partir dans son dos : le contrôleur l'arrêterait aussitôt. Conséquence voulue : tout ce que ce même signal commande réagit aussi, comme en jeu. **Arrêter** relâche ces signaux. Une animation que rien ne retient part directement.

### « Pourquoi ce nœud ? »

Pendant le test, le bouton **?** (« Pourquoi ce nœud ? ») change ce que fait un clic : tant qu'il est enfoncé, **cliquer un nœud l'explique et ne force rien**. Un panneau s'ouvre à côté du graphe : une phrase résume l'état du nœud, puis l'arbre de ce qui le commande, avec la valeur de chaque signal et, pour ce qui bloque, ce qui manque. Les objets cités se cliquent, pour remonter d'un cran vers la cause. Le **×** du panneau, ou un second clic sur le bouton, rend au clic son effet habituel.

![« Pourquoi ce nœud ? » pendant le test](assets/automatiser/10-pourquoi.jpg)

C'est la même explication que celle du Studio hors de l'atelier (« Pourquoi ? » sur un objet), lue dans le jeu tel qu'il est à cet instant ; elle se met à jour quand vous cliquez un autre nœud, pas en continu.

Rien de tout cela n'est écrit dans la salle ; revenir à l'éditeur, ou quitter l'atelier, relâche tout et remet la vitesse normale.

## Régler la place

En édition, **Automatiser** occupe toute la hauteur du centre. À gauche, **Logique** ouvre la fiche d’une réaction en repliant la liste en double. **Afficher la liste** redonne accès aux modèles et aux autres réactions. À droite, l’inspecteur montre la salle. Choisissez un objet dans l’arborescence puis **Cadrer** pour le retrouver.

**Vue 3D** ou **Agrandir la vue 3D** ouvre une fenêtre. Glissez sa poignée ou utilisez les flèches sur celle-ci. Dans la scène, cliquez pour sélectionner, glissez pour tourner, glissez avec le bouton droit pour déplacer la caméra et utilisez la molette pour zoomer. Le cube change l’angle. Échap ou **Fermer** rend la vue à l’inspecteur. Pour déplacer un objet, revenez à **Construire**.

Dans l’inspecteur, **Replier** libère de la place pour les propriétés. **Agrandir la vue 3D** reste disponible et la fenêtre suit la sélection même si vous changez de pièce. Fermer la fenêtre conserve le repli. Utilisez **Afficher l’aperçu** pour retrouver la miniature et ses commandes.

**Plan 2D** partage le centre avec le plan. La poignée au-dessus du graphe change alors sa hauteur (mémorisée). Le bouton **Ajuster** fait tenir toute la largeur du graphe dans le panneau ; le chevron replie le panneau. La molette fait défiler ; glisser le fond déplace la vue. Le zoom, la recherche et le chemin d'un signal sont décrits [plus bas](#se-repérer-dans-un-grand-graphe).

Avec le plan, **Atelier en grand** donne plus de hauteur au graphe. Ce choix reste mémorisé pour le test. En édition, **Focus** masque temporairement les deux volets. **Vue 3D** reste disponible en Focus lorsque le plan est fermé.

![Le graphe en grand](assets/automatiser/11-grand.jpg)

## Se repérer dans un grand graphe

**Zoomer.** Trois façons, de 40 % à 160 % :

- **Ctrl + molette** sur le graphe (ou pincer sur un pavé tactile) : le zoom se fait autour du pointeur ;
- les boutons **−** et **+** de la ligne d'état, sous le graphe ; entre les deux, le pourcentage — **cliquez-le pour revenir à 100 %** ;
- les touches **+**, **−** et **0** quand le graphe a le clavier (cliquez-le d'abord) ; le reste du clavier est décrit [plus haut](#le-graphe-au-clavier-le-clic-droit-renommer-sur-place).

Le zoom est mémorisé. **Ajuster** suit la largeur du panneau ; zoomer à la main en sort, à partir de l'échelle affichée.

**Suivre un signal.** Laissez le pointeur un instant sur un nœud : **ce qui l'alimente et ce qu'il alimente ressortent**, fils compris ; le reste du graphe s'estompe. Écartez le pointeur, tout revient. Un nœud relié à rien n'estompe rien.

![L'amont et l'aval d'un nœud](assets/automatiser/14-amont-aval.jpg)

**Chercher un nœud.** Le champ **Chercher…** de la ligne d'état, ou **Ctrl+F** depuis le graphe. Tapez un morceau du **nom** (« voyant »), du **réglage** écrit sur le nœud (« ≥ 6 », « pendant ») ou du **type** (« comparateur », « minuterie ») — sans vous soucier des accents ni des majuscules ; plusieurs mots doivent tous s'y trouver. Les nœuds trouvés ressortent, le premier est amené en vue, et le compte s'affiche (« 1/6 »). **Entrée** sélectionne le nœud montré, puis passe au suivant ; **Maj+Entrée** revient au précédent ; **Échap** efface la recherche. La recherche porte sur ce que le menu **Énigme** affiche. Pendant le test, Entrée montre le nœud sans le forcer.

![La recherche d'un nœud](assets/automatiser/15-chercher.jpg)

**Le budget de la salle** est écrit à droite de la barre d'état : « 12 nœuds · 9 fils · salle 31/150 objets, 9/150 fils » (dans un panneau étroit, seule la fin reste : « 31/150 objets, 9/150 fils »). Une salle contient au plus 150 objets et 150 fils, **blocs en coulisses compris** : chaque morceau d'une phrase (« depuis », « pendant », une condition de plus) en coûte un. Le compte change de couleur (rouge clair) à partir de 90 %.

## Passer à « Animer » et en revenir

Les deux ateliers parlent de la même chose par deux bouts : « Animer » écrit **ce que fait** une animation, « Automatiser » dit **quand** elle part et ce qui se passe **quand elle finit**.

- **D'ici vers l'animation.** Clic droit (ou touche Menu) sur un contrôleur ou un bloc de lecture d'animation → **Ouvrir « … » dans « Animer »**. L'atelier « Animer » s'ouvre sur cette animation. Le bouton sous les blocs de « Temps » fait de même ; sans bloc d'animation sélectionné, il ouvre « Animer » là où vous l'aviez laissé.
- **De l'animation vers ici.** Dans « Animer », l'onglet **Logique** commence par les règles de l'animation **en phrases**, les mêmes que dans « Règles » : d'abord celles qui la commandent, puis (en pointillé) celles qui la lisent, même à travers des portes. Cliquez une phrase : « Automatiser » s'ouvre sur le bloc que la règle commande. **Voir dans « Automatiser »** l'ouvre sur le contrôleur de l'animation.
- **Les mêmes remarques.** Un contrôleur dont « Démarrer » n'a pas de fil est signalé dans « À vérifier », avec la phrase du diagnostic d'« Animer ». Pendant l'essai, l'état d'un contrôleur sélectionné dit ce qu'il attend par son nom (« attend « Bouton vert » »).

![L'onglet « Logique » d'« Animer » : les règles de l'animation en phrases](assets/automatiser/24-animer-logique-en-phrases.jpg)

Le passage se fait **en édition**. Pendant l'essai, le menu d'un nœud ne le propose pas : ouvrir un atelier ramène à l'édition, et arrêterait la partie.

## Ce que l'atelier ne fait pas (encore)

- Déplacer un nœud à la main : la disposition est calculée.
- Montrer ce que vous n'avez pas câblé vous-même : un laser qui atteint un capteur, une zone qui ouvre une porte automatique posée par le plan apparaissent seulement s'ils passent par une liaison.
- Ajuster le graphe en hauteur : « Ajuster » suit la largeur. Pour une vue d'ensemble, dézoomez.
- Retirer un seul nœud d'une sélection **au clavier** : Maj + flèche ajoute, Ctrl+A prend tout, Échap vide ; pour en retirer un, Maj+clic.
- Choisir **au clavier** l'entrée exacte d'un fil parmi beaucoup : les flèches les passent une à une, dans l'ordre du dessin. Dans une grande salle, la phrase « Quand… alors… » est plus rapide.
- Ouvrir le menu d'un nœud **au doigt** : il demande un clic droit ou la touche Menu. Les boutons de la barre font les mêmes choses.
- Replier une bande, régler un bloc dans une bulle près du nœud, ranger la palette en colonne : non faits (actions B8, B10 et B5 de [docs/44](44-critique-automatiser.md)).
- Dupliquer un montage **avec son animation** : le contrôleur et les pistes ne se copient pas d'ici ; dupliquez l'animation dans « Animer », puis reliez-la.
- Coller un montage dans **une autre salle** : le presse-papiers ne quitte pas la salle ouverte.
- Suivre un signal ou glisser un bloc au doigt : le survol et le glisser demandent une souris ou un stylet. Le clic sur un bloc de la palette, lui, marche partout.
- Créer ou modifier une animation : cela reste dans « Animer ». Ici on dit seulement **quand** elle part et ce qui se passe **quand elle finit**. Un enchaînement d'actions sur des objets (« faire A, attendre 2 s, faire B ») s'écrit d'ici, par [une suite d'actions](#enchaîner-des-actions--une-suite-dactions) ; un **mouvement**, une caméra, une courbe s'écrivent dans « Animer », où mènent le menu d'un contrôleur et la palette.
- Dans une suite d'actions : régler un nombre, brancher (« si… sinon »), répéter une partie seulement.
- Passer à « Animer » **pendant l'essai** sans arrêter le niveau : ouvrir un atelier ramène à l'édition.
- Choisir le mode d'un contrôleur depuis la phrase : elle crée un contrôleur « déclenché par des impulsions ». « Suit le signal » (porte, barrière) se règle dans l'inspecteur, à droite, ou dans l'onglet « Logique » d'« Animer ».
- **Changer la structure d'une règle depuis sa phrase** : ses durées, ses seuils, ses valeurs et ce qu'elle commande [se modifient dans « Règles »](#modifier-une-règle-depuis-sa-phrase) ; sa source, ses mots (« est inactif », « et », « ou ») et le nombre de ses conditions, non. Le Studio ne retient pas qu'une phrase a posé tel bloc : il relit le câblage tel qu'il est.
- **Donner à une seule règle un réglage que deux règles partagent** : la case modifie le bloc, donc les deux. Supprimez l'une et récrivez-la.
- **Mélanger « et » et « ou » dans une même phrase** (« A et (B ou C) ») : écrivez d'abord « B ou C » vers un bloc, ou posez la porte par la palette, puis reprenez-la comme source. La vue « Règles » sait relire ces montages, avec des parenthèses.
- Plus de quatre conditions dans une phrase, ou plus de quatre entrées sur une porte : enchaînez deux portes.
- Comparer un nombre à un autre avec « entre » ou « l'un de » : ces deux modes gardent leurs valeurs écrites.
- Compter les entrées actives comme un **nombre** (« combien de plaques sont pressées ? ») : « Au moins N » répond par oui ou non. Pour un total, additionnez des blocs « Valeur ».
- Plus d'une action après « sinon », ou une durée différente par action demandée d'un seul geste : « + … » règle la dernière action ; les autres se changent ensuite, chacune par son menu.
- Remettre à zéro un « N fois » depuis la phrase : le bloc « Ordre » qu'elle pose a une entrée « remettre à zéro », mais c'est à vous d'y tirer un fil. Pour un total qui se lit comme un nombre, ou qui redescend, posez un bloc « Compter ».
- Réutiliser un bloc de temps, un compte ou une mémoire : chaque règle pose les siens. Sont partagés : l'inverseur d'une source, le comparateur qui pose la même question au même nombre, le contrôleur et le lecteur d'état d'une animation.
- Régler le rapport allumé/éteint de « toutes les N s » : c'est moitié-moitié.
- Garder le graphe haut avec une longue phrase sur un petit écran : chaque ligne de la phrase prend sur le graphe (à 1024 × 600, une phrase à quatre conditions, deux actions et un « sinon » ne laisse au graphe qu'environ 70 px de haut ; passez en « Graphe en grand »).
- Rejouer un test : les commandes du jeu (forcer, lancer, pause) ne sont ni enregistrées ni rejouées.

### Écrire une réaction sur un petit écran

1. Dans **Automatiser → Réactions**, ouvrez une réaction. Activez **Focus** pour masquer les volets et agrandir la fiche. Le bouton **Masquer la liste** en haut de la fiche libère le reste de la largeur.
2. Choisissez **Quand** pour préciser le déclencheur, **Seulement si** pour ajouter une condition facultative, puis **Faire** pour ordonner les actions. Chaque accès place le focus sur le titre. Tab atteint ensuite les commandes du bloc. **Nom** revient au titre modifiable. **Options** déplie les réglages.
3. Dans **Faire**, utilisez les flèches gauche et droite pour passer de **Liste** à **Résumé** puis **Chronologie**. Les mêmes flèches changent d’onglet lorsqu’un onglet a le focus. Début et Fin rejoignent les deux extrémités.
4. Ctrl+F ou Cmd+F rouvre la liste et place le curseur dans la recherche. Désactivez **Focus** pour retrouver les volets. Dans la disposition avec plan, sur la poignée de hauteur, les flèches haut et bas ajustent le panneau et Début ou Fin le placent au minimum ou au maximum.

### Suivre un objet sur plusieurs étages

Dans **Automatiser**, choisissez un objet de la salle rouge dans l’arborescence de **Complexe**. La vue 3D de droite cadre sa pièce et affiche son nom et son étage. Choisissez ensuite le terminal de sortie à l’étage de ZIA. La caméra suit la nouvelle pièce. Les cibles des autres pièces restent disponibles pour construire une règle à distance.

**Voir tout** rétablit la vue d’ensemble en respectant les objets déjà cachés. **Isoler** réactive le suivi. Ces commandes existent dans l’inspecteur et dans la fenêtre 3D. Le filtre **Pièce du plan** dans Mixte reste un choix indépendant qui agit sur la liste. Sans plan ou sans pièce identifiable, la vue conserve le contexte du niveau.

### Retrouver une règle depuis Logique

Dans le volet gauche, saisissez un nom d’objet ou un mot de la règle. Les sections correspondantes s’ouvrent temporairement. Le compteur indique combien de lignes correspondent sur le total du niveau. Si la sélection limite la recherche à un objet sans résultat, choisissez **Chercher dans tout le niveau** pour conserver le texte et la sélection 3D.

Les flèches haut et bas parcourent les résultats. Entrée ouvre la ligne choisie, ou la première depuis le champ. Depuis une ligne, Échap revient au champ. Dans le champ, Échap efface le texte et rétablit les sections repliées.

Depuis un résultat de réaction dans **Logique**, Entrée ouvre la fiche et place le focus sur **Nom**. Entrée à nouveau permet de modifier le titre. Depuis les boutons de navigation de la fiche, Échap retrouve la ligne dans Logique si le volet est ouvert. Si le résultat a disparu après une modification, le curseur revient dans la recherche.

### Créer pas à pas depuis un interrupteur ou un capteur

1. Dans **Arborescence**, sélectionnez l’objet qui doit déclencher la réaction, puis ouvrez **Logique**. Cochez **Seulement** pour retrouver son résumé si nécessaire.
2. Ouvrez **Choisir une cible**. Choisissez l’événement dans **Quand**, puis la **Cible** et l’action dans **Faire**. Les cibles sont regroupées par pièce quand le plan le permet. Une entrée déjà commandée par un fil reste indisponible.
3. Relisez la phrase. **Annuler** ou Échap ferme le guide sans écrire la réaction. **Créer la réaction** ouvre sa fiche pour ajouter des conditions, des délais et des actions supplémentaires. Une annulation suffit pour retirer la création tant que la fiche n’a pas été modifiée.

Dans **Complexe**, essayez l’Interrupteur de la dalle de l’étage de ZIA puis le Jingle d’accueil, avec l’action Donner une impulsion. La vue 3D peut rester centrée sur l’étage.

### Partir de la porte à ouvrir

Sélectionnez **Porte libre** dans la salle Réactions. Dans **Logique**, ouvrez **Choisir un déclencheur**. Choisissez **Interrupteur libre**, puis **est actionné** et **Basculer**. Vérifiez la phrase avant de créer la réaction. Vous pouvez aussi choisir l’action en premier et essayer plusieurs déclencheurs sans la perdre.

Le choix du déclencheur couvre tout le niveau. Certains objets comme le Jingle d’accueil proposent les deux parcours. **Choisir une cible** part de leur événement. **Choisir un déclencheur** permet de les commander. Changer de parcours ferme le précédent et efface ses choix non enregistrés.

### Retrouver un objet parmi plusieurs pièces

À partir de sept choix, le guide affiche un filtre au-dessus de la liste. Essayez **etage dalle** dans Complexe depuis le Jingle d’accueil. Vous pouvez mélanger des mots du nom, de la pièce et de l’identifiant, dans n’importe quel ordre et sans accents.

- **Entrée** choisit le résultat unique ou place le focus sur la liste quand il reste plusieurs choix. La création demande toujours une confirmation distincte.
- **Échap** dans un filtre rempli l’efface. Échap avec un filtre vide ferme le guide.
- Sous le choix, vérifiez l’identifiant complet et la pièce si elle est connue. Une recherche qui exclut cet objet efface la sélection et bloque la création jusqu’au prochain choix.
