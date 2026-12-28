# 214 · La valeur d'une mémoire dans un texte (VALEURS-1)

Demande de greg du 2026-12-28, après la liste de ce qui n'existe pas ([capacités](reference/capacites.md)). Décision : [ADR 0286](adr/0286-valeur-dans-un-texte-par-identifiant.md).

## Pour l'auteur

À côté du texte, la liste **« + valeur »** nomme les mémoires du niveau. En choisir une l'insère là où est le curseur : « Il reste {Cartons restants} cartons ».

| Où | Quand la valeur est lue |
|---|---|
| Orchestrer › « Afficher un message », « Faire perdre la partie » | au moment où l'action se fait |
| Affiche de texte (inspecteur › Texte) | en continu : l'affiche est repeinte quand la valeur change |

Le joueur lit un nombre, le nom de l'étape, ou « oui » / « non ». Un compteur réglé en dixièmes se lit en secondes (« 12,5 »).

- Renommer la mémoire ne casse rien. La supprimer est refusé tant qu'une réaction ou un objet la montre.
- Des accolades qui ne nomment aucune mémoire restent écrites telles quelles, et « À vérifier » le signale.
- La fiche de la mémoire dit quelles affiches et quels compteurs la lisent.
- Pour de gros chiffres dans le décor, le « Compteur de production » du Catalogue montre aussi un compteur d'Orchestrer.

## Dans le code

`content/live-text.ts` : lecture, noms du Lab, largeur d'une ligne (une valeur compte pour 4 caractères sur 40). `World.words` donne le texte du moment. `apps/insert-value.ts` est la liste du Lab.

Une affiche avec une valeur sort de l'image commune des affiches (`atlasPoster`) : elle coûte un dessin de plus. Les autres ne changent pas.

## Limites

- Pas dans ce que disent les IA, dans un document, ni au verso d'une affiche.
- Une affiche avec une valeur et un support à deux faces montre le même texte des deux côtés.
- Copier une affiche avec son énigme : la copie montre la mémoire d'origine, comme le « Compteur de production ».

## Essayer

Complexe, mur ouest de l'accueil : rouler sur la pédale de l'énigme « Programme ». L'affiche au-dessus des voyants montre le tirage et le total, et le message donne le total.
