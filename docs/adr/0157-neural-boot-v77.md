# ADR 0157 — Neural Boot V77 : écran de démarrage et de passage de salle du jeu

Date : 2026-12-12. Statut : fusionné sur main le 2026-12-13 à la demande de greg.

## Contexte

greg a validé le design du Neural Boot V77 (mini-monde Canvas 2D : la boule vole vers un cube de lumière) et demande qu'il remplace l'écran de chargement du jeu (docs/neural-boot-v77-integration.md). Contraintes : premier geste du joueur avant même le téléchargement de Three.js, aucune entrée dans le jeu tant que la salle n'est pas réellement prête, rien de plus lourd pour les vieux PC, apparence V77 inchangée.

## Décisions

1. **Un seul moteur, généré.** `src/loading/neural-boot/engine.js` est produit depuis la page de référence par `tools/neural-boot-extract.mjs` (remplacements exacts, racine fantôme, contrat renvoyé au lieu de `window.NeuralBoot`) ; jamais modifié à la main, vérifié par `tests/neural-boot.test.ts`.
2. **Le boot d'abord.** `src/game.ts` ne contient que le boot (~25 ko gz) ; le moteur du jeu (`src/game-runtime.ts`) est importé après sa première image. La salle est construite et dessinée sous le boot mais **retenue** (`held`) : ni simulation ni entrée tant que le joueur n'est pas entré dans le cube, qui ne s'ouvre qu'à la première image réelle de la salle.
3. **À chaque salle (q. 391).** Entrer dans une salle et « Recommencer la salle » ouvrent un nouveau Neural Boot (mode `new`, ou `over` pour une reprise) avec les réglages de la salle de destination ; la salle quittée est mise en pause aussitôt puis libérée. Échec de construction : le boot s'efface, le voyage revient en arrière, message dans la barre d'état. Le Player du Lab garde le passage direct.
4. **Sans sauvegarde, toujours le cube (q. 390)** : une première visite entre par le cube ; avec une sauvegarde, l'accueil s'affiche par-dessus le mini-monde.
5. **Transmissions internes gardées (q. 392)** dans le panneau Zindustries : le message de l'auteur (ou la mention V77), puis toutes les 6 s les messages de chargement du niveau puis ceux du jeu (ordre `levelSequence` de l'écran classique). Le « boot de lore » (partie spéciale) viendra plus tard.
6. **Réglages par niveau** dans Réglages du niveau → Chargement (`settings.loading.boot`, champ optionnel, pas de montée de schéma) : couleurs de la lumière et de la boule, animation de la boule, rayons du cube, **titre dédié** (q. 394, sinon le titre de la salle) et message du panneau. Le premier niveau est copié dans le manifeste du paquet, lu avant tout le reste.
7. **Le Lab aussi** (greg, 2026-12-13) : au premier chargement de la page, le même moteur dans une version Lab (`LAB_BOOT` : lumière verte, boule jaune, cube rouge, « Zindustries Lab », textes de l'atelier). Pas de cube à franchir : il s'efface dès que le Lab est prêt ; les chargements suivants gardent la carte compacte.
8. `?boot=classique` garde l'ancien écran (jeu et Lab) ; ses tests passent par ce paramètre.

## Conséquences

- Poids : 452,3 ko pour le jeu au 2026-12-13 (main sans boot : 427,0), dont 25,3 avant la première image : 2,3 ko au-dessus de la cible, sous la limite de 500 (tools/budget-notes/nb-1.md). Lab : +23 ko initiaux.
- Le choix « Chargement » (économique) de l'écran classique n'est plus proposé au premier chargement ; il reste dans les réglages et avec `?boot=classique`.
- Temps jusqu'au premier geste divisé par 2 à 3 sur processeur bridé ; « prêt » inchangé ou meilleur (docs/status/2026-12-12-nb-1.md).
- Entrer dans une salle demande maintenant le geste du cube (quelques secondes) : choix de greg, à revoir à l'usage.
- Les tâches synchrones longues (construction de salle, shaders) figent encore le mini-monde 1 à 2,5 s.

## Complément du 2026-12-13 : budget compté à part

Choix de greg (carte de décision) : la cible de 450 ko et la limite de 500 ko du jeu s'appliquent au jeu **sans** son écran de démarrage ; ce qui arrive avant la première image du Neural Boot a sa propre limite de **30 ko** gzip (`BOOT_BUDGET` dans `tools/bundle-budget.mjs`, vérifiée par la CI). Mesure au 2026-12-13 : jeu 429,0 ko, boot 25,3 ko, total téléchargé 454,3 ko. Le moteur du boot est déjà compact (sa CSS et son balisage minifiés ne gagnent rien) ; aucun octet n'est gagné par ce choix, c'est la façon de compter qui change.

## Complément du 2026-12-13 (soir) : pouvoir bouger pendant le chargement

Retour de greg : le mini-monde se figeait d'un bloc et le Lab s'ouvrait aussitôt. Décisions :

- **Respirations** : tant qu'un Neural Boot le demande (`data-neural-pace`), le chargement laisse 120 ms (450 avant le 2026-12-25, docs/196) au mini-monde entre ses étapes lourdes (construction de la salle, reflets, shaders, première image ; `breathe()` et `BOOT_BREATH_MS` dans `src/loading/browser.ts`). Le chargement dure un peu plus, mais on peut bouger entre les gels.
- **Reflets à la demande** : derrière le boot, l'environnement de reflets (profil Qualité) n'est plus construit à la création de la vue mais à une étape à lui, juste avant les shaders, et seulement si le profil retenu en a besoin. Avant, il était construit dans le profil de départ puis souvent jeté (passage en Économique) : 1,4 s de gel en rendu logiciel pour rien.
- **Lab** : on entre dans le cube comme dans le jeu (Échap : tout de suite) ; le Lab reste inerte dessous. Sous automatisation (`navigator.webdriver`, tests du navigateur), le boot du Lab s'efface dès que le Lab est prêt, sans respirations, comme avant.

## Complément du 2026-12-14 : un mini-monde fluide pendant tout le chargement

greg : « neural boot plante au démarrage, il faut optimiser pour laisser tourner le neural boot de façon relativement fluide pendant le chargement du jeu ». Derrière le boot (`data-neural-pace`), la vue de jeu découpe ce qui gelait la page en un bloc :

- **Programmes** : liés un objet à la fois (un par matériau et sorte de maillage, `View.compileInSlices`), la lecture des uniformes forçant la fin du lien ; avec KHR_parallel_shader_compile, `compileAsync` reste utilisé (sans blocage).
- **Textures** : envoyées une à une (`initTexture`).
- **Premier dessin** : chaque sorte d'objet est dessinée seule sur un pixel de la vue (`warmDraws`), avec les lumières de la salle (mêmes programmes), car certaines piles (rendu logiciel, certains pilotes) finissent un programme à son premier dessin.
- **Ombres** : la première carte de chaque lampe est dessinée une lampe par image (`shadowQueue`) ; un changement pendant la file redessine tout une fois la file vidée.
- Tranches de 40 ms au plus (`BOOT_SLICE_MS`), puis 35 ms (110 avant le 2026-12-25, docs/196) rendues au boot (`sliceGap`, une de ses images à 8-12 i/s).

Le robot bêta chargé pendant le boot passe par le même découpage avant d'être montré. Sans boot (Lab, tests sans `data-neural-pace`), rien ne change. Le chargement est un peu plus long (≈ 1 s de plus mesuré), le mini-monde bouge entre deux tranches.
