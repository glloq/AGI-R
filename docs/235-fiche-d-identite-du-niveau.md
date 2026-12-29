# 235 · La fiche d'identité du niveau (FICHE-1)

Demande de greg du 2026-12-29 : que les auteurs s'y retrouvent entre deux fichiers d'un même niveau, sans outil de comparaison. Décision : [ADR 0307](adr/0307-fiche-du-niveau-dans-le-fichier.md).

Le fichier contenait déjà un titre, un identifiant et, pour un niveau ouvert depuis le site, la version du site d'où il part (`origin`). Rien ne disait qui l'avait fait, ni quand, ni lequel de deux fichiers était le plus récent.

## Pour l'auteur

**Exporter › Fiche du niveau** : la version que le fichier va porter, « Votre nom » et « Ce qui a changé ». Les deux champs sont facultatifs. « Exporter le niveau » écrit le tout avec la date.

- Le numéro monte de 1 quand le niveau a changé. Exporté de nouveau sans changement, il garde son numéro et sa date ; une phrase écrite entre-temps y est ajoutée.
- Le numéro est dans le nom du fichier : `mon-niveau-v8.json`.
- **Charger** dit ce qu'on vient d'ouvrir : « version 8 du 28/12/2026 à 14:02, par Ada : porte du labo déplacée ».
- **Réglages du niveau › Général** : les auteurs, à corriger à la main, et les 20 dernières versions.
- « Annuler » ne ramène jamais un ancien numéro.

**Les noms** : seulement ceux que l'auteur tape. Le navigateur retient le dernier et le propose, toujours visible, dans la fenêtre. Une carte exportée depuis la liste de « Charger » n'est pas signée, puisque ce nom n'y est pas montré.

**Le jeu** ne contient rien de la fiche, ni « Exporter pour le jeu » ni le jeu complet. Un niveau remplacé dans le dépôt garde la sienne : `npm run level:import` dit les noms qui deviennent publics.

## Dans le code

- `room.identity` (facultatif, sans montée de schéma) : `authors`, `versions` (la plus récente d'abord), `print`, l'empreinte du niveau à sa dernière version.
- `content/level-identity.ts` : le calcul. `apps/level-sheet.ts` : la fenêtre. `apps/author-name.ts` : le nom retenu, commun avec les notes d'auteur.
- `keepIdentity` (`sandbox-editor.ts`) met la fiche dans le niveau ouvert et dans tout son historique, sans pas d'annulation.
- `level-merge.ts` : la fiche du fichier l'emporte, elle n'est ni mélangée ni comptée comme un changement.

## Limites

- Deux auteurs partis du même fichier écrivent tous deux une version 9. La date, le nom et la phrase les distinguent ; le numéro seul, non.
- Repartir du niveau du site au lieu de son dernier fichier reprend la numérotation du site.
