# 109 · Voix des IA : les messages dits avec les phonèmes de COMPOUI

Demande de greg (2026-12-19) : récupérer le moteur de phonèmes de la branche COMPOUI, le lier à ce
que disent les IA, et prévoir une interface pour régler la voix de chacune. Suite de docs/107 (les
36 phonèmes rangés sur main par SONS-5). Lot VOIX-1, ADR 0182.

## 1. Ce que fait le jeu

- Chaque message d'une IA (notification, téléphone, bulle d'un haut-parleur) est **dit** dans la voix
  de l'IA qui écrit, un quart de seconde après son bip. Le texte reste affiché : la voix ne remplace
  pas les sous-titres (les essais de COMPOUI ne garantissent pas la compréhension).
- Une seule voix à la fois : un nouveau message coupe le précédent. Par un haut-parleur, la voix sort
  du haut-parleur (portée et murs comptent, comme le bip, SO-U7).
- Rien n'est dit dans l'éditeur, en pilote automatique, ni son coupé.
- Une réplique est coupée à 220 phonèmes (`MAX_SPOKEN_PHONEMES`).

## 2. Les voix de base

Les cinq profils du testeur 09, associés aux IA selon leur rôle (tranché, modifiable par niveau) :

| IA | Rôle | Voix de base |
| --- | --- | --- |
| ZIA | coordination | `zia` informatique (aiguë, rapide) |
| Rouge (`noir`) | direction | `ronds` solennelle (grave, lente) |
| Bleu | technique | `points2` normale mate |
| Gris | observation | `points1` douce |
| Roux | initiative | `smiley` normale claire et vive |

## 3. Régler une voix (Lab → ZIA)

Sous la Distribution, le volet replié **« Voix de <IA> »** règle l'IA choisie : voix de base, débit,
hauteur, timbre, articulation, souffle, pauses, mélodie, case « Muette ». Une phrase d'essai propre à
chaque IA, modifiable, et **▶ Écouter**. **Voix de base** oublie les réglages. Les curseurs réglés par
l'auteur prennent la couleur de l'IA ; les autres montrent la valeur de la base.

Données : `settings.voices.<id>` du niveau (champ facultatif, sans montée de schéma) :
`{ base?, rate?, pitch?, tone?, artic?, grain?, pauses?, melody?, mute? }`, bornes dans
`VOICE_LIMITS` (`src/content/voix/voices.ts`). Absent : la voix de base de l'IA.

## 4. Où est quoi

| Quoi | Où |
| --- | --- |
| Texte → phonèmes (dictionnaire + lecture lettre à lettre du testeur 09) | `src/content/voix/transcribe.ts` |
| Voix de base par IA, réglages, bornes, phrases d'essai | `src/content/voix/voices.ts` |
| Rendu (débit, hauteur, timbre, intonation, « ? » qui monte) | `src/audio/speech.ts` (à la demande) |
| Lecture en jeu (une voix à la fois, mur, haut-parleur) | `SoundPlayer.speech()`, `apps/session.ts` (`speak` de l'UI de ZIA) |
| Volet du Lab | `src/apps/terminal-editor/voice-panel.ts` (dans `cast-bar.ts`) |

## 5. Poids

Le JavaScript initial du jeu ne change pas (472,9 ko gz avant comme après) : le moteur (3,3 ko gz)
et les phonèmes (2,3 ko gz) se chargent au premier message parlé, seulement dans un niveau qui a
des IA.

## 6. Limites et suites

- La transcription est celle du testeur : un petit dictionnaire puis des règles ; des mots se lisent
  mal (noms propres, sigles comme « R-01 » dits lettre par lettre). Suite possible : un lexique du
  niveau (mot → phonèmes) dans le volet.
- Les retouches J/Œ/P/K du testeur gardaient la longueur de la recette d'origine ; le moteur garde la
  leur (léger écart de rythme sur ces quatre sons).
- Une humeur ne change pas encore la voix (suite possible : débit et hauteur par humeur).
