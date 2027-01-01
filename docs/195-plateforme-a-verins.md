# 195 · La plateforme à vérins (VERINS-1)

Date : 2026-12-25. Demande de greg : « une plateforme qui peut bouger sur tous les axes (plateforme avec 3 ou 6 vérins sur les côtés) […] j'aimerais tester le robot dessus pour voir ses réactions en fonction de l'angle, changement d'angle » ; puis « c'est pour ajouter du style au jeu, pas nécessaire pour tous les niveaux : vérifier si utile à garder en fonction du coût (ressources, poids) et mettre en option dans les réglages du robot ».

Décision structurante : ADR 0267.

## 1. Ce que fait la plateforme

Une plateforme carrée volante (`form: platform`, `kind` 0, `mount` 1, sans rambarde) reçoit `jacks` :

| Champ | Sens |
|---|---|
| `count` | 3 ou 6 vérins. Six la font aussi glisser (6 cm) et tourner (8°) ; trois tiennent la hauteur et la pente seulement |
| `motion` | `still` penchée fixe, `roll` gauche-droite, `pitch` avant-arrière, `swirl` tourne, `waves` houle, `jolts` secousses, `all` tous les axes |
| `angle` | pente la plus forte, 2 à 35° |
| `period` | durée d'un mouvement, 1 à 20 s |
| `toward` | `still` : le côté qui descend (0° : l'avant, où il n'y a pas de vérin) |
| `mode` | `always`, `auto` (R-01 dessus) ou `signal` (`on` : l'objet qui la commande) |
| `dials` | un sélecteur rotatif ou un bouton à crans peut choisir le mouvement, l'angle (5° par cran) et la vitesse (8, 5, 3, 1,6 s) en jeu |

Au repos, elle est à 7 cm du sol et à plat : R-01 y monte en roulant. En `auto`, elle se lève 1,2 s après, à plat, puis penche ; elle se repose 2,5 s après son départ. L'angle s'arrête avant qu'un coin touche le sol : la fiche donne l'angle vraiment atteint pour sa taille et sa hauteur.

## 2. Ce que fait R-01

| Forme | Corps | Équilibre |
|---|---|---|
| Tank compact | suit la pente (25 % compensés) | tient toujours |
| Tank debout | compense 60 % (12° au plus), la tête reste de niveau | part en toupie au-delà d'environ 23° |
| Humanoïde | compense 90 % (18° au plus), la tête reste de niveau | trébuche au-delà d'environ 16° |

- La **vitesse de la pente** compte : 15° atteints par secousses font trébucher le tank debout, 15° atteints doucement non.
- Déséquilibré, il n'a plus que 35 % de son adhérence : il glisse vers le bas, et tombe du plateau si la pente dure. Un tank debout tombe d'un plateau fixe à 35°, un humanoïde dès 25°.
- Un plateau qui retombe plus vite que lui le **lance** en l'air (secousses rapides, loin du centre).
- Le plateau est en acier (`PHYSICS_MATERIALS.metal`) si l'auteur n'a pas choisi de matière.

**Option** : fiche du robot, « Réagit aux plateformes qui penchent » (`settings.deckBalance`, cochée par défaut). Décochée, il tient quoi qu'il arrive et son corps ne compense pas.

## 3. Dans le Lab

- Outils › Plateformes : « Plateforme à 3 vérins » et « Plateforme à 6 vérins ».
- Fiche d'une plateforme carrée : section « Vérins (elle penche) ». Tant qu'elle en a, les réglages qui la contrediraient (forme, liaison, rambarde, trajet, piège, tremplin) attendent.
- Orchestrer : ce qu'elle fait et ce qui la commande sont écrits dans la logique du niveau, comme pour une plateforme mobile.

## 4. Dans Complexe

Accueil, mur nord : la plateforme (6 vérins, 1,4 m, 60 cm de haut) et trois sélecteurs rotatifs (mouvement, angle, vitesse), leurs positions écrites autour (greg, 2027-01-01 : les boutons à crans n'étaient pas intuitifs). Part `99-plateforme-verins.ts`, essai joué `tests/complexe-verins.test.ts`.

### Le sélecteur rotatif et ses noms

`mechanism.face` d'un `selector` (facultatif, `title` : un titre sous le bouton) écrit le nom de chaque position autour du bouton. R-01 le tourne alors sans ouvrir de liste : E d'une position, T dans l'autre sens, en boucle ; touche tenue, il continue (une position toutes les demi-secondes). Sans `face`, E ouvre la liste des positions, comme avant.

- Fiche du sélecteur : « Noms écrits autour du bouton » et « Titre sous le bouton ». Un sélecteur neuf les a ; ceux des niveaux existants ne changent pas. Pour des noms longs, élargir l'objet : les lettres grandissent avec la place.
- Le bouton pointe la position choisie, dans le sens des aiguilles, en éventail autour du haut (`content/selector-face.ts`) : les repères de la plaque sont à la même place, avec ou sans noms.
- Coût : les noms sont une image de la page commune des affiches, sans matériau ni texture de plus ; un appel de dessin par sélecteur.

## 5. Ce que cela coûte

| | Mesure |
|---|---|
| Poids de départ du jeu | + 1,4 ko gz (447,5 → 448,9 ko, cible 450) : schéma, collision, accroches |
| À la demande, pour un niveau qui en a une | environ 3,3 ko gz (logique et dessin) |
| Calcul | 2 à 3 µs de plus par pas dans Complexe (28 → 31 µs, `World.drive`, Node) |
| Dessin | un appel pour les vérins de toutes les plateformes (16 au plus), le plateau comme tout objet qui bouge |

Verdict : utile à garder. Un niveau sans vérins ne charge ni leur logique ni leur dessin.

## 6. Limites

- Une caisse ou un objet posé sur le plateau n'est ni porté ni penché : le plateau est pour R-01.
- Le glissement et la rotation du plateau (6 vérins) sont dessinés et portent R-01, mais sa zone de contact reste en place (6 cm d'écart au plus).
- Levé, il n'arrête ni la lumière d'une lampe ni la caméra.
- Le robot de secours (`agi-r-robot = lowpoly`) suit la pente sans compenser.
