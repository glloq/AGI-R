# 0182 — Voix des IA : phonèmes ZzFX rendus à la demande, réglés par niveau

Décision du 19 décembre 2026 (docs/109, demande de greg du 19 décembre, 11 h 57).

Les IA disent leurs messages avec les 36 phonèmes ZzFX de COMPOUI (docs/107). Le moteur de lecture
du testeur 09 est porté en TypeScript (`content/voix/transcribe.ts`, `audio/speech.ts`) et chargé à
la demande au premier message parlé : le jeu initial ne grossit pas. Le texte reste affiché.

Chaque IA a une voix de base (un des cinq profils du testeur) ; l'auteur la règle par niveau dans
`settings.voices` (champ facultatif, pas de migration). Le réglage se fait dans l'onglet ZIA, sous la
Distribution, pour l'IA choisie.

Écarté : synthèse vocale du navigateur (`speechSynthesis`) — voix différentes selon le système, pas
d'identité robotique, pas de passage par les murs ni les haut-parleurs du moteur audio.

Revenir en arrière : retirer l'option `speak` de `mountZiaUi` dans `apps/session.ts` ; les réglages
`settings.voices` restent valides et sans effet.
