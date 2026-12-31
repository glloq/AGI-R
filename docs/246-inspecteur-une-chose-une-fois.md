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
8. **Une longue liste de modèles attend derrière le choix fait**, qui reste lisible : « Modèle · Industrielle ». Un clic la montre, et elle reste ouverte pendant qu'on essaie, d'un objet à l'autre (`apps/choice-fold.ts`).

## Par sorte d'objet

| Sorte | Changement |
|---|---|
| Objet à pousser | « Poids sur une plaque », « Pas de la touche E » et « Inertie et glissade » sous « Porter, traîner, pousser », repliés |
| Objet qui bouge déjà seul (trajet, rail, animation) | « Porter, traîner, pousser » n'est plus proposé |
| Lampe | « Modèle de lampe » replié, le modèle écrit à côté ; type et luminaire dans « Réglages fins » |
| Affichage | la couleur après le texte ; « Visibilité et indice » replié, son état écrit à côté |
| Zone, machine de ligne | un seul bloc : ce qu'elle fait, ses nombres, puis « Options et branchements » replié |
| Porte du plan | « Modèle » replié ; un autre onglet (Battantes, Montantes…) le déplie ; plus de cadre « Pièce » vide ; le second vantail n'est plus listé dans « Liens » |
| Vidéoprojecteur, écran de scores | les lignes montrées en une phrase, les 24 compteurs dans « Choisir les lignes » |
| Plateforme | « Style et couleur » replié |
| Convoyeur | « Aspect de la bande » replié |
| Levier | la saisie de tous les crans d'un coup repliée : le curseur règle déjà chaque cran |
| Meuble garni | la garniture sous le nom et le modèle, plus au-dessus |
| Sélecteur | ses positions sous un titre, l'axe après |
| Personnage | gestes ouverts, et au-delà de cinq moments seuls les gestes choisis restent en vue (« Autres moments · 7 à sa façon ») ; voix du Z-PET dans « Réglages fins » ; humeurs, mouvements et déclenchements repliés, avec leur nombre |
| R-01 | « Conduite » et « En cas de chute » repliés |

## Mesure

Hauteur de l'inspecteur à la première ouverture, 50 sortes d'objets de Complexe : **1 183 px en moyenne avant, 948 px après** (− 20 % ; 1 002 px après le premier passage). Rien ne déborde en largeur.

| Objet | Avant | Après |
|---|---|---|
| Robot chien | 2 777 px | 1 774 px |
| R-01 (capsule de départ) | 2 416 px | 1 625 px |
| CLERK | 2 127 px | 1 374 px |
| Vidéoprojecteur des scores | 1 764 px | 1 309 px |
| Porte du plan | 1 631 px | 1 010 px |
| Lampe du plan | 1 220 px | 851 px |
| Machine de ligne | 1 667 px | 1 116 px |
| Terminal | 1 323 px | 1 036 px |
| Interrupteur | 1 155 px | 830 px |

Chaque réglage reste dans la fiche : une comparaison ligne à ligne, avant et après ce second passage, sur 50 sortes d'objets de Complexe et 39 d'Usine, ne montre aucun champ perdu. Les réglages « Avec R-01 » d'un personnage sont passés dans Personnages par le lot CHOIX-30, avec un lien ici. Les murs, sols et plafonds prennent 30 px de plus, la ligne « Ajouter ».

## Ce qui ne change pas

Les niveaux enregistrés : aucun champ ajouté ni retiré. La fiche d'une porte du plan garde ses réglages avant ses modèles (docs/190). Les outils de Construire montrent toujours tous leurs modèles : seul l'inspecteur les replie.
