# 200 · Refaire des morceaux des niveaux 1 et 2 dans le Lab

Demande de greg (2026-12-27) : refaire dans le navigateur, avec les seuls outils du Lab, des morceaux des niveaux 1 et 2, écrits jusqu'ici en code ; ce qui est impossible, pénible ou trompeur se corrige dans le Lab. Un niveau d'essai a servi ; les fichiers des niveaux 1 et 2 ne changent pas.

Refaits : trois pièces, passage bas, porte à deux vantaux, porte sur un mur extérieur, conduit coudé, CLERK qui ouvre la trappe, fin du niveau dans le conduit, zones, messages de ZIA, dialogue, parcours de sauts, plateforme sur signal, trou noir, point de reprise, don de l'appareil photo.

## Construire

- **Fin du niveau dans un conduit** (impossible avant : « Chevauche la coque »). Un bout fermé propose « ⚑ Finir le niveau à ce bout » ; un endroit cliqué du conduit, « Fin du niveau » et « Arrêt invisible » (R-01 est retenu, le conduit semble continuer). `src/content/duct-end-of-level.ts`. Glissés du catalogue sur un conduit, la fin du niveau et une zone vont dedans (`placeOn`) ; ce qui ne se voit jamais en jeu n'est plus refusé pour chevauchement.
- **Zone** : « ⛶ Couvrir toute la pièce » (30 cm des murs, `src/content/zone-room.ts`). Un seul choix « Réagit à » : R-01, véhicules ou pièces d'une ligne.
- **Porte à deux vantaux** : une seule porte partout. Le second vantail (`isSecondLeaf`) n'est plus dans les listes de réactions, de fils ni de liens d'état.
- **Portes** : une ouverture sans vantail est choisie dès sa pose ; la liste dit « condamnée » ; la phrase « S'ouvre quand… » suit la case « S'ouvre à l'approche ». Un encadrement porte le nom des pièces.
- **Plateforme sur signal** : la commande prise d'office est le bouton ou la plaque le plus proche, plus le premier objet du niveau.
- **Refus de pose** : dit l'objet sous le curseur (souvent un mur devant la pièce).
- Un point de reprise et un trou noir ne se disent plus « volume invisible ». Pas de repère de saut sur CLERK ni sur la capsule.
- **Arborescence** : dans la branche d'une pièce, « Mur » et non « Mur · Salle… ».
- **Robot** : les trois cases de chaque mode tiennent dans l'inspecteur ; l'ouverture de la capsule n'y est plus deux fois.
- « Le départ du robot est dans la capsule de départ » n'est plus une erreur.
- L'avis du haut (« Niveau repris… ») s'efface après 8 s : il couvrait les onglets de gauche.

## Orchestrer

- La phrase d'une IA prend toute la ligne et grandit avec le texte ; elle a le clavier dès l'action ajoutée.
- « Changer une mémoire » et « Calculer » créent un compteur s'il n'y en a pas.
- Le choix de l'action s'ouvre en entier dans la fenêtre. Les lampes du plan passent après les autres objets. Une porte est « entre deux pièces ».
- Capacités : « Installer » d'abord.

## Lot 2 : vue, course, Simon, sortie

Ces épreuves du niveau 2 tiennent en 5 à 18 réactions écrites en code. À la main dans Orchestrer, c'était long et facile à rater. Elles se choisissent maintenant dans « + Énigme, autre… » (`src/content/reaction-models.ts`), en vraies réactions que l'auteur change ensuite.

- **Une course chronométrée** : départ, arrivée, porte. Faux départ, décompte, temps écoulé, nouvel essai. 20 s, à changer dans la mémoire « Temps restant » et dans « Course : départ ».
- **Un Simon à quatre touches** : quatre boutons, quatre lampes (chacune la plus proche de son bouton), une porte. Suite tirée au hasard, de 2 à 4 ; une erreur la remontre.
- **CLERK fait attendre, puis montre la sortie** : les gestes communs aux niveaux 1 et 2.
- **Examen : deux mots à trouver** (ZIA › Modèles) : chaque question revient avec un indice tant que le mot n'est pas le bon. « Réponse écrite » redemande aussi : elle annonçait « encore un essai » puis s'arrêtait.
- **Objets de l'énigme** : dans la fiche, la liste des objets de toute l'énigme ; en changer un le change dans toutes ses réactions (`puzzleObjects`, `swapInPuzzle`). « Supprimer toute l'énigme » retire ses réactions et ses mémoires (`withoutPuzzle`).
- **Objets pris d'office** : ni caisse à pousser pour un bouton, ni fin du niveau pour une porte (elle se verrouillait en silence), ni volume de conduit, trou noir ou point de reprise pour une zone, ni plafonnier avant un voyant. Un refus dit tout ce qui manque.
- Le même modèle écrit deux fois fait deux énigmes (« Course », « Course 2 »).
- ZIA : « Relier à… » montre la phrase du nœud ; les champs ont la couleur du Lab.

## Lot 3

- « Lancer un dialogue » n'est plus grisé dans un niveau sans dialogue : il en crée un premier avec l'action, et « Écrire dans ZIA » l'ouvre.
- « Remettre une caisse » : le choix « au pied de » liste les objets posés par l'auteur avant ceux du plan. Le repère suit « Réemployer » et « Objets de l'énigme ».
- De loin, le « + » d'un côté de conduit trop court à l'écran (moins de 70 pixels) ne prend plus le clic.

## Lot 4

Le modèle « Une course chronométrée » reprend le départ et le minuteur du niveau 02 : « 3, 2, 1, GO ! » en très grand avec un son par chiffre, puis le temps restant en haut de l'écran, rouge les trois dernières secondes avec un son à chacune. Il quitte l'écran à l'arrivée comme au temps écoulé. R-01 doit entrer sur la marque : s'il y est déjà quand le niveau commence, rien ne part. La quitter avant « GO ! » reste un faux départ. Le temps se change dans l'action qui met « Temps restant » à 20 ; l'affichage, dans la fiche de cette mémoire (« à l'écran du joueur »).

## Lot 5 : un niveau remplacé par le fichier de greg

greg refait la mise en scène des niveaux 1 à 3 dans le Lab et envoie le fichier de chacun, plusieurs fois. Le fichier devient alors le niveau.

- **Remplacer** : `npm run level:import -- <fichier> --essai` dit ce qui changerait ; sans `--essai`, écrit `src/content/levels/<clé>.json` (une ligne par objet, lisible dans git), et `<clé>.agir` si le fichier porte des textures ou des modèles. Puis `npm run game:package` et les tests du niveau.
- **Une fois ce fichier écrit, il est le niveau** : le Lab, le jeu publié et les tests le lisent (`savedLevel`, appelé par `niveau1Room()`, `niveau2Room()` et `niveau3Room()`). Le code de `maps/niveau-<n>/` ne sert plus ; un changement se fait dans le fichier ou dans le Lab. Les constantes que les tests y prennent (places, seuils) sont à remettre d'accord si greg a déplacé l'épreuve.
- **Un niveau de plus** (4 et suivants) : la même ligne `savedLevel(import.meta.glob('../levels/niveau-<n>.json', …)) ?? …` dans `maps/niveau-<n>.ts`. Les niveaux 1 à 3 l'ont.
- **Rien d'écrasé** : le Lab note dans le fichier la version ouverte (champ facultatif `origin`, absent du jeu exporté). L'outil retrouve cette version dans git et mélange les trois (`src/content/level-merge.ts`) : ce que seul le dépôt a changé reste, et au même endroit le fichier de greg gagne, l'endroit étant dit. Sans `origin` (fichier d'avant ce lot), il remplace tout et le dit.
- **Vérifié** : dans les niveaux 1 et 2, chaque objet déplacé, tourné, agrandi, recoloré, renommé et supprimé, chaque pièce agrandie, surélevée et supprimée, chaque porte et conduit retiré ; puis dans le navigateur, modification, export, rechargement, nouvel export identique.
- **Bloquait** : supprimer une pièce dont la porte industrielle reste condamnée (refus « Modèle du kit incompatible »). Corrigé.
- **Cassait sans le dire** : au niveau 3, changer n'importe quelle pièce refermait les fenêtres du conduit d'où se lit le mot. Le côté ouvert reste, tant que ce conduit ne bouge pas (`rebuiltByPlan`) ; déplacer ce conduit le referme.
- **Plafonds** : 1200 objets (800), 400 fils (200), 128 tracés (64), fichier `.json` de 8 Mio (1) : les sons importés sont dedans. Le niveau 1 en était à 784 objets et 58 tracés. Ce qui ralentit le jeu reste dit par vue.

### Ce que le Lab ne fait pas encore

- Dessiner les boîtes de collision d'un objet (barreaux, guichet) : elles viennent du modèle, ou de Meshs. Un objet déjà fait ainsi se déplace, s'agrandit et se recolore.
- ~~Éclairer avec plus de 16 lampes à la fois dans un niveau.~~ Fait : [docs/209](209-lampes-sans-limite.md).
- Pièces hautes et surélevées : fil « Créer des pièces hautes et surélevées ».

## Reste

- « Lancer une réaction » reste grisé sans autre réaction (la raison est dite).
