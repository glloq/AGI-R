# 96 — Plusieurs IA : ZIA, Chef, Maintenance, Chat gris, Chat roux

Demande de greg (2026-12-17) : plusieurs intelligences artificielles aux personnalités et humeurs différentes — ZIA (vert), noir, bleu, gris, roux. Garder la logique actuelle de ZIA, rendre l'affichage modulaire pour les autres, et revoir l'onglet ZIA pour comprendre d'un coup d'œil qui on règle et qui s'affiche où. Source visuelle : banc « ZIA Lab V18 » de greg (5 profils, peintre qui lit le `FaceFrame` du dépôt sans le changer).

## Distribution (`src/content/ai-cast.ts`)

| id | Nom | Couleur | Rôle | Visage |
|----|-----|---------|------|--------|
| `zia` | ZIA | vert | IA · coordination | celui d'aujourd'hui (`motion-painter.ts`), teintes vert/ambre/bleu |
| `noir` | Chef | noir | Humain · direction | yeux ronds, moustache aristocratique noire, pointes toujours tombantes |
| `bleu` | Maintenance | bleu | Humain · technique | yeux ronds, moustache haute et large |
| `gris` | Chat gris | gris | Chat · observation | yeux de chat, moustache fine |
| `roux` | Chat roux | roux | Chat · initiative | yeux de chat, moustache courbée |

Un écran dit qui il montre par `entity.zia.who` (champ optionnel, pas de montée de schéma ; absent = ZIA). Les couleurs d'un autre personnage sont les siennes (la teinte reste un réglage de ZIA seule).

> **2026-12-18 (docs/108, ZIA-NOEUDS-1)** : noms affichés ZIA, Rouge (id `noir`), Bleu, Gris, Roux ; plus de chats ni de Chef, les visages gardent leurs yeux.

## Lots

- **IA-1 — visages modulaires (fait)** : `rendering/console/cast-painter.ts`, chargé à la demande par le premier écran qui montre un autre personnage (0 octet au jeu qui n'en a pas). Même mouvement, même cadence et même coût que ZIA (`FaceMotion`, 5 images/s, 3 écrans animés au plus). La moustache suit la pose de 16 nombres : le sourire relève les pointes, la bouche ouverte la fait parler, la colère la serre. Inspecteur de Construire : « Qui s'affiche » (5 boutons) ; étiquette du rail « IA · Chat roux ». Complexe : les cinq à l'étage de ZIA (`parties/94-distribution.ts`).
- **IA-2 — onglet ZIA « Distribution » (fait)** : bandeau en haut de l'onglet, une carte par IA (visage, couleur, rôle, nombre d'écrans) ; la carte choisie dit ce que la page règle, et la liste « Écrans du niveau et qui ils montrent » change qui montre quoi (une étape d'annulation).
- **IA-3 — chacune sa voix (fait, réponses 900-903 de greg)** : l'étape « zia » a un champ optionnel `who` (qui écrit). Une autre IA a son humeur à elle (`ZiaState.moods`, sauvée) ; l'affection reste celle de ZIA (une étape d'une autre IA ne la change pas). La notification prend le nom, la couleur et le visage de celle qui écrit ; la bulle du haut-parleur et la liste du téléphone disent son nom. Les écrans d'une IA montrent son humeur au repos. Onglet ZIA, échanges : « Qui écrit » en tête de chaque bulle (l'affection n'est proposée que pour ZIA). Complexe : le Chef se présente 16 s après le départ, le Chat roux s'en mêle après un « oui » à ZIA. Reste à faire plus tard : répliques types par personnalité, poses de moustache par émotion du banc V18, terme « humeur de <IA> » dans la logique.
- **IA-4 — yeux numériques de ZIA (fait, réponse 903)** : `rendering/console/digital-eyes.ts`, à la demande : les glyphes du banc V18 (sourire, ✓, ?, !, barres de balayage, de chargement et de calcul, croix d'erreur…), rééchantillonnés en 32 points pour se transformer l'un en l'autre, et les séquences par émotion (réfléchir balaie, charge puis calcule ; fière coche une fois). Chaque visage du terminal a son émotion numérique (`digitalEmotion`). La séquence avance par étapes entières : l'écran ne se repeint qu'au changement de glyphe (et au clignement). Réglage : case « Yeux numériques » de l'inspecteur d'un écran de ZIA (`entity.zia.eyes: 'digital'`, optionnel). Complexe : l'écran vert de ZIA.
- **IA-5 — répliques et moustaches par personnalité (fait, 2026-12-18)** : les répliques types (oui, non, bravo, indice, direction, BIG Z…) ont la voix de chaque IA (`content/cast-lines.ts`) : le Chef bourru, la Maintenance bricoleuse, le Chat gris qui observe sans parler (`*te fixe sans cligner*`), le Chat roux qui entraîne (`Miaou ! Par là !`). Un ton qui manque reprend ses phrases calmes ; une réplique réécrite par l'auteur vaut pour toutes. `ziaSays(…, who)` sert au jeu (`runtime/zia.ts`), à l'essai d'un dialogue et aux exemples des échanges ; l'onglet « Répliques » montre la même réplique « dans la bouche des autres IA ». Moustaches : les poses par émotion du banc V18 (`hairPoses`, livraison et signature de chaque personnage, pointes du Chef toujours tombantes) sont portées dans `cast-painter.ts` (11 nombres par émotion, en centièmes) ; `FaceFrame.faces` dit quelles expressions sont montrées et leur fondu, la moustache passe d'une pose à l'autre comme les yeux. Complexe : le Chat gris puis la Maintenance saluent à leur façon 26 s et 31 s après le départ (`parties/97-repliques-ia.ts`).

## Coûts

Jeu : +0 ko au chargement (455,4 ko gz, inchangé) ; le peintre des autres IA est un module à la demande (2,2 ko gz). Rien par image de plus que ZIA. IA-5 : +2,1 ko gz au chargement (phrases des quatre IA, 464,1 → 466,2), +1,5 ko au peintre à la demande (poses de moustache, 3,8 ko) ; une moustache ne coûte rien de plus par image (le fondu suit les étapes de `FaceMotion`).
