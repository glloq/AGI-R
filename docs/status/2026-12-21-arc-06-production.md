# ARC-06 · Microcode, Synchronizer et Factory Flow

La branche `codex/arc-06-production` dépend de #389, `codex/arc-06-diagnostic` à dcbcbd9e. Les 24 titres sont enregistrés. Les catalogues modernes en proposent neuf (G0 2, G1 1, G2 4, G3 2). Les 18 titres historiques restent accessibles sans génération. Quinze attendent encore leur adaptation graphique. Le modèle de borne reste inchangé.

## Trois gestes de recette

1. Dans le Lab, placer une borne, appliquer G3 et choisir Microcode. Avec « Jouer ici », programmer le trajet, avancer avec S puis exécuter avec Entrée. Aux trois niveaux supérieurs, B avance jusqu’au mur. Vérifier que le record reste inchangé.
2. Appliquer G2 et choisir Synchronizer. Dans « Essayer », régler les lignes du haut vers le bas avec − et +. Aligner les impulsions dans la colonne 0 et tester. Fermer avec Échap et retrouver le focus.
3. En G2, proposer Tuyaux et Factory Flow. Ouvrir la borne en jeu, choisir Factory Flow et essayer le réglage initial. Corriger les quais avec Q et les délais avec D pour obtenir un colis par colonne dans le budget. Lancer puis vérifier la validation du terminal, le record et la reprise du monde à la fermeture.

## Bornes et vérifications reproductibles

- 17a9d9a0 · Microcode explore au plus 196 positions orientées par grille, avec douze tirages puis un parcours de secours. La mémoire accepte 3 à 10 commandes. Une commande B avance au plus de six cases.
- 58e79df1 · Synchronizer utilise deux à quatre lignes et un cycle de 60 tops au maximum. Aux niveaux couplés, chaque réglage agit aussi sur la ligne suivante.
- adb40384 · Factory Flow examine au plus 256 affectations de délais. Le lecteur commun traite une pièce par top, sur 24 tops au maximum. Deux produits peuvent échanger leurs créneaux à coût constant. Les trois jeux utilisent le moteur événementiel.
- `npx vitest run tests/production-games.test.ts tests/arcade-generations.test.ts` couvre les six difficultés, 128 graines par niveau et par titre, les témoins, les échecs, les catalogues et les échanges JSON.
- Contrôle local Chromium tactile émulé en 360 px, graine 19. Après aperçu et montage avec Jouer ici, les 18 parties (trois jeux × six niveaux) ont atteint la victoire sans appel à requestAnimationFrame ni écriture de record. Ce contrôle isolé du Canvas ne mesure pas le rendu 3D.
- `npx playwright test tests/e2e/mini-jeux-fiche.spec.ts tests/e2e/mini-jeux-fenetre.spec.ts -g ARC-06` exerce les deux parcours Lab et joueur. Vérifier les groupes navigateur du workflow push pour les résultats du commit publié.
- Builds Vite game et studio puis `npm run budget:game` et `npm run budget:parts`. Mesure locale du jeu initial hors boot de 436,8 à 437,0 ko gzip (+0,2), boot stable à 25,5. Fenêtre de 3,58 à 3,68 ko gzip. Modules à la demande de 2,41 ko pour Microcode, 1,65 pour Synchronizer et 1,89 pour Factory Flow. Aucun test sur PC ancien ou écran tactile physique.

## Aperçus Chromium au niveau Maître, graine 19

![Microcode](../assets/arc-06/microcode.png)
![Synchronizer](../assets/arc-06/synchronizer.png)
![Factory Flow](../assets/arc-06/factory-flow.png)
