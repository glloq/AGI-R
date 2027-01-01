# 216 · Blocs de réactions à paramètres (BLOCS-1)

Demande de greg du 2026-12-28, après la liste de ce qui n'existe pas ([capacités](reference/capacites.md)). Décision : [ADR 0288](adr/0288-blocs-une-copie-par-appel.md).

## Pour l'auteur

Un **bloc** est une réaction sans déclencheur, lancée par « Lancer une réaction ». Un **paramètre** dit ce que chaque appel peut remplacer dans le bloc : un objet, une mémoire ou un nombre. Un seul bloc « une touche s'allume et chante » sert alors pour quatre touches.

1. Écrire le bloc avec un objet pris comme exemple, et l'essayer.
2. Sur sa fiche, « Paramètres » › « + paramètre » : choisir cet objet, ou « Un nombre ». Lui donner un nom.
3. Sur chaque action « Lancer une réaction », la ligne « avec Lampe : … » choisit ce que cet appel donne.

| Paramètre | Ce que la liste d'un appel propose |
|---|---|
| Objet | les objets qui comprennent tous les ordres que le bloc donne au sien |
| Mémoire | les mémoires de la même sorte ; « {mémoire} » dans un message suit aussi |
| Nombre | un nombre, ou un paramètre du bloc appelant |

- Un nombre se lit avec le maillon à côté d'une valeur, famille « Paramètres du bloc » : durée d'une attente, réglage, calcul, condition.
- Un appel qui ne change rien joue le bloc comme il est écrit.
- Retirer un paramètre ne casse rien : le bloc garde ce qui est écrit, les appels ne le donnent plus.
- Changer « sans rien donner » remplace l'objet dans tout le bloc.
- « À vérifier » signale un paramètre qui ne sert dans aucune action.
- Supprimer du niveau un objet donné par un appel retire cet appel. Un objet écrit dans le bloc se remplace d'abord.

## Dans le code

`content/reaction-blocks.ts` fait les copies (`playedReactions`), à l'ouverture du niveau ; `content/block-words.ts` dit ce que la fiche propose ; `apps/automation-editor/block-params.ts` la dessine. Tout outil qui cherche ce qu'un niveau **commande en jeu** lit `playedReactions` ; ceux qui montrent ou changent ce que l'auteur a écrit lisent `room.reactions`. Le suivi en direct montre le bloc, pas ses copies.

## Limites

- 6 paramètres par bloc, 256 appels différents par niveau. Les copies ne comptent pas dans les 128 réactions.
- « Ignorer », « Recommencer » et « Encore une fois après » valent pour chaque copie : deux lampes différentes clignotent en même temps.
- « Arrêter une réaction » arrête toutes les copies du bloc.
- Le nombre de tours de « Répéter » n'est pas un paramètre ; un compteur et « jusqu'à » le remplacent.

## Essayer

- Complexe, énigme « Programme » : la pédale fait passer un éclair d'un voyant à l'autre, plus long sur le second. Un bloc, deux appels. *(Sorti de Complexe, validé : [docs/178](178-complexe-a-juger.md).)*
- Niveau 2 : SIMONE, un bloc à la place de quatre pour ses touches.
