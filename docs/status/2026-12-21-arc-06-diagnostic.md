# ARC-06 · Black Box et Fault Finder

Branche codex/arc-06-diagnostic empilée sur [#386](https://github.com/glloq/AGI-R/pull/386), base 5da758f0. Premier ensemble de deux jeux. Les 18 titres historiques restent disponibles sans génération. Parmi 21 titres enregistrés, 6 sont publiés en mode moderne.

| Catalogue | Jouables | Cible |
| --- | --- | ---: |
| G0 | Interrupteurs, Black Box | 5 |
| G1 | Raquettes | 8 |
| G2 | Tuyaux, Fault Finder | 9 |
| G3 | Classifier | 2 |

Les deux jeux utilisent le moteur événementiel de Classifier. La fiche inclut le jeu principal dans le menu moderne et permet de cocher un second titre. Une conversion de génération nécessite toujours Appliquer. La borne 3D reste commune.

## Recette dans le [Lab](https://glloq.github.io/AGI-R/apercu/codex-arc-06-diagnostic/studio/)

1. Ajouter une borne, appliquer G0 puis choisir Black Box. Dans Jouer ici, modifier les entrées, sonder avec Entrée et confronter les sorties aux règles. Sélectionner une ligne et valider avec Espace.
2. Appliquer G2 et choisir Fault Finder. Dans Essayer, sélectionner un module et mesurer sa sortie. Comparer les mesures aux valeurs attendues pour localiser le premier écart. Fermer par Échap.
3. Ajouter Tuyaux au menu de la borne G2, enregistrer et rouvrir la salle. En jeu, choisir Fault Finder et gagner pour activer la sortie du terminal. Vérifier que la fiche et les essais n’ont laissé aucun record.

## Captures des aperçus Chromium · Maître, seed 19

![Black Box](../assets/arc-06/black-box.png)
![Fault Finder](../assets/arc-06/fault-finder.png)

## Vérifications reproductibles

- `npx vitest run tests/diagnostic-games.test.ts tests/arcade-generations.test.ts` couvre les six difficultés, les victoires et erreurs, les entrées au pointeur, les catalogues, l’export et la relecture.
- Black Box énumère des formules finies sur 2 à 5 bits et écarte les tables de vérité identiques. Le premier relevé et chaque sonde choisie par la stratégie de test éliminent au moins une hypothèse. Le budget après le relevé initial est le nombre de règles moins deux. Les tests parcourent les seeds 1 à 32 et chaque règle proposée comme cible.
- Fault Finder place un défaut parmi 4 à 16 modules. Les sorties divergent à partir du défaut et le restent, y compris après les inverseurs. Une recherche par dichotomie suffit en au plus quatre mesures. Les tests parcourent les mêmes seeds et chaque emplacement.
- `npx playwright test tests/e2e/mini-jeux-fiche.spec.ts tests/e2e/mini-jeux-fenetre.spec.ts -g ARC-06` couvre le Lab et les bornes multi-jeux en situation joueur.
- Build Vite game et studio, puis `npm run budget:game`. Initial hors démarrage 436,7 → 436,8 ko gzip. Boot local 25,5 ko. Fenêtre 3,52 → 3,58 ko. Les deux imports à la demande pèsent respectivement 1,97 et 1,71 ko gzip.

La durée de résolution humaine, le tactile physique et les performances sur PC ancien restent à qualifier. Prochaines étapes du catalogue, Microcode, Synchronizer, Factory Flow et les rendus dédiés des 15 historiques restants.
