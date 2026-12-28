# ADR 0136 — Aplats lus dans le flottant ; éclairage mat écarté

Date : 2026-12-08. Statut : accepté. Implémenté, testé et mesuré en rendu logiciel, **non qualifié matériel**. Documents : [étude 09](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/low-resource/09-memoire-et-style-bd.md) (§ 7 quater), ADR 0128 (mode BD), ADR 0135 (aplats sur murs et sols).

## Contexte

Depuis l'ADR 0135, murs, sols et plafonds reçoivent les aplats : le calcul des tons tourne sur presque tous les pixels de l'écran. Mesuré alors : −5 à −7 % d'images par seconde là où aucune ombre n'est en jeu. Le calcul tenait en un logarithme et deux puissances de 2 par pixel.

L'auteur a retenu deux pistes pour alléger la lumière « sans réduire la qualité du jeu » :

1. calculer les aplats autrement ;
2. éclairage mat (sans reflet) pour les lampes dynamiques sur les matériaux rugueux.

## Décision

### 1. Les aplats ne calculent plus ni logarithme ni puissance (LX-20)

Un aplat est un doublement de la lumière : toute lumière entre 2^n et 2^(n+1) est dessinée √2 · 2^n. Un nombre flottant porte déjà ces deux informations, l'exposant (quel doublement) et la mantisse (où dans le doublement). Le shader lit la mantisse dans les bits du flottant (`floatBitsToInt`, WebGL 2) et en tire directement le facteur :

```
mantisse = lumière ramenée entre 1 et 2
facteur  = mélange(1/√2, √2, bord(mantisse)) / mantisse
```

- Mêmes tons, même bord de 12 % d'un doublement, même part d'aplat (70 %).
- Le bord du ton est maintenant un fondu sur la mantisse et non sur son logarithme : écart de 4/255 au plus, sur 2 à 4 % des pixels (quatre scènes).
- WebGL 2 garantit la précision haute des flottants dans le shader de fragment, dont dépend la lecture des bits.

### 2. Éclairage mat : essayé, écarté (LX-21)

Mesuré, puis retiré du code. Ce que la mesure dit :

- le reflet d'une lampe sur une surface rugueuse **se voit** sous le soleil en vue rasante et au centre du faisceau de la lampe du robot : jusqu'à 63/255 d'écart, 3 % des pixels au-dessus de 8/255 dans une salle à soleil ;
- le gain est là où l'image change : +11 % sous le soleil, +6 % avec une lampe ponctuelle à ombre, **rien** avec la seule lampe du robot ;
- les salles de la campagne n'ont ni soleil ni lampe à ombre (lampes calculées au sommet, déjà sans reflet) : gain nul pour le jeu tel qu'il est ;
- le code dépassait le plafond du jeu de 0,2 ko (ADR 0128).

Limiter le correctif aux matériaux les plus rugueux (rugosité ≥ 0,8, peinture exclue) rend l'image neutre sans soleil (écart de 9/255 au plus), mais pas avec.

L'étude 09 (B2) avait déjà conclu « non démontré » ; cette mesure le confirme et dit pourquoi. La piste reste un **choix de style** (des aplats sans reflet sous le soleil), non une optimisation neutre : à rouvrir seulement si l'auteur le veut et si des salles à soleil entrent dans le jeu.

### 3. Enrobage commun des correctifs de shader

Les trois correctifs de matériau du moteur (lampes fixes, masque de salle, aplats) partagent `patchShader` (`src/rendering/shader-patch.ts`) : une marque par matériau, le suffixe de clé de programme, le contrôle de la ligne d'ancrage de Three.js, une recompilation. Le masque de salle, qui ne contrôlait pas son ancrage, le fait maintenant : un Three.js qui ne porterait plus la ligne attendue est refusé au lieu d'être dessiné faux.

## Conséquences

- Cadence, passes alternées de l'ancienne et de la nouvelle construction : Normal 13,40 → 14,75 images par seconde (+10,1 %), Qualité 9,34 → 10,06 (+7,7 %). Chaque passe « après » est au-dessus de chaque passe « avant ». Le coût des aplats des murs et sols (ADR 0135) est repris.
- Les clés de programme changent de suffixe (`agiFixedLights`, `agiRoomMask`, `agiBdTones`) : sans effet hors des tests.
- JavaScript initial du jeu : 404,0 ko gz, au plafond.
- Dépendance à un détail de Three.js inchangée : la ligne d'ancrage des aplats (`vec3 totalDiffuse = …`), contrôlée à la compilation et par `tests/bd-tones.test.ts`.

## Retour arrière

Le bloc `TONES` de `src/rendering/bd-tones.ts` : remettre `log2` et `exp2` (version du commit `cb99e95`).
