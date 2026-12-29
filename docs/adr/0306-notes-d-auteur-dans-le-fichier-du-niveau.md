# ADR 0306 — Les notes d'auteur sont dans le fichier du niveau, jamais dans le jeu

Date : 29 décembre 2026. Statut : accepté. Lot NOTES-1 ([docs/234](../234-notes-d-auteur.md)).

## Contexte

Plusieurs auteurs s'échangent le fichier d'un niveau. Ils veulent s'y laisser des remarques à l'endroit concerné, y compris en jouant, sans que le joueur puisse les voir.

## Décision

- Un champ à part, `authorNotes`, à côté des objets. Une note a toujours sa place absolue ; `on` ne sert qu'à suivre un objet.
- L'export du jeu retire tout le champ. Le code des notes n'est chargé que par le Lab.
- Pendant un test, la note entre dans le niveau en train d'être joué et dans celui qui attend « Éditer », sans relancer la partie. C'est une étape annulable.

## Raisons

- Écarté : une note comme objet du niveau. Elle compterait dans les budgets, pourrait bloquer R-01 et devrait être filtrée partout.
- Écarté : un fichier de notes séparé. Il se perdrait au premier échange.
- Écarté : une place relative à l'objet. Retirer l'objet ferait perdre l'endroit.

## Conséquences

Tout nouvel export destiné au joueur doit passer par `gameLevel`. Le moteur ne doit jamais lire `authorNotes`.
