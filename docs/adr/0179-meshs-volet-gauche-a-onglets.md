# 0179 — Meshs : volet gauche à onglets et outils du mode dans le volet

Décision du 18 décembre 2026 (lot MESHS-3, docs/106).

Les outils du mode étaient dans la barre au-dessus de la vue, repliés dans « ⋯ » faute de largeur ;
la bibliothèque et l'arborescence se partageaient le volet gauche. greg veut une partie par type de
travail et un bouton pour choisir ce que montre le volet.

Le volet gauche montre un seul de trois panneaux : Bibliothèque, Éléments, Outils. `topbar.ts`
construit toujours les outils du mode (même logique de choix selon la sélection) mais les pose dans
un panneau `[data-mesh-tools]` que `library.ts` affiche sous l'onglet « Outils » ; la barre de la vue
(`[data-mesh-view-bar]`) ne porte plus que les réglages de la vue et replie seulement ceux-ci.

Le mode `configure` est renommé « Mouvement » (id gardé : documents, tests, autres lots) et un mode
`game` « En jeu » reprend rôle, solidité, collisions et publication. Aucune donnée ne change.

Revenir en arrière : remettre les outils dans la barre (le panneau est un simple conteneur).
