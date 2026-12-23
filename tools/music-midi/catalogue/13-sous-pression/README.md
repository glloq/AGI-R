# AGI-R — Sous pression (stress, deuxième série)

Huit compositions originales en boucle, 4 pistes utilisant les instruments MIDI ZzFX existants. MIDI SMF type 1, 48 ticks/temps. Pas de WAV/MP3, pas de dépendance de jeu ajoutée.

| Morceau | Ambiance | BPM | Mesure | Durée |
|---|---|---:|---|---:|
| Sur-régime | Électro et contre-accords secs | 166 | 4/4 | 58 s |
| L'Étau | Oppression et battements lourds | 100 | 4/4 | 77 s |
| Sous surveillance | Inspection et tension discrète | 120 | 4/4 | 64 s |
| La Course des relais | Robotique, accents 3+2+2 | 174 | 7/8 | 48 s |
| Décompression critique | Orgue, urgence théâtrale | 132 | 6/8 | 55 s |
| Alarme muette | Techno sombre et menace | 150 | 4/4 | 51 s |
| Le Test impossible | Pression cognitive et contrepoint | 132 | 5/4 | 55 s |
| Déraillement général | Breakbeat, panique | 182 | 4/4 | 53 s |

## Contenu

- 8 fichiers MIDI, 73 852 octets au total.
- scores-agir.json : partitions natives compactes avec `loop: true`, tempo, durée exacte, notes encodées, instruments ZzFX, gains et écho.
- arrangements.json : source des notes, accords, pistes, vélocités et tempos.
- validation.json : durée, tailles, contrôle de l'enveloppe des échantillons et du mix mono simulé sans écho, estimation des voix et des coupures anticipées. Pas une mesure FPS ni une écoute en jeu.
- Lecteur HTML autonome fourni séparément : sélection par chapitre, volume renforcé, profil Éco, export des scores sélectionnés.

Pour utiliser dans le Lab, importer le MIDI dans le bloc Musique du haut-parleur et rétablir les quatre instruments et gains indiqués dans le score. Le MIDI ne stocke pas exactement les timbres/gains/écho du Lab ; privilégier le score natif pour reproduire l'arrangement. L'importeur arrondit la longueur à quatre temps ; nos boucles sont compatibles, y compris les mesures irrégulières.

Contrôle numérique : import et schéma des huit partitions, 0 coupure de voix tenue dans le modèle normal ; mode Éco : 5, 3, 2 et 2 coupures anticipées simulées respectivement pour Sur-régime, La Course des relais, Décompression critique et Déraillement général (queues de release potentiellement raccourcies). Le lecteur repose sur le moteur de préécoute précédent, avec limiteur et niveau nominal renforcé ; la validation artistique, la transition de boucle réelle et le mix spatial du jeu restent à vérifier.
