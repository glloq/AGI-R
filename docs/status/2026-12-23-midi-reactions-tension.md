# 2026-12-23 — Catalogue MIDI : réactions et tension

Branche MIDISONS, lot de sources hors runtime. Premier commit f59d031d87d3b1803477c9573204d55a351acfbc : 36 jingles validés par greg (7 908 octets de MIDI), puis 42 compositions thématiques validées par greg (10 638 octets). Total : 132 fichiers MIDI (79 signaux à lecture unique, 53 boucles), 147317 octets. Les scores natifs des nouveaux jingles conservent les instruments, notes, gains et durée exacte ; loop absent. Aucune modification du moteur, du Lab, des niveaux ou du pipeline d’export, aucun WAV/MP3.

## Vérification
- 36 + 42 MIDI générés à 48 ticks/temps, réimportés dans l'importeur du lecteur de démonstration précédent et validés contre son schéma music ; nombre et durée des notes contrôlés.
- Rendu PCM déterministe avec les instruments ZzFX du moteur extrait de la version précédente ; mesure des pics, contrôle valeurs finies. Le mix mono de démonstration est normalisé, ce n'est pas le mix spatial du jeu.
- Tests unitaires/typecheck/build et navigateur AGI-R non lancés : seules les sources de catalogue hors bundle sont modifiées, aucun runtime ni dépendance. Validation artistique du lot 2 par greg ; aucune qualification FPS ni test d’écoute par l’agent.

## Suite
Implémenter séparément une action MIDI one-shot dans Orchestrer, réutiliser le cache d'instruments et l'unique contexte audio, conserver uniquement les scores réellement référencés, ne pas arrêter la musique ambiante. Vérifier les budgets et l'écoute en jeu avant fusion.
