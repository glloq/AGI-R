# 0042 — Signaux en crans et en nombres, positions portées par les pièces (schéma v16)

Date : 2026-12-02. Conception, audit et décisions : [docs/35](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/35-signaux-crans-et-nombres.md).

## Contexte

Les liaisons entre objets transportaient des oui/non ou des angles en radians. Un levier envoyait l'angle de son cran et un miroir prenait cet angle tel quel. Ouvrir une porte au cran 2 imposait de traduire le cran en angle, puis de régler une fenêtre d'angle. L'écart des crans d'un levier décidait de l'orientation de tous les miroirs qu'il commandait. Enfin, les commandes à plusieurs positions sans rotation (sélecteurs, boutons à crans, claviers) n'avaient pas de forme naturelle. Le concepteur a trouvé ce modèle peu intuitif.

## Décision

- **Deux types de signal** : oui/non et nombre (entier en pratique : cran, compte, code). Le levier et la manivelle envoient leur cran, de 1 à N.
- **Chaque pièce qui bouge déclare ses positions** : miroir, lentille, séparateur, prisme, diaphragme, coulisse et transmission (orientation visible). Les positions sont régulières (cran 1, puis un pas par cran) ou données en tableau, en degrés ou en pourcentage. Sans commande, une pièce se tient à la position du cran 1.
- **La logique se lit en mots** : comparateur (égal, au moins, au plus, entre, l'un de), somme, sélecteur de nombre, oui/non en nombre, transmission « × et + ». Le seuil, la fenêtre d'angle, la somme d'angles, le sélecteur d'angle et le rapport de liaison disparaissent.
- **La migration v15 → v16 est exacte ou refusée.** Pour chaque pièce et chaque comparateur, elle évalue l'ancienne chaîne sur toutes les positions des commandes, puis écrit et vérifie l'équivalent. Une référence enregistrée avec l'ancien moteur (35 salles, 472 positions) est rejouée par un test.
- **Instantanés v2.** Les instantanés v1 (angles) sont convertis à la restauration.

## Conséquences

- L'optique et les solutions des salles ne changent pas : l'équivalence est vérifiée, et la parité optique comme les rejeux restent verts.
- Une salle v16 ne s'ouvre pas dans une version antérieure du jeu. Les salles v1 à v15 s'ouvrent toutes par la migration.
- Les scènes écrites en TypeScript sont au format v16 : `positionsOfDetents` reprend les angles d'un levier.
- Les crans d'un levier (`detents`) ne règlent plus que son dessin et son panneau.
- Suite (SN-3) : sélecteur rotatif, bouton à N positions, clavier à chiffres, nombre d'appuis du compteur.
