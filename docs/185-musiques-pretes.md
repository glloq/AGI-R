# 185 — Sons : choisir une musique prête

Lots MUSIQUE-3 et MUSIQUE-4, demandes de greg du 2026-12-24 et du 2026-12-28. Décision : ADR 0257.

## Dans le Lab

Atelier Sons, un haut-parleur choisi, bloc **Musique** → **Choisir une musique prête** :

- les 154 musiques du [catalogue](../tools/music-midi/catalogue/README.md), rangées par ambiance (accueil, atelier, énigme, tension, fête… et 13 familles de signaux) ;
- deux parties séparées, **Musiques d'ambiance** (75, en boucle, 7 ambiances) et **Petits sons de réaction** (79, joués une fois, moins de 4 secondes, 13 familles), chacune filtrable par **Tout / Ambiance / Réactions** ;
- une recherche sur le titre, l'ambiance et le genre, sans tenir compte des accents ;
- le triangle fait écouter la musique sans rien changer au niveau ; un second clic l'arrête ;
- un clic sur le titre la met dans le haut-parleur et la fait entendre, avec les instruments, les volumes, l'écho, le tempo et la lecture prévus par son auteur. « Annuler » la retire.

### Dans la Bibliothèque (MUSIQUE-4)

Volet de gauche, **Bibliothèque** → **Musiques MIDI** : la même liste, ouverte d'emblée, avec tous les `.mid` du dépôt classés par ambiance.

- L'écoute ne demande aucun haut-parleur : la musique est entendue telle quelle, au volume de préécoute.
- Un clic sur un titre met la musique dans le haut-parleur choisi. Si aucun n'est choisi, le clic suivant sur le plan pose un haut-parleur « Musique » qui la joue. Une ligne au-dessus de la liste dit lequel des deux va se passer.
- Une musique « une fois » attend un déclenchement, à choisir dans l'inspecteur du haut-parleur posé.

Tout reste réglable ensuite : style, instruments, volumes, tempo, écho.

## Ce qui se télécharge

- La liste, à sa première ouverture. Un fichier `.mid` (0,1 à 10 Ko), seulement quand la musique est écoutée ou choisie.
- Dans le niveau : la partition de la musique choisie, rien d'autre. Le jeu ne reçoit ni la liste ni les fichiers `.mid`.

## Ajouter une musique au catalogue

Poser le `.mid` dans `tools/music-midi/catalogue/`, puis une entrée dans `catalogue.json`. `ambiance` donne son groupe dans la liste (un groupe ne mélange pas boucles et signaux), `temps` sa durée exacte en temps, `arrangement` l'instrument et le volume de chaque piste. `tests/music-catalogue.test.ts` vérifie l'ensemble, et qu'aucun `.mid` du dépôt ne manque à la liste.

## Code (`src/apps/sound-editor/`)

| Fichier | Rôle |
|---|---|
| `music-library.ts` | le catalogue, un fichier lu à la demande, l'arrangement appliqué |
| `music-browser.ts` | la liste cherchée, écoutée, choisie |
