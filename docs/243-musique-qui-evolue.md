# 243 — Une musique qui évolue avec le joueur

Lot MUSIQUE-5, demande de greg du 2026-12-30. Décision : ADR 0315. Suite de [136](136-musique-midi.md) et de [185](185-musiques-pretes.md).

## Dans le Lab

Atelier **Sons**, un haut-parleur qui a une musique, bloc **Musique** → **Évolue avec le joueur** :

| Choix | Ce qui fait avancer la musique |
|---|---|
| Non | rien : toutes les pistes jouent du début à la fin |
| Avec les objectifs accomplis | le nombre d'étapes accomplies de Réglages du niveau › Objectifs |
| Avec le compteur « … » | un compteur du niveau, qu'une réaction d'Orchestrer fait monter ou descendre |

- Au premier choix, la première piste joue dès le début et les autres entrent une par une, réparties sur les objectifs du niveau.
- Sous chaque piste, **Entre à** et **Sort à** règlent son moment. Vide : dès le début, jamais.
- **Écouter à** fait entendre la musique à chaque étape, sans lancer le niveau.
- Une piste qui ne jouera jamais le dit : étape au-delà des objectifs ou du compteur, sortie avant l'entrée.
- Changer de musique ou de fichier garde les étapes déjà réglées.

Le compteur suivi apparaît dans Orchestrer comme lu par le haut-parleur, et ne se supprime pas tant qu'il est suivi.

## Sept musiques écrites pour cela

Groupe **Évolutives, par couches** de « Choisir une musique prête » : Contretemps, Déclic, Bascule entraînante, Luciole, Quart de nuit, Le Bureau des anomalies, Pause réglementaire. Elles viennent de la branche `MidiCompoCouche` de l'auteur. Ses lecteurs HTML y restent : ils ne servent qu'à l'écoute hors du Lab.

## Code

- `src/content/music.ts` : `follow` sur la musique, `from` et `until` sur une piste. Trois champs facultatifs, aucune migration.
- `World.musicStage` donne l'avancement, `WorldEars.music` le transmet, `MusicEngine` monte ou baisse la piste en 2 secondes environ.
- `src/apps/sound-editor/music-layers.ts` : les réglages du Lab.

Une piste qui attend ne prend aucune voix. Les instruments de toutes les pistes sont fabriqués au début : rien à fabriquer quand une piste entre.

## Complexe

Accueil, mur est : l'interrupteur `musique-couches-interrupteur` lance « Quart de nuit » avec la basse seule. Chaque objectif accompli (bouton rouge, bouton de la pièce sombre, code) ajoute une piste.

## Mesures

- Jeu au démarrage : 454,2 → 454,4 ko gzip. Rien d'autre à charger pour un niveau sans musique.
- « Quart de nuit » : 2,3 ko dans le niveau.

## Limites

- Quatre pistes par musique. Une piste entre à sa prochaine note, moins d'une seconde après l'étape, pas au début d'une mesure.
- Guitare nylon, basson, accordéon, clavinet et cuivre n'existent pas dans le moteur : les instruments les plus proches les remplacent.
- L'avancement est celui du niveau en cours, pas de toute la partie.
