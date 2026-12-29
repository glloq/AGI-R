# ADR 0287 — Une action donnée à un groupe garde la liste de ses objets

Date : 28 décembre 2026. Statut : accepté. Lot GROUPES-1 ([docs/215](../215-groupes-objets.md)).

## Contexte

Une action pouvait viser plusieurs objets (`also`), sans nom : la même liste se réécrivait dans chaque réaction (cinq lampes dans six réactions du niveau 2).

## Décision

Le niveau garde ses groupes (`objectGroups`). Une action donnée à un groupe écrit ses objets (`entity`, `also`) et le groupe d'où ils viennent (`groupId`). Changer le groupe réécrit ces actions. Le schéma refuse une action dont la liste n'est pas celle de son groupe.

## Raisons

- Le moteur, la suppression d'un objet, le graphe, les phrases et les contrôles lisent déjà la liste : aucun ne change.
- Le jeu ne paie rien : l'export retire les groupes.
- Deux champs facultatifs, aucune migration.
- Écarté : ne garder que le nom du groupe dans l'action. Une dizaine d'outils auraient dû aller chercher le groupe, et le moteur aussi.

## Conséquences

La liste est écrite deux fois. Un outil qui change les objets d'une action passe par `withGroup`, `settled` ou `givenTo` ; sinon le schéma refuse le niveau.

## Suite (GROUPES-2, 28 décembre 2026)

Un déclencheur suit la même décision : `entity`, `also`, `groupId`, et `all` pour « tous les objets » (absent : un des objets). `all` n'existe que sur les évènements qui durent (`turns-on`, `turns-off`, `held`, `reaches`). Écarté : un nouveau type de déclencheur « groupe », que chaque outil aurait dû apprendre.

## Suite (GROUPES-3, 29 décembre 2026)

Une condition suit la même décision : `entity`, `also`, `groupId`, et `all` pour « tous les objets » (absent : un des objets, comme sur un déclencheur). L'éditeur écrit `all` d'abord, car « tous » est le besoin courant d'une condition. Écarté : écrire une condition par objet dans une liste, qui ne suivrait pas le groupe.
