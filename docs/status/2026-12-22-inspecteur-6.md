# INSPECTEUR-6 : portes du plan, outils Pièces et Portes (2026-12-22)

Troisième lot des audits d'usage de Construire (docs/139, qui liste chaque constat et sa correction).

## Fait
- Porte du plan : son ouverture et son modèle se règlent une seule fois, dans les onglets du plan.
- Outils : l'outil ouvert prend toute la largeur du volet de gauche ; aides de Pièces et de Portes en une phrase.
- Bouton « Lier par contact » de l'arborescence : classe `has-icon` (oubliée par INSPECTEUR-4).
- Code du Lab seulement, aucun changement de schéma ni du jeu.

## Tests
- Typecheck, lint, tests unitaires entiers.
- Navigateur, ciblés en local : portes, pièces, escaliers, conduits, bordures, catalogue, outils, ordre de l'inspecteur. Suite complète : CI de la PR.
- `agir-studio` (panneau droit) : la sorte de l'objet est lue sous son nom, plus dans un titre qui la répète ; la porte du plan change d'ouverture par ses onglets.

## Limites
Une distance d'ouverture déjà réglée à la main sur une porte du plan reste jusqu'au prochain changement du plan, comme avant.
