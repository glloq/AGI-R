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

## Reste

- « Lancer une réaction » reste grisé sans autre réaction (la raison est dite).
