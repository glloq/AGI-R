# 243 — Une musique qui évolue avec le joueur

Lots MUSIQUE-5 et MUSIQUE-6, demandes de greg du 2026-12-30, MUSIQUE-7 et MUSIQUE-8, du 2027-01-01. Décisions : ADR 0315, ADR 0320. Suite de [136](136-musique-midi.md) et de [185](185-musiques-pretes.md).

## Dans le Lab

Atelier **Sons**, un haut-parleur qui a une musique, bloc **Musique** → **Évolue avec le joueur** :

| Choix | Ce qui fait avancer la musique |
|---|---|
| Non | rien : toutes les pistes jouent du début à la fin |
| Avec les objectifs de ce niveau | le nombre d'étapes accomplies de Réglages du niveau › Objectifs |
| Avec les objectifs de toute la partie | les mêmes, plus ceux accomplis dans les autres niveaux du jeu |
| Avec le compteur « … » | un compteur du niveau, qu'une réaction d'Orchestrer fait monter ou descendre |

- Au premier choix, la première piste joue dès le début et les autres entrent une par une, réparties sur les objectifs du niveau.
- Sous chaque piste, **Entre à** et **Sort à** règlent son moment. Vide : dès le début, jamais.
- Une piste entre et sort **au début d'une mesure**. **Temps par mesure** dit sa longueur : lue dans le fichier MIDI, sinon 4.
- **Écouter à** fait entendre la musique à chaque étape, sans lancer le niveau.
- Une piste qui ne jouera jamais le dit : étape au-delà des objectifs ou du compteur, sortie avant l'entrée.
- Changer de musique ou de fichier garde les étapes déjà réglées.

Le compteur suivi apparaît dans Orchestrer comme lu par le haut-parleur, et ne se supprime pas tant qu'il est suivi.

## Sept musiques écrites pour cela

Groupe **Évolutives, par couches** de « Choisir une musique prête » : Contretemps, Déclic, Bascule entraînante, Luciole, Quart de nuit, Le Bureau des anomalies, Pause réglementaire. Elles viennent de la branche `MidiCompoCouche` de l'auteur. Ses lecteurs HTML y restent : ils ne servent qu'à l'écoute hors du Lab.

## Code

- `src/content/music.ts` : `follow` sur la musique, `from` et `until` sur une piste ; `whole` et `bar` sur la musique (MUSIQUE-6). Champs facultatifs, aucune migration.
- `World.musicStage` donne l'avancement, `WorldEars.music` le transmet, `MusicEngine.measure` donne la mesure où la piste change. Elle entre à son volume dès la première note, et sort en 2 secondes environ.
- `Journey` compte les objectifs des autres niveaux (`WorldOptions.elsewhere`). Ils viennent des sauvegardes existantes : rien de plus à garder.
- `src/apps/sound-editor/music-layers.ts` : les réglages du Lab.

Une piste qui attend ne prend aucune voix. Les instruments de toutes les pistes sont fabriqués au début : rien à fabriquer quand une piste entre.

## Un bouton par piste (MUSIQUE-7)

Sous chaque piste, **Joue** dit quand elle est entendue : toujours, si une mémoire oui/non du niveau est à oui, ou avec un interrupteur du niveau. Choisir un interrupteur écrit la mémoire « Piste … » et la réaction qui l'inverse : les deux se voient et se changent dans Orchestrer. Se combine avec l'avancement.

La première répartition fait commencer une mélodie, pas la basse : de petits haut-parleurs ne font presque pas entendre une basse seule.

## Complexe

Accueil, mur est : l'interrupteur « Musique » lance « Quart de nuit ». À sa gauche, un bouton, un voyant et une plaque par piste : Clavinet (joue dès le départ), Basse, Batterie, Cuivre.

## Niveaux 1 à 3 (MUSIQUE-8)

Demande de greg du 2027-01-01. Rien d'autre ne change dans ces niveaux.

| Endroit | Musique | Ce qui la fait avancer |
|---|---|---|
| Niveau 1, salle des sauts | Bascule entraînante ; piano seul dès l'entrée | un palier, une piste : percussions, violoncelle, clarinette ; tout joue dès le palier 3 (compteur « paliers atteints ») |
| Niveau 1, question de Rouge | la tension du niveau ; cœur seul au départ | une relance ou une mauvaise réponse, une piste : horloge, cordes, piano (compteur « relances de Rouge ») |
| Niveau 2, test 06 | Galop des pistons, première moitié ; flûte seule | l'étape de la course : basse et percussions au « GO », thème après l'arrêt ; flûte seule après un échec ; silence à l'arrivée |
| Niveau 3 | Quart de nuit ; silence sans courant | les objectifs, avec les lumières des rayonnages : courant, conduit de CLERK, ventilation, serveurs |

- Toutes les musiques de ces niveaux, cérémonie du niveau 1 comprise, jouent à 60 % (`MUSIC_GAIN`, `niveau-1/commun.ts`), retour de greg du 2027-01-02.
- Niveau 3 : un haut-parleur par pièce de travail, tous sur le courant. Ils jouent ensemble, le plus proche s'entend.
- Les musiques sont dans `niveau-1/musique-montee.ts`, `niveau-2/musique-course.ts`, `niveau-3/musique.ts`.
- Un portillon de muret n'étouffe plus le son (`soundBarriers`) : au niveau 2, la musique baissait d'un coup derrière chacun.

## Mesures

- Jeu au démarrage : 454,2 → 454,4 ko gzip. Rien d'autre à charger pour un niveau sans musique.
- « Quart de nuit » : 2,3 ko dans le niveau.

- Volume (MUSIQUE-7) : toutes les musiques montent de 4 dB (`LOUDNESS` 0,4 → 0,65). Dans Complexe, devant l'interrupteur, le clavinet seul mesure -21 dBFS dans le navigateur, pour un fond à -41.
- Niveaux 1 à 3, calculé aux places de R-01 : chaque entrée monte le niveau au-dessus de 250 Hz de 0,6 à 4 dB. Les bips du chronomètre dépassent la musique de 40 dB à leur hauteur.

## Limites

- Quatre pistes par musique. Les notes partent 0,9 s d'avance : une piste change au plus une mesure et 0,9 s après l'étape.
- Un morceau qui change de mesure ou de tempo en route garde une seule longueur de mesure.
- Guitare nylon, basson, accordéon, clavinet et cuivre n'existent pas dans le moteur : les instruments les plus proches les remplacent.
- « Toute la partie » compte les niveaux réunis par « Assembler le jeu ». Les niveaux 1, 2 et 3 du site sont trois jeux séparés : ils ne se comptent pas entre eux.
- Un niveau testé seul dans le Lab ne compte que ses objectifs.
