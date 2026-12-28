# ADR 0075 — Retoucher une règle depuis sa phrase, c'est modifier le bloc qu'elle lit

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

L'[ADR 0073](0073-la-phrase-ecrit-des-blocs.md) a fait de la phrase « Quand… alors… » un compilateur, et de la vue « Règles » une relecture du câblage : **rien ne retient qu'une phrase a posé tel bloc**. Sa contrepartie était la limite la plus visible de l'atelier (A8 de [docs/44](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/44-critique-automatiser.md)) : pour passer une durée de 4 à 6 s, il fallait trouver le bloc dans le graphe et le régler dans l'inspecteur, ou couper le fil et récrire la règle — en laissant derrière soi les blocs de l'ancienne.

Deux voies permettaient de « modifier une règle depuis sa phrase » :

1. **Retenir la règle** : stocker dans la salle la phrase qui a posé chaque groupe de blocs, puis recompiler à chaque retouche. C'est un second modèle à côté du câblage, avec une migration, et la question de ce que vaut la phrase stockée quand l'auteur a retouché un fil à la main.
2. **Rendre la relecture modifiable** : la relecture sait déjà de quel bloc vient chaque nombre qu'elle dit. Une retouche de la phrase est une retouche de ce bloc.

## Décision

1. **La phrase est lue en pièces.** `sentenceOf` (`src/content/wiring-reading.ts`) rend, en plus du texte, ses pièces : des mots, et des **réglages** (`SentenceField`) qui nomment le bloc lu et ce qui y est lu — durée, valeur, valeur haute, comparaison, nombre de fois, « au moins N », valeurs d'un bloc « Valeur ». Le texte est la mise bout à bout des pièces : une seule source, comme avant.
2. **Trois retouches, trois fonctions pures** (`src/content/wiring-edit.ts`), chacune rend une salle ordinaire à valider en **une** étape d'annulation :
   - `editField` change le réglage **dans le bloc** ; un nom que la règle avait donné au bloc suit le réglage, un nom choisi par l'auteur est gardé ;
   - `retarget` déplace le bout du fil vers une autre entrée **libre** d'un objet ou d'une animation, par `writeRule` (le contrôleur d'une animation est créé au besoin) ;
   - `deleteRule` coupe le fil et retire, en remontant, les blocs **en coulisses** dont plus rien ne lit le résultat.
3. **Un réglage partagé change pour toutes les règles qui le lisent.** Un bloc lu par deux phrases (le même seuil posé au même nombre, une règle à deux actions) n'est pas copié : il n'existe aucun moyen de distinguer « une règle à deux actions » de « deux règles qui partagent un comparateur » — c'est le même câblage. L'atelier le **dit** : la case est soulignée et le formulaire prévient avant, la barre d'état le confirme après.
4. **Le format ne change pas** (schéma v32) et le moteur de jeu n'est pas touché. Aucune règle n'est stockée.
5. **Dans l'atelier**, la vue « Règles » ouvre une phrase en formulaire (le crayon, en édition seulement) ; Entrée sur un fil sélectionné du graphe y mène. Pendant le test, la vue reste en lecture.

## Conséquences

- La limite « une règle ne se modifie pas depuis sa phrase » de l'ADR 0073 est levée pour les réglages, la cible et la suppression.
- « Supprimer la règle » ne laisse plus de blocs orphelins, là où « Couper le fil » en laissait (signalés par « À vérifier »). Elle peut emporter un bloc à état (compteur, mémoire) s'il ne servait qu'à cette règle : la barre d'état le nomme, Ctrl+Z le rend.
- Le module `automation-editor` grossit (voir [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md)), chargé seulement à l'ouverture de l'atelier.

## Limites

- **La structure ne se retouche pas** : la source d'une condition, « est actif » en « est inactif », « et » en « ou », une condition de plus ou de moins, « et le garder » en « pendant… ». Chacune ajoute ou retire des blocs : c'est récrire la règle.
- **Pas de réglage « pour cette règle seulement »** quand un bloc est partagé (point 3) : l'auteur supprime la règle et la récrit avec sa valeur.
- La cible ne se déplace que vers une entrée libre, jamais vers l'entrée d'un bloc logique (la règle quitterait la liste), ni d'un oui/non vers un nombre.
- La tolérance d'un « vaut… à N près », la liste d'un « l'un de » et le mode d'un contrôleur d'animation restent dans l'inspecteur.

## Vérification

`tests/wiring-edit.test.ts` (pièces et réglages, chaque sorte de réglage et ses refus, nom du bloc, réglage partagé joué dans le moteur, cible déplacée, règle supprimée avec ses blocs, blocs gardés), `tests/wiring-reading.test.ts` et `tests/wiring-rules.test.ts` (textes inchangés), `tests/e2e/automation-editor.spec.ts` (dixième parcours). Résultats et mesures datés : [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).
