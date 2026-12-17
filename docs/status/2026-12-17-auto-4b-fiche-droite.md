# AUTO-4b (1re étape) — fiche de réaction dans le volet droit (docs/97)

Date : 2026-12-17. Fil « Améliorer l'onglet Automatiser ». Carte de décision posée à greg (fiche à droite [reco] / tirer des fils / glisser une capacité) ; cette étape suit la recommandation.

## Fait
- Dans « Graphe », un clic sur une réaction (ou une mémoire) ouvre sa fiche (Quand / Seulement si / Faire, Essayer) dans le volet droit, sous la vue 3D ; le graphe reste au centre et suit les modifications.
- La fiche est le même élément que dans « Réactions » (`reactionsPanel.dock(target)`) : mêmes champs, mêmes raccourcis (Ctrl+Z, Échap écoutés sur la fiche elle-même).
- « En grand » rouvre la fiche dans la vue « Réactions » ; « Fermer » rend la fiche de l'objet ; changer de vue, replier le dock ou quitter l'atelier remet la fiche à sa place.

## Tests
- Nouveau : tests/e2e/automatiser-graphe-fiche.spec.ts (renommer à droite → le nœud suit, Ctrl+Z, Fermer, En grand).
- Navigateur (CI=1) : automatiser-synthese, automatiser-qualification, logique-niveau, automatiser-capacites, reactions : 37/37.

## Reste
- Liens d’état dans le même volet ; tirer des fils dans le graphe ; glisser une capacité ; retirer ensuite les vues Réactions/Câblage.
