# 118 — Ascenseur à étages : le poser d'un clic, s'en servir en jeu

Demande de greg (2026-12-19 22 h 10 UTC) : « prévoir l'ajout des ascenseurs avec bouton pour
naviguer sur plusieurs étages (pas simplement la plateforme sur un unique étage) ». Les PR 301
(ESC-3) et 313 (ESC-4) avaient le moteur, le panneau et les boutons de palier, mais rien ne se
trouvait facilement.

## Constat sur main (014539d)

- Dans Outils › Architecture › Escaliers et ascenseurs, l'ascenseur à plusieurs étages n'était
  qu'une valeur du menu « Type » de « Cage d'escalier ».
- « Ascenseur simple » posait une plateforme d'un étage au suivant en va-et-vient : pas de bouton
  ni de panneau.
- Le modèle « Ascenseur » du catalogue, sous l'outil, est une plateforme de mezzanine sur un seul
  niveau : c'est lui qu'on prend en premier.

## Fait (lot ESC-5)

- Bouton « ⇅ Ascenseur à étages » (`data-room-core-preset="lift"`) dans Escaliers et ascenseurs.
  Un clic sur le sol, contre le mur d'une pièce, pose une gaine (aperçu avant le clic, molette
  pour la tourner) de l'étage choisi jusqu'à « Jusqu'à ». Les étages manquants sont ajoutés.
  L'ascenseur est « à la demande », avec un bouton d'appel à chaque palier et un panneau d'étages
  dans la cabine. Le menu « Type » de la cage n'offre plus que des escaliers.
- « Ascenseur dans une pièce » (ex-« Ascenseur simple ») : à la demande par défaut.
- Le modèle du catalogue s'appelle « Plateforme élévatrice ». L'aide de l'outil dit où sont les
  ascenseurs entre étages.
- Ensuite, la liste des ascenseurs (étages desservis, faux étages, va-et-vient) reste celle d'ESC-3.

## En jeu (rappel ESC-3/ESC-4)

- Sur la cabine, le panneau d'étages s'affiche à droite de la vue : un clic envoie l'ascenseur à
  l'étage choisi. Les faux étages sont gris (« accès refusé »), et les sous-sols se rangent en bas.
- Sur un palier, E sur le bouton orange appelle l'ascenseur, qui attend là où on le laisse.

## Tests

- `tests/lift-floors-play.test.ts` : un ascenseur à étages posé par `addCore`, joué dans World.
  On monte au 2e par le panneau, puis on le rappelle au 1er par le bouton de palier.
- e2e `escaliers-cages` (bouton dédié), `pieces-etages` (à la demande par défaut).
