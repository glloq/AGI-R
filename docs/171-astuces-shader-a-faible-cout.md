# 171 — Techniques de shader : ce qui sert AGI-R à faible coût

État : **étude ; la piste A (coins des murs ombrés) est dans le jeu depuis COINS-1, les autres ne sont pas codées.** Demande de greg (2026-12-23) : parmi bruit procédural, normal map, carte de rugosité, occlusion ambiante, diffusion sous la surface, reflets plans, liseré Fresnel, brouillard volumétrique, bloom et tons ACES, trouver les astuces utiles qui n'alourdissent pas le calcul.

## 1. La règle qui trie tout

Le coût d'AGI-R vient des pixels (docs/153). Trois familles, du gratuit au cher :

1. **Calculé une fois** (peint dans la texture, rangé dans les couleurs de sommet) : rien de plus par image.
2. **Quelques opérations dans le shader déjà en place**, sans nouvelle lecture d'image : dans le bruit de la mesure.
3. **Une lecture de texture de plus sur tout l'écran, ou une passe plein écran** : de +13 à +565 %.

## 2. Mesures

Banc à part : une salle fermée, 26 meubles, matériau standard texturé, 2 lampes par pixel, 832 × 468, 25 tours, ordre tiré au hasard. Rendu logiciel, **NON QUALIFIÉ matériel** : ce sont des rapports, pas des cadences. Bruit : ± 10 %, donc tout écart plus petit se lit « rien de mesurable ».

| Technique | Version classique | Astuce équivalente |
|---|---|---|
| Occlusion ambiante | plein écran (GTAO) : **+565 %** | précalculée aux sommets : 0 % |
| Brouillard | volumétrique, 16 pas : **+122 %** | formule distance et hauteur : +2 % |
| Reflet | image d'environnement sur toutes les faces : **+64 %** | dégradé ciel/sol calculé : +2 % |
| Bloom | plein écran : **+52 %** | petites images additives : −4 % (bruit) |
| Bruit procédural | calculé, 4 octaves : **+31 %** | lu dans une petite image : +27 % ; peint dans la texture : 0 lecture |
| Reflet plan | seconde vue pleine taille : **+31 %** | au quart des pixels : +13 %, et tous les objets dessinés deux fois |
| Normal map | **+26 %** | ombre et lumière peintes dans la texture : 0 lecture |
| Carte de rugosité | **+21 %** | déduite de la couleur déjà lue : −3 % (bruit) |
| Diffusion sous la surface | non mesurée | lueur sur les bords : +2 % |
| Fresnel, liseré | — | −3 % (bruit) |
| ACES | — | −4 % (bruit) face au ton neutre actuel |

![Les techniques sur le banc](171-astuces-shader/banc.jpg)

## 3. Ce qu'AGI-R fait déjà

- **Bruit** : grain 64² partagé, une lecture (`grain-lite.ts`), coupé en Éco.
- **Relief** : ombre et lumière peintes dans les textures (`procedural.ts`) ; relief réglable par surface.
- **Rugosité** : variée par le même grain, sans lecture de plus.
- **Occlusion** : ombres de contact, bande au pied des murs, pied des meubles assombri aux sommets (`kit/relief.ts`).
- **Brouillard** : faisceau de lampe, un cône additif (`lamp-beam.ts`).
- **Tons** : ton neutre, qui garde les couleurs choisies par l'auteur.
- **Reflets** : image d'environnement, seulement sur les matériaux lisses ou métalliques, en Normal et Qualité.

## 4. Ce qui vaut le coup

Essais A et B sur Complexe (accueil, Normal, R-01 qui tourne), rendu logiciel, médiane de 8 passages alternés de 3,5 s :

| Version | Images par seconde |
|---|---|
| Aujourd'hui | 8,41 |
| Coins ombrés (A) | 8,53 |
| Reflet calculé (B) | 8,66 |
| Sans aucun reflet (borne haute de B) | 8,65 |

Les écarts (1 à 3 %) sont dans le bruit : **aucune des deux n'alourdit l'image, aucune ne l'accélère de façon établie.**

### A. Coins des murs ombrés (fait, COINS-1)

L'occlusion ambiante qui manque encore. Chaque mur connaît déjà sa distance au sol, au plafond et à ses coins : le trait noir s'en sert (`agiFoot`, `ink-feet.ts`). Un dégradé doux tiré de la même valeur n'ajoute ni image, ni donnée, ni passe, et les pièces gagnent en profondeur. Réglé dans COINS-1 : les bords des portes et des ouvertures gardent leur trait seul, sans ombre (docs/status/2026-12-23-coins-1.md).

![Complexe, avant et après A et B](171-astuces-shader/complexe.jpg)

### B. Reflet calculé à la place de l'image d'environnement (priorité 2, à confirmer)

La seule piste qui **enlève** du calcul. Un dégradé entre les couleurs de ciel et de sol de la pièce, renforcé en vue rasante (Fresnel). Il suit la teinte de la lumière du niveau. Il coûte autant que pas de reflet du tout, et l'image d'environnement n'est plus à construire à la première salle (1,2 à 1,8 s en rendu logiciel, docs/engine/26).

Dans l'accueil de Complexe, peu de pixels sont en métal et le gain ne se voit pas. Il devrait grandir dans une salle pleine de métal : sur trois scènes de ce genre, ces reflets coûtaient 17 à 18 % (docs/engine/26, § 2.3). À mesurer dans la halle de l'Usine avant de décider. À perdre : les taches de lumière nettes sur le métal, remplacées par un dégradé.

docs/engine/26 (E1) avait écarté l'idée quand Normal n'avait pas de reflets. Depuis l'ADR 0149 il les a, donc la question se repose.

### C. Liseré Fresnel sur R-01 et les objets utiles (priorité 3)

Quasi gratuit et utile au jeu : détacher R-01 du fond dans le noir, ou signaler un objet utilisable. Pas sur tout le décor : les faces plates des meubles blanchissent d'un bloc (voir le banc), et le contour noir joue déjà ce rôle.

### D. Brume par pièce, réglable (priorité 4)

La formule donne presque la même image que le vrai brouillard volumétrique. À réserver à un choix d'auteur (cave, conduit, vapeur), coupé par défaut : une brume baisse le contraste des indices.

### E. Petites retouches

- **Rugosité déduite du dessin** : joints mats, carreaux brillants. Peu visible, car les lampes de pièce, calculées aux sommets, n'ont pas de reflet : seule la lampe de R-01 le montre.
- **Lueur sous la surface** : pour le slime seulement.

## 5. À éviter

- **Bloom, occlusion plein écran, brouillard volumétrique** : hors budget. Les halos en images ne coûtent rien, mais greg a fait retirer ceux des lampes (PR 375 et 478).
- **Normal map partout** : +26 %, et presque invisible sous les lampes calculées aux sommets.
- **Reflet plan** : redessine la salle. Envisageable pour un seul sol poli dans une petite pièce, jamais par défaut.
- **ACES** : gratuit, mais il délave les couleurs vives (rouge, cyan des témoins), qui servent d'indices. Garder le ton neutre.

## 6. Limites

- Tout est mesuré sans carte graphique. Sur le PC de greg, l'ordre devrait tenir, pas les chiffres.
- A et B ont été essayés dans une copie jetable du moteur, sur une seule salle de Complexe ; ni l'Usine ni une pièce noire n'ont été essayées.
- Le reflet par image du banc couvre toutes les faces ; dans le jeu il est limité à certains matériaux, d'où un gain bien plus petit que 64 %.
