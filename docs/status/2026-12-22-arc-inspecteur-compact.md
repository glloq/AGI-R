# Lab · inspecteur compact des bornes

Branche codex/arc-inspecteur-compact sur #417 (e8faf806). [Captures Chromium 1024 × 600](../assets/arc-inspecteur-compact). Les moteurs, les 26 titres modernes, les 18 jeux historiques et les modèles sont inchangés.

1. Dans Construire, Outils, Mini-jeux, ouvrir la borne historique Raquettes. Réduire le volet droit à 180 px avec le séparateur. La fiche dispose de 154 px utiles. Avant correction, Annuler dépassait de 7 px. Après correction les quatre générations tiennent sur deux lignes et les actions sont empilées.
2. Proposer G0, G2, G3 puis G1 au clavier. Les catalogues affichent respectivement 6, 10, 2 et 8 titres. Dans Cibles, régler l’objectif à 3 sans ouvrir les réglages avancés. Sortir du champ et contrôler le compteur puis ouvrir Règle et commandes.
3. Lancer Essayer, fermer par Échap, vérifier le contour blanc sur Essayer. Annuler la proposition au clavier. Le focus revient sur G1 et la liste historique retrouve ses 18 jeux.

Parcours Playwright dans mini-jeux-fiche.spec.ts. Contrôle des largeurs de la fiche, du volet et des commandes, des quatre boutons visibles, du focus et du nombre de jeux. En local avec délais de diagnostic allongés, aucun dépassement horizontal mesuré sur ce parcours. Défilement vertical normal. Pas de qualification sur matériel ancien.
