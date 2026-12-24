# AGI-R — Jingles MIDI : Industrie & tension (lot RX-2)

42 compositions originales de réaction, 7 familles : industrie, énigmes, robotique, peur, sombre, réflexion et stress. Six jingles par famille. Sélection validée par l’auteur (23 décembre 2026). Lecture unique, 2 à 4 pistes, sans fichiers audio enregistrés. Les 10 638 octets des .mid sont hors bundle du jeu.

## Format et utilisation

- 42 fichiers MIDI standard SMF type 1, 48 ticks par temps.
- scores-agir.json : partitions natives compactes avec tempo, durée exacte, notes encodées, instrument ZzFX, gains, écho. Pas de champ loop (le schéma actuel accepte true ou absence, pas false).
- arrangements.json : source des notes, accords, pistes, vélocités et tempos.
- validation.json : durée musicale, durée de la préécoute (avec relâchement/écho), poids, pic PCM, gain de préécoute.
- Préécoute HTML autonome séparée : écoute unique, filtre par famille, volume renforcé, sélection/export des scores JSON, téléchargement MIDI individuel.

Les MIDI conservent les notes et les programmes GM approximatifs mais pas les timbres exacts, les gains de pistes ni l'écho ZzFX ; utiliser les scores AGI-R pour conserver les choix d'arrangement. Le lecteur MIDI existant des haut-parleurs est destiné aux musiques d'ambiance ; l'action Orchestrer « son MIDI ponctuel » reste à implémenter. Voir également le lot 10-jingles-reactions.

Le lecteur de démonstration utilise la synthèse originale des instruments AGI-R ; le mix de préécoute mono est normalisé par jingle (pics plafonnés à 0,87 avant le volume maître). Le volume renforcé est désactivable ; il ne fait pas partie des données exportées. Les 42 MIDI ont été réimportés et validés contre le schéma musical du moteur extrait de la version précédente. Les PCM ont été contrôlés numériquement (0,554–0,87 de pic en préécoute). Validation artistique par l’auteur ; pas de qualification navigateur ou FPS du jeu par l’agent.

## Sélection et intégration

Privilégier les indices et petites confirmations pour les énigmes ; réserver les sons angoissants forts aux événements narratifs importants, pas aux interactions fréquentes. Pour l'intégration, garder ce catalogue dans le Lab, et faire référencer par les réactions uniquement les partitions utilisées dans le niveau. Reprendre le cache des instruments et l'AudioContext existants, sans interrompre une musique de fond. Limiter les déclenchements répétitifs et les voix de jingles. Fin de note et release ne doivent pas être coupées brutalement. Respecter les réglages de volume/mute et le budget audio du niveau. L'ajout de ces données de catalogue ne change pas encore le runtime.
