# 112 — Prononciation et humeur des voix des IA (VOIX-2)

Suite de VOIX-1 (docs/109). Demande de greg (2026-12-19) : que les mots du jeu comme « R-01 » soient
bien dits, et que la voix change avec l'humeur de l'IA. Cap fixé par greg (20 h 05) : une prononciation
**assez proche pour être comprise**, pas un français parfait, sans coût notable pour le jeu final.

## 1. Lexique
- `GAME_LEXICON` (`content/voix/transcribe.ts`) : les noms du jeu que les règles lisent mal (R-01,
  AGI-R, Z Industries, COMPOUI).
- `settings.lexicon` du niveau (champ facultatif, 200 mots au plus) : `{ word, say }`, prioritaire sur
  le lexique du jeu, commun à toutes les IA. `say` s'écrit comme le mot se dit (« èr zéro un ») ou en
  codes de phonèmes entre barres (« /ai r/ »). Le mot est trouvé sans tenir compte de la casse, entier
  (pas à l'intérieur d'un autre mot), même sur plusieurs mots.

## 2. Lecture plus juste, sans dictionnaire lourd
- Nombres en toutes lettres (« 12 » → douze, « 71 » → soixante et onze) ; avec un zéro devant, chiffre
  à chiffre (« 01 » → zéro un).
- Codes et sigles épelés : « R-01 », « B7 », « HP », « PC », une capitale seule (« touche C ») ; un
  sigle de 3 lettres avec voyelle reste lu comme un mot (« MOI », « LED »).
- Règles ajoutées : è devant deux consonnes (« cherche ») ou une finale dite (« sel »), -ill-/-ail/-eil,
  -tion, ex-, i/u/ou devant voyelle (« pièce », « suis », « ouais »), o final fermé, t final muet,
  -et → è, ay/oy/uy devant voyelle. Une trentaine de mots courants en plus dans le dictionnaire.

## 3. Voix selon l'humeur
`MOOD_VOICE` (`content/voix/voices.ts`) : chaque humeur de `ZIA_MOODS` multiplie débit, hauteur,
mélodie, souffle, pauses, articulation (fatiguée : lente et grave ; énervée : rapide, consonnes
fortes ; joyeuse : plus aiguë et chantante…). Force réglée par IA : `voices.<IA>.mood` (0 = jamais,
1 = absent, 2 = très marquée), curseur « Humeur » du volet Voix. En jeu, l'humeur est celle du
message, sinon l'humeur courante de l'IA (`moodOf`).

## 4. Lab
Onglet ZIA → « Voix de <IA> » : curseur Humeur, menu « humeur d'essai » à côté d'Écouter, et le volet
« Prononciation du niveau » : les mots devinés de la phrase d'essai (un clic les met dans le champ
Mot), la liste du lexique (modifier, ▶ écouter, ✕ retirer), l'ajout d'un mot.

## 5. Coût
JS initial du jeu inchangé. La transcription est dans un module à la demande (≈ 3,8 ko gz, chargé au
premier message parlé). Calcul : quelques expressions régulières par réplique, rien par image.

## 6. Écarté
- Dictionnaire de prononciation complet ou phonétiseur appris : trop lourd pour le gain (cap de greg).
- Humeur par message réglée à la main dans la voix : l'humeur du nœud suffit.
