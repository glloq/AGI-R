# 67 — Tracés par images, outils d'édition, sprinklers, et feuille de route de Construire

Demande de greg du 2026-12-09 (12 h UTC). Suite de [docs/58](58-onglet-construire.md) (onglet Construire) et [docs/60](60-traces-points-3d-et-generations.md) (points 3D, bordures, balisage). Contrainte qui tient partout : **très léger en ressources** (pas de lumière, pas de texture, pas d'appel de dessin en plus quand c'est évitable ; tout ce qui n'est pas joué reste dans le Studio ou se charge à la demande).

## 1. État de départ

- **Catalogue › Tracés** (panneau de gauche) : une section par asset (Marquages au sol, Câbles, Tuyaux, Bordures et rambardes, Balisage lumineux), une tuile texte par modèle (23 modèles). Un clic ouvre la fenêtre « Tracés » sur ce modèle.
- **Fenêtre « Tracés »** (dans la vue 3D) : de haut en bas, les 5 assets, les modèles de l'asset (encore), « Point par point / Relier deux objets », les étapes, « Terminer / Dernier point / Annuler », les réglages, puis la liste « Dans la salle (N) ». Elle est haute : sur 900 px, la liste ne montre que 4 tracés.
- **Éditer un tracé** : le choisir (liste ou clic dans la vue), glisser ses poignées, « + » bleu entre deux points pour en insérer un, la liste des points de la fenêtre pour en retirer un. Rien ne permet de valider un tracé et d'en commencer un autre sans fermer la fenêtre.
- **Moteur déjà là** (pour la feuille de route § 5) : `decal`, `speaker`, `security-camera`, `projector`, `photo-projector`, `conveyor`, `elevator`, `item`, `ai-console`, `gear`, `crank`, `lever`, `mirror`, `lens`, `receiver`, `keypad`, `selector`, portes logiques, tuyaux avec tés (ADR 0140), formes paramétriques (FP-1, ADR 0144).

## 2. Ce que greg demande pour les tracés

1. **Choisir par images** : le panneau de gauche montre une image par outil (Marquage, Électrique, Tuyaux, Bordures et rambardes, Balisage lumineux) ; pour les bordures et le balisage, une image par style.
2. **La fenêtre ne montre que les outils** de l'outil choisi : en haut, les boutons d'édition (valider, ajouter un point, supprimer un point, supprimer le tracé) ; dessous, les réglages propres à l'outil.
3. **Marquage** : type (plein, tirets, double, hachuré), largeurs, flèches et leur style, puis la couleur ; à étudier : sur les murs et au plafond.
4. **« Câbles » devient « Électrique »** : outils de câble, assets paramétriques réutilisés (chemins de câbles, passe-câbles au sol), points de raccordement (prises sur les assets, prises murales), objets de design électrique.
5. **Tuyaux** : les outils d'édition seulement.
6. **Bordures et rambardes** : rambardes en 5 à 10 styles très low poly, main courante en 2 ou 3, cordons en 2 à 5.
7. **Balisage lumineux** : outils d'édition et quelques styles.
8. **Liste des tracés du niveau en bas du panneau de gauche**, avec des icônes.
9. **Sprinklers** : tracer la conduite principale (un tuyau), « Générer » fait sortir des tuyaux plus petits vers les pièces autour, au même niveau, répartis selon la taille de la pièce ; tout reste des tuyaux, édités et supprimés comme eux.

## 3. Lots des tracés (dans l'ordre)

| Lot | Contenu | Schéma | Coût jeu |
|---|---|---|---|
| **TR-5** | Panneau de gauche par images : 5 cartes d'outil dessinées (SVG, aucun rendu 3D), un clic ouvre la fenêtre sur l'outil ; liste des tracés du niveau en bas du panneau, une icône par sorte, choisir / supprimer. La fenêtre perd ses boutons d'asset et sa liste. | non | 0 (Studio) |
| **TR-6** | Fenêtre d'outils : barre du haut « Valider » (fin du tracé, rien de choisi, la fenêtre reste ouverte pour un autre), « Ajouter un point » (le prochain clic sur le tracé insère un point), « Supprimer le point » (le point choisi seulement ; un tracé ne garde jamais moins de 2 points), « Supprimer le tracé ». Réglages propres à l'outil sous la barre. | non | 0 |
| **TR-7** | Marquage : type en pictogrammes (plein, tirets, double, hachuré), largeur en boutons, flèches (aucune, une, deux) et leur style (pleine, chevron), couleur dessous. Murs et plafond : étude de coût (une bande collée à la surface, comme la plinthe) puis lot si raisonnable. | style des flèches : oui | quelques octets |
| **TR-8** | Styles en images (choix de greg : « 8 à 10 styles ») : rambarde en 9 styles (lisses, barreaux, tôle perforée, câbles tendus, vitre, verre feuilleté à cadre, tube simple, grillage, planches), main courante en 3 (ronde, carrée, double), cordon en 4 (corde, sangle, double, chaîne), balisage (4), et un **rail anti-choc mural** de style industriel à ~30 cm (sorte `bumper`, demande de greg du 2026-12-09) ; vignettes rendues une fois dans le Studio. Champ `style` des bordures et du balisage. | oui | maillage seulement |
| **TR-9** | Sprinklers : « Générer » sur un tuyau incendie ; une branche par pièce voisine du même niveau, têtes réparties selon la surface (une tête pour ~9 m², grille), tés au départ (ADR 0140). Les branches sont des tuyaux ordinaires (`pipe`), marqués comme générés par la conduite pour être régénérés ou supprimés avec elle. | un lien `from` sur les tuyaux | têtes dans le maillage des tubes |
| **TR-10** | « Électrique » : renommage, chemins de câbles et passe-câbles au sol en formes paramétriques (FP-1), prises murales et points de raccordement sur les assets, un câble se branche d'un clic. | oui (prises) | faible |

Chaque lot : tests ciblés, suite complète avant la fusion, fusion sur main, petit rapport, questions de retour ci-dessous.

## 4. Questions de retour (tracés)

1. TR-5 : une carte par outil avec un dessin, sans texte d'aide sous la carte : assez clair ?
2. TR-6 : « Valider » laisse la fenêtre ouverte et prête pour un nouveau tracé du même outil : c'est bien le geste voulu ?
3. TR-7 : marquage au mur et au plafond : bandes peintes (comme au sol) ou aussi des panneaux (flèches de sortie) ?
4. TR-9 : une tête de sprinkler pour ~9 m² (grille de 3 m) : densité qui te va ? Les branches au plafond de chaque pièce, ou à une hauteur réglable ?
5. TR-10 : un câble branché sur une prise doit-il porter un signal (Automatiser), ou seulement le décor ?

## 5. Feuille de route de Construire (après les tracés)

Construire devient l'onglet de construction le plus riche du Lab. Chaque ligne s'appuie d'abord sur un mécanisme déjà dans le moteur ; un mécanisme nouveau passe par son étude, son ADR et son budget.

| Lot | Contenu | Appui dans le moteur | Coût |
|---|---|---|---|
| **CO-1** Affiches et papiers | affiches murales (bibliothèque « usine » en exemples), affiche avec texte et 2 ou 3 mises en page, feuilles de lore ou d'indices, post-it | `decal`, textes de l'affichage | une texture partagée par thème |
| **CO-2** Écrans et machines | écran TV, PC, machines diverses, vidéoprojecteur | panneaux d'affichage, `projector`, `photo-projector`, formes | faible |
| **CO-3** Bloc « mini-jeu » d'énigme | vue de dessus interactive : pièces sur grille (placer, tourner), engrenages et rapports, formule, boutons dans un ordre, circuit logique, projection sur récepteur, pousser un objet à sa place | `gear`, `selector`, `keypad`, portes logiques, `receiver`, `push-block`, `zone` | étude d'abord (docs à venir), 1 lot par famille |
| **CO-4** Plateformes et structures | pentes, ascenseur, reliefs, passerelles, pièges, plateforme à ressort, toboggan, tapis roulant pour les sauts | `elevator`, `conveyor`, physique du déplacement (ADR 0132) | à mesurer par élément |
| **CO-5** Robots et industrie | ligne de production, convoyeur de caisses | `conveyor`, `articulated`, `animation` | faible |
| **CO-6** Conduits en 3D | éditer les conduits dans la vue : grilles, ouvertures, hauteur de chaque point | conduits du plan 2D | partagé : le fil Plan 2D garde les données et leur API (PL-19 points avec hauteur, PL-21 grilles et ouvertures), Construire fait les poignées dans la vue |
| **CO-7** Haut-parleurs | placement et lien avec Automatiser | `speaker` | 0 |
| **CO-8** Caméras | placement, champ visible | `security-camera` | 0 |
| **CO-9** Objets à collecter ou utiliser | ramasser, utiliser sur un mécanisme | `item`, `socket` | 0 |
| **CO-10** Objet à écran interactif | écran qui parle avec le smiley du terminal | `ai-console`, terminal (un seul par niveau) | étude |

Ordre proposé après TR-10 : CO-7, CO-8, CO-9 (le moteur les a, il manque l'interface), CO-1, CO-2, CO-6 (avec le fil Plan 2D), CO-5, CO-4, puis CO-3 et CO-10, qui demandent une étude.
