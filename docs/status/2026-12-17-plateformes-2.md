# PLATEFORMES-2 : chemins de plateformes par points (note 41 de greg)

- src/content/platform-path.ts : un chemin = des plateformes paramétriques (lot P-0) liées par
  `parent`, une partie par segment, à angle droit (X ou Z), plateau à la hauteur du point d'arrivée,
  chaque partie couvre les coins. Liaison choisie seule : équerres contre un mur qui longe la partie
  (≤ 30 cm de son bord, `againstWall`), sinon pieds jusqu'au sol. Points relus depuis les parties
  (`pathPoints`), reposés par `withPathPoints` (ids gardés, rampes d'une partie retirée retirées).
  Aucun champ de schéma nouveau.
- Carte « Chemin de plateformes » (Outils › Plateformes, prefab `platform-path`, 3 parties à 60 cm,
  style industriel, bande de bord sans collision pour passer d'une partie à l'autre).
- Fiche de la plateforme, groupe « Chemin » (`data-platform-path`) : prolonger de 1,5 m vers un côté,
  à niveau, 30 cm plus haut ou plus bas (un saut de R-01), jamais en arrière ; « Retirer le dernier
  point ». 16 parties au plus.
- Limites : pas encore de poignées 3D sur les points (le modèle POINTS-1 est prêt, l'outil de
  poignées viendra si greg le demande) ; un chemin reste sur un étage. Pas de chemin dans Complexe :
  l'accueil est déjà à 100 % du budget « PC modeste » (piège noté).
- Tests : tests/plateformes-2.test.ts, tests/e2e/chemin-plateformes.spec.ts ; voisins
  construire-plateforme.spec.ts (11/11) ; vitest complet vert.
