# 188 — Interface des jeux d'arcade (JEUX-4)

Demande de greg (2026-12-24) : bornes validées, « mais UI des jeux à revoir ». Il n'a pas dit ce qui le
gêne : lecture retenue, l'interface autour des 27 jeux (ni nouveaux jeux, ni coques, ni table à composants).

Mis en pause le 2026-12-25 (le Lab d'abord), repris le 2026-12-27. Décision : ADR 0260.

## Constat (les 27 jeux ouverts en 1366 × 768, 844 × 390 et 390 × 844)

- Les commandes n'étaient montrées nulle part au joueur (seulement au lecteur d'écran) ; Tuyaux, Taquin et
  Interrupteurs s'ouvraient sans règle.
- Au téléphone couché, le plateau faisait environ 250 px de haut sur 390 ; pas de bouton pour la pause
  (touche P) ni pour annuler dans Caisses (touche U).
- Compteurs en une ligne de petit texte ; « Recommencer » aussi voyant que « Fermer ».
- Plateau dessiné en 480 × 360 puis agrandi : flou.
- Après une défaite, un clic de trop relançait sans laisser lire le résultat.

## Fait

- **Carte** sur le plateau (`apps/mini-game-card.ts`) : départ, pause, réussi, perdu. Règle, commandes en
  touches ou au doigt (`content/mini-game-controls.ts`), niveau, record, « Jouer / Reprendre / Rejouer /
  Continuer », « Plus facile ». Un clic à côté des boutons démarre toujours ; une fois fini, seul « Rejouer » relance.
- **Bouton ❚❚** « Pause et aide » ; **compteurs** avec barre, pertes en rouge.
- **Flèches au doigt** : Caisses (+ Annuler), Traversée, Labyrinthe, Serpent.
- **Téléphone** : plein écran ; couché, plateau sur toute la hauteur et colonne à droite.
- **PC** : fenêtre « Grande » par défaut (avant « Moyenne ») ; plateau dessiné deux fois plus fin quand il est agrandi.
- La fiche du Lab (« Jouer ici ») garde sa carte dessinée ; la table à composants garde sa fenêtre (`.mg-play`).

## Coût

- Dessin d'une image, rendu logiciel (sans carte graphique), de 480 × 360 à 960 × 720 : 0,04 à 0,20 ms avant, 0,20 à 0,49 ms après, selon le jeu (9 jeux d'action mesurés, 200 images). À 30 images/s, moins de 2 % du temps. Non mesuré sur le vieux PC de greg.
- Tout se charge avec la fenêtre : un niveau sans borne ne télécharge rien de plus.

## Où tester

Complexe n'a plus de bornes (validées) : Lab → Construire → Outils → Mini-jeux → poser une borne, puis
« Essayer dans sa fenêtre » ; ou jouer le niveau et E devant la borne.

## Limites

- Les plateaux gardent leurs propres textes (« ESPACE / TOUCHER », raccourcis sur les boutons), aussi au téléphone.
- Les tables d'énigme (docs/164, docs/194) gardent leur fenêtre.
