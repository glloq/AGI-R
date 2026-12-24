# AGI-R — Stress & tension

Six compositions originales, pensées pour une boucle de jeu continue. 4 pistes utilisant les instruments MIDI ZzFX existants. Midi SMF type 1, 48 ticks par temps. Pas de fichiers audio enregistrés ni de dépendance de jeu ajoutée.

| Morceau | Ambiance | BPM | Mesure | Durée |
|---|---|---:|---|---:|
| Compteur rouge | Chronomètre, urgence électro | 156 | 4/4 | 49 s |
| Cadence sous contrainte | Production décalée, accents 2+2+3 | 138 | 7/8 | 49 s |
| Protocole de fuite | Breakbeat, poursuite | 174 | 4/4 | 55 s |
| Contrôle inopiné | Tension discrète, inspection | 112 | 4/4 | 69 s |
| Présence hostile | Battements graves, menace | 92 | 4/4 | 83 s |
| Calcul critique | Pression intellectuelle | 126 | 5/4 | 57 s |

## Contenu
- Six .mid : notes, tempo, canaux et programmes MIDI approximatifs.
- scores-agir.json : partitions natives compactes avec `loop: true`, durée exacte, notes encodées, instruments ZzFX, gains et écho.
- arrangements.json : source des notes, accords, pistes, vélocités et tempos.
- validation.json : durée, taille de MIDI et de score, mesures PCM et estimation des voix avec le moteur extrait de la version de préécoute précédente. Les pics et RMS sont mesurés sur une approximation mono sans écho des timbres et enveloppes. Les « stolen » comptent les coupures anticipées de voix tenues dans cette simulation ; les queues de release peuvent aussi être coupées. Aucun FPS mesuré.

Pour utiliser dans le Lab, importer le MIDI dans le bloc Musique du haut-parleur, rétablir les quatre instruments et gains indiqués dans le score, activer la boucle et respecter le tempo. L'importeur arrondit la longueur à quatre temps ; nos boucles ont un nombre de temps compatible (même en 7/8 et 5/4). Le score JSON préserve l'arrangement exact, contrairement au MIDI seul.

La page de préécoute séparée utilise le séquenceur et les timbres MIDI ZzFX d'AGI-R extraits de la version de démonstration précédente. Le profil Éco limite les voix à huit. Le contrôle numérique ne remplace pas l'écoute réelle (notamment la densité en Éco et la transition de boucle). Le volume maître renforcé/limité sert uniquement à l'écoute, ne modifie pas les paramètres du score.

Les six boucles sont validées artistiquement par l’auteur (23 décembre 2026). Aucun changement de code runtime ni de configuration main.
