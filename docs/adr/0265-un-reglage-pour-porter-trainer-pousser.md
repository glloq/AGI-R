# ADR 0265 — Un seul réglage pour porter, traîner et pousser

Date : 2026-12-25. Lot PORTER-1 (docs/193).

## Décision

- « Fixe, Pousser, Traîner, Porter » se lit et s'écrit par `content/handling.ts` seul. Il compose les champs existants (`push-block`, `grippable`, `hold`, `physics`) ; aucun champ « handling » n'entre dans le niveau.
- Le choix conseillé se calcule de la taille et de la masse. Rien n'est changé dans un niveau sans un clic de l'auteur.
- Un objet rattaché à un meuble mobile, posé dessus et sans fonction, prend sa place du meuble à chaque lecture (`World.position`) : pas de corps physique, rien à sauvegarder.
- `angle` devient permis sur un `push-block`, qui garde une seule boîte de collision.

## Pourquoi

- Un champ de plus aurait dit deux fois la même chose, avec des niveaux où les deux se contredisent.
- Rendre d'office portable tout le Catalogue changerait les niveaux déjà faits et coûterait un objet mobile (dessin à part) par objet.
- Faire de chaque tasse un corps physique coûterait bien plus qu'une place déduite, pour le même effet.
