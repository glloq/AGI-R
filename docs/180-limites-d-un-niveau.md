# 180 — Les limites d'un niveau, affichées dans le Lab (LIMITES-1)

Date : 2026-12-24. Demande de greg : un repère clair, affiché. Décision : [ADR 0252](adr/0252-repere-d-un-niveau.md).

## Le repère

| | Au plus |
|---|---|
| Objets dans le niveau | 1200 (plafond : au-delà, le niveau est refusé) |
| Objets par vue | 250 |
| Triangles par vue | 70 000 |
| Vraies lampes par vue | 4 |

- **Une vue** : une pièce et ce que montrent ses ouvertures sans porte. Une porte cache ce qu'elle ferme (docs/162). Sur un plan de moins de 6 pièces ou à étages, la jauge ajoute les voisines par les portes.
- **Triangles** : moyenne sur un tour complet de la caméra au milieu de la pièce (`one-view.ts`). La direction la plus chargée coûte de 10 à 25 % de plus.
- **Vraies lampes** : lampes à ombre, projecteurs et lampe de R-01. Une lampe de pièce sans ombre n'en est pas une (docs/170).
- Les blocs de logique et les zones invisibles comptent dans le niveau, pas dans une vue.

Où le lire : dans la ligne sous l'en-tête du Lab (écran de plus de 1100 px), au survol de la jauge, et dans « Analyser et optimiser », avec la pièce la plus chargée. Ces limites sont celles de la machine « PC modeste », par défaut.

## Le 0 % est la pièce vide

Depuis le 2026-12-31 (greg), le pourcentage compte ce que l'auteur ajoute. « Pièce vide », R-01 compris, affiche 0 % ; elle affichait 25 % à cause de la lampe de R-01, une vraie lampe sur quatre. La limite ne bouge pas : 100 % est toujours atteint au chiffre du tableau.

- Calcul : (valeur − pièce vide) / (limite − pièce vide). La part de la pièce vide est le champ `empty` de `budgets.ts` : 6 objets, 4 300 triangles, 11 matériaux, 5 textures, 1 vraie lampe, 4 calculs de visée, 2 700 triangles chargés, 4,3 Mio.
- Les nombres affichés restent les vrais (« 1 / 4 lampes ») ; leur survol dit ce que la pièce vide compte déjà.
- Si le modèle de R-01 change de poids, relever ces chiffres dans le Lab.

## Ce que la jauge comptait mal

L'Usine affichait 245 % alors que greg y tient 20 et 30 images par seconde.

| Compte | Avant | Constat | Maintenant |
|---|---|---|---|
| Objets dessinés | 245 pour 100 | 56 à 130 dessins réels dans la halle | information, sans limite |
| Mécanismes surveillés | 70 pour 30 | 0,9 ms par image pour toute la ligne (docs/162) | 150 |
| Triangles | toute la pièce et la suivante | la caméra n'en voit qu'une part | une vue |
| Lampes | celles des pièces comptées en direct | calculées aux sommets depuis LUMIERE-3 | vraies lampes seulement |
| Animations | 30 | 32 sur l'Usine, 35 sur Complexe | 45 |
| Matériaux | 40 | 55 sur Complexe, pour 53 à 81 dessins | 60 |
| Formes 3D chargées | 150 000 triangles, 16 Mio | 186 000 et 25 Mio sur l'Usine | 250 000 et 32 Mio |

## L'estimation contre le jeu

Triangles réels pendant un tour complet de R-01, réglage Normal, comparés à la jauge :

| Pièce | Mesuré, moyenne | Mesuré, maximum | Jauge |
|---|---|---|---|
| Usine, halle | 75 400 | 83 400 | 67 600 |
| Usine, couloir 1 | 42 400 | 44 200 | 40 500 |
| Usine, bureau RH | 34 700 | 35 100 | 33 200 |
| Complexe, accueil | 27 700 | 34 800 | 31 500 |

La jauge est donc juste à 15 % près. Les 66 000 triangles de docs/162 venaient d'une seule direction ; la limite de 70 000 se lit avec la jauge, où la halle est à 98 %.

En édition, ni les contours ni la découpe des murs pour les lampes ne sont dessinés. La jauge applique à chaque pièce le rapport constaté quand le même niveau a été vu en jeu. Avant le premier test, elle prend 3 (mesuré le 2026-12-31 : 2,9 dans la halle de l'Usine, 3,3 dans l'accueil de Complexe, 1,9 dans une petite pièce). R-01, dessiné pareil dans les deux vues, n'est pas multiplié.

## Limites connues

- Aucune qualification matérielle : la seule vraie machine est le PC de greg, sur l'Usine.
- Un niveau jamais testé a une estimation des triangles grossière ; un test la corrige.
- Une porte ouverte additionne deux pièces pendant le passage : la jauge ne le compte pas.
- Les valeurs des autres machines visées sont proportionnelles, pas mesurées.
