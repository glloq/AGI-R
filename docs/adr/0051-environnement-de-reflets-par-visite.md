# ADR 0051 — Environnement de reflets : une fois par visite, propriété du moteur de rendu

Date : 2026-12-02. Statut : **implémenté et testé**, mesuré en rendu logiciel, non qualifié sur matériel. Complète l'[ADR 0036](0036-moteur-de-rendu-partage-pour-la-visite.md).

## Contexte

Le profil Qualité éclaire les matériaux par un environnement préfiltré (PMREM), calculé à partir d'une scène de studio fixe : il est **le même pour toutes les salles**. Chaque vue le reconstruisait et croyait le libérer.

Deux défauts mesurés (docs/engine/11 § 8) :

- **Une page figée à chaque salle.** Émettre les commandes du filtrage prend 30 à 110 ms de JavaScript ; les exécuter occupe le processus graphique 1,4 s en rendu logiciel, et la page l'attend à la présentation suivante. Tâches longues d'un aller-retour entre deux salles : 3,3 à 3,5 s en Qualité contre 1,0 s en Normal.
- **Une fuite à chaque salle.** `View.dispose()` appelait `dispose()` sur la *texture* de l'environnement. Pour une texture de cible de rendu, Three.js ne libère rien tant que la *cible* n'est pas libérée : 36 cibles, une texture cube de 256 px en demi-flottants avec ses six niveaux (4,0 Mio, calculé) et les tampons de la scène de studio restaient à chaque salle visitée.

## Décision

L'environnement appartient au moteur de rendu, pas à la vue (`src/rendering/reflection-environment.ts`) :

- construit à la première vue en Qualité d'un moteur de rendu, gardé tant qu'il vit (la visite, ADR 0036), rendu avec lui (`renderer-pool.ts`) ;
- la scène de studio et le générateur sont libérés aussitôt la capture faite ; c'est la cible de rendu, pas sa texture, qui est libérée à la fin ;
- une vue ne fait que le poser sur sa scène ; elle ne le libère pas.

Le Player construit la salle suivante avant de libérer la précédente : il emploie deux moteurs de rendu en alternance, donc deux environnements par visite, au lieu d'un par salle.

## Conséquences

- Aller-retour entre deux salles en Qualité, rendu logiciel : tâches longues 3,3–3,5 s → 1,2–1,3 s ; plus longue tâche 1,6–1,8 s → 0,7–0,8 s. Objets graphiques plats sur six allers-retours.
- Image inchangée : la même salle au premier chargement et après un aller-retour diffère sur 0,001 % des pixels, d'un niveau au plus (97,8 % des pixels diffèrent si l'environnement manque).
- La première salle en Qualité d'une visite paie toujours la construction (1,4 s en rendu logiciel, derrière l'écran de chargement). La réduire — taille de 128 px, ou environnement livré précalculé — changerait l'image ou le poids du téléchargement : non fait, à décider après mesure sur matériel.
- Le temps exposé par la vue (`data-environment-ms`) ne mesure que l'émission des commandes ; il vaut `shared` quand l'environnement existait déjà.
- Vérifié par `tests/e2e/room-cycles.spec.ts`, qui échoue sur le code d'avant.
