# 14 — Contrat des ressources graphiques

État : **partiellement implémenté** (antérieur à ce chantier), contrat cible **documenté uniquement**. Aucun gestionnaire central n'a été ajouté : cinquante allers-retours de salles ne montrent plus aucune croissance d'objets graphiques une fois corrigée la seule fuite trouvée ([11 § 6](11-benchmarks.md)), il n'y a pas de pression mémoire (textures ≤ 31 Mio pour un budget de 128), et un gestionnaire générique serait de la sur-architecture tant que ces deux faits tiennent.

## Ce qui existe et qui en est propriétaire

| Ressource | Propriétaire | Durée de vie | Libération |
|---|---|---|---|
| `WebGLRenderer` et son contexte | `rendering/renderer-pool.ts` (ADR 0036) | la visite (plusieurs salles) | fin de visite ; un seul contexte en régime établi |
| Programmes de shader | le renderer partagé | la visite | avec le renderer ; réutilisés d'une salle à l'autre (38 programmes pour cinq salles) |
| Modèle de R-01, paquet du kit | modules de chargement, partagés entre sessions | l'application | jamais ; chaque vue en prend un **bail** (`rendering/lease.ts`) : copies propres, détruites avec la vue |
| Géométries fusionnées du décor, matériaux d'une salle | la `View` de la salle | la salle | `View.dispose()` |
| Cartes d'ombre | chaque lumière | tant qu'elle projette | rendues à la perte du créneau (`RoomLights.cast`, `View.applyShadowPlan`) |
| Environnement de reflets (PMREM) | la `View` | la salle, profil Qualité | `View.dispose()` |
| Textures importées, images de la bibliothèque | `loading/` et `SurfaceLibrary` | la salle | avec la vue |
| Cibles de rendu de la photo et des projections | `RobotPhoto` | la visite | `dropPending`, fin de visite |

## Règles en vigueur (vérifiées dans le code)

1. Une ressource partagée entre salles n'est jamais donnée telle quelle au renderer : la vue en prend un bail, sinon l'écouteur `dispose` que Three.js y accroche retiendrait chaque ancienne vue.
2. Une lumière qui perd son créneau d'ombre rend sa carte.
3. Changer de profil ou de politique d'ombre ne crée de programme que sur action explicite ; changer de filtrage n'en crée aucun.
4. La logique ne lit aucune ressource graphique (docs/27) : une ressource libérée ne peut pas changer un état.
5. Un `InstancedMesh` est libéré par son propre `dispose()` : libérer sa géométrie et son matériau ne rend pas le tampon de ses matrices d'instances (`LowPolyRobot.dispose`, `tests/robot-lowpoly.test.ts`).
6. Une géométrie dont on remplace les attributs est d'abord libérée (`geometry.dispose()`), sinon les anciens tampons restent sur la carte (`View.setLinks`).
7. Le préchauffage ne lie un programme par jeu de lumières que pour les matériaux éclairés (`rendering/lit-material.ts`, [11 § 7](11-benchmarks.md)).

## Écarts relevés

| Écart | Source | Risque | État |
|---|---|---|---|
| Le Player crée la session de la salle suivante avant de libérer la précédente : deux jeux de ressources de salle coexistent pendant la transition | `apps/play.ts` ([01 § 6](01-audit-structurel.md)) | pic mémoire sur machine à 4 Go | Non traité : inverser l'ordre montrerait un écran vide pendant le chargement ; à décider avec une mesure de pic |
| Aucune mesure de la mémoire graphique réelle | WebGL ne l'expose pas | budgets non vérifiables au-delà de l'estimation des textures | Limite de plateforme |
| Allers-retours de salles mesurés par un outil, pas par un test de la suite | `tools/engine-audit/room-cycles.mjs` | une fuite réintroduite n'est vue qu'en rejouant l'outil | Outil ajouté et joué (Lab en essai, Démo ↔ Hauteurs) ; Player, mode édition et autres salles NON MESURÉS |
| Compteur de shaders non concluant | Three.js ne supprime un shader qu'à la première utilisation de son programme | aucun connu : les programmes vivants sont plats | Documenté ([11 § 6](11-benchmarks.md)) |
| Perte de contexte WebGL | gérée par un écran d'erreur, sans restauration | session perdue | Documenté uniquement |

## Contrat cible (à n'implémenter que sur mesure)

Un registre par visite, minimal : chaque ressource déclarée avec son propriétaire, sa taille estimée et sa portée (`visite`, `salle`, `image`) ; un compteur par portée exposé au diagnostic ; un test qui échoue si la portée `salle` n'est pas revenue à zéro après une sortie de salle. Ni cache générique, ni comptage de références partout : seulement ce qu'il faut pour **prouver** l'absence de fuite. Condition de déclenchement : une croissance mesurée sur 50 allers-retours **que l'on ne sait pas attribuer** (celle trouvée ici l'a été sans registre, par le compteur d'objets de l'outil), ou des textures résidentes au-delà de 64 Mio.
