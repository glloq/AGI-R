# 173 — Orchestrer : une logique modulaire (lot ORCH-M)

Demande de greg (2026-12-24) : « refaire passe sur la logique de contrôle onglet orchestrer car ça manque de capacité de contrôle modulaire capable de s'adapter à tous les besoins ». Lecture retenue : ce que les réactions peuvent exprimer, pas un nouveau dessin de l'onglet. Décision : [ADR 0245](adr/0245-logique-modulaire-des-reactions.md).

## Ce qui manquait

| Besoin de l'auteur | Avant | Maintenant |
| --- | --- | --- |
| « Quand les deux plaques sont chargées et que R-01 est replié » | un déclencheur par objet, puis une condition | déclencheur « une condition devient vraie » |
| « (A et B) ou (C et D) », « pas les deux » | une liste à plat | groupe de conditions, vrai ou faux |
| « le levier dépasse le compteur » | comparaison à un nombre écrit | deux valeurs comparées |
| R-01 replié, debout, lampe allumée, objet en main | impossible | condition « R-01 » |
| « total = cran × 3 », code tiré au sort | ajouter ou mettre un nombre fixe | « Calculer » (+, −, ×, ÷, reste, au plus, au moins) et « au hasard de … à … » |
| Attendre une durée ou régler une vitesse lue ailleurs | nombre fixe | bouton chaîne à côté du nombre : mémoire, objet, statistique, hasard |
| Plusieurs suites possibles | « Si » imbriqués | « Choisir » : le premier cas vrai, un au hasard, chacun son tour |
| Répéter jusqu'à un état | sans fin puis arrêt depuis une autre réaction | « jusqu'à ce que… » |
| La même suite utilisée à plusieurs endroits | recopiée | un bloc : réaction sans déclencheur, lancée par « Lancer une réaction », en attendant sa fin ou non |
| Allumer cinq lampes | cinq actions | « + objet » sur l'action |

Limites : 128 réactions, 64 mémoires, 8 déclencheurs, 8 conditions, 64 actions, 4 niveaux de listes, 8 cas, 15 objets de plus par action. Un groupe ne contient pas de groupe.

## Règles

- Division par zéro : 0. Résultats arrondis au millième, puis bornés par le compteur qui les reçoit.
- Un oui vaut 1 et un non vaut 0 quand il est lu comme un nombre.
- « Devient vraie » ne part pas si la condition l'est déjà au début du niveau.
- Le hasard est calculé à partir de l'instant et du nombre de tirages : une partie rejouée donne les mêmes tirages, une sauvegarde aussi.
- Un bloc qui s'attendrait lui-même, directement ou par d'autres, est refusé avec une phrase qui l'explique.
- Un bloc que rien n'appelle est signalé dans « À vérifier ». Une réaction lancée par une autre ne se supprime pas avant cette action.

## Où dans le code

`content/reactions.ts` (schéma, `innerLists`, `withInner`, `conditionTerms`, `stepValues`, `commandedObjects`), `runtime/reactions.ts` (exécuteur), `content/reaction-words.ts` (phrases), `apps/automation-editor/reactions-panel.ts` et `reaction-values.ts` (fiche). Tout outil qui parcourt les actions passe par `innerLists` : une nouvelle action qui contient des listes se déclare à cet endroit seulement. Les terminaux et les mots-clés de ZIA gardent les conditions simples (`LeafTerm`).

## Essayer

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Complexe, mur ouest de l'accueil, énigme « Programme » : rouler sur la pédale. Un nombre est tiré, le cran du levier s'y ajoute, et zéro, un ou deux voyants s'allument. Levier au plus haut : les deux voyants clignotent quatre fois, puis restent allumés. Levier et sélecteur montés, R-01 replié : « Combinaison trouvée ».

Modèles ajoutés : « Une surprise au hasard », « Un nombre secret », « Un bloc réutilisable ». Palette des feuilles : « Hasard » et « Bloc ».

## Laissé de côté

Les blocs avec paramètres sont faits ([docs/216](216-blocs-parametres.md)). Les groupes d'objets sont faits ([docs/215](215-groupes-objets.md)). Le texte qui affiche la valeur d'une mémoire est fait ([docs/214](214-valeur-dans-un-texte.md)).
