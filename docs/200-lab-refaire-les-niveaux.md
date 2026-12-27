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

## Reste

- « Lancer un dialogue » et « Lancer une réaction » restent grisés sans dialogue ni autre réaction (la raison est dite).
- « Remettre à la place de » un autre objet (`place-block … at`) ne se choisit pas dans Orchestrer.
- De loin, le « + » du milieu d'un conduit prend le clic voulu pour un endroit.
