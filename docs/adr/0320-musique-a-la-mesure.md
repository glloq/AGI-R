# ADR 0320 · Les pistes changent à la mesure, et la musique peut suivre toute la partie

Date : 2026-12-30. docs/243. Complète l'ADR 0315.

## Contexte

Une piste entrait à sa prochaine note, au milieu d'une phrase, et l'avancement repartait de zéro à chaque niveau. greg a demandé les deux améliorations.

## Décision

1. Une piste entre et sort au début de la première mesure dont les notes ne sont pas encore parties. Une piste coupée à la main change tout de suite.
2. La longueur de la mesure est lue dans le fichier MIDI, et se corrige dans le Lab. Sans indication : 4 temps.
3. « Toute la partie » additionne les objectifs accomplis de chaque niveau du jeu. Ils sont déjà dans la sauvegarde.

## Écarté

- Reprendre les notes déjà parties pour changer à la mesure la plus proche : plus de code pour moins d'une seconde gagnée.
- Un compteur commun à plusieurs niveaux : une seconde mémoire à sauvegarder, à écrire dans Orchestrer et à expliquer.
