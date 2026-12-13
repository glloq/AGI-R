# ADR 0158 — Sons importés : Opus en Ogg, traités et encodés dans le Lab

Date : 2026-12-13. Statut : accepté sur la branche `feat/audio-v2-optimized` (audio v2, A4 ; docs/89). Numéro cédé par le fil Sons (SO-U8b).

## Contexte

L'auteur veut importer des sons (WAV, MP3, FLAC, OGG, Opus). Le jeu doit rester léger, hors ligne, sans encodeur.

## Décision

- **Tout le traitement est fait dans le Lab, jamais dans le jeu** : décodage par le navigateur, découpe des silences, normalisation, fondus, point de boucle, mono par défaut, fréquence conseillée (12 à 48 kHz).
- **Encodage en Opus VBR dans un conteneur Ogg** fait à la main (`audio-import/ogg-opus.ts`). Le débit va de 12 à 80 kbit/s selon le profil : radio, voix, standard, mécanique, impacts, musique.
- **Ordre des encodeurs** : `AudioEncoder` (WebCodecs) d'abord. S'il manque, `MediaRecorder` en WebM/Opus. En dernier recours, un WAV 16 bits.
- **Relecture obligatoire** : le fichier encodé est relu avant d'être gardé ; s'il ne se relit pas, il n'est pas enregistré.
- **Stockage dans le niveau** : `settings.soundFiles[snd-<sha256 16>]` (base64, fréquence de lecture, boucle, crédit), avec au plus 32 fichiers et 700 000 caractères. Il est joué par une variante `sample`.
- **Original et doublons** : l'original reste dans l'IndexedDB du navigateur, et un doublon est reconnu à son empreinte.
- **Licences** : CC0, CC BY, CC BY-SA, « Création personnelle » ou « Inconnue », avec auteur, adresse et preuve. Une licence inconnue n'est jamais présentée comme libre. Seules les sources Kenney (CC0, vérifiées le 2026-12-13) sont proposées d'office ; Freesound est cité avec ses licences, à vérifier fichier par fichier.
- **Ce que garde l'export** : les fichiers joués, sans nom ni étiquettes. Le crédit reste quand la licence l'exige.
- **Côté jeu** : il décode un fichier à la première utilisation, une seule fois (`audio/sample-decode.ts`, chargé à la demande), à sa fréquence dans le cache PCM.

## Conséquences

- Pas d'encodeur WebAssembly pour l'instant : les navigateurs Chromium récents encodent nativement.
- Safari peut tomber sur le repli WAV, plus lourd ; le poids est affiché avant d'enregistrer.
- Le base64 dans le JSON coûte un tiers de plus. Un bloc binaire dans le conteneur `.agir` le supprimerait ; ce n'est pas fait.
