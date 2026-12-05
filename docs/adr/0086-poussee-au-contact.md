# ADR 0086 — Poussée au contact, pas de E de 2 à 10 cm, et économies de la simulation

Date : 2026-12-05. Statut : **accepté, implémenté et testé** (unitaire, navigateur en rendu logiciel). Coûts mesurés sur la machine de développement (Node, Chromium SwiftShader). **Pas qualifié sur matériel.**

*Numérotation.* Écrite d'abord sous le numéro 0083 et pour un « schéma v36 », sur la branche `claude/friendly-thompson-bknlw0`. À la fusion avec `main` (2026-12-05), ces numéros étaient pris par le plan d'étage (ADR 0083 à 0085, schémas v36 à v38) : cette décision est devenue l'ADR 0086, et le champ `step` le schéma **v39**. Aucune salle n'a été enregistrée en « v36 » avec ce champ hors de la branche.

## Contexte

Le concepteur a demandé si l'on pouvait ajouter des interactions du robot avec les objets, en commençant par la poussée, et à quel coût (RAM, ralentissements). Le mécanisme `push-block` existait : un appui sur E déplaçait le bloc de 25 cm selon l'axe dominant entre le robot et le bloc. Le bloc franchissait un rebord de 7 cm, tombait d'un rebord, s'empilait, montait en ascenseur et était transporté par les tapis. Mais rouler contre un bloc ne le poussait pas, alors que l'inspecteur (« Le robot le pousse en roulant contre lui ») et la démo « Réveil » (« ou foncez dedans ») le promettaient déjà.

Huit pistes ont été proposées et acceptées par le concepteur :
1. rester sans solveur physique ;
2. sommeil des blocs ;
3. pas d'allocation dans la boucle ;
4. ombres moins souvent pendant la poussée ;
5. grille spatiale seulement si une mesure l'exige ;
6. pas de traversée ;
7. un pas d'auteur ;
8. plafond de blocs par salle.

Sur le point 7, le concepteur a précisé : **« déplacer plus finement est nécessaire (environ 2 à 5, voire 10 cm max) »**, et la pince n'est pas concernée pour l'instant.

## Décision

1. **Poussée au contact, sans solveur** (`World.pushAhead`, `src/runtime/world.ts`).
   - Le robot avance axe par axe, comme avant. Quand un déplacement est refusé, et que **le seul** obstacle est un bloc poussable, le bloc glisse devant le robot. Le robot reste contre le bloc, à 1 µm près.
   - Pendant la poussée, la vitesse des chenilles est plafonnée à **0,45 m/s** (`PUSH_SPEED` ; `TrackedDrive.limit`). C'est 1,5 cm par pas de 30 Hz, et le robot repart de là quand il lâche le bloc.
   - Le bloc ne glisse que selon la normale de la face poussée. En biais, le robot longe le bloc.
   - Il n'y a pas de poussée en chaîne : deux blocs côte à côte, ou un bloc contre un mur, arrêtent le robot.
   - Un bloc plus bas qu'une marche (7 cm) se franchit, il n'est pas poussé.
2. **Jusqu'au contact** (`PushBlocks.slide(…, upToContact)`). Quand un solide est sur le trajet, le bloc va jusqu'à lui, à 1 µm près, au lieu de rester sur place. Le robot suit jusqu'au bloc. La vérification par boîte balayée est inchangée : un bloc ne traverse jamais un mur, même de 1 cm.
3. **Ce qui est posé sur le bloc part avec lui.** Les blocs empilés suivent (`cargo`), de la même hauteur s'il tombe. Si l'un d'eux est arrêté, rien ne bouge.
4. **Pas de E, schéma v39** (`mechanism.step`). Un appui sur E pousse d'un pas entier ou pas du tout :
   - 5 cm par défaut ;
   - de 2 à 10 cm si l'auteur le règle (« Pas de E » dans l'inspecteur, au centimètre).

   La migration v38 → v39 ne change que la version. **Les salles existantes passent de 25 cm à 5 cm par appui** : c'est la décision du concepteur, pas un changement des données. Leurs énigmes restent faisables, en roulant ou en appuyant plusieurs fois. Les tests de parcours (campagne, démos, galeries, salles des hauteurs et du puits) appuient désormais jusqu'au résultat au lieu de compter des appuis de 25 cm.
5. **Sommeil (point 2).** Rien ne tourne tant que le robot roule librement : seul un déplacement refusé cherche un bloc.
   - Il regarde d'abord la liste des blocs poussables de la salle (`pushables`, faite une fois à l'ouverture). Contre un mur, rien d'autre n'est testé.
   - Seul un bloc touché fait parcourir les autres solides.
6. **Moins d'allocations (point 3).**
   - `slide` parcourt les solides sur place (plus de copie filtrée) et réutilise ses boîtes de travail.
   - Surtout, **un solide qui ne bouge jamais est lu là où la salle le pose**, sans la copie que fait `position` (`World.where`, `still`). Cette lecture sert aux collisions du robot, au terrain (sol, rampes, chenilles) et aux lignes de vue.
   - Les positions lues sont les mêmes : le banc de simulation donne **un état final identique** pour chaque scène, avant et après.
7. **Ombres pendant la poussée (point 4).** Un bloc poussé qui projette une ombre redessinait toutes les cartes d'ombre à chaque image. En jeu, il ne les redessine plus qu'au plus **5 fois par seconde de simulation** pendant qu'il glisse, et **toujours à la première image après l'arrêt** (`PushedShadows`, `src/rendering/pushed-shadows.ts`).
   - L'ombre au repos est donc exacte. Pendant le glissement, elle a au plus 0,2 s de retard, et l'ombre douce de contact suit le bloc à chaque image.
   - Aucune ombre n'est retirée : une ombre-indice reste dessinée, à jour à l'arrêt.
   - L'éditeur redessine aussitôt.
   - Diagnostic : `data-shadow-redraws` sur le canvas.
8. **Grille spatiale (point 5) : non.** La scène la plus chargée du catalogue (`bureaux`) donne 111 corps au robot. Les collisions de la salle de banc de 120 obstacles coûtent 16 à 37 µs par pas en roulant (mesures ci-dessous). Une grille n'apporterait rien de mesurable ; elle reste possible derrière `where` si une salle le demande.
9. **Plafond par salle (point 8) : déjà en place.** Le compilateur de niveau avertit au-delà du budget indicatif de corps mobiles (`BODY_BUDGET` : 5, 15, 30 selon le profil ; `push-block` compte). C'est un avertissement, jamais une règle : la logique est la même dans tous les profils.

## Conséquences

- **Coût mesuré** (`npm run bench:push`, `docs/engine/data/push-bench.json` ; minimum de 7 passes, 4 séries ; non qualifiant) :
  - **salle chargée** (120 obstacles, plaque de poids) : en roulant librement, 16 à 37 µs par pas ; en poussant, 72 à 110 µs. Le surcoût est de **52 à 72 µs, soit 0,16 à 0,22 % d'un pas de 33 ms** ;
  - **scène `optique`** (6 segments de lumière) : en roulant, 4 à 6 µs ; en poussant, 40 à 47 µs. Le surcoût de 36 à 42 µs vient du recalcul des signaux et des chemins de lumière à chaque pas où un solide bouge (le même que pour une porte ou un ascenseur) ;
  - **déchets** : 103 ko par pas pendant une poussée dans la salle chargée, 75 à 84 ko dans `optique`, contre 26 ko et 7 à 19 ko en roulant. Le recalcul des signaux et de l'optique en fait l'essentiel ; il n'a pas été réduit ici.
- **Banc de simulation** (`npm run bench:sim`, 99 scènes × 4 modes, 3 passes, comparé à `39090a8` dans un arbre de travail à part, même machine, une série) :
  - au repos, **les 99 états finaux sont identiques** ;
  - en conduite, 21 couples changent : les 7 scènes dont le trajet du banc pousse un bloc (`objets`, `hauteurs`, `galerie-kit`, `galerie-portes-2`, `weight`, `kit`, `campagne-6-core`). C'est attendu ;
  - totaux : repos 374,9 → 249,5 µs, conduite 729,4 → 504,8 µs. Déchets en conduite : 951 → 848 ko par pas, toutes scènes cumulées ;
  - séparément, la seule lecture directe des solides fixes (`where`) donne les **396 couples identiques** avant et après.
- **Le rendu reste à 20 images/s, plafond 30.** La poussée vit dans le pas fixe de la simulation ; aucune image de plus n'est demandée, sauf la dernière qui pose l'ombre à l'arrêt.
- **Taille** (construction comparée à `39090a8`) : **+6,5 ko au total (+2,6 ko gzip)**.
  - `push-blocks` devient un module partagé de 6,4 ko, parce que l'inspecteur de « Construire » lit le pas par défaut. `session` perd 1,5 ko, et le petit module `mesh-registry` y est fondu.
  - Au chargement de départ : `lab-catalog` +0,6 ko, `sandbox-objectives` +0,4 ko (le guide et les objectifs de la scène).
  - `push-lab` (1,3 ko) n'est chargé qu'avec sa scène.
- **Non fait** :
  - poussée en chaîne (un bloc qui en pousse un autre) ;
  - tirer ;
  - rotation d'un bloc poussé par un coin (boîtes orientées) ;
  - masse qui ralentit la poussée (`weight` reste une masse logique pour les plaques) ;
  - réduction des déchets du recalcul des signaux et de l'optique ;
  - pince (hors du périmètre demandé).
  - Contact décentré : seule la face touchée compte, le bloc ne tourne pas.

## Scène et tests

- **Scène reproductible** : `?scene=poussee` (`src/content/push-lab.ts`).
  - Au milieu, une caisse à rouler sur la grande plaque.
  - À l'est, une caisse au pas de 2 cm pour une plaque de 14 cm.
  - À l'ouest, une caisse qui emporte sa boîte jusqu'à une butée.
  - Objectifs : `plaque`, `plaque-fine`.
- **Tests unitaires** :
  - `tests/contact-push.test.ts` (13) : poussée ralentie et sans chevauchement, impulsion fine (moins de 5 cm), mur, mur de 1 cm jusqu'au contact, biais, deux blocs, chaîne refusée, charge, rebord, plaque, instantané rejoué à l'identique, objet bas franchi, pas de E par défaut et réglé, pas hors limites refusé ;
  - `tests/pushed-shadows.test.ts` (2) : 15 redessins en 3 s de poussée, exact à l'arrêt ;
  - `tests/push-lab.test.ts` (1).
- **Test navigateur** : `tests/e2e/contact-push.spec.ts`. R-01 roule la caisse jusqu'à la plaque. En 2 s de poussée, la vue redessine les ombres 10 fois ; sans ce lissage, le même test en compte 39 et échoue.
