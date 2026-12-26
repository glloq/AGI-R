# Rendu : kit, décor, surfaces, affiches

- **Contenu** : `src/rendering/kit`, `src/rendering/surfaces`.
- **Mesuré** (2026-12-11, 3e2c1fa) : 30,4 ko gz initiaux ; `kit/assets.ts` 9,4, `kit/scene.ts` 3,3, `surfaces/artworks.ts` 3,2, `surfaces/procedural.ts` 2,4, `kit/decor-index.ts` 2,3.
- **Déjà fait (ne pas refaire)** : OP-7 (décor en lots à la demande) ; GR-1 (relief dans les couleurs de sommet, 0 coût au rendu) ; EX-5 / EX-6 (affiches dans un atlas partagé, un appel de dessin) ; PR 111 (vignettes du catalogue sans l'atlas).
- **OPTIM-7** (2026-12-24, docs/153) : le build du jeu découpe les lots en un fichier par objet (`tools/kit-objects.ts`) ; objets de décor de l’Usine 99 → 69 ko, objets de base compris, et 19 ko de moins au démarrage. Écrire toujours dans les lots.
- **Pistes restantes** : GR-3, chanfreins des boîtes (0 au rendu, 12 → 44 triangles par boîte : surveiller le moniteur de ressources) ; réduire les polygones des assets les plus posés (mandat de greg du 2026-12-10, non mesuré par asset) ; `kit/assets.ts` découpé (~4 ko).
- **Mesuré par objet** (2026-12-19, e42290c, docs/116) : 523 objets, 84 839 triangles faces cachées retirées, médiane 136, maximum 504 (budget 600) ; les plus posés sont sous 140. `tools/model-audit/run.mjs` charge maintenant les lots de décor (avant : 440 objets mesurés comme leur boîte).
- **Convoyeur paramétrique** (TAPIS-1, 2026-12-21) : modèle en mètres, un lit + une paire de pieds tous les 1,6 m ; 2 × 0,4 × 0,6 m : 162 → 72 triangles (faces cachées retirées), 8 m : 156 ; plus de bloc noir ni de barres jaunes sous la bande qui défile (BeltVisual inchangé, un appel de dessin).
- **Aspects de la bande** (TAPIS-2, 2026-12-21) : toujours un appel de dessin par tapis ; bande 2 → 18 triangles (tambours), rouleaux 8 triangles pièce, 48 au plus (384) ; châssis 2 × 0,4 × 0,6 m : 84 → 108 triangles ; une image 128 × 128 (64 ko avant mipmaps) par aspect et couleur, partagée par les tapis.
- **Convoyeurs fusionnés** (USINE-1, 2026-12-22) : un convoyeur posé rejoint le décor statique, les bandes de même aspect et couleur font un appel (`BeltLot`) ; Usine, vue la plus large : 140 → 101 appels.
- **Voyant de pupitre** (USINE-2, 2026-12-23) : `panel-lamp` se dessine en un appel (sans corps, sans contour, sans ombre) contre trois pour le voyant à dôme ; à préférer quand il y en a plusieurs sur un meuble.
- **Neuf machines du lot 39** (USINE-3, 2026-12-23) : moins de 600 triangles chacune, un dessin par machine ; la ligne prête entière en vue : 27 appels, 5 700 triangles. Le tri se calcule avec les stations, sans parcours en plus.
- **Traces sur les pièces** (USINE-3, 2026-12-23) : dans la géométrie des pièces, 0 appel de dessin ; 8 à 28 triangles par trace vue, aucune mémoire si aucune machine du niveau n'en laisse.
- **Options des machines** (USINE-3, 2026-12-23) : armoire et points de branchement dans la géométrie de la machine, 0 appel de dessin, ~330 triangles pour les six, rien sans option ; les câbles et tuyaux restent dans le mesh unique des tracés.
- **Guichet de CLERK** (CLERK-1, 2026-12-26) : 1 738 triangles, un appel de dessin, budget nommé de 2 000 ; pose calculée sur le processeur 10 fois par seconde de près, 4 de loin, 0 hors de l'image ; pas de lumière, ombre non redessinée à chaque pose.
- **Revu le** : 2026-12-23.
