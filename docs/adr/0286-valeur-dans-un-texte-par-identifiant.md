# ADR 0286 — La valeur d'une mémoire dans un texte, gardée par identifiant

Date : 28 décembre 2026. Statut : accepté. Lot VALEURS-1 ([docs/214](../214-valeur-dans-un-texte.md)).

## Contexte

Un message ou une affiche ne pouvait pas montrer une mémoire du niveau. Il fallait une réaction par valeur.

## Décision

Le texte reste une chaîne. `{identifiant}` y tient la place d'une mémoire ; le Lab affiche `{Nom de la mémoire}` et convertit dans les deux sens.

## Raisons

- Aucun champ nouveau, aucune migration : un ancien texte reste valide, et des accolades inconnues restent des caractères.
- L'identifiant survit au changement de nom.
- Écarté : une liste de morceaux de texte (lourde à écrire et à traduire), des calculs dans les accolades (le niveau garde des listes fermées, ADR 0245 ; « Calculer » prépare le nombre).

## Conséquences

Tout outil qui parcourt les mémoires d'une réaction passe par `reactionMemories`, qui lit aussi les textes. Une affiche qui montre une valeur a sa propre image au lieu d'une case de l'image commune.

## Suite : ce que disent les IA (VALEURS-2, 29 décembre 2026)

La même écriture vaut pour les textes des IA, remplie en un seul endroit (`Zia.post`). Le message garde la valeur du moment, comme un vrai message reçu ; le recalculer en continu changerait une conversation passée.

Un dialogue dont une sortie envoie un message attend le pas suivant avant de continuer, pour que les réactions aient changé la mémoire. C'est un vingtième de seconde, et l'ordre lu dans le graphe devient l'ordre joué. Écarté : une attente à poser à la main par l'auteur, invisible et facile à oublier.
