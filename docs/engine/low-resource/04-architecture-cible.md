# 04 — Architecture cible (étude Low Resource)

Livrable 12.4. Ce document **propose** ; rien n'y est décidé ni codé. Il ne crée ni moteur dans le moteur, ni ECS, ni ordonnanceur : il dit où déplacer quelques calculs, quelles dépendances couper et comment un second chemin de lumière peut coexister avec l'actuel sans changer une seule réponse de la logique. Les fiches citées (T-xx) sont dans [02](02-bibliotheque-techniques.md), les lots (LX-xx) dans [05](05-backlog-experimentation.md).

## 1. Ce qui ne bouge pas

- `core ← content ← runtime ← rendering ← apps`, zéro cycle ; `World.step` à 30 Hz dans son ordre contractuel ; rendu à 20 img/s, plafond 30, sur changement de signature.
- Player, Studio et Lab partagent le runtime et les registres.
- **La logique ne lit aucun pixel** et ne dépend d'aucun profil graphique : tout ce qui suit calcule des données de présentation **à partir** des mêmes fonctions que la logique (`obstruction`, `illumination`), jamais l'inverse.
- Le chemin actuel (lampes dynamiques au sommet et au pixel) **reste le chemin par défaut et le chemin de secours** de tout ce qui est proposé.

## 2. Architecture actuelle et points de pression

Schéma d'ensemble : [01 § 2](01-audit-existant.md). Les points où un calcul est fait trop souvent ou trop tard, numérotés pour les schémas suivants :

| # | Point | Aujourd'hui | Fiche |
|---|---|---|---|
| P1 | Lumière des lampes fixes | recalculée à chaque image, à chaque sommet ; sans occlusion ; 2 à 6 lampes de plus au pixel | T-11 |
| P2 | Image d'une salle « qui tourne » | un tapis, une caméra, un clip → `changes++` à chaque tick → image complète à chaque échéance | T-44, T-05 |
| P3 | Pose du robot à l'écran | pose brute du dernier tick, 2-1-2-1 ticks par image | T-41 |
| P4 | Ombres | une porte qui bouge redessine toutes les cartes | T-16 |
| P5 | Entrée de salle | bibliothèques neuves, faces cachées recalculées, textures repeintes, décor construit deux fois en Qualité | T-51, T-52 |
| P6 | Démarrage du jeu | toutes les salles téléchargées, validées, instanciées | T-50 |
| P7 | Ressources du paquet | images et modèles du `.agir` non lus par le jeu | T-53 |
| P8 | Travail au repos | `commitOutput` qui alloue pour ne rien changer, signature en chaîne, instantané de campagne toutes les 500 ms | T-31, T-45 |

## 3. Optimisations locales possibles (sans nouvelle structure)

```mermaid
flowchart LR
  subgraph Tick["Tick 30 Hz — inchangé dans son ordre"]
    STEP[World.step] --> CO[commitOutput]
    CO -.->|"T-31, comparer avant d'allouer"| CO
    STEP --> REV[révisions]
  end
  subgraph Rev["Révisions par domaine — T-44"]
    REV --> RL[logique<br/>signaux, sorties, prises]
    REV --> RP[pose<br/>robot, blocs, portes, ascenseurs]
    REV --> RA[présentation continue<br/>tapis, cônes, clips en boucle]
  end
  subgraph Frame["Échéance de rendu"]
    RL --> SIG{image à refaire ?}
    RP --> SIG
    RA -->|seulement si visible<br/>T-05| SIG
    SIG -->|oui| INT[pose interpolée<br/>alpha du tick — T-41]
    INT --> STAGE[View.stage]
    STAGE --> SH[ombres : lampes<br/>dont la portée touche<br/>ce qui a bougé — T-16]
    STAGE --> DRAW[renderer.render]
    SIG -->|non| SLEEP[sommeil]
  end
```

Aucune de ces flèches n'ajoute de module : ce sont des gardes et des compteurs dans `world.ts`, `session.ts` et `view.ts`. L'ordre du tick, les empreintes de rejeu et les sauvegardes ne changent pas (la révision n'est pas sauvegardée ; l'alpha n'entre que dans la vue).

## 4. Répartition auteur / compilation / jeu

```mermaid
flowchart TB
  subgraph Lab["Lab (auteur)"]
    ED[édition] --> VAL[validation<br/>zod + contrôles croisés]
    VAL --> RM[Resource Monitor<br/>18 métriques, profil de conception]
    VAL --> CMP[compileLevel<br/>manifeste : besoins, plan de lumière,<br/>éléments critiques]
    CMP --> BAKEV[aperçu de la lumière cuite<br/>même fonction que le jeu — T-11]
    BAKEV --> RM
  end
  subgraph Export["Compilation à l'export"]
    CMP --> GL[gameLevel<br/>retrait de l'édition et des défauts]
    GL --> DER[bloc dérivé facultatif, versionné :<br/>besoins de modules et de shaders — T-54<br/>groupes de lampes et styles — T-11<br/>empreinte des entrées]
    GL --> RES[ressources : images ≤ 1024, modèles<br/>sans source éditable — T-55]
    DER --> PKG[(campaign.json + levels/*.agir)]
    RES --> PKG
  end
  subgraph Jeu["Jeu"]
    PKG --> BOOT[démarrage : campagne + salle courante<br/>les autres à l'approche — T-50]
    BOOT --> ENTER[entrée de salle]
    ENTER --> CHK{bloc dérivé présent<br/>et empreinte égale ?}
    CHK -->|oui| USE[utiliser : pas de découverte]
    CHK -->|non| DYN[recalcul local<br/>ou chemin dynamique actuel]
    USE --> RUN[boucle]
    DYN --> RUN
  end
```

Règles de ce schéma :

1. **Un bloc dérivé n'est jamais nécessaire.** Un paquet sans bloc, ou dont l'empreinte ne correspond plus (moteur plus récent, salle retouchée à la main), se joue par le chemin actuel. C'est la représentation de secours exigée par les règles du dépôt.
2. **Ne stocker que ce qui est plus cher à refaire qu'à transporter.** L'étude précédente a rejeté le décor fusionné livré et le `World` précalculé pour cette raison ; la présente étude arrive à la même conclusion pour les couleurs cuites elles-mêmes (≈ 16 octets par sommet, soit ≈ 0,45 Mo pour 28 000 sommets, contre ≈ 0,1 s de calcul estimé avec la grille de T-21). Ce qui mérite d'être stocké est petit et structurel : **quelles lampes forment un groupe, quels modules et quelles variantes de shaders la salle demande, quelles ressources elle lit**.
3. **Le Lab montre ce que le jeu fera** en appelant la même fonction de cuisson, pas une approximation d'éditeur.
4. Le profil de conception (Ultra Low … Libre) reste un outil d'auteur ; il ne devient pas une donnée d'exécution.

## 5. Précalculé ou dynamique : les neuf moments

| Moment | Coût pour le joueur | Ce qui y est aujourd'hui | Ce qui devrait y être |
|---|---|---|---|
| 1. Écriture du moteur | nul | tables d'opérateurs, catalogue du kit | inchangé |
| 2. Édition (Lab) | nul | plan → entités, boîtes de collision | + aperçu de la lumière cuite, + budget « lampes par groupe » |
| 3. Validation | nul | schéma, contrôles croisés | + contrôle « au plus 4 groupes commutables par lot » (avertissement, pas erreur) |
| 4. Export | nul | réduction, images ≤ 1024, table des ressources | + bloc dérivé (besoins, groupes), + retrait de la source éditable des GLB |
| 5. Démarrage du jeu | attente initiale | **toutes** les salles | campagne + première salle ; le reste en tâche de fond |
| 6. Entrée de salle | attente de transition | maillage, faces cachées, textures, fusion, shaders | idem, **une fois par visite du jeu** (caches partagés entre salles), + cuisson des lampes fixes étalée |
| 7. Changement d'état | un à-coup possible | graphe, laser, ombres (toutes) | graphe et laser inchangés ; ombres des seules lampes touchées ; poids d'un style |
| 8. Tick | 30 fois par seconde | simulation | inchangé, moins d'allocations |
| 9. Image | 20 fois par seconde | **lampes au sommet recalculées**, 2 à 6 lampes au pixel, matrices, tri | lecture d'attributs cuits ; 0 à 1 lampe au pixel (lampe du robot) ; pose interpolée |

Le déplacement qui compte est celui de la ligne 9 vers les lignes 6 et 7 : la lumière des lampes fixes ne change que lorsqu'une lampe change d'état ou qu'un occulteur bouge.

## 6. Chemins de rendu

```mermaid
flowchart TB
  NEED[besoins de la salle<br/>manifeste : lampes, groupes, occulteurs mobiles] --> SEL{chemin de lumière du décor fixe}
  SEL -->|défaut, et secours| A[A — dynamique actuel<br/>8 lampes au sommet par image<br/>+ 2/3/6 lampes au pixel]
  SEL -->|groupes ≤ 4 par lot,<br/>cuisson réussie| B[B — cuit à styles<br/>base + 4 contributions par sommet<br/>× vecteur de poids, 0 à 1 lampe au pixel]
  A --> MAT[MeshStandardMaterial inchangé]
  B --> MAT
  B -.->|variante à qualifier| MATL[matériau mat simplifié<br/>pour les surfaces sans reflet — T-17]
  subgraph Mobiles["Objets mobiles : robot, blocs, portes, mécanismes"]
    M1[lampes au sommet actuelles<br/>ou échantillon de grille de lumière — T-13]
  end
  subgraph Toujours["Dans les deux chemins"]
    S1[ombres de contact — ADR 0076]
    S2[masque de pièce]
    S3[soleil et sonde d'ambiance]
  end
```

- **Le choix A/B dépend du contenu de la salle, pas du profil du joueur.** Un profil peut au plus désactiver B (retour à A), jamais changer ce que la logique calcule.
- Dans le chemin B, les lampes de salle sortent du budget « par pixel » : le budget 2/3/6 ne sert plus qu'aux lampes réellement mobiles (lampe du robot, projecteur photo). Mesure du coût par pixel de chaque combinaison : [07 § 5](07-mesures.md).
- B corrige l'écart de parité de [01 § 5](01-audit-existant.md) : l'occlusion cuite vient de `World.obstruction`, la fonction même qui répond au capteur.
- Le remplacement du matériau (variante en pointillé) est un second pas, séparé, qui change l'apparence ; il se décide sur images comparées, pas sur le temps seul.

## 7. Flux de données et invalidations

```mermaid
flowchart LR
  subgraph Sources["Qui change"]
    L[lampe : allumée, éteinte, variée]
    D[porte, panneau, bloc poussé]
    R[robot]
    T[tapis, cône de caméra, clip]
    G[édition, profil]
  end
  subgraph Derives["Qui en dépend"]
    W[poids du style<br/>1 uniforme]
    V[visibilité cuite d'une lampe<br/>sommets dans sa portée]
    SM[carte d'ombre d'une lampe]
    CS[ombres de contact]
    IMG[image]
    ST[décor fusionné, faces cachées]
  end
  L --> W --> IMG
  D -->|lampes dont la portée<br/>touche la boîte balayée| V --> IMG
  D -->|mêmes lampes| SM --> IMG
  D --> CS
  R --> CS --> IMG
  R -->|lampe du robot seule| SM
  T -->|si visible| IMG
  G --> ST --> V
```

Trois règles suffisent :

1. **Une clé par cause, pas un compteur global.** `revision` reste (compatibilité), mais la vue lit trois compteurs : logique, pose, présentation continue (T-44).
2. **Une invalidation porte une boîte.** « Quelque chose a bougé ici » permet de ne refaire que les lampes dont la sphère de portée coupe cette boîte : cartes d'ombre (T-16) et visibilité cuite (T-11) partagent ce test, déjà écrit pour les blocs poussés (`pushed-shadows.ts`, ADR 0086).
3. **Un calcul étalé a une échéance.** Une recuisson se répartit sur plusieurs images (budget en millisecondes), l'ancienne valeur restant affichée ; elle ne touche jamais la logique, qui a déjà sa réponse exacte au tick.

## 8. Dépendances simplifiables

| Dépendance | Constat | Simplification | Lot |
|---|---|---|---|
| `view.ts` → `content/room-edit.ts`, pivot, sélection, fils, guides | code d'édition construit en jeu | construire à la demande du Studio seulement (déjà mesuré : −1,6 % de `session`) | différé, gain faible |
| Profil graphique → découpe du décor | le profil arrive après la construction : décor construit deux fois en Qualité | passer le profil au constructeur de `View` | LX-06 |
| `SurfaceLibrary`, `KitLibrary` → `View` | recréées par salle | les porter par le renderer partagé de la visite (ADR 0036) | LX-06 |
| Trois correctifs de `ShaderChunk` + deux `onBeforeCompile` | dépendent du texte de Three.js r187 | un test qui échoue si le texte attendu disparaît à la montée de version ; pas de refonte | LX-09 |
| `fetchGamePackage` → salles seules | le jeu ne lit pas ses ressources | lot G4 du plan d'export, prérequis de toute optimisation de ressources | LX-07 |
| Profil de conception → rien à l'exécution | budget d'auteur sans effet en jeu | **à conserver ainsi** : le lier à l'exécution ferait dépendre le jeu d'un réglage d'auteur | — |

## 9. Ce que cette cible n'introduit pas, et pourquoi

| Refusé | Raison mesurée ou constatée |
|---|---|
| Index spatial au tick, SoA, bitsets, graphe compilé en tableaux | tick maximal 32 µs sur 104 salles ; au plus 162 tests de boîte par tick ([07 § 2 et 3](07-mesures.md)) |
| ECS, ordonnanceur de tâches global | l'ordre du tick est un contrat de rejeu ; aucun sous-système ne manque de temps |
| Portails, PVS, LOD, imposteurs | une salle rendue, ≤ 80 appels, pas de lointain |
| Lightmaps en texture | un atlas par salle, une lecture de texture de plus par pixel, contraire au fichier unique (ADR 0056) ; la version par sommet donne la même information sur un décor déjà découpé à 0,5 m |
| `BatchedMesh`, dépendance à `KHR_parallel_shader_compile` | sans effet sur Firefox (extensions absentes) |
| Second moteur de rendu ou matériau maison généralisé | un seul `onBeforeCompile` de plus suffit au chemin B ; le reste de Three.js est gardé |
