# 15 — Réglages « Moteur & performances » du Lab

Où : AGI-R Lab › **Éditer** › **Réglages niveau** › onglet **Moteur & performances**. Code : `src/apps/level-engine-tab.ts`, `src/content/engine-settings.ts`. Tests : `tests/shadow-filter.test.ts`, `tests/level-manifest.test.ts`, `tests/e2e/engine-settings.spec.ts`.

L'onglet montre ce que le moteur fera du niveau dans chaque profil graphique, calculé par le [compilateur de niveau](12-contrat-compilateur-niveau.md), et les rares choix laissés à l'auteur. **Aucun réglage ne change ce qu'un capteur lit ni la solution d'une énigme.** Seuls les réglages réellement implémentés y figurent.

## Les trois réglages

Stockés dans `room.settings.engine` (schéma v20). « Automatique » est l'absence de la clé : un niveau sans choix ne porte aucun bloc `engine`, et un niveau v19 se lit sans autre changement que son numéro de version.

| Réglage | Clé | Automatique | Désactivée | Obligatoire |
|---|---|---|---|---|
| Bord doux des ombres | `softShadows` | net et rapide dans tous les profils ([ADR 0130](../adr/0130-style-bd-nettete-ombres-aplats.md) ; doux en « Qualité » avant) | toujours une lecture | toujours cinq lectures, Éco compris (avertissement) |
| Ombre de la lampe du robot | `lampShadow` | dans une salle sombre : tous les profils ; ailleurs : s'il reste un créneau, jamais en Éco | jamais (avertissement dans une salle sombre) | toujours, en plus du budget |
| Résolution adaptative | `adaptiveResolution` | permise, sauf si le joueur l'a coupée | ce niveau garde toujours la résolution de son profil | — (sans objet : une machine qui tient sa cadence n'en a pas besoin) |

Les changements s'appliquent en direct dans la vue d'édition, en une étape d'annulation, et s'exportent avec le niveau.

## Sections

| Section | Contenu | Origine |
|---|---|---|
| Éclairage | par profil : budget, lampes calculées par pixel, lampes éclairées au sommet hors budget ([22](22-lampes-fixes-au-sommet.md)), lampes gardant leur seul luminaire, pire cas avec les projections | compilateur |
| Ombres | les deux réglages ; par profil : cartes, vues à redessiner, ombre du soleil et de la lampe, filtrage, taille, pire cas ; présence d'un spot d'indice | compilateur |
| Optique | plafonds fixes (3 projections, 8 branches laser), projecteur autorisé, comptes d'optiques, lasers, capteurs, marquages révélés | compilateur |
| Géométrie | objets, décor fusionné, objets séparés, corps mobiles (budgets indicatifs), actionnables, modèles importés | compilateur |
| Optimisation adaptative | le réglage de résolution adaptative et ce qu'elle fait | réglage |
| Chargement | ce qui est préparé parce que le niveau s'en sert | compilateur |
| Mémoire et diagnostic | vue en cours : profil, appels, triangles, textures, mémoire graphique estimée, cartes d'ombre actives, filtrage, lampes éclairées au sommet, lampes gardant leur seul luminaire, résolution dessinée, état des shaders | canevas de la vue (mesure de la machine de l'auteur, non qualifiante) |
| Validation | alertes du moteur ; dépendances de chaque sortie ; nombre d'objets gardés en pleine qualité | compilateur |

Les avertissements apparaissent aussi dans l'onglet « Vérification », avec un bouton qui ramène ici.

## Sections demandées et non présentes

| Demande | Raison |
|---|---|
| Harmonisation graphique | Aucun réglage implémenté (palette, langage lumineux : LO-3 de docs/38, documenté uniquement). Rien n'est affiché plutôt qu'un réglage sans effet. |
| Comparaison de profils côte à côte dans la vue | Non implémenté ; les tableaux par profil donnent la comparaison calculée, la page Benchmark la comparaison mesurée. |
| Politique par mécanisme ou par objet | Non implémenté : aucun cas d'usage relevé par l'audit. |

## Alertes

| Alerte | Niveau |
|---|---|
| Ombres douces obligatoires | avertissement |
| Salle sombre sans ombre de la lampe du robot | avertissement |
| Cartes d'ombre au-delà du pire cas du contrat | avertissement |
| Lampes laissées à leur luminaire dans un profil (au-delà des 8 lampes éclairées au sommet, qui suivent le robot) | information |
| Lampes ponctuelles à ombre (six vues par carte) | information |
| Corps mobiles au-delà du budget indicatif | information |
| Lampe du robot avec ombre (salle sombre, ou obligatoire) | information |
| Projecteur interdit alors que le niveau a des optiques | information |
| Résolution adaptative désactivée | information |
