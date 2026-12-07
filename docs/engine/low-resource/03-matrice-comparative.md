# 03 — Matrice comparative des techniques

Livrable 12.3. Une ligne par fiche de [02](02-bibliotheque-techniques.md) et [02b](02b-bibliotheque-techniques-moteur.md).

**Échelles.** Gains : `0` aucun, `+` faible, `++` net, `+++` fort ; `−` un coût. Complexité, risque, maintenance : F faible, M moyen, É élevé. **Preuve** : **M** mesuré dans cette étude (Node ou rendu logiciel) ; **A** mesuré dans un audit antérieur (référence dans la fiche) ; **E** estimé ; **C** constaté dans le code sans chiffre. Aucune ligne n'est qualifiée sur matériel. **Priorité** : P1 à faire d'abord, P2 ensuite, P3 opportuniste, `après` = dépend d'un autre lot, `—` = REJECT ou DEFER.

Un gain « estimé » n'engage rien : il indique où regarder. Seules les colonnes de preuve M et A portent des faits.

## 1. Rendu

| Fiche | Technique | CPU | GPU | Mémoire | Chargement | Visuel | Fonctionnel | Complexité | Risque | Maintenance | Preuve | Statut | Priorité |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T-01 | Faces cachées entre voisins | 0 | + (sommets) | + | − (calcul) | nul | nul | M | F | F | E | DEFER | — |
| T-02 | Ordre de dessin, coque en dernier | 0 | + à ++ | 0 | 0 | nul | nul | F | F | F | E | PROPOSÉ | P2 (mesure) |
| T-03 | Géométrie d'ombre dédiée | 0 | + | − | − | nul | nul | M | F | M | E | DEFER | — |
| T-04 | Index, attributs compacts | 0 | 0 | + | 0 | nul | nul | M | M | F | A | DEFER (sauf attributs cuits) | — |
| T-05 | Redessin sensible à la visibilité | + | +++ dans 3 salles au repos | 0 | 0 | nul | nul | F | M | F | M (recensement) | KEEP | P1 |
| T-06 | Portails, PVS, zones | 0 | 0 | 0 | 0 | nul | nul | É | M | É | A | REJECT | — |
| T-07 | LOD, imposteurs | 0 | 0 | − | − | risque | risque pour les indices | É | É | É | A | REJECT | — |
| T-08 | Instances, fusion des modèles importés | + | 0 | 0 | 0 | nul | nul | M | M | M | A | DEFER | — |
| T-09 | Échelle de rendu | 0 | +++ | + | 0 | netteté moindre | nul | fait | F | F | M (×0,43 à 0,49 pour 42 % des pixels) | EXISTANT | acquis |
| T-10 | Ambiance par harmoniques | 0 | ++ | 0 | 0 | nul | nul | fait | F | F | A | EXISTANT | acquis |
| T-11 | Lumière fixe cuite à styles, avec occlusion | − (cuisson) | ++ (0,72 à 0,79 du budget Normal ; 0,56 à 0,60 du budget Qualité) | − (≈ 0,5 Mo par grande salle) | − (≈ 0,1 s **E**) | ombres douces en plus ; bandes possibles | **corrige** l'écart lumière logique / image | É | M | M | M (coût par pixel) ; E (cuisson) | PROTOTYPE / PROPOSÉ | **P1** |
| T-12 | Occlusion ambiante par sommet | − (cuisson) | 0 | 0 | − (≈ 0,15 s **E**) | ancrage des volumes | risque de lisibilité (plancher 0,6) | M | F | F | E | PROPOSÉ | après T-11 |
| T-13 | Grille de lumière pour mobiles | 0 | + | − | − | cohérence sol / mobiles | nul | M | M | M | E | DEFER | — |
| T-14 | Lambert adouci à la cuisson | 0 | 0 | 0 | 0 | plus doux, non physique | nul | F | F | F | E | PROPOSÉ | après T-11 |
| T-15 | Ombres en cache, une lecture | 0 | ++ | 0 | 0 | nul | nul | fait | F | F | A (+32 à +48 %) | EXISTANT | acquis |
| T-16 | Invalidation d'ombre par lampe | 0 | ++ sur événement (B02 : 8,3 passes par seconde) | 0 | 0 | nul si boîte balayée | nul | M | M | F | M (compteur) ; E (gain) | PROPOSÉ | P2 |
| T-17 | Matériau mat simplifié | 0 | 0 à ++ | 0 | + (programmes) | change l'apparence | nul | M | M | M | M et A, contradictoires | à trancher sur matériel | après LX-08 |
| T-18 | Textures : pas de mips sur repeinte, peinture par visite | + | + | 0 | + | nul | nul | F | F | F | C | PARTIEL | P3 |
| T-19 | Ombres de contact | 0 | + | 0 | 0 | nul | nul | fait | F | F | A | EXISTANT | acquis |

## 2. Moteur interne

| Fiche | Technique | CPU | GPU | Mémoire | Chargement | Visuel | Fonctionnel | Complexité | Risque | Maintenance | Preuve | Statut | Priorité |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T-20 | Parcours linéaire par couche | référence | 0 | 0 | 0 | nul | nul | fait | F | F | M (≤ 162 tests par tick) | EXISTANT | acquis |
| T-21 | Grille XZ + DDA | au tick : ≈ 5 µs ; à la cuisson : ×7 à ×8 | 0 | − (4 ko) | − (0,05 à 0,24 ms) | nul | parité exacte exigée, obtenue | M | M (rejeu) au tick ; F à la cuisson | M | M | REJECT au tick ; KEEP à la cuisson | avec T-11 |
| T-22 | Hiérarchie de boîtes | ×2 à ×3, moins que la grille | 0 | − | − | nul | idem | M | M | M | M | REJECT | — |
| T-23 | Positions rangées, boucle indexée | 4 à 30 % de 5 µs | 0 | − | 0 | nul | nul | F | F | F | M | DEFER | — |
| T-24 | Sortie au premier obstacle | + | 0 | 0 | 0 | nul | deux fonctions à accorder | F | M | M | E | DEFER | — |
| T-25 | Dernier occulteur d'abord | + | 0 | 0 | 0 | nul | état de plus hors sauvegarde | M | É | M | E | REJECT | — |
| T-26 | Table « ne se voient jamais » | + | 0 | − | − | nul | nul | M | M | M | E | DEFER | — |
| T-27 | Sommeil, mouvement analytique | 0 | 0 | 0 | 0 | nul | ordre de sondage contractuel | M | É | M | A | DEFER | — |
| T-28 | `hypot` → racine ou carrés | ×11 à ×22 sur l'appel | 0 | 0 | 0 | nul | **change l'arrondi** | F | É dans la logique, F dans la vue | F | M | DEFER / P3 dans la vue | P3 |
| T-30 | Graphe compilé en tableaux | 0 (jamais appelé au repos) | 0 | 0 | 0 | nul | ordre des effets | É | É | É | M | REJECT | — |
| T-31 | Comparer avant d'allouer | 0 | 0 | + (0,15 à 1 Mo/s en moins) | 0 | nul | nul si empreintes égales | F | F | F | M (appels) ; E (effet) | PROPOSÉ | P3 |
| T-32 | Tampons réutilisés dans la vue | + | 0 | + | 0 | nul | nul | F | F | F | M (×2,1 sur l'appel) | PROPOSÉ | P3 |
| T-33 | Bitsets, identifiants denses, SoA | ×1,1 à ×24 sur des microsecondes | 0 | 0 | 0 | nul | refonte de `World` | É | É | É | M | REJECT | — |
| T-34 | Tables de sinus, virgule fixe | ×7 sur l'appel | 0 | − | 0 | nul | change les valeurs | M | É | M | M | REJECT | — |
| T-35 | Laser retracé si concerné | + (33 µs par événement) | 0 | 0 | 0 | nul | nul | M | M | M | A | DEFER | — |
| T-36 | Clé numérique du cache de projection | + | 0 | + | 0 | nul | nul | F | M | F | C | PROPOSÉ | avec T-44 |
| T-37 | Temps en ticks entiers | 0 | 0 | 0 | 0 | nul | change les sauvegardes | M | É | F | C | DEFER | — |

## 3. Fluidité, audio, interfaces

| Fiche | Technique | CPU | GPU | Mémoire | Chargement | Visuel | Fonctionnel | Complexité | Risque | Maintenance | Preuve | Statut | Priorité |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T-40 | Logique instantanée, mouvement dessiné | 0 | 0 | 0 | 0 | — | — | fait | F | F | C | EXISTANT | acquis |
| T-41 | Pose interpolée entre ticks | − (négligeable) | 0 (une image de plus à l'arrêt) | 0 | 0 | **pas régulier : 65 mm au lieu de 87 / 43** | nul (vue seule) ; +17 ms de retard moyen, ou 0 en extrapolant | M | M | F | E (calcul) | PROPOSÉ | **P1** |
| T-42 | Entrées lues au plus tard | 0 | 0 | 0 | 0 | réactivité | nul | M | M | F | E (≈ 65 ms calculés) | à mesurer | avec T-41 |
| T-43 | Aucune attente du GPU | + | + | 0 | + (entrée de salle) | nul | nul | F | F | F | C ; M pour `finish` | PARTIEL | P2 |
| T-44 | Révisions par domaine | + | +++ dans les salles qui ne dorment pas | 0 | 0 | nul si bien classé | nul | M | M (image figée) | M | M (7 salles, 3 à chaque tick) | PROPOSÉ | **P1** |
| T-45 | Interface et sauvegarde sur changement | + | 0 | + (fuite supprimée) | 0 | nul | sauvegarde à garder sûre | F | M | F | C | PROPOSÉ | P2 |
| T-46 | Audio borné | + | 0 | + | 0 | nul | nul | F | F | F | C | PROPOSÉ | P3 |
| T-47 | Préchauffage des shaders | 0 | 0 | 0 | ++ | nul | nul | fait | F | M | A ; C pour Firefox | EXISTANT | acquis |

## 4. Compilation, export, chargement, profils

| Fiche | Technique | CPU | GPU | Mémoire | Chargement | Visuel | Fonctionnel | Complexité | Risque | Maintenance | Preuve | Statut | Priorité |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T-50 | Salles chargées à l'approche | 0 | 0 | ++ | ++ (réseau) | nul | sauvegardes à garder | É | M | M | A (coûts par salle) ; E (gain) | PROPOSÉ | P2, après T-53 |
| T-51 | Caches partagés par visite | + | 0 | − (tenue plus longue) | ++ (10 à 40 ms par salle **E**) | nul | nul | M | M (libération) | F | A (7 à 29 ms) | PROPOSÉ | **P1** |
| T-52 | Faces cachées à l'export | 0 | 0 | 0 | + | nul | nul | M | F | M | A | REJECT (T-51 suffit) | — |
| T-53 | Ressources du paquet lues par le jeu | 0 | 0 | 0 | 0 | **niveau à ressource importée affiché correctement** | prérequis | M | M | F | C | PARTIEL | P1 (plan d'export, G4) |
| T-54 | Bloc dérivé facultatif | 0 | 0 | 0 | + | nul | nul | M | M (empreinte) | M | E | DEFER | — |
| T-55 | Modèle publié sans source éditable | 0 | 0 | + | + (−28 à −32 % par GLB) | nul | nul | F | F | F | A (branche Meshs) | PROPOSÉ | après la fusion |
| T-56 | Règles de profil | 0 | 0 | 0 | 0 | nul | parité garantie | F | F | F | C | EXISTANT | avec T-11 |
| T-57 | Mesure portable en jeu | 0 | 0 | 0 | 0 | nul | nul | F | F | F | C | PROPOSÉ | P2 (avec LX-08) |
| T-58 | Transition sans double occupation | 0 | 0 | ++ (pic) | − (fondu) | fondu au noir | nul | M | M | F | C, non mesuré | à mesurer | P3 |
| T-59 | Motifs de lumière | 0 | 0 | 0 | 0 | **ambiance enrichie** | présentation seule, sauf capteur | F | F | F | M (un poids par image : coût nul) | PROPOSÉ | après T-11 |

## 5. Ce que la matrice dit

1. **Quatre lignes portent l'essentiel du gain mesurable** : T-09 (acquis), T-11, T-44 avec T-05, T-41. La première et la deuxième se multiplient ; la troisième ne joue qu'au repos, dans quelques salles ; la quatrième ne rend aucune image plus vite mais corrige ce que le joueur perçoit en premier.
2. **Toute la colonne CPU du moteur interne est vide de gain utile.** Les rapports mesurés (×7, ×11, ×24) sont vrais et sans conséquence : ils multiplient des microsecondes.
3. **Trois lignes corrigent un défaut au lieu d'optimiser** : T-11 (lumière logique et image en désaccord), T-45 (fuite d'écouteur), T-53 (ressources du paquet non lues). Elles passent avant toute recherche de vitesse.
4. **Aucune ligne n'a de preuve matérielle.** La priorité P1 de T-11 est une priorité de **prototype**, pas d'activation.
