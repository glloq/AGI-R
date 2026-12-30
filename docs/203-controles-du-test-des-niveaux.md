# 203 · « Contrôles du test » : tester un niveau avec tout sous la main

Lot TEST-1, demande de greg du 2026-12-27 : reprendre ce qui s'affiche en haut à droite quand on teste
un niveau depuis le Lab, avec au minimum passer une étape, régler les volumes et la luminosité.
ADR 0275. Code : `src/apps/test-panel/`.

## 1. Ce qu'il y avait

| En haut à droite | Ce que ça donnait | Manque |
|---|---|---|
| « Pourquoi ? » | la liste des objectifs et ce que reçoit un objet | on lisait, on ne pouvait rien faire |
| Engrenage du Lab | une fenêtre qui arrête la partie : profil, chargement, volume général, voix, préférences | deux volumes seulement, rien pour avancer dans le niveau |
| Aide | les touches | gardé tel quel |

Pour juger la fin d'un niveau, il fallait donc le rejouer en entier à chaque essai.

## 2. Ce qui sert vraiment

Chaque réglage répond à une situation rencontrée en refaisant les niveaux 01 et 02 (`docs/183`, `docs/198`, `docs/200`).

| Situation | Contrôle |
|---|---|
| « Je veux voir le test 3, pas refaire les deux premiers » | Passer cette étape ; un clic sur une étape plus loin passe tout ce qui précède |
| « Je veux voir cette pièce-là » | Aller dans une pièce |
| « Je rejoue vingt fois le même passage » | Poser un repère, y revenir |
| « Ce dialogue est long » / « ça va trop vite pour comprendre » | Vitesse de ×0,25 à ×4, pause, un pas |
| « Une porte me bloque » | Ouvrir la porte proche, toutes les portes ouvertes, « Qu'est-ce qui bloque ? » |
| « Cette réaction marche-t-elle ? » | Lancer une réaction |
| « La batterie se vide pendant que je regarde le décor » | Batterie toujours pleine |
| « Il me manque la disquette » | Donner toutes ses capacités |
| « La musique couvre la voix » | Un volume par famille : voix, musique, effets, chocs, ambiances, moteurs de R-01, roulement |
| « C'est trop sombre » | Luminosité ; voir dans le noir |
| « Pourquoi R-01 est arrêté là ? » | Collisions, zones de détection |

| « Que se passe-t-il si le joueur a raté ce test ? » | Les mémoires du niveau, lues en direct et modifiables |
| « Et avec 10 % de batterie, ou replié ? » | Charge et forme de R-01 |

Écartés : l'édition pendant le test (« Éditer » est à côté), les réglages rares (ils restent dans « Autres réglages du Lab… »).

## 3. Comment c'est rangé

- Un bouton « Contrôles du test » remplace « Pourquoi ? » et l'engrenage du Lab pendant un test. L'engrenage revient en édition.
- Il ouvre une colonne à droite de la vue, jamais par-dessus : la partie continue. Sur un téléphone tenu droit, elle passe sous la vue.
- Dix parties repliables (greg, 2026-12-27) : Temps, Étapes, Pièces et repère, Personnages (docs/238 § 2), Son, Image, R-01, Portes, Réactions et mémoires, Vérifications. Les trois premières sont ouvertes au départ.
- Repliée, une partie dit l'essentiel à côté de son nom : étapes passées, pièce où est R-01, volume, batterie, vitesse.
- Une partie sans objet dans le niveau (portes, réactions) n'est pas montrée.
- Le navigateur garde la colonne ouverte ou fermée, et chaque partie comme on l'a laissée.
- Après un clic, le clavier revient au jeu.

## 4. Passer une étape

Une étape est un objectif du niveau : un signal et la valeur attendue.

1. La réaction du niveau qui donne cette valeur est lancée : messages, sons, portes et félicitations suivent comme en jouant.
2. Sans réaction, la mémoire est écrite ; sans mémoire, l'objet est tenu dans l'état attendu, et les portes de l'étape sont tenues ouvertes.
3. R-01 est posé devant la porte qui s'ouvre, tourné vers elle.

Plusieurs étapes se passent l'une après l'autre, à 1,2 s de jeu d'écart. `tests/test-panel.test.ts`
passe ainsi toutes les étapes des niveaux 01 et 02.

## 5. Volumes

`layerVolume` (`src/audio/volume.ts`) garde un volume de 0 à 200 % par famille de sons, sous le volume général. Ils
sont aussi dans les réglages du jeu.

| Réglage | Ce qu'il règle |
| --- | --- |
| Musique | La musique du niveau |
| Effets | Les sons déclenchés : commandes, portes, réactions |
| Chocs | R-01 qui cogne ou retombe, ses bruitages de choc et de vertige, les objets qui tombent ou heurtent un mur |
| Ambiances | Les boucles du lieu et des machines |
| Moteurs de R-01 | Moteurs et cliquetis des chenilles, servos, gestes |
| Roulement | Les chenilles sur le sol et les objets poussés, sons propres du niveau compris |

Chaque réglage part de 100 % : un volume des moteurs déjà baissé ne baisse plus le roulement. Pour écouter
un sol seul, mettre « Moteurs de R-01 » à 0 %. Un nouveau son de choc passe `layer: 'shocks'` à `play`.

## 6. Limites

- Un repère vit le temps de la visite. Après une modification du niveau, son état peut ne plus convenir : le niveau repart de zéro avec R-01 à la place du repère, et le panneau le dit.
- Une porte tenue ouverte par « Ouvrir la porte proche » est relâchée en revenant au repère.
- ×4 dépend de la machine : la vue ne calcule pas plus de trois pas par image.
- Un niveau sans objectifs n'a pas d'étape à passer ; les pièces, le repère et les réactions restent.
