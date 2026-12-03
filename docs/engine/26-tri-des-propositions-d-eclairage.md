# 26 — Tri mesuré des propositions d'éclairage restantes (docs/38)

État : **tri fait** ; une correction d'image et un dessin du kit **implémentés et testés** ; le reste **écarté sur mesure ou sans objet**. Toutes les cadences viennent d'un rendu logiciel : **NON QUALIFIÉ**. Décisions : D34 à D36 de [17](17-decisions-limites-feuille-de-route.md). Suite de [25](25-reflets-cibles.md).

## 1. Méthode

- Pour chaque proposition, mesurer d'abord **le plus qu'elle peut rapporter** : une construction jetable où le travail visé est supprimé entièrement.
- Comparer à la construction courante, deux passes alternées, `tools/engine-audit/draw-calls.mjs`, 1280×720, robot tournant sur place 6 s.
- Un écart sous 15 % n'est pas établi (D18). Une proposition dont la borne haute est sous ce seuil n'est pas développée.
- Les constructions jetables ne sont pas dans le dépôt ; leurs mesures le sont (`data/draw-calls-{tri,lampe,ombre,env,spec}-*.json`).

## 2. Bornes hautes mesurées

### 2.1 Passes d'ombre (A3, A4, A5, A6)

Construction « figée » : plus aucune carte d'ombre redessinée après les 40 premières images.

| Cas | Profil | Courant (images/s) | Figé | Écart |
|---|---|---|---|---|
| `lumieres`, lampe du robot éteinte | Normal | 17,7 · 18,2 | 19,0 · 19,3 | +7 % |
| `lumieres` | Qualité | 13,7 · 13,6 | 14,7 · 14,0 | +6 % |
| `lighting` | Normal | 18,4 · 18,2 | 18,8 · 15,2 | −7 % |
| `lighting` | Qualité | 14,2 · 12,7 | 14,7 · 12,7 | +2 % |
| `showcase` | Normal | 17,9 · 18,1 | 17,7 · 15,8 | −7 % |
| `showcase` | Qualité | 13,8 · 14,1 | 13,1 · 12,9 | −6 % |
| `demo` | Normal | 19,7 · 19,6 | 19,4 · 18,9 | −3 % |
| `demo` | Qualité | 19,2 · 19,5 | 19,8 · 19,9 | +2 % |
| `hauteurs` | Normal | 18,4 · 18,5 | 17,4 · 17,9 | −4 % |
| `hauteurs` | Qualité | 12,9 · 13,1 | 12,9 · 12,2 | −3 % |
| `lumieres`, **lampe du robot allumée** (`--lamp`) | Normal | 15,5 · 16,6 | 15,2 · 17,1 | +1 % |
| `lighting`, lampe allumée | Normal | 16,0 · 17,4 | 15,4 · 17,1 | −3 % |
| `materials`, lampe allumée | Normal | 16,3 · 17,0 | 15,4 · 18,1 | +1 % |
| Les trois, lampe allumée | Économique | 19,8 à 20,0 | 19,8 à 20,0 | 0 % |

- Robot tournant, lampe éteinte : aucune carte n'est redessinée (elles sont gardées, docs/32 M4). L'écart est du bruit.
- Lampe allumée en « Normal » : sa carte de 512² est redessinée à chaque image (triangles par image 5 000 à 5 600 contre 3 200 à 3 500). La supprimer ne change pas la cadence.
- En « Économique », dans ces trois scènes, la lampe du robot n'a pas de créneau d'ombre (une lampe de salle le tient) : rien à gagner.

### 2.2 Ombre des lampes de salle, par pixel (A2, A3)

Construction « sans ombre de salle » : aucune lampe de salle ne projette (ni carte, ni lecture par pixel).

| Scène | Profil | Courant | Sans ombre de salle | Écart |
|---|---|---|---|---|
| `lumieres` | Normal | 17,6 · 18,7 | 18,5 · 18,7 | +3 % |
| `lumieres` | Qualité | 13,0 · 14,2 | 13,8 · 13,5 | 0 % |
| `lighting` (ombre-indice) | Normal | 18,1 · 18,8 | 18,7 · 19,0 | +2 % |
| `lighting` | Qualité | 13,0 · 12,9 | 13,5 · 12,8 | +2 % |

Depuis la lecture unique (A1), l'ombre d'une lampe de salle coûte au plus 3 % en rendu logiciel.

### 2.3 Reflets ciblés en « Normal » (E1, E2)

Construction « reflets en Normal » : la règle de [25](25-reflets-cibles.md) appliquée aussi au profil « Normal ».

| Scène | « Normal » courant | Avec reflets ciblés | Écart |
|---|---|---|---|
| `lumieres` | 17,6 · 16,8 | 17,0 · 16,6 | −3 % |
| `materials` | 19,1 · 18,1 | 17,3 · 13,7 | **−17 %** |
| `showcase` | 18,5 · 18,2 | 15,6 · 14,9 | **−17 %** |
| `demo` | 19,8 · 19,3 | 19,3 · 18,2 | −4 % |
| `kit` | 19,7 · 19,8 | 16,6 · 15,6 | **−18 %** |

Trois scènes sur cinq perdent plus que le seuil, dans le profil par défaut. S'y ajoute la construction de l'environnement à la première salle (1,2 à 1,8 s de tâche longue en rendu logiciel, [11 § 8](11-benchmarks.md)).

## 3. Verdicts

| Proposition | Verdict | Raison |
|---|---|---|
| **A2** ombre-indice planaire | **Écartée** | Borne haute +2 à +3 % (§ 2.2). Une seule salle livrée a une ombre-indice (`lighting`). Un seul plan récepteur, pas d'auto-ombrage : un chemin de plus à tenir en parité avec la logique. |
| **A3** plafonnier ombré dessiné en spot large | **Écartée** | Gain limité aux instants où une carte est redessinée (porte, caisse, commutation), jamais en régime (§ 2.1). Contredit la parité de l'[ADR 0057](../adr/0057-parite-lumiere-logique-image.md) : la logique d'un plafonnier éclaire tout autour, l'image n'éclairerait que dessous. |
| **A4** calques d'ombre | **Écartée** | Borne haute −3 à +1 % avec la lampe allumée, bruit sans elle (§ 2.1). |
| **A5** ombres amorties en mouvement | **Écartée** | Même borne : la passe d'ombre de la lampe, supprimée entièrement, ne rapporte rien de mesurable. |
| **A6** proxy d'ombre `SHADOW_` des modèles importés | **Écartée** | Aucune salle livrée n'utilise de modèle importé ; un modèle est déjà limité à 8 000 triangles et 24 maillages à l'import ; même borne que A4. Une règle d'import de plus sans gain mesurable. |
| **A7** ombres de contact orientées | **Écartée** | Aucun gain de cadence. L'ombre de contact est volontairement sans direction : étirée à l'opposé d'une lampe, elle se lirait comme une ombre portée, sans tenir compte des murs ni des autres lampes, dans un moteur où une ombre portée peut être un indice. |
| **C3** ambiance unique en harmoniques | **Sans objet** | Préparait les sondes par pièce (B6), elles-mêmes sans objet depuis les lampes au sommet ([ADR 0056](../adr/0056-lampes-fixes-au-sommet.md)). Aucun gain visé. |
| **D4** halo factice des témoins | **Écartée** | Décoratif, un appel et de la transparence en plus (docs/03 demande de limiter transparence et recouvrement). La lecture à distance a déjà sa réponse : les jumelles du robot. NON MESURÉ. |
| **D5** témoins instanciés | **Écartée** | Même mécanisme que la fusion des corps de mécanismes, mesurée sans gain (D26 : appels −8 à −16 %, cadence et script inchangés), sur moins d'appels encore. Refonte de `kit/scene.ts` pour rien de mesurable. |
| **D6** lumière d'information peinte | **Sans objet** | Dépendait des flaques peintes (B1), sans objet depuis les lampes au sommet. Aucun écran livré n'« éclaire » son bureau. |
| **E1** reflet spéculaire analytique, tous profils | **Écartée** | Le reflet sur ces mêmes pixels coûte jusqu'à 18 % en « Normal » quand il lit une texture (§ 2.3). Un dégradé calculé coûterait moins, sans mesure possible ici, pour un effet d'aspect seulement. L'écart entre profils est déjà réduit par [25](25-reflets-cibles.md) et par le § 4. |
| **E2 en « Normal »** | **Écartée sur mesure** | −17 à −18 % sur trois scènes sur cinq (§ 2.3). |
| **E3** miroirs « vus » (capture cubique) | **Remplacée** | Six rendus de la salle par miroir à chaque invalidation, puis un filtrage (un matériau standard ne lit qu'un environnement préfiltré), pour une image fixe qui ne suit pas le robot. Le défaut H11 est une question de lecture de l'objet : corrigé par un reflet peint (§ 5), dans tous les profils. |
| **E4** Lambert pour les surfaces très mates | **Écartée** | +1 % mesuré (docs/32), sous le seuil. |
| **B1, B6** | Sans objet | Déjà noté dans docs/38 (ADR 0056). |
| **B3** | Écartée | [ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md), à reprendre sur matériel seulement. |
| **B4** | Non faite | D31. |

Ces verdicts valent pour le rendu logiciel. Sur une carte réelle, le poids relatif des sommets et des pixels diffère : A4 à A6 et E1 restent à réévaluer **si** la qualification matérielle (L17) montre un coût d'ombre ou de reflet que ces mesures ne voient pas.

## 4. Correction : le reflet ne doit pas éclairer (suite de E2)

### 4.1 Le défaut

Capture de la scène `materials` (salle sombre, reflets à 0,6) après le lot [25](25-reflets-cibles.md) : en « Qualité », R‑01 et le bloc de métal étaient éclairés, les murs non. Un matériau qui lit l'environnement en recevait deux choses : le reflet, et une **lumière diffuse** venue de toutes les directions. Cette lumière n'existe dans aucune salle ; elle n'apparaissait que dans ce profil.

### 4.2 La règle

Un matériau réfléchissant ne reçoit de l'environnement **que le reflet**. La ligne du moteur de rendu qui ajoute la lumière diffuse de l'environnement est retirée (`patchReflectionChunk`, `src/rendering/reflections.ts`), une fois, avant toute compilation. Le test échoue si Three.js change ce code.

### 4.3 Mesures

Luminance moyenne de l'image au départ de la scène, 1280×720 :

| Scène | « Qualité » à l'origine | Reflets ciblés (25) | Reflet seul (ce lot) | « Normal » | Rapport à « Normal » |
|---|---|---|---|---|---|
| `showcase` | 0,594 | 0,554 | 0,523 | 0,473 | 1,11 |
| `demo` | 0,550 | 0,514 | 0,506 | 0,485 | 1,04 |
| `hauteurs` | 0,479 | 0,443 | 0,437 | 0,414 | 1,06 |
| `kit` | 0,254 | 0,207 | 0,184 | 0,193 | 0,95 |
| `lumieres` | 0,164 | 0,112 | 0,102 | 0,093 | 1,10 |
| `lighting` | 0,140 | 0,090 | 0,081 | 0,074 | 1,09 |
| `materials` | 0,116 | 0,059 | 0,047 | 0,036 | 1,31 |

- « Qualité » est maintenant à 0,95–1,31 fois la luminance de « Normal » (1,13–3,22 à l'origine, 1,06–1,64 après [25](25-reflets-cibles.md)).
- `kit` passe sous « Normal » : en « Qualité » le métal garde sa métallicité entière (surface plus sombre, reflet en plus) ; les autres profils la réduisent à 40 %.
- Cadence, « Qualité », deux passes alternées avec et sans la lumière diffuse, six scènes : +1 à +6 %, **non établi** (une lecture de texture de moins par pixel réfléchissant). Données : `data/draw-calls-spec-*.json`.

## 5. Miroir : un reflet peint (H11)

- **Défaut** : un miroir plan était un panneau clair uni dans un cadre ; il se lisait comme un tableau ou un écran, dans tous les profils (capture de près, « Normal » et « Qualité » identiques).
- **Correction** : deux bandes claires obliques sur le verre, le signe dessiné d'un miroir. Quatre triangles par miroir, couleur de sommet, aucun shader, aucune texture, identique dans les trois profils. Le verre est reculé de 3 mm dans son cadre pour que les bandes restent dans la boîte de l'entité.
- **Inchangé** : l'optique (analytique), la face réfléchissante, les miroirs sphériques (leurs anneaux les distinguent déjà).
- **Validation** : capture avant / après regardée à l'œil ; test unitaire (quatre triangles sur la face avant, plus clairs que tout le reste du modèle, inclinés de 0,3 largeur). Aucune mesure de reconnaissance par un joueur.

## 6. Outil

`draw-calls.mjs` reçoit `--lamp` : la lampe du robot est allumée avant la mesure (dans une salle sombre, sa carte d'ombre est alors redessinée à chaque image). La ligne de résultat porte `shadowLights` (lampes de salle, soleil, lampe du robot qui projettent).

Mesure qui manquait à [11](11-benchmarks.md) : **coût de la lampe du robot allumée dans une salle sombre**, « Normal », rendu logiciel : 17,6–18,8 → 15,5–17,4 images par seconde (≈ −10 %), dont rien de mesurable pour la passe d'ombre. « Économique », lampe allumée : 19,8 à 20,0 (plafond de cadence ; la lampe n'y a pas de créneau d'ombre dans ces scènes).

## 7. Limites

- Bornes mesurées en rendu logiciel, robot tournant sur place ; ni déplacement, ni porte en mouvement, ni projecteur photo allumé.
- Le reflet peint du miroir est validé à l'œil par l'auteur du lot seulement.
- Les constructions jetables ne sont pas rejouables depuis le dépôt ; seules leurs mesures sont gardées.
