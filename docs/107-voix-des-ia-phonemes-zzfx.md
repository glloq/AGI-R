# 107 · Voix des IA : les 36 phonèmes ZzFX de COMPOUI, rangés pour plus tard

Demande de greg (2026-12-18) : reprendre sur `main` le travail de la branche `COMPOUI` (compositeur de
sons et essais de voix en ZzFX), et garder les réglages des 36 phonèmes français pour faire parler ZIA
et les autres IA **plus tard**. Rien n'est branché sur ZIA aujourd'hui.

## Où est quoi

| Quoi | Où | Chargé par |
| --- | --- | --- |
| Compositeur COMPOUI (catalogue, pistes, inspecteur ZzFX, Parlé, syllabes) | `src/apps/sound-editor/` | Lab → Sons, à la demande |
| 36 cibles « Parlé · expérimental » du Lab (une couche ZzFX chacune) | `src/apps/sound-editor/catalogue/speech.ts` | Lab seulement |
| **Réglages retenus** : 36 phonèmes en couches ZzFX + 5 profils de voix | `src/content/voix/phonemes-fr.json` et `phonemes-fr.ts`, rendu `src/audio/phonemes.ts` | personne (0 octet dans le jeu) |
| Générateur de ce fichier | `tools/compoui/exporter-voix.mjs` | à la main, et vérifié par `tests/voix-phonemes.test.ts` |
| Essais d'écoute V2, V3, testeurs 01 à 09, planches | `tools/compoui/` (README, V2.md, V3.md, `archives-voix/`) | hors ligne |

`phonemes-fr.json` reprend exactement ce que joue le dernier testeur
(`tools/compoui/archives-voix/testeurs/09-debit-rapide`) : recettes V3, R voisé fixe, V à vibration
précoce, retouches J / Œ / P / K. Le test échoue si le testeur et le fichier divergent ; on relance
alors `node --experimental-strip-types tools/compoui/exporter-voix.mjs`.

Format d'un phonème : `id` (graphie française : `u` = /y/, `ou` = /u/, `zh` = J, `k` = C dur),
`ipa`, `example`, `family`, `seed`, et `layers` = liste de `[départ en ms, 21 réglages ZzFX]`.
`phonemeSamples()` (`src/audio/phonemes.ts`) mélange les couches comme le testeur, avant les réglages de voix.

## Les cinq profils essayés

`zia` (informatique, nette, rapide), `ronds` (moustachu aux yeux ronds, solennelle), `points1` (douce),
`points2` (normale mate), `smiley` (normale claire). Ce sont des repères provisoires du testeur : ils
ne sont pas encore associés aux IA du Lab (`zia`, `noir`, `bleu`, `gris`, `roux` de
`content/ai-cast.ts`). Débit, hauteur, timbre, pauses, accent, souffle, mélodie : leur sens exact est
dans le `ui.js` du testeur 09, qui reste la référence du moteur de lecture (transcription, débit,
intonation du « ? »).

## Pour l'intégration future avec les IA

- Le moteur de lecture d'une phrase (texte → phonèmes → couches enchaînées) vit seulement dans le
  testeur ; il faudra le porter en TypeScript à la demande (comme les autres morceaux de ZIA) et
  mesurer son poids avant de l'activer en jeu.
- Garder les sous-titres : les essais ne valident pas la compréhension (environ un tiers des sons de
  V2 étaient à retravailler, V3 en reprend 12).
- Choisir une voix par IA dans l'onglet ZIA, puis rendre les phrases une fois (cache) plutôt qu'à
  chaque réplique.

## Ce que la fusion a tranché

Le compositeur de COMPOUI remplace celui de SONS-3 (main du 2026-12-17) : le catalogue par familles,
l'annulation (Ctrl+Z / Ctrl+Y) et l'inspecteur ZzFX couvrent la bibliothèque par usage, le « Retour »
et le « ZzFX expert » de SONS-3. Le champ « durée affichée » et la case « vue repliée » de SONS-3
disparaissent : le zoom de COMPOUI (jusqu'à 30 s) les remplace. Le reste de main (Matières, Ajouter et
Diagnostic dans la barre, sons de R-01) est gardé.
