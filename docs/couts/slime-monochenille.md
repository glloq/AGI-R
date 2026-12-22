# Coûts — slime monochenille (préparation)

## Comptabilité calculée à partir des données produites

| Donnée | LOD0 | LOD1 |
|---|---:|---:|
| Triangles du corps, chenille incluse | 168 | 80 |
| Sommets indexés, normales plates, UV indépendants | 360 | 176 |
| VBO interleavé 32 octets/sommet + IBO Uint16 | 12 528 o | 6 112 o |
| Avec passage contour (primitives soumises) | 336 | 160 |

Total des deux maillages : 18 640 octets vs 19 920 avant suppression des 40 sommets inutilisés (-6,4 %). Une texture 64×64 RGBA : 16 384 octets bruts, 21 844 avec mipmaps complets (hors overhead). Une instance Three : 64 o de matrice + 16 o (phase, regard x/y, blink), soit 80 o. Les deux buckets provisionnent chacun leur capacité, même s'ils ne sont pas remplis ; capacité 128 : 20 480 o de données d'instances réservées, plus géométries et texture. Mémoire CPU/GPU et overhead des objets/renderer à examiner séparément ; les chiffres ici ne sont pas une mesure de RAM totale.

| 128 balles visibles | Corps seulement | Avec contours |
|---|---:|---:|
| 168 tris chacune | 21 504 tris, 1 appel | 43 008 tris, 2 appels |
| 80 tris chacune | 10 240 tris, 1 appel | 20 480 tris, 2 appels |
| Deux LOD mélangés | entre les deux, 2 appels | entre les deux, 4 appels |

Appels du lot uniquement, hors sol, ombres, autres passes, éclairage, reflets, post-traitement. Le prototype WebGL2 utilise 48 o par instance, shader personnalisé, et un batch d'ombre au sol ; ses 128 balles forcées en LOD1 comptent 10 240 tris de modèle, 20 738 primitives soumises avec sol + ombres + contours et 4 appels enregistrés. Ce résultat n'est pas le coût de la scène AGI-R. Le rendu Three permet de garder les outils standard au prix de 32 octets de plus par instance.

## Protocole avant entrée dans le jeu

Même caméra, même éclairage, même résolution, même niveau et mêmes signaux. Tester 0/1/8/32/128 visibles, LOD forcé 168/80/auto, contours off/on, ombres déco off/on. Répéter 120 s × 3, après 10 s de chauffe, sur le PC cible et une machine témoin. Relever FPS effectifs (cible nominale 20, plafond 30), médiane/P95/P99 des durées de frame, CPU mise à jour/temps de rendu, appels, tris, géométries/textures actives, heap stable, GPU si timer query disponible. Comparer à la scène sans slime ; désactiver le détail des yeux distants selon profil. Vérifier la lisibilité à petite taille (ni chenille ni yeux ne doivent brouiller un indice). Noter matériel, navigateur, profil et dimensions du framebuffer.

Pas de mesure matériel cible, pas de chiffre FPS promis. Les seuils de 36/48 px et le nombre 128 sont des choix de préparation, pas un benchmark. Aucun import initial du jeu prévu dans ce lot ; le poids gzip du bundle réel n'a pas été mesuré. Avant raccordement vérifier le budget initial du jeu ≤ 500 Kio gzip (objectif 450) et consigner le delta du lot lazy. 
