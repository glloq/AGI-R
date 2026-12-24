# 185 — Sons : choisir une musique prête

Lot MUSIQUE-3, demande de greg du 2026-12-24. Décision : ADR 0257.

## Dans le Lab

Atelier Sons, un haut-parleur choisi, bloc **Musique** → **Choisir une musique prête** :

- les 154 musiques du [catalogue](../tools/music-midi/catalogue/README.md), rangées par ambiance (accueil, atelier, énigme, tension, fête… et 13 familles de signaux) ;
- **Toutes / En boucle / Une fois**, et une recherche sur le titre, l'ambiance et le genre, sans tenir compte des accents ;
- le triangle fait écouter la musique sans rien changer au niveau ; un second clic l'arrête ;
- un clic sur le titre la met dans le haut-parleur et la fait entendre, avec les instruments, les volumes, l'écho, le tempo et la lecture prévus par son auteur. « Annuler » la retire.

Tout reste réglable ensuite : style, instruments, volumes, tempo, écho.

## Ce qui se télécharge

- La liste, à sa première ouverture. Un fichier `.mid` (0,1 à 10 Ko), seulement quand la musique est écoutée ou choisie.
- Dans le niveau : la partition de la musique choisie, rien d'autre. Le jeu ne reçoit ni la liste ni les fichiers `.mid`.

## Ajouter une musique au catalogue

Poser le `.mid` dans `tools/music-midi/catalogue/`, puis une entrée dans `catalogue.json`. `ambiance` donne son groupe dans la liste (un groupe ne mélange pas boucles et signaux), `temps` sa durée exacte en temps, `arrangement` l'instrument et le volume de chaque piste. `tests/music-catalogue.test.ts` vérifie l'ensemble.

## Code (`src/apps/sound-editor/`)

| Fichier | Rôle |
|---|---|
| `music-library.ts` | le catalogue, un fichier lu à la demande, l'arrangement appliqué |
| `music-browser.ts` | la liste cherchée, écoutée, choisie |
