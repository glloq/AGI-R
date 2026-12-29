# 230 · Parcours du joueur : les pièces dans l'ordre, et ce qui ouvre chaque porte (PARCOURS-1)

Demande de greg du 2026-12-29 : « un schéma des pièces dans l'ordre, avec ce qui ouvre chaque porte. On verrait vite une clé placée derrière sa propre porte. » Décision : [ADR 0302](adr/0302-parcours-lu-par-etapes.md).

## Pour l'auteur

**Orchestrer › onglet « ⇢ Parcours du joueur »** (ou la ligne du même nom dans le Sommaire).

- Les pièces vont de gauche à droite. L'**étape 1** est tout ce que R-01 visite sans rien ouvrir. L'**étape 2** est ce qui s'ouvre avec ce qu'il a trouvé à l'étape 1, et ainsi de suite.
- Chaque pièce dit d'où l'on vient, quelle porte ou trappe y mène, avec quoi elle s'ouvre, et ce qui, dans cette pièce, sert à ouvrir ailleurs.
- Les pièces **jamais atteintes** sont dans un cadre rouge, avec la raison : « Ne s'ouvre jamais : « Clé enfermée » est derrière elle, dans « Pièce C » ».
- La fin du niveau est dans sa pièce, avec l'étape où elle devient possible.
- Flèches : grise, passage libre ; orange, porte à ouvrir ; rouge en tirets, porte qui ne s'ouvre jamais ; pointillés fins, autre chemin entre deux pièces déjà reliées.
- Survoler une porte ou une commande l'éclaire dans la vue 3D. Un clic la choisit. Un clic sur le nom d'une pièce ouvre sa logique.

**« À vérifier »** gagne une ligne par porte dont la clé est hors d'atteinte (cinq au plus). « Ouvrir » mène au parcours. Une porte que rien n'ouvre avait déjà sa ligne : elle n'est pas répétée.

## Ce qui compte comme une porte à ouvrir

Portes, trappes, grilles et ascenseurs commandés, et sortie verrouillée. Une porte automatique, qui s'ouvre quand R-01 approche, laisse passer et ne fait pas d'étape.

Ce qui ouvre est suivi à travers les fils, les réactions, les messages, les mémoires, les dialogues et le guichet CLERK, jusqu'à l'objet que le joueur touche.

## Dans le code

| Fichier | Rôle |
| --- | --- |
| `content/level-journey.ts` | le parcours : étapes, portes, fins, portes bloquées |
| `content/level-means.ts` | ce qui peut agir ; sorti de `level-reach.ts` (portée de l'export, [docs/157](157-export-selon-la-portee.md)), partagé par les deux |
| `content/level-passages.ts` | les passages entre pièces ; sorti de `level-play-checks.ts` (« À vérifier »), partagé par les deux |
| `apps/automation-editor/journey-view.ts` | l'écran |

Rien n'est enregistré dans le niveau. Le jeu ne charge aucun de ces fichiers : son poids ne change pas.

## Limites

- Un conduit « Descente seulement » se prend de haut en bas, jamais dans l'autre sens. S'il est relié à d'autres conduits, il compte dans les deux sens.
- Le schéma dit ce qui est **possible**, pas ce qui est facile. Il ne regarde ni la taille de R-01, ni un saut, ni une batterie, ni un code à trouver.
- Dans le doute, une porte est dite ouverte : une alerte est donc sûre, son absence ne prouve pas que le niveau se termine. Le jouer reste nécessaire.
- Il lui faut un plan de pièces. Un niveau sans plan a un message à la place du schéma.
- L'ordre est celui des portes. Dans une même étape, le joueur va où il veut.
