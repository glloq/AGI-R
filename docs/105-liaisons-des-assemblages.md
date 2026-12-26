# Liaisons des assemblages : articuler un objet dans Meshs, le piloter par curseurs dans Animer

Date : 2026-12-18. Demande de greg (fil « Articuler les assemblages dans Meshs ») : partir du
**bras robotisé d'atelier** pour ajouter un système d'animation (rigging) dans un assemblage, le
plus simple possible. On doit pouvoir dire comment le mouvement d'une pièce dépend d'une autre,
l'axe de rotation entre les deux et les angles min/max, puis disposer d'un jeu de **curseurs dans
Animer** pour programmer les déplacements vite. Décision : ADR 0178. Lots AR-1 à AR-3.

## 1. Ce qui existait

- Meshs savait déjà faire des pièces mobiles (lot M10, docs/53 § 7.6) : un élément tourne ou
  glisse autour de son origine, sur un axe, de 0 à une « course ». Un élément rangé dans le groupe
  d'une autre pièce mobile bouge avec elle (chaîne publiée en nœuds `PIVOT_` imbriqués).
- Animer savait piloter une pièce d'un modèle importé par une piste « Pièce articulée » (part de
  la course de 0 à 1), une piste ajoutée à la main par pièce.
- Le bras d'atelier du kit (`robot-arm`) était un décor figé d'un seul bloc.

## 2. Une liaison = quatre réglages

Dans Meshs › Configuration › Pièces mobiles, chaque pièce montre :

| Réglage | Sens | Avant |
| --- | --- | --- |
| Accrochée à | La pièce qui la porte (elle suit ses mouvements) ou « Le corps (fixe) » | champ « Parent » de l'élément, groupes seulement |
| Mouvement, Axe | Tourne ou glisse, sur X, Y ou Z de l'élément | inchangé |
| Min, Max | Les deux bouts du mouvement, en ° (ou m) ; 0 = la pose modelée | une seule « Course » de 0 à N |
| Essayer | Curseur qui pose la pièce, avec sa valeur lue (« -30 ° ») | sans valeur affichée |

Règle unique, partout (Meshs, jeu, Animer) : **curseur à 0 = au min, à 1 = au max**. Au repos
(entrée éteinte, aucune piste), la pièce est à son min.

## 3. Publication sans nouveauté moteur

Le champ `min` est optionnel dans l'asset (`assetPartSchema`) : pas de montée de version. À la
publication, `bakeLimits` (src/content/mesh-asset-parts.ts) tourne une fois pour toutes le nœud de
la pièce de son `min` et donne au modèle la course `max − min` : le rig des salles (part × course
depuis le repos) ne change pas. Le manifeste garde `min` pour l'affichage (`modelMotions` donne à
Animer les deux bouts, l'unité et l'axe). Boîte et collisions du modèle sont mesurées dans cette
pose de repos. La source éditable embarquée reste celle de l'auteur.

## 4. Le bras robotisé articulé (point de départ)

Meshs › bibliothèque › Kit › « Assemblages animés » › **Bras robotisé articulé** ouvre un nouveau
mécanisme : les pièces du bras du kit (même constructeur, `robotArmPieces`), chacune sous un groupe
« Liaison · … » placé sur son articulation :

| Pièce | Accrochée à | Axe | Min | Max |
| --- | --- | --- | --- | --- |
| tourelle | corps (socle) | Y | -90° | 90° |
| epaule (bras) | tourelle | Z | -20° | 50° |
| coude (avant-bras) | epaule | Z | -60° | 40° |
| poignet | coude | Z | -45° | 45° |
| pince-gauche, pince-droite | poignet | Z (glisse) | 0 | ∓1,2 cm |

Commandées par « Valeur » : les pistes d'Animer les mènent. « Publier » en fait un modèle du
catalogue (Construire › Catalogue › Modèles).

## 5. Curseurs d'articulations dans Animer

Un modèle articulé choisi dans la vue : l'inspecteur d'Animer ajoute **Articulations (N)** sous
les propriétés, un curseur par pièce, de son min à son max, valeur lue en ° ou en m. Relâché, le
curseur pose une clé de cette pièce à la tête de lecture (sa piste « Pièce articulée » est créée
si besoin, partant du repos à 0 s) ; pendant le glisser, la vue montre déjà la pose (aperçu
reconstruit au plus une fois par image, rien n'est écrit). « ◆ Toute la pose » pose une clé de chaque articulation là où
sont les curseurs. Programmer un geste : tête de lecture à 0 s, régler, ◆ ; 1 s plus loin, régler,
◆ ; etc. Les pistes restent des pistes ordinaires (timeline, courbes, Orchestrer) : aucune logique
cachée.

## 6. Limites et suites

- Au plus 24 pièces mobiles par asset (limite des modèles importés ; 8 avant CLERK-3) : le bras en prend 6, CLERK 21.
- Le modèle importé R-01-bras (GLB, `ROBOT_ARM_MODEL`) garde ses crans en table d'angles ; il
  profite des curseurs (de 0 à 100) mais pas encore de min/max.
- Une rotation libre sur deux axes (rotule) = deux liaisons accrochées l'une à l'autre.

## 7. Liaisons visibles et manipulables (lot AR-4, retour de greg 2026-12-18 18 h 23)

« Il faut rendre la création beaucoup plus intuitive : des cercles qui montrent les rotations, les
axes, la manipulation directe dans la vue 3D, des traits pour les translations ; tous les curseurs
de l'assemblage dans l'inspecteur si aucune partie n'est sélectionnée. »

- **Vue (Assemblage et Configuration)** : chaque rotation montre son axe court, l'arc de son min à
  son max (orange ; blanc pour la pièce choisie), le reste du cercle en pâle et deux traits aux
  bouts ; chaque translation un trait du min au max. Un point blanc marque où est la pièce. Le
  rayon suit la taille de ce que la pièce porte. Le repère est celui de la pièce à 0 (sa porteuse
  posée) : l'arc reste fixe quand la pièce tourne.
- **Glisser** un cercle, un trait ou leur point (à 10 px près) tourne ou fait glisser la pièce :
  l'angle se lit sur le plan du cercle (sans saut au passage de ±180°), la translation sur l'axe.
  Pas de 1 % (Ctrl : libre), comme quand on glisse la pièce elle-même ; dans un clip, la pose est
  écrite dans la clé montrée (`posePart`).
- **Inspecteur, rien de choisi** : bloc « Articulations (N) » en tête, un curseur par pièce avec
  sa valeur (° ou m) ; le nom choisit la pièce et ouvre sa liaison.
- Un curseur sans pose part de la **pose modelée** (`modelledShare`, 0° lu) : ce que la vue montre.

## 8. Poignées alignées sur les pièces (lot AR-5, retour de greg 2026-12-18 20 h 06)

« Le point de départ doit être aligné avec la pièce : un trait du centre de rotation puis un rond
au lieu du point ; pour les translations, un curseur littéralement sur la pièce. »

- Rotation : l'angle 0 de l'arc pointe vers le centre de ce que la pièce porte (projeté sur le
  plan du cercle) et le rayon va jusqu'à lui (au plus deux fois le rayon par défaut) : la poignée
  est sur la pièce. Un trait relie le centre de rotation à la poignée, un rond blanc la marque.
- Translation : le rail passe par le centre de la pièce, du min au max, avec deux butées ; le rond
  blanc glisse dessus avec la pièce.
- Prise : 10 px du tracé, 16 px autour du rond.

## 9. Outils du mode Mouvement, accroches et pivot d'un clic (lot AR-6, retour de greg 2026-12-18 22 h 46)

« En créant depuis zéro, il manque : un moyen de bloquer le déplacement relatif à une autre pièce
et de suivre le déplacement de la pièce parente ; une façon plus simple d'indiquer le centre de
rotation (j'ai un souci avec le point d'origine de chaque objet) ; des outils d'animation dans la
barre de gauche. »

- **Accrocher à n'importe quel élément** (`attachTo`, `wrapInJoint`, mesh-asset-edit.ts) : seul un
  groupe pouvait porter des éléments, donc un mesh rendu mobile ne pouvait rien porter. Accrocher
  B à un mesh A met d'abord une **liaison** autour de A (groupe « Liaison · A » à l'origine et à
  la rotation de A ; l'échelle reste sur A pour ne pas étirer ce qui est accroché) ; la pièce
  mobile de A passe à la liaison, qui tourne autour du même pivot ; rien ne bouge à l'écran.
  « Accrochée à » de l'inspecteur propose maintenant toutes les pièces mobiles.
- **Un clic en Mouvement choisit la liaison** avec laquelle l'élément bouge (`jointOf` : sa
  pièce, ou celle qui le porte) ; Alt + clic choisit l'élément lui-même. Ainsi le pivot qu'on
  règle est toujours celui autour duquel la pièce tourne (le souci d'origine venait de là : on
  déplaçait l'origine du mesh, pas celle de la liaison).
- **Pivot d'un clic** : avec l'outil Pivot (G, ou « D'un clic » dans le volet), un clic sur
  l'asset pose le pivot de l'élément choisi au coin le plus proche (14 px), Alt : au point exact ;
  les flèches l'ajustent ensuite. Un clic à côté de l'asset désélectionne, comme avant.
- **Volet gauche, onglet Outils, mode Mouvement** : Rendre mobile (Tourne / Glisse), puis pour une
  pièce mobile Tourne/Glisse et Axe X/Y/Z ; « Accrochée à » (tous les éléments sauf ce qu'il
  porte et les boîtes de collision) ; Pivot (côté de la boîte + Placer, ou D'un clic) ; Tout au
  repos ; Origine. Les réglages fins (min/max, commande, crans, clips) restent dans l'inspecteur.
- Test : `tests/e2e/meshs-mouvement-outils.spec.ts` ; unitaires dans `tests/mesh-asset-liaisons.test.ts`.
- Pas fait : un pivot de translation « sur une distance » tracé à la souris (la course se règle
  toujours par Min/Max ou en glissant le rail dans la vue).
