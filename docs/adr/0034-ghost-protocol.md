# ADR 0034 — Ghost Protocol : anciens codes des terminaux, archives statiques

Date : 2026-12-01. Statut : accepté. Conception : [docs/31](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/31-ghost-protocol.md).

## Contexte

On veut une fausse piste diégétique : des archives d'une ancienne installation fictive du complexe donnent des codes qui ne valent plus. Saisis dans un terminal, ils doivent produire une réaction humoristique, jamais une solution, une sanction ou une collecte d'information.

## Décision

- **Données** (schéma de salle v13) : `terminal.ghost` (1 à 4 anciens codes, message facultatif) et `room.settings.ghostProtocol` (seule activation, message par défaut). Les anciens codes sont refusés s'ils égalent une vraie réponse ou un autre ancien code après normalisation (`content/answers.ts`, partagé avec le monde).
- **Runtime** : `World.submitAnswer` renvoie `ghost` sans aucune mutation (sortie, carnet, batterie). Message : terminal, puis niveau, puis générique. Niveau désactivé : `incorrect`, configuration conservée.
- **Archives** : fichiers texte statiques sous `public/archives/`, publiés avec le jeu, jamais importés ni demandés par lui (test unitaire sur les sources, test e2e sur les requêtes). Ce n'est pas une protection : les vraies réponses restent lisibles dans les données du jeu.

## Conséquences

- Aucun coût de rendu ni de chargement : un contrôle à la soumission seulement.
- Le Studio règle l'activation dans « Niveau » et les anciens codes dans l'inspecteur du terminal. Générateur d'archives depuis le Studio : non fait (facultatif dans la spécification).
