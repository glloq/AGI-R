# 0183 — Voix des IA : lexique du niveau et voix selon l'humeur

Décision du 19 décembre 2026 (docs/112, fil « Améliorer la prononciation des IA »).

Les mots mal lus se corrigent par un lexique : celui du jeu (`GAME_LEXICON`) puis celui du niveau
(`settings.lexicon`, champ facultatif, pas de migration), écrit en orthographe « comme ça se dit » ou
en codes de phonèmes. Nombres, codes et sigles sont épelés par règles. L'humeur de l'IA qui parle
module sa voix par des facteurs fixes (`MOOD_VOICE`), à une force réglée par IA (`voices.<IA>.mood`).

Cap (greg, 2026-12-19) : compréhensible plutôt que parfait, sans coût pour le jeu final. Tout reste
dans les modules chargés à la demande ; rien au démarrage, rien par image.

Écarté : un dictionnaire de prononciation complet (des centaines de ko) ou un modèle appris.

Revenir en arrière : `transcribe(text)` sans lexique et `renderSpeech` sans contexte retrouvent le
comportement de VOIX-1 ; les champs `lexicon` et `mood` restent valides et sans effet.
