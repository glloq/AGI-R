# Le Lab, atelier par atelier

Le Lab est l'outil de l'auteur : construire un niveau, le tester, l'exporter. Adresse : `/AGI-R/Lab` (pièce vide) ou `/AGI-R/Lab/<niveau>`. Les règles d'interface (où va un réglage, ordre de l'inspecteur, mots à employer) sont dans la [norme du Lab](../103-norme-du-lab.md) : à suivre pour toute modification. Pour partir d'un besoin : [capacités](capacites.md).

## Commun à tous les ateliers

- **Barre du haut** : Annuler, Rétablir, Charger, Exporter, Nouveau niveau, Tester, les sept ateliers, Plan, Réglages du niveau, Aide.
- **Aide** joue la visite de l'onglet ouvert : la zone expliquée reste éclairée, une carte la commente, puis viennent les raccourcis, « Tout le tuto » et les commandes de R-01. Pendant un test, elle ouvre les commandes. Les étapes sont dans `src/content/lab-guide.ts` : une zone déplacée ou un outil changé se corrige là ([docs/247](../247-aide-du-lab.md)).
- **Gauche** : ce qu'on ajoute ou cherche. **Centre** : la vue ou le graphe. **Droite** : l'inspecteur de l'objet choisi.
- La sélection suit d'un atelier à l'autre. Une remarque ou un lien ouvre l'atelier où le point se règle ([docs/140](../140-coherence-du-lab.md)).
- Le **plan 2D** remplace la vue 3D quand la hauteur ne compte pas.
- Clic molette tenu : tourner. Clic droit : glisser la vue. Maj, ou Ctrl sous Firefox : l'autre mode de caméra.
- Un brouillon est gardé dans le navigateur. « Exporter » est la vraie sauvegarde.

Les noms affichés et les ids du code diffèrent parfois : **Orchestrer** est `automatiser`, **ZIA** est `terminaux`, le dossier d'Orchestrer est `automation-editor`, celui de ZIA `terminal-editor`.

## Construire

À gauche, trois onglets : **Arborescence** (par pièce), **Catalogue** (objets à glisser), **Outils** (ce qui se trace ou se règle en le posant).

| Famille | Outils |
|---|---|
| Architecture | Pièces, Murets, Lampes, Tracés lumineux, Conduits, Portes et trappes, Fenêtres, Escaliers et ascenseurs |
| Affichage et médias | Affiches et papiers, Écrans, Projecteurs, Haut-parleurs, Caméras, Ambiances sonores, Notes d’auteur |
| Interactions | Départ et sortie, Actionneurs, Plateformes, Mini-jeux, Personnages, Pièges de téléportation |
| Déco et construction | Garniture, Industrie, Électrique, Tuyaux, Rambardes et cordons, Marquage |

Tous les outils se manient pareil, et l'inspecteur le dit tant que rien n'est choisi : **poser** (une tuile cliquée suit la souris dans la vue, la molette la tourne, chaque clic en pose une, Échap arrête (docs/250) ; glissée, elle va là où on la lâche ; Entrée sur une tuile la pose au centre de la vue ; un tracé se fait point par point), **choisir** (un clic dans la vue ou dans la liste « du niveau » de l'outil), **régler** (à droite, une seule fiche à la fois). Un escalier ou un ascenseur ajoute l'étage du dessus s'il manque.

Dans l'arborescence, **Lumière du niveau** (en tête) ne règle que la base commune : ciel, soleils, ombres. Les lampes d'une pièce sont dans la partie **Lumière** de cette pièce, et nulle part ailleurs : un clic sur la ligne règle l'ambiance de la pièce, sa flèche montre ses lampes.

Maj + glisser choisit des objets au cadre, Maj + clic un par un ; une barre au bas de la vue les met à égale distance, côte à côte, ou les remplace ([docs/233](../233-ranger-et-remplacer.md)). Le clic droit glisse la vue à la même hauteur, Ctrl + clic droit la monte et la descend aussi.

Les points posés se manipulent de la même façon dans tous les outils ([docs/191](../191-points-3d-memes-gestes.md)). Le trajet du personnage choisi se voit dans la vue, un trait avec ses points à tirer. Les boîtes de collision d'un objet, fixe ou que R-01 pousse, traîne ou porte à deux bras, se dessinent sur lui, dans la vue 3D ([docs/208](../208-dessiner-les-boites-de-collision.md)). Le rangement des objets est expliqué dans [docs/182](../182-ranger-les-objets.md).

## Animer

- L'atelier s'ouvre **par étapes** ([docs/248](../248-animer-par-etapes.md)) : choisir un objet montre ses animations ; « + Nouvelle animation » part de sa pose actuelle ou d'un mouvement tout prêt ; chaque étape a son image, son nom, sa pose, son temps, sa pause, son allure et son son ; « Quand … jouer … » dit ce qui la lance.
- Une pose changée dans la vue ou à droite est écrite aussitôt dans l'étape choisie, et là seulement.
- **Timeline détaillée** ouvre les volets complets ; « ‹ Étapes » en revient. Une animation de plusieurs objets, de caméra ou de R-01 s'y ouvre directement.

Dans la timeline détaillée :

- À gauche, les animations par usage : Ambiance, Mécanismes, Séquences, Cinématiques, Robot. Puis les trajets et les caméras virtuelles.
- Au centre : **Comportements** (mouvements prêts), **Cycles**, **Timeline**, **Robot**, **Logique** (ce qui lance l'animation), **Diagnostic**.
- La vue 3D est en haut de l'inspecteur et suit l'objet choisi. « Vue 3D », à droite de l'en-tête, la met au centre au-dessus des animations, ou l'en retire. Les animations restent toujours visibles.
- On pose l'objet dans la vue et on enregistre une clé, ou on choisit un comportement tout fait. Les objets articulés ont un curseur par articulation.
- Comment une clé est atteinte : une allure de la liste, ou **Dessinée**, une courbe tracée à la souris. **Voir tourner** (Cycles) fait entendre le niveau depuis l'endroit que la vue regarde.
- Animer dit **comment** ça bouge. Orchestrer dit **quand**.
- Détail : [docs/248](../248-animer-par-etapes.md), [docs/39](../39-atelier-animation.md), [docs/127](../127-animer-ux.md), [docs/190](../190-finition-des-onglets.md), [docs/227](../227-sons-et-courbes-dans-animer.md).

## Personnages

- Le corps des personnages, sans le niveau : R-01, robots mobiles, CLERK, Z-PET, robot chien, slimes. Aucun déplacement ici.
- À gauche, tous les personnages (ceux du niveau, puis ceux à y poser), leurs **humeurs** (calme, en colère, phases d'un boss) et **tous leurs mouvements** : se déplacer, regard, au repos, réactions, gestes. ▶ les joue.
- Un mouvement d'origine se modifie : rythme, ampleur, étape par étape et pièce par pièce, pour toutes les humeurs ou une seule. « Revenir à l'original » le rend.
- **Regard et repos** : ce qu'il regarde, comment il respire, ses petits mouvements de temps en temps. Un mouvement peut avoir des **variantes**, tirées au hasard en jeu.
- **Combat** : l'avertissement avant un tir, les points faibles, le nombre de tirs encaissés. Dans une humeur, un personnage peut être **vaincu, en panne ou endormi**. **Schéma** montre ses humeurs et ce qui mène de l'une à l'autre.
- **Son caractère** : partir d'un modèle (peureux, joueur, gardien, agressif), voir de dessus ce qu'il **voit et entend**. Humeurs toutes prêtes, dont « Se souvient de R-01 ».
- Chaque mouvement dit où il est **utilisé**, se **copie** vers un personnage de mêmes pièces, et chaque étape peut avoir un **son**.
- **Essayer ici** : R-01 approche, s'en va, touche ou tire, sans lancer le niveau. **Suivre pendant le test…** : ce que fait le personnage, ce qu'il voit et ce qui le retient, à côté du jeu.
- R-01 : ses réactions et ses gestes, étape par étape, et leur **côté** (au hasard, à l'endroit, en miroir) ; ses réglages, dont sa **conduite** (vitesse, rotation, saut…), en commun ou par forme.
- Ce qui déclenche ses animations et le fait changer de mode se règle dans l'inspecteur de **Construire**, avec ses points de déplacement. **Orchestrer** montre tout.
- Détail : [docs/238](../238-atelier-personnages.md).

## Orchestrer

- Arrivée en **cartes** : une par énigme, personnage ou objet, sous sa pièce, avec ce qui la lance et ce qui se passe. Un clic montre ses phrases « Quand… faire… » ; « Toutes les phrases » les montre toutes ([docs/239](../239-orchestrer-en-cartes.md)). **Schéma** montre la même logique en nœuds. Survoler une phrase ou un nœud éclaire ses objets dans la vue 3D.
- « + Quand… faire… » crée une réaction en deux choix. « + Énigme, autre… » pose une énigme prête.
- Famille **Pièces** du déclencheur : R-01 entre dans une pièce, ou en sort. La zone est posée en même temps, sur toute la pièce, même en L ([docs/219](../219-niveau-d-essai-complet.md)).
- Les réglages s'ouvrent sous la phrase, au centre, jamais dans l'inspecteur.
- **Parcours du joueur** : les pièces dans l'ordre où R-01 peut les visiter, ce qui ouvre chaque passage, et celles qu'il n'atteint jamais ([docs/230](../230-parcours-du-joueur.md)).
- **Rien n'est caché** : tout ce qu'un objet fait de lui-même doit s'y voir.
- Détail : [logique](logique.md), [docs/174](../174-orchestrer-clair.md), [docs/131](../131-orchestrer-graphe.md).

## ZIA

- En haut à gauche, l'IA à régler. Dessous : Dialogues, Échanges, Quand le joueur écrit, Humeurs et affection, Modèles, Répliques types, Réseau et haut-parleurs. Plus bas : écrans, voix.
- **Réseau et haut-parleurs** : un plan de l'étage où régler le réseau de chaque pièce, y dessiner des zones, poser des haut-parleurs et choisir leur portée et leurs IA ([docs/213](../213-reseau-et-haut-parleurs.md)).
- Au centre, la conversation en nœuds. À droite, le nœud choisi et l'aperçu de ce que verra le joueur.
- « Chercher un mot… » retrouve un nœud, même dans une autre conversation. Maj + clic, un cadre ou ⬚ en choisissent plusieurs, déplacés ou retirés ensemble ([docs/226](../226-chercher-et-choisir-des-noeuds.md)). « Relire tous ses textes › » liste tout ce que dit l'IA choisie.
- ZIA dit **ce qui se dit**. Orchestrer **lance** la conversation.
- L'ancien éditeur de terminal (mot de passe, commandes, fils) n'est plus dans l'atelier. Le moteur lit encore les programmes enregistrés ([docs/47](../47-terminaux-programmables.md)).
- Détail : [docs/108](../108-onglet-zia-en-noeuds-par-ia.md), [docs/126](../126-onglet-zia-ux.md), [docs/166](../166-noeuds-de-logique-zia.md).

## Meshs

- Modes : **Assemblage**, **Modélisation**, **Apparence**, **Optimisation**, **Mouvement** (pièces mobiles), **Collisions** (rôle en jeu, solidité, boîtes).
- À gauche : Bibliothèque, Éléments, Outils du mode.
- « Publier » met l'objet au catalogue du niveau. GLB en entrée et en sortie : images, relief et squelette compris ([225](../225-textures-des-modeles-blender.md)).
- Détail : [docs/106](../106-meshs-par-type-de-travail.md), [docs/53](../53-atelier-meshs.md) (référence technique), [docs/181](../181-uv-coutures-et-depliage.md).

## Sons

- **Sources** (les haut-parleurs et objets du niveau, sur le plan), **Bibliothèque**, **Création**, **Robot**.
- **Robot** règle aussi, sol par sol, le roulement de R-01 et le bruit d'un objet poussé ([docs/228](../228-bruit-des-objets-pousses.md)).
- Sur le plan : clic pour choisir n'importe quel objet, glisser ou clic droit pour déplacer, molette pour zoomer ; l'inspecteur dit ce que R-01 y fait entendre. La carte « Sons de R-01 » les réunit tous ([docs/237](../237-sons-de-r-01.md)).
- Bruitages de synthèse (ZzFX), partitions MIDI, sons importés compressés. Le jeu n'emporte que ce qu'il joue.
- Détail : [docs/148](../148-sons-bibliotheque-et-robot.md), [docs/89](../89-audio-v2.md).

## Réglages du niveau

Général, Ambiance, Objectifs, Textes, Chargement, Ghost Protocol, Browser Protocol, Moteur & performances, Statistiques, Vérification. « Vérification » montre la même liste que Construire et Orchestrer.

**Textes** réunit tout ce que le joueur lit ou entend : dialogues, messages, affiches, objets, chargement. On cherche, on corrige sur place, on remplace un mot partout, et « Ouvrir › » mène à ce qui porte le texte ([docs/231](../231-textes-du-niveau.md)).

## Tester et exporter

- **Tester** joue le niveau en cours avec le moteur du jeu. « Contrôles du test » passe une étape, change de pièce, ralentit, lance une réaction, lit les mémoires ([docs/203](../203-controles-du-test-des-niveaux.md)). **J** y écrit une note d’auteur sous le pointeur de la souris, retrouvée dans Construire ([docs/234](../234-notes-d-auteur.md)).
- **Analyser et optimiser** dit ce que coûte le niveau et la pièce la plus chargée ([docs/51](../51-resource-monitor.md)).
- **Fiche du niveau** (Exporter, et Réglages du niveau › Général) : version, date, auteurs et ce qui a changé, écrits dans le fichier, jamais dans le jeu ([docs/235](../235-fiche-d-identite-du-niveau.md)).
- **Exporter** : le niveau à garder, le niveau pour le jeu, ou le jeu complet en `.zip` ([docs/184](../184-jeu-pret-a-heberger.md)).
