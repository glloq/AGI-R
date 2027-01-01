# 236 · Passe d'optimisation du jeu et du Lab (OPTIM-9)

Date : 2026-12-29. Demande de greg : « optimiser absolument tout ce qui peut l'être », pour tenir sur un PC modeste.

Règle du lot : rien ne change à l'image ni au jeu, et une piste sans gain mesuré n'est pas gardée.

Toutes les mesures viennent du rendu logiciel, sur la même machine, avant (main 0f34b33) et après. Rien n'est mesuré sur le PC de greg.

## 1. Le Lab

| Geste | Avant | Après |
|---|---:|---:|
| Catalogue montré la première fois (salle « noir ») | 849 vignettes, 4,5 s de calcul en 19 s | 19 vignettes, 0,06 s |
| Choisir une famille du catalogue | 11 à 15 ms | 3 à 5 ms |
| Sélectionner un objet (Usine, arborescence dépliée) | 91 ms | 59 ms |
| Déplacer un objet (même cas) | 269 ms | 196 ms |

- **Catalogue** (`studio-catalog.ts`) : une vignette est dessinée quand sa section s'ouvre, et gardée ensuite comme avant. Seules les tuiles de la famille choisie sont construites. En échange, la première ouverture d'une section montre ses images en 0,1 à 0,2 s, une fois par version publiée.
- **Arborescence** (`scene-tree.ts`) : refaite seulement si son contenu change. Une sélection repeint les lignes touchées.
- **Lignes au sol** (`groundKey`) : redessinées seulement si le sol sous elles change, pas à chaque objet déplacé.
- **Éditeur** (`sandbox-editor.ts`) : un changement de plan n'est validé qu'une fois, les panneaux sont prévenus une fois par geste.
- **Brouillons** (`room-recovery.ts`) : un brouillon déjà vérifié n'est plus revérifié à chaque pause.

## 2. Le jeu

| Mesure | Avant | Après |
|---|---:|---:|
| Programmes de dessin compilés à l'ouverture, Usine | 41 | 37 |
| Même mesure, niveau 2 | 42 | 38 |
| Préparation des lampes, Usine (passage de 2,2 s) | 13,7 ms | 8,9 ms |
| Même mesure, niveau 2 | 8,6 ms | 5,2 ms |
| Poids sans l'écran de démarrage | 447,4 ko | 447,6 ko |

- **Aides d'édition** (`view.ts`) : cadre, poignées, fantôme et câbles ne sont plus dans la scène du joueur.
- **Lampes** (`room-mask.ts`, `room-lights.ts`) : la scène est parcourue une fois avant chaque rendu, pas trois.
- **Décor fixe** : sa place n'est plus recalculée à chaque image.
- **Bulles des IA** (`zia-ui.ts`) : leur taille n'est mesurée que si elle change.

Le script total du jeu baisse de 2 à 6 % (247 → 241 ms, 186 → 175 ms) : c'est proche du bruit. Le coût d'une image reste dans les pixels.

## 3. Écarté

| Piste | Raison |
|---|---|
| Compresser les vignettes en tâche de fond | L'attente est la lecture de l'image, pas sa compression : 1,63 s au lieu de 1,84 s |
| Garder les vignettes d'une version à l'autre | 41 des 60 dernières fusions touchent le code qui les dessine |
| Sauter des images quand seul le hors-champ bouge | Au repos, ce qui bouge est surtout à l'écran ; risque d'image figée |
| Compiler les programmes du Lab par petits lots | Déjà essayé sans gain ; le blocage vient du rendu logiciel |

## 4. Reste

Les réductions fortes par image demandent de dessiner moins de pixels, donc de toucher à ce que le joueur voit : c'est le rôle du profil Éco.

## 5. RESSOURCES-1 (2027-01-01)

Nouvelle demande de greg : mieux utiliser les ressources, Lab et joueur. Tout a été remesuré (rendu logiciel, rien sur le PC de greg) avant de choisir.

| Mesure | Résultat | Suite |
|---|---|---|
| Ouverture du jeu | première image de la salle 2,6 à 4,7 s selon le niveau | pas de régression |
| Ouverture du Lab | 1,3 à 2,6 s | pas de régression |
| Mémoire du Lab après un, puis deux tours d'onglets | 36 à 37 Mo les deux fois | pas de fuite |
| Mémoire du jeu | 25 à 31 Mo de script, 17 à 58 Mo de textures | rien à reprendre sans toucher à l'image |
| Script du jeu | environ 100 ms par seconde | le coût reste dans les pixels |
| Mouvement de souris, outil Conduits | le plus lourd des outils | **corrigé** |
| Poids du jeu au démarrage | 451,3 ko | **446 ko** ([docs/153](153-demarrage-en-peu-de-fichiers.md)) |

**Outil Conduits** : chaque mouvement de souris relisait tout le plan plusieurs fois. `content/parsed-plan.ts` garde la lecture d'un plan tant que le document ne change pas ; Pièces, Portes, Téléportation et Lampes en profitent. Calcul par mouvement dans Complexe, deux passages : 5,9 et 6,1 ms → **2,8 et 3,0 ms** (le dessin, 3 à 3,6 ms, ne change pas).

**Règle** : un plan rendu par `parsedPlan` est partagé, on ne l'écrit jamais. Les tests et le serveur de développement le figent et refusent un plan modifié sur place ; le site publié ne fait pas ce contrôle.

**Écarté** : découper les outils du Lab en fichiers chargés un par un. Gain estimé à 0,2 s sur une connexion à 10 Mbit/s, pour un gros remaniement.
