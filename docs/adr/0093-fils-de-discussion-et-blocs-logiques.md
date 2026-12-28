# ADR 0093 — Fils de discussion et blocs logiques du terminal du niveau

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/49](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/49-fils-de-discussion.md).

## Contexte

L'auteur veut construire facilement ce que le terminal raconte selon des déclencheurs : la première interaction, une énigme ou une action résolue, le robot dans une zone… Il veut **réutiliser la logique existante et celle des autres onglets**, et préfère des éléments de logique combinables, à la manière d'un automate ou de Scratch, à de nouvelles commandes. Le programme avait déjà un arbre de conditions (ET / OU / NON) partagé avec Automatiser, l'accueil (réponses conditionnelles à la connexion) et les réactions entrantes (sur un message ou un signal), mais rien pour dire « dès que telle situation est vraie, raconte ceci » ni pour nommer une condition et la réutiliser.

## Décision

1. **Deux éléments de programme** (salle v45, migration qui ne change que la version) : `topics`, les fils `{ when, if, priority, once, response }`, et `blocks`, les conditions nommées `{ label, note, if }`. Aucune nouvelle commande ni aucun nouvel effet.
2. **Quatre pièces de condition**, utilisables partout où une condition l'est :
   - `zone`, un détecteur de présence de la salle ;
   - `objective`, une étape des objectifs du niveau, lue par le contrôle des objectifs déjà en place ;
   - `block` ;
   - `topic`, un fil déjà raconté.

   Les portes logiques du câblage (ET, OU, bascule…) sont proposées comme signaux oui / non : une porte construite dans « Câblage » se relit au lieu d'être réécrite.
3. **Deux moments seulement** :
   - à la connexion, où un seul fil est raconté, le premier vrai par priorité ;
   - dès que c'est vrai, sur un front montant, raconté quand le joueur est là et qu'aucune conversation n'est en cours, ou gardé pour la prochaine connexion.

   Ce que lit un fil « dès que » s'ajoute à ce que le terminal écoute sur le bus. Le reste est relu toutes les 0,25 s, pas à chaque image, et un bloc n'est évalué qu'une fois par contrôle.
4. **Interface en cartes QUAND / SI / ALORS / RÉGLAGES**, avec des raccourcis qui écrivent des données ordinaires :
   - « Partir de » (neuf déclencheurs usuels) ;
   - « Garder comme bloc logique » (la condition devient un bloc lu par le fil, en une étape d'annulation) ;
   - « Créer une conversation ».

   Chaque condition se lit aussi en phrase (`terminal-sentences.ts`). La logique de ces raccourcis est pure (`terminal-threads.ts`) et testée sous Node.
5. Automatiser peut réagir à un fil raconté (événement de terminal `topic`), ce qui garde l'ADR 0088 : le terminal ne commande pas la salle directement.

## Options écartées

- **Un nouveau type de déclencheur par cas** (première visite, zone, énigme résolue…) : beaucoup de commandes et une combinaison impossible. Les cas deviennent des pièces de condition combinables, et les raccourcis ne sont que des points de départ.
- **Des fils dans les réactions entrantes** (`inbound`) : elles réagissent à un événement (message, signal qui change), pas à un état. Une zone et une mémoire vraies en même temps, ou une étape d'objectif, ne sont pas des événements uniques.
- **Des blocs logiques partagés avec Automatiser** : cela demanderait une condition imbriquée dans Automatiser (dont les conditions sont plates) et une migration des réactions. Les blocs restent dans le programme ; Automatiser lit le terminal par ses événements.
- **Une évaluation à chaque image** : inutile, puisque les signaux arrivent par le bus et que le reste change lentement. Le plafond est mesuré (docs/49 § 8).

## Conséquences

- Salle v45 : `ROOM_SCHEMA_VERSION = 45`, migration `toV45` (version seule). L'état du terminal gagne `told`, `pending` et `armed`, avec des valeurs par défaut vides : un état sauvegardé avant la v45 se restaure.
- Mesures : contrôle des fils « dès que » de 15 à 22 µs au plafond (32 fils × 24 blocs ; 245 à 350 µs sans le cache des blocs), 0,7 µs pour la démo.
- Taille : `terminal-editor` 116,85 → 129,99 kB (43,08 kB gzip, chargé à l'ouverture de la page) ; `terminal-ui` inchangé.
- Les sections de la page passent de 6 à 8 (« Fils de discussion », « Blocs logiques »).
- Prochain ADR libre : 0094.
