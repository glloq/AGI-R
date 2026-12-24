# 174 — Orchestrer clair (lot ORCH-CLAIR)

Demande de greg (2026-12-24) : « c'est une histoire de clarté dans l'UI, le besoin de passer par l'inspecteur pour configurer les réglages qui devraient être faits dans la partie centrale, la difficulté à sélectionner les actions et déclencheurs, la difficulté de lecture des nœuds à l'arrivée sur l'onglet ». Il a choisi l'arrivée en phrases par pièce (maquette A). Décision : [ADR 0246](adr/0246-orchestrer-en-phrases.md).

## Mesuré sur Complexe avant le lot (1440 × 900)

126 nœuds à l'arrivée, une colonne de plus de 5500 px, des listes en double à gauche, des textes de feuille à 9 px, la fiche d'une réaction dans l'inspecteur étroit, et une liste de 36 actions en une colonne.

## L'écran

| Endroit | Contenu |
| --- | --- |
| Gauche, « Sommaire » | tout le niveau, les pièces, les énigmes, les feuilles. La liste « Toutes les lignes » ne reste qu'avec le schéma. |
| Centre, barre | ce qui est montré, « Phrases / Schéma », « + Quand… faire… », « + Autre… » (mémoire, lien d'état, énigme toute prête) |
| Centre, phrases | une ligne par réaction ou lien d'état : « Quand … → … », rangée dans la pièce de ce qui la lance ; filtres « Toutes », « À vérifier », l'objet choisi, et une recherche |
| Centre, sous les pièces | mémoires, messages, dialogues, animations, objectifs et mécanismes automatiques, repliés avec leur nombre : rien n'est caché |
| Droite | la vue 3D et l'objet choisi, plus aucun réglage de réaction |

Un clic sur une phrase ouvre ses réglages dessous, un second les referme. Dans « Schéma », la même fiche s'ouvre sous les nœuds ; « Agrandir », ou deux clics sur la réaction, lui donne tout le centre. La présentation choisie est gardée sur l'ordinateur.

## Choisir en deux temps

`choice-picker.ts` sert aux déclencheurs, aux conditions et aux actions : les familles à gauche, « 1 · Quoi ? », puis « 2 · Que fait-il ? ».

- Les objets viennent en premier : celui choisi dans la vue, ceux de la réaction, ceux de la même pièce, puis les autres pièces derrière un bouton.
- « Montrer l'objet dans la vue 3D » remplace la recherche dans la liste.
- La recherche porte sur l'objet et son verbe à la fois : « ouvrir porte ».
- Un clic sur le nom déjà choisi d'une ligne rouvre ce choix. Au clavier, la liste native reste.
- « + Quand… faire… » demande le déclencheur, puis l'action. Si un objet est choisi, sa moitié est déjà remplie.
- Une entrée impossible reste affichée, avec sa raison.

## Code

- `src/content/logic-phrases.ts` : phrase, rangement par pièce, alertes (sans DOM).
- `src/apps/automation-editor/logic-phrases-view.ts` : la liste. `arrange` ne déplace pas un nœud déjà à sa place : le champ en cours de frappe garde le clavier.
- `mixed-view.ts` : `place(slot, key)` pose la fiche au centre, sous sa phrase ou sous les nœuds.

## Laissé de côté

Survoler une phrase n'éclaire pas encore ses objets dans la vue 3D.
