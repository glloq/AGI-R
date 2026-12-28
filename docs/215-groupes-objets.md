# 215 · Groupes d'objets nommés (GROUPES-1)

Demande de greg du 2026-12-28, après la liste de ce qui n'existe pas ([capacités](reference/capacites.md)). Décision : [ADR 0287](adr/0287-groupes-objets-liste-gardee.md).

## Pour l'auteur

Un **groupe** donne un nom à 16 objets au plus. Une action le commande comme un seul objet : « Allumer « Lampes du hall » (5 objets) ». Ajouter ou retirer un objet du groupe change toutes les actions qui le commandent.

Trois entrées, dans Orchestrer › Réactions :

| Où | Ce que l'on fait |
|---|---|
| Une action donnée à plusieurs objets (« + objet ») | « Nommer ce groupe » |
| Onglet « Groupes » de la liste | « + Groupe », à partir de l'objet sélectionné dans la vue |
| « + action » › « Groupes d'objets » | choisir un groupe, puis l'ordre |

La fiche d'un groupe montre ses objets, les ordres que tous comprennent, et les réactions qui le commandent. La liste « + objet » ne propose que des objets qui comprennent les ordres déjà donnés ; la pipette marche aussi.

- « Détacher », sur une action : elle garde les mêmes objets et ne suit plus le groupe.
- Supprimer un groupe ne casse rien : ses actions gardent leurs objets, un par un.
- Supprimer un objet du niveau le retire du groupe.
- Copier et coller des objets avec leur énigme copie aussi leur groupe.
- « Copier pour d'autres objets » détache l'action : la liste n'est plus celle du groupe.

## Dans le code

`content/object-groups.ts` (changer, supprimer, régler les actions), `content/group-words.ts` (ordres communs, objets possibles), `apps/automation-editor/object-groups-panel.ts` (onglet et fiche). Une action garde `entity` et `also`, et nomme son groupe dans `groupId`. Le moteur ne lit pas les groupes ; « Exporter pour le jeu » les retire.

## Limites

- Un groupe se commande. Il ne déclenche pas une réaction et ne se lit pas dans une condition.
- Seuls les ordres d'entrée passent par un groupe (allumer, ouvrir, basculer, impulsion, régler un nombre), pas les mouvements ni la caméra.

## Essayer

- Complexe, énigme « Programme » : « Voyants du programme », commandé par quatre actions.
- Niveau 2 : « Voyants de la combinaison » (cinq lampes, six réactions) et « Portillons de retour » (neuf portillons).
