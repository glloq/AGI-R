# 215 · Groupes d'objets nommés (GROUPES-1, GROUPES-2, GROUPES-3)

Demande de greg du 2026-12-28, après la liste de ce qui n'existe pas ([capacités](reference/capacites.md)). Décision : [ADR 0287](adr/0287-groupes-objets-liste-gardee.md).

## Pour l'auteur

Un **groupe** donne un nom à 16 objets au plus. Une action le commande comme un seul objet : « Allumer « Lampes du hall » (5 objets) ». Ajouter ou retirer un objet du groupe change toutes les actions qui le commandent.

Trois entrées, dans Orchestrer › Réactions :

| Où | Ce que l'on fait |
|---|---|
| Une action donnée à plusieurs objets (« + objet ») | « Nommer ce groupe » |
| Onglet « Groupes » de la liste | « + Groupe », à partir de l'objet sélectionné dans la vue |
| « + action » › « Groupes d'objets » | choisir un groupe, puis l'ordre |

La fiche d'un groupe montre ses objets, les ordres que tous comprennent, les évènements que tous connaissent, et les réactions qui l'utilisent. La liste « + objet » ne propose que des objets qui savent faire ce que le groupe fait déjà ; la pipette marche aussi.

- « Détacher », sur une action ou un déclencheur : il garde les mêmes objets et ne suit plus le groupe.
- Supprimer un groupe ne casse rien : ses réactions gardent leurs objets, un par un.
- Supprimer un objet du niveau le retire du groupe.
- Copier et coller des objets avec leur énigme copie aussi leur groupe.
- « Copier pour d'autres objets » détache l'action : la liste n'est plus celle du groupe.

## Un groupe déclenche une réaction (GROUPES-2)

Demande de greg du 2026-12-28 au soir (point 8 de la liste). Une seule réaction remplace une réaction par objet, ou une condition écrite objet par objet.

« + quand… » › « Groupes d'objets » › le groupe, puis l'évènement :

| Choix | La réaction part |
|---|---|
| **un des objets** | à chaque fois que l'un d'eux le fait : « Quand un des 9 objets de « Portillons » s'ouvre » |
| **tous les objets** | à l'instant où le dernier les rejoint : « Quand chacun des 2 objets de « Leviers » est au cran 2 » |

- « Tous » vaut pour ce qui dure : s'allume, s'éteint, reste allumé N secondes (tous ensemble), atteint un nombre. Pour ce qui ne dure pas (est actionné, change, un personnage arrive), c'est toujours « un des objets ».
- Après « tous », la réaction repart si un objet quitte l'état puis y revient.
- « Un des objets … depuis 3 s » compte pour chaque objet à part.
- Sans groupe : « + objet » sur un déclencheur ordinaire, puis « Nommer ce groupe » si la liste sert ailleurs.

Pour mêler des objets d'états différents, ou une mémoire, garder « une condition » (`becomes-true`).

## Un groupe dans « Seulement si » (GROUPES-3)

Demande de greg du 2026-12-29 (point 13 de la liste) : écrire « seulement si tous les leviers sont baissés ».

« + seulement si… » › « Groupes d'objets » › le groupe, puis l'état :

| Choix | La condition est vraie |
|---|---|
| **tous les objets** (proposé d'abord) | quand chacun est dans cet état : « seulement si chacun des 2 objets de « Leviers » est au cran 2 » |
| **un des objets** | dès que l'un d'eux y est |

- Le contraire se choisit dans la liste des états. « Aucun n'est allumé » s'écrit : tous les objets, éteint.
- Les états proposés sont ceux que tous les objets connaissent. La fiche du groupe les cite.
- Partout où une condition se règle dans Orchestrer : « Seulement si », « Si… sinon », attendre, répéter jusqu'à, choisir un cas, et le déclencheur « une condition ».
- Sans groupe : « + objet » sur une condition ordinaire, puis « Nommer ce groupe ».

## Dans le code

`content/object-groups.ts` (changer, supprimer, régler les actions), `content/group-words.ts` (ordres communs, objets possibles), `apps/automation-editor/object-groups-panel.ts` (onglet et fiche). Une action garde `entity` et `also`, et nomme son groupe dans `groupId`. Un déclencheur fait de même, avec `all` pour « tous les objets » (`awaiting`, `triggerObjects`, champs dans `apps/automation-editor/trigger-objects.ts`). Une condition aussi (`termObjects`, `termHolds`). Le moteur ne lit pas les groupes ; « Exporter pour le jeu » les retire.

## Limites

- « Au moins 3 des 5 objets » s'écrit condition par condition, avec « au moins N ».
- Le « Si » d'un dialogue (onglet ZIA) ne propose pas les groupes : passer par une mémoire qu'une réaction règle.
- La réaction ne sait pas lequel des objets l'a lancée.
- Seuls les ordres d'entrée passent par un groupe (allumer, ouvrir, basculer, impulsion, régler un nombre), pas les mouvements ni la caméra.

## Essayer

- Complexe, énigme « Portes » : « Boutons des portes ». Actionner les deux boutons de l'accueil : au second, « Les deux portes sont ouvertes. » En rappuyer un : « Une des deux portes se referme. » Rappuyer l'autre : « Les deux portes sont fermées. » (la condition lit le groupe).
- Complexe, énigme « Programme » : « Voyants du programme », commandé par quatre actions. *(Sorti de Complexe, validé : [docs/178](178-complexe-a-juger.md).)*
- Niveau 2 : « Voyants de la combinaison » (cinq lampes, six réactions) et « Portillons de retour » (neuf portillons).
