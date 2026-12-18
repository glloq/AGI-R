# 18 décembre 2026 : grain léger par défaut sur les revêtements

Demande de greg (2026-12-18) : limiter l'effet lisse et brillant des murs et sols sous la lumière, par défaut sur toutes les textures, si ça ne coûte (presque) rien. Base `cbd79cc`.

## Ce qui change

- Un revêtement intégré (sol, mur, plafond, élément de construction à matière procédurale) **sans grain choisi** reçoit un grain léger : `src/rendering/surfaces/grain-lite.ts`. Il lit l'image de grain 64² déjà partagée (recette de la matière, `grainForSurface`) aux coordonnées de la face et fait varier le ton (±11 %) et la rugosité (±0,17) : le reflet se casse en petites taches au lieu d'un voile lisse.
- **Coupé en Éco**, comme le relief MS-5 (`SurfaceLibrary.setRelief` bascule aussi la définition `AGI_GRAIN_LITE` ; une seule recompilation au changement de profil).
- Pas de grain léger sur : une face lumineuse (émission), une face dont l'auteur a réglé un relief (le relief MS-5 garde son effet), une image importée ou un indice, un grain choisi par l'auteur (il garde le grain complet).
- « Aucun » reste un vrai choix : la clé de matière garde désormais `off` (avant, « Aucun » et « Par défaut » donnaient la même clé). Le menu affiche « Par défaut (léger) ».
- Aucune donnée de niveau ni migration ; aucune matière en plus (même clé), donc le budget « PC modeste » de Complexe ne bouge pas (100 %, 96 appels de dessin avant comme après).

## Mesures (rendu logiciel SwiftShader, 4 cœurs, 1366×768, banc B01 « Complexe », essai court)

| Variante | Normal (images/s) | Éco (images/s) |
| --- | --- | --- |
| main | 6,7 – 7,2 | 18,0 – 18,4 |
| Grain complet (`grain-test`) par défaut | 4,4 – 4,7 | non mesuré |
| **Grain léger (retenu)** | 6,0 – 6,5 | 18,6 (coupé) |

- Le grain complet par défaut (projection sur 3 axes, normale inclinée) coûtait ~35 % d'images en rendu logiciel : écarté.
- Le grain léger coûte ~8 % en Normal en rendu logiciel, 0 en Éco. Le rendu logiciel exagère le coût par pixel ; aucune mesure sur carte graphique réelle : non qualifié matériel.
- Programmes liés au chargement de Complexe : 49 (main) contre 47-49 (ordre de préchauffage), même nombre de matières et de textures (12,8 Mo).
- Poids du jeu : 464,1 → 464,5 ko gz (+0,4 ko).
- Captures : `avant.png`, `apres.png`, `avant-apres-detail.png` dans le dossier du projet `textures-grain/`.

## Tests

- `npx tsc --noEmit`, `npx eslint .`, `npx vitest run` complet (432 fichiers) : vert après mise à jour de `tests/material-grain.test.ts` (« Aucun » ≠ « Par défaut ») et du shader factice de `tests/bd-tones.test.ts` (ancres `map_fragment` et `roughnessmap_fragment`).
- Nouveau `tests/grain-lite.test.ts` : défaut appliqué, coupé en Éco, « Aucun », émission, relief, images.
- Navigateur ciblé : `floor-presets.spec.ts`, `material-grain.spec.ts`, `profile.spec.ts` (5 tests) verts ; suite complète par la CI de la PR.

## Où tester dans Complexe

1. Ouvrir Complexe en Normal : les murs en plâtre de la première pièce montrent un léger grain, le reflet du sol n'est plus un voile lisse.
2. Passer en Économique (engrenage) : les surfaces redeviennent unies, comme avant.
3. Dans Construire, régler le sol d'une pièce → Finition → Grain « Aucun » : la surface redevient lisse ; « Par défaut (léger) » le remet.

## Limites et suite

- L'échelle du grain léger suit la taille d'origine du motif (une image de grain par 0,5 m pour la taille par défaut) ; si l'auteur agrandit fortement le motif, le grain grossit avec.
- La rugosité par défaut des matières n'a pas été relevée : le grain léger casse déjà le reflet sans changer l'aspect voulu du marbre ou du métal.
