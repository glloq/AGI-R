# 214 · La valeur d'une mémoire dans un texte (VALEURS-1, VALEURS-2)

Demande de greg du 2026-12-28, après la liste de ce qui n'existe pas ([capacités](reference/capacites.md)). Décision : [ADR 0286](adr/0286-valeur-dans-un-texte-par-identifiant.md).

## Pour l'auteur

À côté du texte, la liste **« + valeur »** nomme les mémoires du niveau. En choisir une l'insère là où est le curseur : « Il reste {Cartons restants} cartons ».

| Où | Quand la valeur est lue |
|---|---|
| Orchestrer › « Afficher un message », « Faire perdre la partie » | au moment où l'action se fait |
| Affiche de texte (inspecteur › Texte) | en continu : l'affiche est repeinte quand la valeur change |
| ZIA › texte d'un message, d'une question ou d'une relance, réponses à des mots-clés, réponse par défaut, base de discussion, répliques types ; Orchestrer › « Une IA écrit » | au moment où l'IA parle : le message déjà écrit ne change plus |

Le joueur lit un nombre, le nom de l'étape, ou « oui » / « non ». Un compteur réglé en dixièmes se lit en secondes (« 12,5 »).

- Renommer la mémoire ne casse rien. La supprimer est refusé tant qu'une réaction ou un objet la montre.
- Des accolades qui ne nomment aucune mémoire restent écrites telles quelles, et « À vérifier » le signale.
- La fiche de la mémoire dit quelles affiches et quels compteurs la lisent.
- Pour de gros chiffres dans le décor, le « Compteur de production » du Catalogue montre aussi un compteur d'Orchestrer.

## Ce que dit une IA (VALEURS-2)

Demande de greg du 2026-12-29 : une IA peut dire « Il te reste 3 cartons ». La valeur se lit au téléphone, en notification, près d'un haut-parleur, et dans sa voix.

- L'aperçu et « Essayer la conversation » montrent la **valeur de départ** : la logique du niveau n'y tourne pas. Le graphe et la recherche montrent le nom de la mémoire.
- Quand une sortie envoie un message à Orchestrer, les réactions passent **avant** la phrase suivante. « Mauvaise réponse » peut donc retirer un essai, et la question suivante dit le bon nombre.
- Un message sans réseau attend avec la valeur du moment où l'IA l'a écrit.
- `{fois}`, `{joueur}`, `{affection}` et `{dir}` gardent leur sens. Une mémoire qui porte un de ces noms n'est pas proposée dans ces textes.
- Les accolades écrites par le joueur sont retirées : il ne peut pas lire une mémoire en la nommant.
- Supprimer une mémoire qu'une IA dit est refusé, avec l'endroit à corriger.

## Dans le code

`content/live-text.ts` : lecture, noms du Lab, largeur d'une ligne (une valeur compte pour 4 caractères sur 40). `World.words` donne le texte du moment. `apps/insert-value.ts` est la liste du Lab.

Tout ce qu'écrit une IA passe par `Zia.post`, qui remplit les valeurs une seule fois. `content/spoken-values.ts` liste ce que disent les IA pour les contrôles du Lab ; `spokenValues` (`apps/insert-value.ts`) équipe un champ de texte.

Une affiche avec une valeur sort de l'image commune des affiches (`atlasPoster`) : elle coûte un dessin de plus. Les autres ne changent pas.

## Limites

- Pas dans les boutons de réponse du joueur, un document, ni au verso d'une affiche.
- Une affiche avec une valeur et un support à deux faces montre le même texte des deux côtés.
- Copier une affiche avec son énigme : la copie montre la mémoire d'origine, comme le « Compteur de production ».

## Essayer

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Complexe, mur ouest de l'accueil : rouler sur la pédale de l'énigme « Programme ». L'affiche au-dessus des voyants montre le tirage et le total, et le message donne le total.

Complexe, au téléphone (C) : écrire « jeu » à ZIA. Sa question dit les essais restants, un de moins à chaque mauvaise réponse.
