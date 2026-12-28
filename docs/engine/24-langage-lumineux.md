# 24 — Langage lumineux du niveau : veilleuses, clignotement, salle noire (LO-3)

État : **implémenté et testé** (unitaire, navigateur, mesure d'image en rendu logiciel). **Aspect à valider à l'œil ; non qualifié sur matériel.** Décision : [ADR 0060](../adr/0060-langage-lumineux-et-salle-noire.md). Applique le § 3 de l'[ADR 0045](../adr/0045-budget-lumiere-complet-et-lumieres-fixes.md) et les propositions C1, C2, D2 (en partie) et D3 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md) ; écarte D1 sur mesure ; corrige le constat H6.

## 1. Les défauts

- **Commande introuvable dans le noir** (H6). Le témoin éteint d'un interrupteur n'émettait rien : dans une salle sans lampe allumée, il avait la luminance du mur (0,011 pour 0,013 autour).
- **Aucun motif** (H7). L'état d'un témoin ne se lisait qu'à son intensité ; un bouton temporisé avait le même témoin qu'un interrupteur.
- **Salle noire seulement dans deux profils sur trois** (trouvé pendant la mesure). En « Qualité », l'environnement de reflets éclairait une salle sombre : luminance moyenne 0,135, contre 0,013 en « Économique » et « Normal ».

## 2. Les règles

### 2.1 Veilleuse

- Dans une **salle sombre**, le témoin éteint d'une **commande que le robot actionne** garde une lueur de la couleur de l'entité.
- Salle sombre : pas de soleil et ambiance sous 0,4, soleils d'ambiance compris (ambiance + intensité des trois soleils, ADR 0137). C'est la définition déjà utilisée pour l'ombre de la lampe du robot (`darkRoom`). Elle est lue dans les données, jamais dans ce que le joueur a allumé.
- Commande : un mécanisme `interactive` (`operated`, `src/content/room.ts`), la règle de l'invite « E ».
- Ne luisent jamais : lampes, plaques, capteurs, récepteurs, marquages, indices cachés. Règle de conception : *dans le noir, on voit ce qu'on peut toucher, pas ce qu'on doit trouver.*
- Intensité : 0,12 de la couleur par défaut ; un témoin allumé garde 0,65.
- Une salle que son ambiance éclaire n'a pas de veilleuse : son image ne change pas.

Commandes du kit qui ont un témoin, donc une veilleuse :

| Mécanisme | Modèle du kit |
|---|---|
| `switch` | interrupteur |
| `terminal` | terminal |
| `socket` | serrure, socle de module |
| `counter`, `timed-button`, `step-button` | bouton-poussoir |
| `photo-projector` | projecteur à disquette |

Commandes **sans témoin dans le kit**, donc sans veilleuse : levier, manivelle, sélecteur, clavier, console (elle a son écran), trappe de sortie, objets à ramasser, caisse à pousser. Voir § 7. Recensement fait sur toutes les scènes du Lab, après la fusion avec la ligne principale.

Modèle importé (GLB) : seuls les maillages marqués `agirIndicator` luisent, et seulement si le modèle ne leur donne pas déjà un émissif. Un modèle sans maillage marqué ne luit pas en entier.

### 2.2 Clignotement

- Le témoin d'un **état temporaire** clignote : un bouton temporisé, tant que son délai court.
- Horloge commune : une période par seconde, allumé pendant la première moitié (`blinkOn`, `src/content/light-language.ts`). Elle lit le temps de simulation : tous les témoins basculent dans la même image, le jeu en pause ne clignote pas, une rediffusion donne la même image.
- Entre deux fronts, le témoin éteint montre sa veilleuse (salle sombre) ou son état éteint.
- Coût : la phase de l'horloge entre dans la signature d'image **seulement pendant qu'un délai court**. Deux images par seconde au plus lui sont dues ; une salle au repos reste au repos.
- Fixe si le niveau le demande, ou si le joueur a coché « animations réduites ».

### 2.3 Reflets par défaut d'une salle sombre

- Une salle qui ne règle pas `lighting.reflections` reçoit 0,3 en « Qualité ». Dans une salle sombre, cette valeur est multipliée par `ambiance / 0,4` (`defaultReflections`, `src/content/engine-settings.ts`).
- Continu au seuil : 0,3 à une ambiance de 0,4. Une valeur écrite par l'auteur est gardée telle quelle.

### 2.4 Vérification du niveau

Deux avertissements dans l'onglet « Vérification », pour une salle sombre :

- veilleuse à 0 et lampe du robot absente au départ (désactivée ou à installer) : « n commande(s) ne se voient pas dans le noir » ;
- ambiance sous 0,03 (**plancher de noir**) : hors des lampes, les volumes ne se distinguent plus. Un avertissement, jamais une correction de la valeur.

### 2.5 Couleurs proposées

`LANGUAGE_COLORS` : cyan `#7fe8ff` (R-01), vert `#5df08f` (validé), ambre `#ffb84d` (manipulable), rouge `#ff5d5d` (défaut). Elles sont affichées dans l'onglet Ambiance. Le moteur n'en impose aucune : la couleur dessinée est celle de l'entité.

## 3. Données

`room.settings.lightLanguage`, facultatif, **schéma de salle v23** (migration v22 → v23 : la version seule).

| Champ | Valeurs | Absent |
|---|---|---|
| `nightGlow` | 0 à 0,3 | 0,12 |
| `blink` | `true`, `false` | `true` |

Les valeurs par défaut ne sont pas écrites : un niveau qui ne change rien ne porte pas de bloc. Le réglage ne change ni ce qu'un capteur lit, ni la solution d'une énigme.

## 4. Pour un auteur

« Réglages du niveau », onglet **Ambiance**, section « Langage lumineux » :

- curseur « Veilleuse des commandes » (0 à 0,30) ; la section dit si la salle est sombre, donc si le réglage a un effet ;
- case « Un bouton temporisé clignote tant que son délai court » ;
- rappel des quatre couleurs proposées.

Un changement reconstruit la vue d'édition, comme les autres réglages du niveau.

Une énigme où l'interrupteur lui-même doit être cherché à la lampe : mettre la veilleuse à 0.

## 5. Fichiers

| Fichier | Rôle |
|---|---|
| `src/content/light-language.ts` | Schéma, valeurs par défaut, horloge des clignotements, plancher de noir, couleurs proposées (pur) |
| `src/content/room.ts` | `settings.lightLanguage`, `operated`, version 23 |
| `src/content/engine-settings.ts` | `defaultReflections` |
| `src/content/level-checks.ts` | Deux avertissements de salle sombre |
| `src/runtime/world.ts` | `temporary(id)`, `countingDown` (lecture seule) |
| `src/rendering/kit/scene.ts` | Matériau du témoin éteint d'une commande (`idle`), `setNightGlow`, veilleuse d'un modèle importé |
| `src/rendering/view.ts` | Veilleuse selon la salle, clignotement, `blinkKey`, reflets par défaut |
| `src/apps/session.ts` | Phase des clignotements dans la signature d'image ; « animations réduites » |
| `src/apps/level-dialog.ts` | Section « Langage lumineux » |
| `tools/engine-audit/night-glow.mjs` | Mesure d'image |
| `tests/e2e/fixtures/veilleuse.json` | Salle noire d'essai : un interrupteur et un bouton temporisé, aucune lampe |

Aucun shader n'est compilé : la veilleuse est l'intensité émissive d'un matériau qui a toujours un terme émissif.

## 6. Mesures

`tools/engine-audit/night-glow.mjs`, 1280×720, salle d'essai jouée dans le Studio, robot à 1,5 m des deux commandes, SwiftShader : **NON QUALIFIÉ**. Relevé après la fusion avec la ligne principale (interrupteur du kit redessiné) et après les reflets ciblés puis purement spéculaires ([25](25-reflets-cibles.md), [26 § 4](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md)). Données : `data/night-glow-lo3.json`. Luminance moyenne (0 à 1) des pixels du témoin de l'interrupteur ; « reste » : le reste de l'image.

### 6.1 Salle noire

| Profil | Sans veilleuse | Veilleuse 0,12 | Veilleuse 0,30 | Interrupteur allumé | Reste de l'image |
|---|---|---|---|---|---|
| Économique | 0,008 | 0,222 | 0,353 | 0,522 | 0,013 |
| Normal | 0,011 | 0,277 | 0,440 | 0,651 | 0,013 |
| Qualité | 0,011 | 0,277 | 0,440 | 0,651 | 0,015 |

- Sans veilleuse, dans les trois profils, le témoin est **plus sombre que le reste de l'image** : introuvable.
- Avec la veilleuse par défaut : 17 à 21 fois la luminance du reste de l'image.
- « Qualité » donne maintenant les valeurs de « Normal » sur le témoin (matériau mat, sans environnement).
- Un interrupteur allumé reste 2,3 fois plus lumineux qu'un interrupteur éteint.

### 6.2 Salle éclairée (même salle, lumière standard ; mesurée avant l'ADR 0137, avec l'ancien soleil par défaut)

| Profil | Réglage à 0 | Réglage par défaut | Interrupteur allumé |
|---|---|---|---|
| Économique | 0,3331 | 0,3331 | 0,665 |
| Normal | 0,3835 | 0,3835 | 0,798 |
| Qualité | 0,3835 | 0,3835 | 0,798 |

Image identique : aucun pixel ne change de plus de 0,02 (test navigateur).

### 6.3 Salle noire en « Qualité »

| | Reste de l'image | Témoin éteint, sans veilleuse |
|---|---|---|
| Avant (reflets à 0,3 ; relevé avant la fusion avec la ligne principale, qui a redessiné l'interrupteur) | 0,135 | 0,334 |
| Reflets par défaut selon l'ambiance (0,045 pour une ambiance de 0,06) | 0,037 | 0,126 |
| Puis reflets sur les seuls matériaux lisses ou métalliques ([25](25-reflets-cibles.md)) | 0,019 | 0,011 |
| Puis reflet seul, sans lumière diffuse de l'environnement ([26 § 4](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md)) | 0,015 | 0,011 |
| « Économique » et « Normal », pour comparaison | 0,013 | 0,008 à 0,011 |

La salle noire est 1,1 fois plus claire en « Qualité » que dans les autres profils, au lieu de dix fois à l'origine. L'écart restant vient du reflet sur les faces lisses ou métalliques (R‑01 surtout).

### 6.4 Clignotement

Test navigateur : fronts du témoin relevés pendant 3,2 s. Intervalles entre deux fronts : 500, 500, 500, 500, 501, 526 ms.

### 6.5 Appels de dessin

Inchangés dans la salle d'essai (18 en salle noire, 19 à 21 éclairée, avec ou sans veilleuse). Un bouton à crans garde maintenant son témoin à part : **un appel de dessin de plus par bouton à crans** (deux maillages au lieu d'un, compté sur l'objet, pas mesuré en jeu).

### 6.6 Témoins non tone-mappés (D1) : écarté

Salle éclairée, « Normal », interrupteur allumé de couleur `#ffd166` (255, 209, 102). Pixels du témoin : (244, 202, 100). Saturation 0,590 pour 0,600 dans la couleur de l'entité. Le tone mapping ne désature pas ce témoin ; sans lui, le gain possible est de 5 % de luminance au plus. D1 n'est pas appliqué.

### 6.7 Variante écartée : veilleuse dans toutes les salles

Première version, mesurée en « Normal » dans la salle éclairée (relevé de développement, donnée non conservée) : témoin éteint 0,360 → 0,458, témoin allumé 0,793 (interrupteur d'avant la fusion). Le rapport allumé / éteint tombait de 2,2 à 1,7, pour un repère inutile dans une salle où l'on voit déjà la commande. La veilleuse est donc limitée aux salles sombres.

## 7. Limites

- **Commandes sans témoin** : levier, manivelle, sélecteur, clavier, console, trappe de sortie, objets à ramasser, caisse à pousser ne luisent pas. Leur donner un témoin demande de redessiner ces modèles du kit.
- **« Clignotement rapide = erreur »** (ADR 0045 § 3) : non fait. Le monde n'a pas d'état d'erreur à montrer (un mauvais code ou une mauvaise étape de séquence ne laisse pas d'état).
- **Couleurs par niveau** : non faites. Chaque entité a déjà sa couleur, qui est prioritaire ; un tableau de couleurs par niveau n'aurait rien à quoi s'appliquer. Les couleurs sont proposées, pas réglables.
- **Un seul motif** : une période par seconde. Pas de clignotement lent ou rapide au choix.
- **Salle sombre lue dans les données** : une salle d'ambiance 0,4 ou plus dont le joueur éteint toutes les lampes n'a pas de veilleuse (son ambiance l'éclaire).
- **Vue d'édition en « lumière de travail »** : la veilleuse y est dessinée comme en jeu, sur un fond rendu lisible ; elle s'y voit moins.
- **Mesure en rendu logiciel**, sur une salle d'essai. Aucune mesure sur écran réel ; la lisibilité de 0,12 sur un écran sombre ou très lumineux reste à valider.
- **« Qualité »** : salle noire encore 1,1 fois plus claire que dans les autres profils (reflet sur les faces lisses ou métalliques).

## 8. Tests

- `tests/light-language.test.ts` (17) : migration v22 → v23 et empreinte ; bornes du schéma ; valeurs par défaut ; règle `operated` ; horloge (période, fronts) ; matériau du témoin éteint, sans nouvelle instance ni compilation ; état allumé inchangé ; plaque sans lueur ; bouton à crans ; modèle importé (maillage marqué, modèle entier, émissif d'origine) ; `temporary` et `countingDown` d'un bouton temporisé ; trois cas de vérification du niveau ; reflets par défaut.
- `tests/e2e/agir-studio.spec.ts` :
  - « veilleuse » : luminance du témoin sans veilleuse, avec, interrupteur allumé ; salle éclairée inchangée ;
  - « bouton temporisé » : fronts alternés toutes les demi-secondes, fixe si le niveau le demande, fixe avec « animations réduites » ;
  - « langage lumineux » : réglage dans l'onglet Ambiance, export, retour aux valeurs par défaut.
