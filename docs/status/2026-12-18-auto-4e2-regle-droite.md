# AUTO-4e.2 — une règle « tant que » se règle dans le volet droit (docs/97)

Date : 2026-12-18. Fil « Améliorer l'onglet Automatiser ».

## Fait
- Dans « Graphe », un clic sur une règle (fil « tant que ») ouvre son formulaire de « Règles » (durée, seuil, « N fois », « sinon », cible, Supprimer, Terminé) dans le volet droit, sous la vue 3D ; le graphe reste au centre.
- Même élément que la vue « Règles » du Câblage, déplacé (comme les réactions en AUTO-4b) ; « En grand » rouvre la règle dans « Câblage avancé », « Fermer » rend la fiche de l'objet.

## Tests
- tests/e2e/automatiser-graphe-fils.spec.ts (règle tirée puis réglée à droite) ; mesure-o03 adapté.
- Navigateur (CI=1) : graphe-fils, synthese, qualification, mesure-o03, graphe-fiche, logique-niveau : 49/49 ; automation-editor : 15/15.
