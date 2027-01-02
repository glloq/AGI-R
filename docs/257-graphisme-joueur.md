# 257 — Améliorer l'image du jeu sans coût

Demande de greg (2027-01-01) : chercher des améliorations graphiques côté joueur, en restant léger. Suite de [171](171-astuces-shader-a-faible-cout.md), qui a mesuré les effets de shader et écarté bloom, normal maps et passes plein écran.

## Ce qui se voyait

Dans Usine, Complexe et N2, à la hauteur de R-01 : sols flous au loin, tables et chaises qui semblent flotter, R-01 plat alors que les objets du kit ont un relief, grandes surfaces uniformes, lignes en escalier.

## Mesures

Rendu logiciel (SwiftShader), 1280 × 720, Normal, résolution fixe, pages alternées, médiane de 6 à 8 passages. Le bruit entre deux pages identiques est de 1,4 %. **NON QUALIFIÉ** : aucune carte graphique réelle, aucun essai sur le PC de greg.

| Piste | Coût par image | Verdict |
|---|---|---|
| Ombre plus dense sous les meubles à pieds | nul par construction (même dessin, une valeur par sommet) | **fait**, GRAPHISME-1 |
| Sols nets au loin (filtrage anisotrope × 4 sur les sols) | + 5 à 17 % selon la part de sol à l'image (× 2 : + 5 à 12 %) | **fait**, GRAPHISME-2, choix de greg |
| Sols nets par décalage des mipmaps (− 0,6) | + 12 %, et le sol scintille plus en roulant | écarté |
| Relief précalculé de R-01 dans ses couleurs | nul par construction (+ 2,5 ko au modèle) | **fait**, GRAPHISME-3, choix de greg |
| Textures de 512 pixels | mémoire × 4, change la moquette validée | écarté |
| Anticrénelage matériel (MSAA) | + 18 % | écarté : pointillés clairs aux jonctions des murs |
| Reflet rasant sur les sols brillants | non mesuré | écarté : blanchit les carreaux noirs |
| Variations lentes de ton sur les murs et sols | nul par image | écarté : taches à peine visibles |

## GRAPHISME-1

- `legsShade` (`src/rendering/contact-shadows.ts`) : l'ombre sous la boîte d'un meuble à pieds passait à 20 % pour tous. Elle va de 45 % sous une table basse à 25 % environ sous un meuble de 3 m, toujours sous celle des pieds. Ni sommet, ni pixel, ni appel de dessin de plus.

## GRAPHISME-2 : sols nets au loin

- Les sols à motif (carrelage, damier, parquet, moquettes, tôles, caillebotis, marbre) sont filtrés en anisotrope × 4 en Normal et Qualité, pas en Éco (`src/rendering/surfaces/library.ts`, avec le relief et le grain). Le béton et la résine n'ont rien à y gagner.
- greg, 2027-01-02 : d'abord aucune différence vue depuis la salle de départ, en béton ; avec l'image du couloir, « c'est mieux ». Usine tient 29,9 images/s sur son PC avec l'effet : la cadence est plafonnée, le coût réel y reste inconnu.

## Les effets choisis par greg (2027-01-02)

Chacun a son commit, pour l'annuler seul. Coupés en Éco, qui dessine et calcule comme avant.

| Effet | Où | Coût en Normal (logiciel) |
|---|---|---|
| **GRAPHISME-3** R-01 ombré entre ses pièces | `tools/robot-beta/shade.mjs` peint les couleurs du modèle ; l'original reste dans `tools/robot-beta/r01-beta.plain.glb` | nul par construction |
| **GRAPHISME-4** murs plus sombres en bas, salis au pied, coulures sous le plafond | `src/rendering/surfaces/wall-wear.ts` : quelques opérations sur les distances que les murs portent déjà (`agiFoot`), aucune texture lue | 0,8 à 1,9 % |
| **GRAPHISME-5** traces des chenilles sur environ 7 m (depuis GRAPHISME-18 : des barres fines à 45°, en miroir, au pas de celles des chenilles), poussière au départ et au freinage | `src/rendering/robot-dust.ts`, à la demande : deux dessins | 0,7 à 1,3 % |
| **GRAPHISME-6** grains de poussière dans la lampe, vue robot comprise (depuis GRAPHISME-19 : bruns et discrets, jamais blancs) | `src/rendering/lamp-beam.ts` : 420 points placés par le shader de sommet | 0,1 à 1,7 % |
| **GRAPHISME-7** voyants qui clignotent, écrans qui défilent | `src/rendering/living-machines.ts`, rangée `living` de `visuals.ts` : chargé si le niveau a une de ces machines, un seul dessin | 0,7 à 0,9 % |
| **GRAPHISME-8** étincelles quand R-01 cogne du métal ; marque du laser qui refroidit puis s'efface en 12 s | `robot-dust.ts` ; `laser-show.ts` (`Burns`), chargé avec le laser | nul hors du choc ou du tir |
| **GRAPHISME-9** souffle de poussière et image secouée de 1,6 cm au plus pendant 0,3 s, quand R-01 se déplie ou retombe lourdement | `robot-dust.ts` ; pas de secousse avec les animations réduites | nul hors du moment |
| **GRAPHISME-10** air des grilles : plantes et affiches bougent à moins de 3 m devant, rubans au choix | `src/content/breeze.ts` (qui bouge), `src/rendering/breeze.ts`, rangée `breeze` de `visuals.ts` : 12 objets au plus, sortis du décor fusionné | par image, dans le bruit ; une pièce où l'on voit bouger est redessinée 8 fois par seconde au lieu de rester au repos |
| **GRAPHISME-11** flaques d'eau et d'huile : film au bord irrégulier, faux reflet du plafond et de ses lampes | `src/rendering/puddles.ts` : un calcul sur les seuls pixels de la flaque, ni miroir ni texture ; sans reflet en Éco | un dessin par flaque |
| **GRAPHISME-12** éclat des objets utiles : le trait d'encre passe à l'or pendant 0,8 s quand R-01 arrive à portée de ce qu'il peut prendre ou actionner | `src/rendering/glint.ts` : la couleur d'un trait déjà dessiné ; rien sur ce qui ne fait que se pousser | nul |
| **GRAPHISME-13** filet de lumière sous une porte fermée quand la pièce derrière est au moins 1,6 fois plus claire | `src/rendering/door-light.ts`, rangée `doorlight` : un dessin pour tout le niveau ; la ligne montre le sol de la pièce d'en face tel qu'on le verrait porte ouverte (ses lampes, son ambiance), jamais plus clair (FILET-1) ; la lumière des pièces n'est pas touchée (porte ouverte : `door-spill.ts`, SEUIL-2) | un dessin de plus |
| **GRAPHISME-14** parasites sur l'image des IA quand le réseau est faible (par à-coups) ou absent (souvent), à l'écran et au téléphone | `src/rendering/console/static.ts` sur la petite toile de l'écran, `zia-ui.css` pour le téléphone et la notification | nul entre deux à-coups, puis 8 petites toiles par seconde au plus |
| **GRAPHISME-15** fondu aux couleurs du lieu entre deux niveaux | `src/apps/place-fade.ts` : 0,3 s avant le Neural Boot, 0,9 s après l'entrée dans le cube ; le niveau démarre au même moment qu'avant | nul pendant le jeu |
| **GRAPHISME-16** couleurs plus franches : un peu plus loin du gris, un peu plus de contraste | `src/rendering/vivid.ts` : quelques opérations à la fin des matières éclairées ; textes, visages, témoins et photos inchangés | 0,5 à 3,4 % ; moins de 1 % en Éco, où il reste actif pour garder les mêmes couleurs partout |
| **GRAPHISME-17** brume d'une pièce, au choix de l'auteur (« Brume » dans la lumière de la pièce), aucune par défaut | champ facultatif `mist` d'une pièce du plan, `src/rendering/mist.ts`, rangée `mist` de `visuals.ts` | 3,5 à 7,2 % si tout le niveau est brumeux ; rien dans un niveau sans brume, rien en Éco |
| **GRAPHISME-20** chenilles mouillées : après une flaque, des marques sombres sur 1,3 m, qui sèchent en 14 s (huile : 2 m, une minute) | `src/rendering/robot-dust.ts`, `floor-strokes.ts` | un dessin, seulement quand il y a des marques |
| **GRAPHISME-21** une caisse poussée érafle le sol ; les marques s'effacent | `src/rendering/scrapes.ts`, rangée `scrapes` | un dessin, seulement quand il y a des marques |
| **GRAPHISME-22** les papiers éparpillés s'envolent quand R-01 passe vite, et se reposent ailleurs | `src/rendering/papers.ts`, rangée `papers` | nul au repos |
| **GRAPHISME-23** gouttes du plafond et ronds dans les flaques d'eau, au choix de l'auteur (« Gouttes du plafond ») | champ facultatif `drips`, `src/rendering/puddles.ts` | dans le bruit ; la pièce est redessinée pendant la chute et les ronds (environ 2 s sur 5) |
| **GRAPHISME-24** les câbles suspendus balancent, plus fort quand R-01 les touche | `src/rendering/breeze.ts` | nul au repos |
| **GRAPHISME-25** la vue s'élargit de 7° au plus pendant le boost | `view.ts` (`RUSH`) | nul |
| **GRAPHISME-26** un bouton s'enfonce et sa lampe répond quand R-01 appuie ; un levier tremble en bout de course | `src/rendering/presses.ts`, des pièces déjà dessinées ; rien avant l'appui | nul |
| **GRAPHISME-27** ombre des ventilateurs et des grilles au sol ; celle des pales tourne, et les pales sont floues. Air coupé par l'auteur : rien ne tourne | `src/rendering/fan-shades.ts`, rangée `fanshades` | un dessin ; 12 images par seconde quand un ventilateur est à l'image à moins de 9 m |
| **GRAPHISME-28** les voyants des serveurs s'affolent 3,5 s quand une IA parle, et passent au rouge 6 s quand le réseau tombe | `src/rendering/living-machines.ts` | nul ; 8 images par seconde pendant ce temps au lieu de 2 |
| **GRAPHISME-29** vitres : deux traits de lumière peints et des traces de doigts | `src/rendering/panes.ts`, rangée `panes` | un dessin pour le décor, un par porte vitrée |
| **GRAPHISME-30** en vue robot, un coup fort fait onduler l'image une demi-seconde | `RobotDust.ripple` : la projection de la caméra, aucune passe de plus | nul |
| **GRAPHISME-31** un rond de poussière quand R-01 retombe d'un saut | `RobotDust`, la poussière de GRAPHISME-9 | nul |
| **GRAPHISME-32** lignes et flèches du sol écaillées devant les portes et là où une usure du sol les croise ; case « Usée » de l'outil Lignes | champ facultatif `fresh`, `src/rendering/line-chips.ts`, 12 passages au plus par niveau | dans le bruit : les seuls pixels des lignes |
| **GRAPHISME-33** laser qui pulse, lueur au départ du tir | `src/rendering/laser-show.ts` | nul hors d'un tir |
| **GRAPHISME-34** un objet porté balance selon son poids | `src/rendering/sway.ts`, le dessin seul : la position du jeu ne change pas | nul |
| **GRAPHISME-35** bandes de lumière sur les parois de la cabine pendant le trajet de l'ascenseur | `src/rendering/lift-lights.ts`, rangée `liftlights` | un dessin pendant le trajet, rien à l'arrêt |

**GRAPHISME-20 à 35 ensemble** (2027-01-02, même vue, pages alternées, 960 × 540) : + 0,5 à 2 % en Normal (Usine, salle de pause, quai, hall ; Complexe, accueil), dans le bruit. En Éco : ni poussière, ni gouttes, ni ombre qui tourne, ni voyants, ni balancement ; les autres y restent, un dessin au plus chacun. **NON QUALIFIÉ** : rendu logiciel.

**Total avec GRAPHISME-10 à 15**, même méthode : + 10,4 % (Usine, salle de pause, deux flaques, rubans et lampe à l'image), + 7,4 % (Complexe, accueil), + 1,4 % (Usine, hall) ; rien au-dessus du bruit en Éco. Les flaques comptent pour environ 4 % quand deux sont devant la caméra ; l'air et le filet sous les portes restent dans le bruit.

**Total avec les sols nets** : Usine salle de pause + 16 %, Usine couloir + 6 %, Complexe accueil + 10 %. Les sols nets en font presque tout ; les quatre autres ensemble restent proches du bruit (1,7 %). En Éco : aucun écart au-delà du bruit, les programmes sont les mêmes qu'avant. **NON QUALIFIÉ** : rendu logiciel, où le filtrage des textures coûte bien plus que sur une carte graphique.

### Règles à garder

- **Une vue au repos reste au repos.** Les traces s'effacent avec la distance roulée, pas avec le temps. Les grains dérivent avec les images dessinées pour une autre raison. Les machines demandent deux images par seconde, seulement quand l'une d'elles est à l'image à moins de 12 m, jamais avec les animations réduites.
- **Un voyant qui clignote ne dit rien du jeu.** Un objet qui a un mécanisme (lampe, terminal, écran d'une IA) n'est jamais touché : ses couleurs sont des indices.
- **Rien ne se prépare en plein jeu.** Un effet chargé à la demande passe par `loadEffects` (view.ts), que le préchauffage attend, et met ses maillages dans la scène dès sa création, cachés : poussière, grains, tirs, marque et trappe du laser (`World.shoots`). Gardé par `lampes-nombreuses.spec.ts` et `tir-laser.spec.ts`.
- Le métal est celui des sons (`entityFamily`) : l'étincelle va avec le bruit. Une marque de laser ne se pose que sur ce qui ne bouge pas.
- Les traces ne se posent que sur les sols de la pièce : ni tapis, ni caisse, ni plateforme, qui bougeraient sans elles.

- **La brume est dans une pièce, pas dans l'air de la caméra.** Chaque pixel compte la part de son trajet qui traverse les pièces brumeuses : vue par une porte depuis une pièce claire, elle commence à la porte. Elle prend la lumière de la pièce, et devient noire quand tout s'éteint. Quatre boîtes au plus par image, les plus proches devant l'œil : une boucle avec indices coûtait dix fois plus (+ 43 %) que les mêmes calculs déroulés. Un matériau en mélange additif doit porter `fog: false`.
- **La poussière n'est pas blanche** (greg, 2027-01-02) : brune, à peine visible, à juger dans le noir complet.

### Essais montrés, pas dans le jeu

| Essai | Coût en Normal (logiciel) | Avis |
|---|---|---|
| Liseré clair : le trait noir de R-01 et des objets utiles devient clair dans le noir | nul | refusé par greg (2027-01-02) |
| Reflets calculés au lieu de l'image d'ambiance | − 3 % | refusé par greg (2027-01-02) |
