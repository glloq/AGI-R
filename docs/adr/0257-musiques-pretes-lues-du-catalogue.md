# ADR 0257 — Les musiques prêtes sont lues du catalogue MIDI, une par une

Date : 2026-12-24. Lot MUSIQUE-3 (docs/185).

## Décision

- La source unique d'une musique prête est son `.mid`, avec son entrée dans `tools/music-midi/catalogue/catalogue.json`. Le Lab la convertit au clic, avec le même lecteur que l'import d'un fichier.
- La construction du Lab publie les fichiers du catalogue à côté de ses pages (`?url&no-inline`). La construction du jeu ne les connaît pas.
- `ambiance` est un champ du catalogue, pas une table du Lab : une musique ajoutée se range sans toucher au code.

## Pourquoi

- Les partitions natives (`scores-agir.json`) n'existent que pour 100 musiques et se chargent par paquets de 12 à 42 Ko. Le `.mid` et son entrée redonnent exactement ces 100 partitions (testé), pour 0,1 à 10 Ko.
- Mettre les partitions dans le code du Lab ajouterait plusieurs centaines de Ko à l'ouverture de la liste.
