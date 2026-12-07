# 53 — Lignes au sol : outil de tracé, bandes de couleur, évitement des meubles

Date : 2026-12-07. Statut : **lot L0 implémenté et testé** (unitaire, navigateur en rendu logiciel), non qualifié sur matériel ; L1 à L4 restent à faire. Décision : [ADR 0107](adr/0107-traces-et-lignes-au-sol.md).

Première famille du système de **tracés** : lignes au sol d'abord, puis câbles, tuyaux et chemins de câbles qui reprendront le même socle. Pour l'instant, les lignes sont du **décor**. Le format prévoit qu'elles puissent devenir des indices ou des mécaniques plus tard, selon leur coût et leur rendu mesurés.

Les chiffres de cette étude sont des **estimations**, sauf ceux marqués « mesuré », relevés au lot L0 (§ 8).

## 1. Ce qu'on veut

- Tracer dans la vue 3D de « Construire » une bande de couleur au sol, d'un point à un autre et en passant par d'autres. Elle peut traverser des portes et passer sur des trappes.
- Ne pas avoir à contourner les gros meubles à la main : l'outil les évite tout seul.
- Un outil intuitif, construit sur des gestes que le Studio connaît déjà : l'outil Murs du plan (un clic par angle, Entrée valide) et la barre contextuelle de docs/24.
- **Low resource**, côté jeu comme côté Studio, sur les vieux PC (docs/03).

## 2. Principe : les calculs chers se font dans le Studio, une seule fois

C'est la décision qui rend le système léger :

| Où | Ce qui se passe | Coût |
|---|---|---|
| **Studio**, au moment du tracé | Les clics de l'auteur sont des **ancres**. Entre deux ancres, un calcul d'itinéraire contourne les meubles et passe par les ouvertures. Le résultat, une liste de points, est **écrit dans le niveau**. | Quelques ms par tronçon, seulement sur clic ou relâchement |
| **Jeu**, au chargement | Il lit la liste de points et génère des rubans plats. Pas d'itinéraire, pas de collision, pas de texture. | 1 à 3 ms pour la scène de qualification (mesuré, Node) ; 3,5 ko gz chargés à la demande (mesuré) |
| **Jeu**, à chaque image | Rien. Les lignes sont dans **un seul maillage** pour tout le niveau. | 1 appel de dessin, rien à calculer |

Le jeu ne contient donc ni le calcul d'itinéraire ni l'outil. Un meuble poussé pendant la partie ne déplace pas la ligne : elle est peinte au sol, comme une vraie.

## 3. Données

Les lignes vont dans un nouveau tableau `routes` à la racine du document de salle (schéma **v48**, migration v47 → v48 qui ajoute `routes: []`). Ce tableau accueillera plus tard les câbles et les tuyaux (`profile`). Les lignes ne sont **pas** des entités : elles n'entament pas la limite de 150 objets (`ROOM_LIMITS`), ni celle de la structure du plan (`MAX_STRUCTURE`).

```jsonc
"routes": [{
  "id": "ligne-quai",               // identifiant stable
  "profile": "floor-line",          // seul profil en v48
  "color": "yellow",                // palette fermée, § 5.2
  "width": 0.08,                    // 0,03 à 0,2 m
  "style": "dashed",                // solid | dashed | double | hazard
  "arrows": "forward",              // none | forward | both
  "points": [[0.5, 2], [0.5, 6.25], [4, 6.25]],  // chemin final [x, z] : ce que lit le jeu
  "anchors": [[0.5, 2], [4, 6.25]], // clics de l'auteur : Studio seulement
  "avoid": true                     // évitement des meubles : Studio seulement
}]
```

- **Limites** : 32 lignes par niveau, 64 points et 16 ancres par ligne. Un tronçon mesure au moins 2 cm.
- **Hauteur** (décidé le 2026-12-07 : les lignes s'adaptent au relief) : `points` ne donne que x et z. La ligne est posée sur ce que le robot peut parcourir, avec les règles de `runtime/terrain.ts` :
  - le sol (y = 0) ;
  - les rampes, dont elle suit la pente ;
  - les escaliers : une bande sur chaque marche et sur chaque contremarche ;
  - les objets solides et immobiles à moins d'un pas (7 cm) de la surface où elle arrive : marche, palier.
  
  On monte une rampe par son pied, jamais par le côté. Un meuble haut, un objet qui bouge (plaque, bloc poussé) ou une rampe prise de côté ne sont pas escaladés : la ligne reste au sol, dessous. Un changement de hauteur devient une bande verticale sur la contremarche.
- **Export pour le jeu** : `gameLevel` retire `anchors` et `avoid`, comme il retire déjà les scénarios de test. Le jeu ne lit que `points`.
- **Validation** (`level-checks`, messages en français) :
  - une ligne ne traverse un mur du plan **que par une ouverture** ;
  - pas de point hors de tout sol ;
  - avertissement, sans blocage : « la ligne passe sous [meuble] » quand un obstacle la recouvre (§ 6.4).

## 4. Rendu : des rubans, pas des textures

Les marquages actuels (`rendering/surfaces/decal.ts`) sont des plans texturés : une texture et un appel de dessin chacun, jamais fusionnés. Pour une ligne de 20 m, ce serait une grande texture, et elle serait floue de près. Les lignes sont donc de la **géométrie en couleurs par sommet**.

### 4.1 Géométrie

**Relief.** Chaque tronçon est coupé là où le support change : bord d'une rampe, d'un palier, d'une marche, chaque nez de marche. Chaque morceau est un plan : horizontal, ou la pente d'une rampe, évaluée à chaque sommet, ce qui fait qu'une ligne en travers d'une rampe reste à plat dessus. Deux morceaux à des hauteurs différentes sont reliés par une bande verticale, décalée de 2 mm vers le bas de la marche. La hauteur portée d'un morceau à l'autre suit `groundAt` : une ligne peut partir sur une rampe.

Mesuré : un escalier de 30 cm (5 marches) coûte 20 triangles, une rampe 2.

**Limite connue** : une ligne qui croise en biais le bord d'une marche voit sa bande verticale posée à la coupe de l'axe de la ligne. Sur un bord oblique, chaque côté de la bande déborde ou manque d'au plus largeur × tan(angle) / 2. Sans effet pour un tracé à angles droits, qui croise les bords d'équerre.

Un générateur pur, `rendering/floor-line-mesh.ts`, sans Three.js donc testable en Node. Il renvoie des positions, des couleurs et des indices.

- **Ruban** : la ligne est décalée de ± largeur/2. Les angles droits se raccordent par un onglet exact. Au-delà d'une limite d'onglet, un angle se coupe en biseau (1 triangle de plus).
- **Tirets** : 30 cm de trait, 20 cm de vide, réglés sur la longueur totale, si bien que le motif continue à travers les angles.
- **Double** : deux rubans de largeur/3 séparés d'un tiers.
- **Hachuré** : bandes alternées jaune et noir à 45°. Ce sont des parallélogrammes de 2 triangles, sans texture.
- **Flèches** : une pointe triangulaire plus large que la ligne, insérée dans la ligne qui s'interrompt sous elle. Les deux ne se superposent jamais, donc pas de scintillement. Une flèche tous les 2 m, et une à chaque bout si on la demande.

| Cas | Triangles estimés |
|---|---|
| Segment droit plein | 2 |
| Angle | 2 à 3 |
| 30 m en tirets | environ 120 |
| 30 m hachurés (bandes de 20 cm) | environ 300 |
| Niveau chargé (12 lignes, styles mêlés) | 1 000 à 2 000 |
| Scène de qualification : 7 lignes, rampe, palier, escalier (mesuré) | **179** |

Le **plafond proposé est de 4 000 triangles de lignes par niveau, le même pour tous les profils**. Il n'y a pas de version allégée : c'est bon marché, et une ligne pourra devenir un indice.

### 4.2 Matériau et appels de dessin

- **Un seul maillage pour toutes les lignes du niveau**, avec un seul matériau standard : couleurs par sommet, `roughness` 0,8, opaque.
- **Contre le scintillement avec le sol** : la ligne est relevée de 2 mm et le matériau a un décalage de profondeur (`polygonOffset`), comme les marquages. Ce décalage interdit de fusionner les lignes dans les lots statiques, dont il toucherait tout le décor. D'où ce lot à part : **+1 appel par niveau**, quel que soit le nombre de lignes. Mesuré au navigateur sur la scène de qualification : sans le module des lignes, la même image compte exactement un appel de moins (`tests/e2e/floor-lines.spec.ts`).
- **Lumière** : le masque de pièce (`room-mask.ts`) agit par fragment, donc un maillage commun à plusieurs pièces est éclairé correctement, chaque morceau par les lampes de sa pièce.
- **Ombres** : les lignes reçoivent les ombres mais n'en projettent pas. Pas d'ombre de contact.
- **Mémoire** : environ 2 000 sommets indexés × 28 octets, soit environ 60 Ko.
- **En édition** : le même maillage, reconstruit seulement quand une ligne change, au plus une fois par image rendue (20 i/s). Les poignées sont un objet à part, présent seulement en édition (§ 5.3).

### 4.3 Supports mobiles : trappes et couvercles

Une ligne peut passer sur une trappe de sol (préfabriqué `floor-hatch`) ou sur tout objet posé au sol qui bascule (`swing`) ou coulisse (`slider`).

- À la génération, la ligne est **découpée sur l'empreinte du support**, un rectangle éventuellement tourné. C'est un découpage 2D sur le processeur.
- Le morceau intérieur est rattaché à l'objet du support et bouge avec lui : il est peint sur le couvercle.
- Le morceau extérieur reste dans le lot du niveau. Quand la trappe est ouverte, la ligne s'interrompt net au bord du trou.
- Coût : **+1 appel par support traversé**, avec le même matériau. Plafond : 4 supports par niveau.
- Les objets **poussables ou portables** ne sont pas des supports : la ligne passe dessous, comme sous une caisse posée sur un marquage.

## 5. L'outil dans « Construire »

### 5.1 Entrée dans l'outil

- **Où** (lot L1) : un bouton **« Ligne au sol »** dans la colonne d'outils de la vue 3D, sous Sélection, Déplacer, Tourner et Échelle. Raccourci : `T` (`L` est déjà pris par le verrou). Une ligne n'est pas un objet : elle n'a pas sa place dans le catalogue.
- Le curseur devient une pastille de la couleur et de la largeur choisies, plaquée au sol. Le point au sol est trouvé par `hitHorizontal`, puis affiné quatre fois avec la hauteur du terrain : rampes, marches d'escalier et marches basses. Il s'aimante au pas de la grille de l'éditeur.

### 5.2 Barre contextuelle

Une barre posée en haut de la vue, visible quand l'outil est actif ou qu'une ligne est choisie. Elle garde les derniers réglages pour la ligne suivante. Sur une ligne choisie, chaque changement est un pas d'annulation. Elle affiche aussi la longueur et le nombre de points, un bouton « Supprimer la ligne », et une ligne d'aide abrégée dont le texte complet est en info-bulle.

- **Couleur** : six pastilles dans une palette fermée, choisie pour le contraste sur les sols du kit.
  - jaune : circulation ;
  - blanc : délimitation ;
  - rouge : interdit ;
  - vert : sortie ;
  - bleu : robot ;
  - orange : danger.
  - Le hachuré est toujours jaune et noir.
  - Une palette fermée permettra plus tard un test de lisibilité automatique contre la matière du sol.
- **Largeur** : fine (5 cm), normale (8 cm), large (12 cm). L'inspecteur permet une valeur libre.
- **Style** : pleine, tirets, double, hachurée.
- **Flèches** : aucune, dans le sens du tracé, dans les deux sens.
- **Éviter les meubles** : case cochée par défaut (lot L2, absente en L1).
- **Modèles** en un clic, qui règlent tout ce qui précède : « Circulation », « Danger », « Sortie », « Parcours robot ».

### 5.3 Gestes

| Geste | Effet |
|---|---|
| Clic au sol | Pose une **ancre**. En L1, le tronçon depuis l'ancre précédente est **en L** : un seul coude, parallèle aux axes, le long du plus grand côté d'abord. En L2, il sera contourné (§ 6). |
| Déplacer le pointeur | Aperçu du tronçon suivant (en L2 : déjà contourné). |
| `Maj` maintenu | Tronçon **droit**, d'angle libre, sans coude ni évitement. |
| `Retour arrière` | Retire la dernière ancre. |
| `Entrée` ou double-clic | Termine la ligne. Une seule action d'annulation. |
| `Échap` | Abandonne la ligne en cours ; un second `Échap` quitte l'outil. |
| Clic sur une ancre de départ ou de fin d'une autre ligne | Aimant : les deux lignes se rejoignent (après L1). |
| Près d'une ouverture du plan | Aimant au milieu du passage (après L1). |

Le caractère droit ou en L de chaque tronçon n'est pas stocké : il se déduit des points enregistrés (un coude entre deux ancres = tronçon en L). Le format v48 ne change donc pas.

**Après coup**, l'outil Sélection suffit (ou `Maj+clic` dans l'outil Vue) :
- Cliquer sur une ligne la sélectionne. Le test se fait sur le plan du sol : distance du point à la ligne inférieure à la demi-largeur plus 3 cm, sans lecture de pixels. Un objet visible entre la caméra et la ligne garde la priorité (test de rayon contre ses boîtes).
- Les poignées ne sont **que sur les ancres**, pas sur chaque coude calculé. Il y en a moins, et chacune a un sens pour l'auteur.
- Glisser une ancre recalcule les deux tronçons voisins. `Alt+clic` sur un tronçon y insère une ancre. `Suppr` retire l'ancre active (la dernière glissée ou insérée) tant que la ligne garde deux ancres, sinon supprime la ligne ; le bouton de la barre supprime toujours la ligne entière.
- Les poignées sont des carrés tracés avec les guides de l'éditeur (le même appel de dessin que les autres guides), présents seulement en édition.
- La barre (§ 5.2) tient lieu d'inspecteur en L1. L'inspecteur contextuel (docs/34), avec le nombre de triangles et un bouton « Recalculer le contournement », viendra avec L2.

**Le plan 2D** affiche les lignes en lecture seule en v48, avec un simple trait dans le canvas. L'éditer depuis le plan sera une suite peu coûteuse : ce sont les mêmes ancres.

## 6. Évitement automatique des meubles

### 6.1 Ce qui est un obstacle

Le calcul part des entités et du plan, sans GPU.

- **Obstacle** : une entité **solide et immobile** (ni poussée, ni portée, ni animée) qui **touche le sol** (bas à moins de 5 cm du dessus du sol) et qui dépasse 5 cm de haut, avec une empreinte d'au moins 0,15 m².
  - Les petits objets ne sont donc pas contournés : la ligne passe sous une chaise, et le tracé n'en devient pas illisible.
  - Une case de l'inspecteur de l'objet pourra forcer le choix dans un sens ou dans l'autre.
- **Murs** : les segments du plan (`planSegments`), les murs intérieurs et les piliers, sauf aux **ouvertures**. L'itinéraire traverse donc les portes tout seul : un clic dans la pièce A, un clic dans la pièce B, et la ligne passe par la porte.
- **Écart** : chaque obstacle est élargi de la demi-largeur de la ligne plus 5 cm. Un objet tourné compte pour sa boîte englobante alignée, un peu plus grande mais toujours sûre.

### 6.2 Calcul de l'itinéraire

- Une **grille de 10 cm** limitée au rectangle des deux ancres, plus 2 m de marge. S'il n'y a pas de chemin dedans, la zone est élargie une fois, à tout le niveau.
- **Recherche A\*** avec 4 directions. L'état est la case et la direction d'arrivée ; le coût est la longueur plus une **pénalité de 0,5 m par virage**. On obtient ainsi des lignes à angles droits, avec peu de coudes, comme un vrai marquage d'atelier.
- À longueur égale, l'itinéraire préfère rester à distance des obstacles : un léger coût sur les cases voisines d'un obstacle évite de raser les meubles.
- **Simplification** : les cases alignées sont fusionnées, puis les coins sont arrondis à la grille de 5 cm. Un tronçon typique donne 2 à 6 points.
- **Coût estimé** : une pièce de 10 × 10 m donne environ 10 000 cases et 40 000 états, soit 2 à 5 ms en JavaScript. Le calcul se fait au clic, au relâchement d'une poignée, et pour l'aperçu au plus une fois par image rendue. Si l'aperçu dépasse 8 ms, il montre un trait droit en pointillés jusqu'au clic.
- **Pas de chemin** : le tronçon reste droit, en rouge dans l'aperçu, avec le message « Aucun passage de [largeur] entre ces deux points : déplacez une ancre ou tenez Maj pour un trait droit. »

### 6.3 Une ancre dans un meuble

Le clic est refusé et la pastille devient rouge. Un clic près du bord est déplacé jusqu'au bord dégagé le plus proche, s'il est à moins de 20 cm.

### 6.4 Quand on déplace un meuble ensuite

- Dans le Studio, une modification d'entité (déplacer, tourner, agrandir, ajouter) relance le calcul des tronçons **évités** dont la zone croise l'ancien ou le nouveau volume de l'objet, et seulement ceux-là. Cela se fait dans la **même action d'annulation** que la modification.
- Si plus aucun chemin n'existe, la ligne garde son tracé et `level-checks` avertit : « La ligne “ligne-quai” passe sous “Établi” ».
- Les tronçons tracés avec `Maj` (droits) ne sont jamais recalculés.

## 7. Découpage du code

| Module | Côté | Rôle |
|---|---|---|
| `content/room.ts`, `room-migrations.ts` | partagé | Schéma `routes` v48, migration v47 → v48 |
| `rendering/floor-line-mesh.ts` | jeu (chargé à la demande) | Générateur pur, sans Three.js : rubans, tirets, hachures, flèches, relief ; plus tard la découpe sur les supports mobiles |
| `rendering/floor-lines.ts` | jeu (chargé à la demande) | Maillage Three.js, matériau, morceaux rattachés aux supports |
| `rendering/floor-lines-loader.ts` | jeu (premier téléchargement) | Chargement à la demande : `player.ts` (avant la visite, via `session.ts`) ; une session le charge si sa salle a des lignes |
| `content/floor-line-route.ts` | Studio | Pur : tronçons en L ou droits entre ancres, ancres retrouvées depuis les points, test de clic sur une ligne, insertion, retrait et déplacement d'ancres ; en L2 : obstacles, grille, A\*, simplification |
| `apps/floor-line-tool.ts` | Studio | Outil 3D, barre contextuelle, poignées, annulation par le commit de l'éditeur ; plus tard les aimants |
| `content/game-export.ts` | Studio | Retire `anchors` et `avoid` |

**Paquet du jeu** (mesuré au lot L0) :
- `rendering/floor-lines.ts` et le générateur : **3,5 ko gz**, importés seulement si le niveau a des lignes. La campagne actuelle n'en a pas, donc 0 ko pour elle.
- Premier téléchargement du jeu : **393,2 → 394,0 ko gz**, toujours 29 fichiers. Le schéma `routes` coûte 0,4 ko, le branchement dans la vue et la session 0,4 ko. Le plafond de 394 ko tient, mais il ne reste plus de marge.
- Deux essais ont été écartés parce qu'ils ajoutaient un fichier au premier téléchargement :
  - le chargeur importé par `player.ts` et `studio-decor.ts` (+0,3 ko) : il est maintenant réexporté par `session.ts` ;
  - `runtime/terrain.ts` importé par le générateur (+0,2 ko) : ses règles sont maintenant passées par la vue (`GroundRules`).

**Studio** (mesuré au lot L1) : l'outil et ses tronçons pèsent environ 5,7 ko gz (4,5 + 1,2, compressés séparément). Ils vont dans le module d'édition du Lab, chargé à la demande.

Le premier téléchargement du jeu reste à **394,0 ko gz** (+16 octets dans `session`). Trois essais ont été écartés parce qu'ils faisaient passer le jeu à 394,1 ou 394,3 ko :
- `import * as terrain` dans l'outil : un objet espace de noms ajouté au bloc partagé ;
- une icône ajoutée à `icons.ts`, qui est dans le jeu : le SVG est maintenant dans l'outil ;
- les constantes de `room.ts` (`ROUTE_COLORS`, `routeSchema`…) importées par l'outil : chaque export de plus coûte des octets au bloc `room` du jeu. L'outil n'en importe que les types, et une copie de `ROUTE_LIMITS` est vérifiée par un test.

## 8. Lots, tests et qualification

| Lot | Contenu | Tests |
|---|---|---|
| **L0** ✅ | Schéma v48 et migration, générateur avec relief (rampes, escaliers, marches), rendu en jeu et en édition, export, scène de qualification | Unitaires du générateur (triangles par style, onglets, continuité des tirets, déterminisme), schéma et migration, export sans ancres ; navigateur : une salle JSON avec des lignes, 1 appel de dessin compté |
| **L1** ✅ | Outil 3D : ancres, tronçons en L ou droits, barre, poignées, annulation, sélection | Unitaires des tronçons et ancres ; navigateur : choisir la couleur, tracer 3 ancres puis Entrée, glisser une ancre, recolorer, annuler deux fois, `Suppr` sur l'ancre, supprimer la ligne, `Échap` |
| **L2** | Évitement : obstacles, A\*, aperçu, recalcul quand un meuble bouge, avertissement | Unitaires : contourne une boîte, passe par une porte, aucun chemin, nombre de virages minimal, temps sur 20 × 20 m sous 10 ms en Node ; navigateur : déplacer un meuble recalcule la ligne |
| **L3** | Supports mobiles (trappes) | Unitaires du découpage ; navigateur : la trappe s'ouvre et le morceau bascule avec elle |
| **L4** | Affichage dans le plan 2D, ligne « tracés » dans le Resource Monitor | Unitaires et navigateur |

**Scène de qualification** (Lab, « Lignes au sol ») : deux pièces reliées par une porte, une trappe de sol, un établi, une armoire et une chaise. Elle contient les quatre styles, des flèches et une ligne contournée.

On y mesure, en Éco et en Normal : les appels de dessin (+1 attendu, +1 par trappe), les triangles, le temps de génération au chargement, le temps du calcul d'itinéraire, et la tenue des 20 i/s en édition pendant le glissement d'une ancre.

## 9. Ce qui est exclu de la v48

- Lignes qui grimpent un meuble haut ou une plateforme de plus d'un pas sans rampe ni escalier : elles restent au sol, dessous.
- Courbes libres (arcs) : les lignes au sol réelles sont droites, et les tubes viendront avec les câbles.
- Édition depuis le plan 2D.
- Lignes qui changent de couleur avec un signal, et robot qui suit une ligne. Le format le permet : la logique lira `points`, jamais des pixels.
- Hachures ou motifs en texture.
