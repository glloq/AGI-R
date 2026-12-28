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

## Éclairer les objets d'une phrase (ORCH-ÉCLAIR, 2026-12-28)

Demande de greg : voir tout de suite de quoi parle une phrase. La survoler, ou l'atteindre au clavier, éclaire ses objets dans la vue 3D, dans les couleurs de ses mots : orange pour « Quand », violet pour « seulement si », bleu pour « → ». Chaque objet porte son nom.

- Une animation lancée éclaire les objets qu'elle déplace. Les blocs en coulisses et les mémoires n'ont pas de place dans la vue ; une phrase sans objet le dit.
- Les objets se voient à travers les murs. S'ils sont hors de l'image, dans une pièce masquée ou trop petits, la vue va les cadrer après 0,3 s, puis revient où elle était quand la souris part. Rien n'est choisi ni modifié.
- Les lignes sous les pièces (dialogues, animations, objectifs…) éclairent aussi leurs objets. Au doigt, il n'y a pas de survol.
- **Schéma** : survoler un nœud fait de même. Un nœud de réaction, de lien ou de feuille éclaire les objets de toute sa chaîne ; un nœud d'objet n'éclaire que cet objet ; une étape de ligne de production éclaire ses machines, et une pastille du nœud, la sienne. Bouton de souris enfoncé (on déplace un nœud ou le fond), rien ne change.
- Une zone faite de plusieurs boîtes est dessinée boîte par boîte.
- Code : `phraseObjects` (`logic-phrases.ts`) dit quels objets et leur rôle, `phrase-light.ts` les dessine en SVG par-dessus la vue, `node-hover.ts` écoute la souris et le clavier dans les trois présentations, `room-preview.ts` (`aim`) déplace la vue et la ramène. Rien n'est ajouté au jeu exporté.

Limites : un objet dont une partie passe derrière la caméra n'est pas dessiné ; un nom qui en couvrirait un autre est omis.
