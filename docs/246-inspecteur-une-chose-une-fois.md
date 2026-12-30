# 246 · L'inspecteur dit chaque chose une seule fois

**Demande** (greg, 2026-12-31) : « Construire, l'inspecteur », c'est-à-dire repasser chaque type d'objet pour retirer les doublons, comme « Récompense » et « Liens », et mettre l'essentiel en haut.

## Ce qui n'allait pas

64 sortes d'objets de Complexe et d'Usine choisies une par une, textes et hauteurs relevés.

| Constat | Exemple |
|---|---|
| La même liaison dite jusqu'à quatre fois | porte : phrase de sa fiche, « Entrée ← réaction », « Réactions » ; terminal : « Récompense » en plus |
| Des volets vides ouverts sur chaque objet | Particules, Ambiance, Lecture |
| Un en-tête de cinq lignes | sorte, « Modifier dans Meshs », « Remplacer… », coût |
| Un sujet coupé en deux blocs | machine : ce qu'elle prend en haut, sa durée plus bas ; bloc à pousser : masse d'un côté, poids de l'autre |
| Tout déplié | robot chien : 2 777 px, CLERK : 2 127 px |

## Les règles

1. **Une liaison, une ligne**, dans « Liens », en mots : « S'allume quand *Bouton* est actif », « Ouvre *Porte* ». Un clic sur le nom choisit l'objet, × la retire. Les mots sont dans `content/link-words.ts`.
2. **« Récompense » n'existe plus** : « Commander… » propose aussi ce qui n'a pas de fil (plateforme sur signal, dalle, machine de ligne). Un objet peut en commander plusieurs ; en ajouter un garde les autres (`withReward`, `withoutReward`). « Retenir qu'elle est réussie » reste sous les liens d'une énigme.
3. Une entrée tenue par une réaction n'est nommée que sous « Réactions ».
4. **Ce que peu d'objets ont tient dans une ligne « Ajouter »** : particules, mouvement en boucle, texte à lire. Un clic ouvre le volet, qui reste ensuite à sa place habituelle.
5. **En-tête** : la sorte et « Meshs › » sur un bouton, « Remplacer… » à côté. Le coût passe tout en bas.
6. **Un objet commandé** (porte, tapis, haut-parleur) garde « Commander un autre objet » replié tant qu'il ne commande rien.
7. **Une fiche longue se lit par ses titres**, avec le nombre de choix faits : « Humeurs · 2 », « Gestes · 2 ».

## Par sorte d'objet

| Sorte | Changement |
|---|---|
| Objet à pousser | « Poids sur une plaque », « Pas de la touche E » et « Inertie et glissade » sous « Porter, traîner, pousser », repliés |
| Objet qui bouge déjà seul (trajet, rail, animation) | « Porter, traîner, pousser » n'est plus proposé |
| Lampe | les modèles en images d'abord ; type et luminaire dans « Réglages fins » |
| Affichage | la couleur après le texte ; « Visibilité et indice » avant « Écran de superposition » |
| Zone, machine de ligne | un seul bloc : ce qu'elle fait, ses nombres, puis « Options et branchements » replié |
| Sélecteur | ses positions sous un titre, l'axe après |
| Personnage | humeurs, gestes, mouvements et déclenchements repliés |
| R-01 | « Conduite » et « En cas de chute » repliés |

## Mesure

@@MESURE@@

## Ce qui ne change pas

Les niveaux enregistrés : aucun champ ajouté ni retiré. La fiche d'une porte du plan garde ses réglages avant ses modèles (docs/190).
