# 188 — Interface des jeux d'arcade (JEUX-4)

Demande de greg (2026-12-24) : bornes validées, « mais UI des jeux à revoir ». Il n'a pas dit ce qui le
gêne : lecture retenue, l'interface autour des 27 jeux (ni nouveaux jeux, ni coques, ni table à composants).

**État au 2026-12-25 : en pause avant la PR** (le Lab passe d'abord). Code sur
`claude/project-thread-1tzkg9`, rien sur main.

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

## Où reprendre

1. `tests/e2e/mini-jeux-fenetre.spec.ts`, « téléphone debout » : échoue parce que l'invite « Tourne ton
   téléphone » couvre le jeu ; toucher « Continuer debout » avant d'ouvrir la borne. « Couché » passe.
2. Même fichier, « ARC-01 · Classifier » : délai de 30 s dépassé pendant le trajet du robot, avant
   l'ouverture du jeu, avec 3 tests en parallèle. Charge de la machine probable, **non vérifié** : le rejouer seul.
3. Non mesuré : coût par image du plateau en 960 × 720 sur un vieux PC (`sharpen`, `mini-games/stage.ts`).
4. Écrire l'ADR 0260, fusionner main, ouvrir la PR (suite complète), puis fusionner.
