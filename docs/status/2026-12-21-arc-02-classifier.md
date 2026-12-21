# ARC-02 — Classifier à la demande

Branche codex/arc-02-classifier empilée sur [ARC-01 #385](https://github.com/glloq/AGI-R/pull/385) au commit 78971ae3. Seul Classifier active eventDriven. Les règles, le rendu et les clés des records restent identiques. Les autres jeux gardent leur boucle habituelle.

## Reproduction

Lancer `npx vitest run tests/classifier-runner.test.ts tests/arcade-generations.test.ts`. Le banc utilise un Canvas factice et une horloge monotone simulée. Il compte les appels à draw, les notifications de statut et les demandes d’image en attente après 600 pas de 1/60 s. Difficulté Moyen, seed 19, partie démarrée, sans entrée. Le témoin Raquettes utilise les mêmes réglages.

| Jeu | Dessins avant → après | Statuts avant → après | RAF en attente avant → après |
| --- | ---: | ---: | ---: |
| Classifier | 300 → 0 | 300 → 0 | 1 → 0 |
| Raquettes | 300 → 300 | 300 → 300 | 1 → 1 |

Avant démarrage et en pause, aucun dessin supplémentaire. Six décisions et six confirmations donnent douze dessins. Le chronomètre additionne les intervalles actifs à chaque décision et pause. Le scénario de victoire compte 13 s de réflexion et exclut 12 s de pause, 30 s en arrière-plan et 9 s après perte du focus. Il vérifie aussi le redémarrage, le voyant lié, les signaux sonores simulés et le démontage. Au retour de l’onglet, reprendre volontairement avec P ou un clic.

Build Vite game puis studio et `npm run budget:game`. En ko gzip, jeu initial hors boot 436,7 → 436,7 et boot local 25,5 → 25,5. Morceaux à la demande du jeu, moteur arcade 4,88 → 5,05, Classifier 2,38 → 2,39, Raquettes 1,21 → 1,21. Aucun relevé de FPS ou de consommation sur PC ancien. Les compteurs portent sur le mini-jeu seul, indépendamment du rendu du monde.

## Trois gestes

1. Dans le [Lab](https://glloq.github.io/AGI-R/apercu/codex-arc-02-classifier/studio/), choisir G3 et Moyen. Pour la recette guidée, utiliser une borne dont le JSON contient une seed de 4. Observer les indices de couleur et de motif dans Jouer ici, puis répondre avec A ou R et confirmer avec Entrée.
2. Dans Essayer, utiliser le tactile, mettre en pause avec P et changer d’onglet. Reprendre, recommencer et fermer avec Échap. Le focus revient à Essayer et aucune récompense joueur ne doit être créée.
3. Dans la salle jouée, réussir les six décisions, vérifier le voyant puis rejouer. Comparer avec Raquettes, où la balle doit continuer à avancer sans entrée.
