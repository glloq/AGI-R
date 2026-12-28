# 20 — Projecteur indépendant à disquette

État : **implémenté et testé** (unitaire et navigateur) ; coût de rendu mesuré en rendu logiciel seulement, **non qualifié sur matériel**. Décision : [ADR 0054](../adr/0054-projecteur-a-disquette.md). Répond au § 13 de la mission et au § 3 de [07](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/07-audit-optique.md) (point V6 de [17](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/17-decisions-limites-feuille-de-route.md)).

## 1. Ce que cela fait

Un objet fixe de la salle, le **projecteur à disquette** (mécanisme `photo-projector`), projette la photo de la disquette photo que le joueur glisse dans sa fente. La projection est celle du robot : même calcul, mêmes miroirs, lentilles et filtres, mêmes capteurs. Le robot n'a plus besoin de rester devant l'écran.

- **E devant le projecteur** : la disquette photo que le robot utilise (celle choisie pour son projecteur si elle est portée, sinon la première disquette photo portée) entre dans la fente. **E de nouveau** : elle revient dans l'inventaire, s'il reste une place.
- Il projette dès qu'il contient une disquette **qui porte une photo** (image d'auteur ou photo enregistrée par le robot). Une disquette vierge ne projette rien.
- Avec `controlled`, il ne s'allume que si son entrée `in` est active (alimentation).
- Sa sortie booléenne dit « projette » : elle se câble comme tout signal (voyant, porte, objectif).

## 2. Données (schéma de salle v22)

```json
{
  "id": "slide", "label": "Projecteur à disquette", "position": [0, 0.34, -0.2], "size": [0.3, 0.24, 0.34], "solid": true,
  "mechanism": { "type": "photo-projector", "radians": 0, "elevation": 0, "throwRatio": 1.5, "controlled": false }
}
```

| Champ | Valeurs | Effet |
|---|---|---|
| `radians` | −7 à 7 | Direction horizontale de la visée (0 : nord, comme l'émetteur laser) |
| `elevation` | −π/2 à π/2, facultatif | Inclinaison ; à la verticale, le haut de l'image regarde le nord |
| `throwRatio` | 0,6 à 2,5 | Largeur de l'image = distance ÷ rapport |
| `controlled` | booléen | Ne projette que si l'entrée `in` est active |

- Port : entrée `in` (booléen), sortie booléen, interactif.
- **Deux projecteurs à disquette au plus par salle** : refus à la validation du schéma (§ 4).
- Migration v21 → v22 : la version seule. Un document v21 ou antérieur s'ouvre comme avant.
- Inspecteur : « Direction », « Inclinaison », « Rapport de projection », « Allumé seulement quand son entrée est active ». Catalogue du Lab : catégorie Optique. Pièce du kit : `slide-projector` (corps, pieds, lamelles, fente, objectif et voyant d'état).

## 3. Dans le monde

| Sujet | Règle | Où |
|---|---|---|
| Emplacement de la disquette | Une disquette est dans l'inventaire, dans une fente (console ou projecteur) ou dans la salle : jamais deux endroits. Le déplacement est atomique ; une sortie refusée l'annule. | `src/runtime/photo-projectors.ts`, `World.useSlideProjector` |
| Origine de l'image | L'objectif : sur la face de la boîte que traverse la visée. Un projecteur solide ne se fait jamais d'ombre. | `fixedProjectorFrame` |
| Projections | `photoProjections(scene, frame)` inchangé, appelé une fois par source ; cache par source. | `World.sourceProjections` |
| Capteurs | `light-sensor` avec `projector`, `photo-matrix` et `photo-reader` lisent **toutes** les projections partagées, pas seulement celles du robot. | `World.projectorLights`, `matrixMatches`, `readProjectedPhoto` |
| Lecteur photo | Le centre de l'image d'un projecteur fixe doit tomber sur le lecteur, et le code de la photo égaler le sien. Pas de calage automatique. | `World.readProjectedPhoto` |
| Ordre du tick | La sortie « projette » est posée avant les capteurs du même tick. | `World.tick` |
| Instantané | `photoProjectors` : la disquette de chaque fente (absent d'une salle sans projecteur fixe). Refus d'un état impossible : projecteur inconnu, disquette portée ou déjà dans une console, deux fentes pour une disquette. | `world-snapshot.ts`, `PhotoProjectors.restore` |
| Diagnostic | « Pourquoi ? » nomme le projecteur fixe : fente vide ou disquette sans photo, éteint (entrée inactive), autre code, image qui tombe ailleurs. | `World.detectorReason`, `src/apps/why.ts` |

Le robot ne projette pas la photo d'une disquette qu'il ne porte plus : c'est le projecteur fixe qui la lit depuis sa fente.

## 4. Plafond : 3 projections par salle, dans tous les profils

Le plafond de [docs/27 § 3](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md) ne change pas : **3 projections photo par salle** (`PHOTO_LIMITS.reflections + 1`), robot et projecteurs fixes confondus, identiques en Éco, Normal et Qualité.

- **Partage par rang** (`shareProjections`) : l'image directe de chaque source d'abord (le robot, puis les projecteurs fixes dans l'ordre de leurs identifiants), puis leurs premières images dans les optiques, puis les secondes. Une source ne perd jamais son image directe au profit de l'image en miroir d'une autre.
- **Deux projecteurs fixes au plus** (`MAX_PHOTO_PROJECTORS = 2`, schéma) : avec le robot, cela fait au plus 3 sources, donc chacune garde au moins son image directe.
- Le partage est décidé par la logique, jamais par le rendu : la vue dessine exactement ces projections, les capteurs lisent exactement celles-là. Une image écartée par le plafond n'éclaire aucun capteur.
- Seule la taille des cartes d'ombre des spots suit le profil.

Écart avec la proposition de l'audit ([07 § 3.3](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/07-audit-optique.md)), qui servait d'abord toutes les images du robot : un robot devant deux miroirs aurait éteint les projecteurs fixes de la salle.

## 5. Rendu

- `PhotoProjection.place()` parcourt `world.sharedProjections` : une diapositive par source (photo du robot, ou pixels de la disquette insérée), un spot à ombre par projection, pris dans le même groupe de 3 spots.
- Les corrections de trapèze et le calage automatique ne s'appliquent qu'à la source robot.
- `data-projections` nomme les chemins des sources fixes : `slide`, `slide>mirror`.
- Préchauffage : le nombre de spots à préparer compte les projecteurs fixes de la salle (`warmPlan`).
- **Le robot ne fait pas d'ombre dans le faisceau d'un projecteur fixe.** Il reste hors des cartes d'ombre en cache, comme pour le soleil et les lampes ; la logique ne le compte pas non plus comme obstacle : l'image et les capteurs s'accordent. Un bloc, une porte ou un objet tenu qui bouge dans le faisceau redessine les cartes d'ombre, comme pour les autres lumières.

## 6. Scène du Lab

Scène **« Projecteur à disquette »** (`?page=studio&scene=photo-projector`, salle `photo-projector-lab`, station du même nom dans la salle « Photo et optique ») : deux disquettes au sol (ARCHIVE avec une photo d'auteur, VIERGE sans photo), un projecteur visant un lecteur photo, un voyant relié à « projette », une porte reliée au lecteur. Objectifs de la scène : projecteur actif, lecteur actif, porte ouverte.

## 7. Mesures

### 7.1 Simulation (`npm run bench:sim`, Node, minimum de plusieurs passes)

Le banc tire désormais la graine de chaque scène de sa **clé** (et non de son rang) : ajouter une scène ne change plus les entrées des autres. Référence rejouée sur le commit précédent avec la même graine : `data/sim-bench-reference-cle.json`.

| Mesure | Avant (`f2683d8`) | Après |
|---|---|---|
| Empreintes d'état final, 78 salles × 4 modes | — | **308 identiques sur 312** ; les 4 autres sont celles de la salle « Photo et optique », qui reçoit la nouvelle station |
| Tick sommé, 77 salles inchangées, au repos | 223 µs | 225 µs |
| Tick sommé, en conduite | 510 µs | 503 µs |
| Tick sommé, conduite + projecteur du robot | 687 µs | 686 µs |
| Scène `photo-projector` | — | 2,2 µs au repos, 4,0 µs en conduite, 4,7 µs avec le projecteur du robot |

Une première version coûtait +9 % en mode projecteur (687 → 752 µs, reproduit deux fois) : la lecture photo calculait le cadre du robot même pour une photo sans code. Sortie anticipée rétablie, écart disparu. Fichier : `data/sim-bench-v6.json`.

### 7.2 Rendu (`tools/engine-audit/fixed-projector.mjs`, Chromium sans tête, SwiftShader, 1280×720 — NON QUALIFIÉ)

Scène du Lab, robot tournant sur place pour que chaque passe dessine, disquette dehors puis dedans, deux passes alternées de 8 s. Fichier : `data/fixed-projector-v6.json`.

| Profil | Disquette dehors | Disquette dedans (1 projection) | Écart |
|---|---|---|---|
| Éco | 19,89 / 19,93 images/s | 19,21 / 19,91 | dans le bruit |
| Normal | 16,02 / 15,72 | 11,21 / 11,02 | **≈ −30 %** |
| Qualité | 7,93 / 7,81 | 6,51 / 6,50 | **≈ −18 %** |

- Script : ≈ +0,2 ms par image dessinée. Appels de dessin : 25 à 27 par image dans les deux états (aucune passe d'ombre en plus par image : la carte d'ombre du spot n'est redessinée que si un objet bouge, `view.ts`).
- Le coût est celui d'**un spot à ombre de plus par pixel éclairé** : le spot du projecteur du robot, par le même code (comparaison directe des deux : non mesurée). Le rendu logiciel le grossit, tout y étant calculé sur le processeur. Il est permanent tant que la disquette est dans la fente, alors que le robot éteint son projecteur.
- **Sur carte graphique réelle : NON MESURÉ.** À qualifier sur HD 4400 / HD 520 avant de placer deux projecteurs fixes allumés dans une salle de campagne.

### 7.3 Poids

`play` 36,89 kB inchangé ; `session` 232,7 kB (+5,5 kB : fentes, partage, rendu par source) ; `photo-optics-scenes` 5,46 kB (chargé à la demande).

## 8. Tests

| Fichier | Contenu |
|---|---|
| `tests/photo-projector.test.ts` (12) | Déroulé de la scène ; disquette vierge et diagnostic ; **parité robot / projecteur fixe à pose égale** ; capteur de lumière et matrice ; `controlled` ; `shareProjections` ; **plafond : 2 projecteurs fixes + robot devant des miroirs = 3 projections** ; limites du schéma ; migration v21 → v22 ; instantané, restauration et états impossibles ; objectif sur la face avant ; contrôles d'auteur |
| `tests/e2e/photo-projector.spec.ts` | Ramasser, insérer, projection visible (`data-projection`, `data-projections` contient `slide`), porte ouverte, pixels changés de plus de 1 %, **projection gardée en profil Éco**, reprise de la disquette |
| `tests/optics-parity.test.ts` | Inchangé, réussi (il porte sur les lasers) |
| Kit, schémas, catalogue | Les tests génériques couvrent la nouvelle pièce et le nouveau mécanisme |

Résultats du lot : voir [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md).

## 9. Limites

- **Coût de rendu non qualifié sur matériel** (§ 7.2). Un projecteur fixe allumé coûte en continu.
- Pas de liste de disquettes acceptées : toute disquette photo portant une photo se projette. Le lecteur photo filtre par le code.
- Pas de calage automatique ni de correction de trapèze pour un projecteur fixe : l'auteur le pose en face de son écran.
- Le robot ne masque pas le faisceau (ni à l'image, ni pour les capteurs).
- Deux projecteurs fixes au plus par salle. Avec le robot devant des miroirs, les images en miroir passent après les trois images directes.
- La disquette insérée n'est pas dessinée dans la fente ; le voyant et l'invite (« insérer » / « reprendre la disquette ») disent l'état.
