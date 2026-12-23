# 55 — Câbles et tuyaux : tracés en 3D sur le socle des lignes au sol

Date : 2026-12-07. Statut : **lots T0 à T4 implémentés et testés** (unitaire, navigateur en rendu logiciel), non qualifiés sur matériel. Décision : [ADR 0131](adr/0131-cables-et-tuyaux.md) (accepté). Socle : [docs/54](54-lignes-au-sol.md) et [ADR 0129](adr/0129-traces-et-lignes-au-sol.md).

Deuxième famille du système de **tracés**, après les lignes au sol (lots L0 à L3 faits). Les câbles et les tuyaux sont du **décor** dans un premier temps. Le format prévoit qu'un câble puisse plus tard montrer une liaison de signal (§ 8).

Les chiffres marqués « mesuré » viennent du lot T0, sur la scène de qualification « Câbles et tuyaux » du Lab ; les autres sont des estimations.

## 1. Ce qu'on veut

- Poser dans la vue 3D de « Construire » des câbles et des tuyaux qui courent sur les murs, les plafonds, les sols et les objets, d'un point à un autre.
- **Câble** : souple, il passe par les points cliqués et pend un peu entre deux attaches.
- **Tuyau** : rigide, en segments droits à 90° par défaut, avec des coudes arrondis faits automatiquement.
- Le même outil que les lignes au sol, avec les mêmes gestes : un clic par point, Entrée termine, Échap abandonne, poignées sur les points, une seule annulation par geste.
- **Low resource** : rien à calculer à chaque image, un seul appel de dessin pour tous les tubes du niveau, code chargé seulement si le niveau en a.

## 2. Ce qu'on reprend des lignes au sol

| Déjà fait (L0–L3) | Repris tel quel | Nouveau pour les tubes |
|---|---|---|
| Tableau `routes`, champ `profile` | oui | profils `cable` et `pipe`, points en 3D |
| Module de rendu chargé à la demande | oui, même chargeur et même module | générateur de tubes, dans ce module (§ 9) |
| Un maillage, couleurs par sommet, un matériau | oui | matériau sans décalage de profondeur (§ 4.3) |
| Outil « Ligne au sol » (`T`), barre, poignées, commit de l'éditeur | oui | choix du profil dans la barre, clic sur toute surface avec sa normale |
| Export du jeu sans données d'édition | oui | rien à retirer : un tube n'a pas d'ancres séparées |
| Évitement A\* au sol | **non** | pas d'évitement en 3D (§ 6) |

## 3. Données

Deux nouveaux profils dans `routes`, en schéma **v56** (migration v55 → v56 identique : aucun champ obligatoire n'apparaît).

```jsonc
{
  "id": "cable-1",
  "profile": "cable",
  "color": "black",            // palette fermée des câbles (§ 3.1)
  "radius": 0.012,             // 5 mm à 3 cm
  "sag": 0.15,                 // 0 à 0,5 : creux entre deux attaches, en part de la portée
  "look": "bare",              // v57 (§ 3.2) : bare, conduit (sous gaine) ou busbar (canalisation)
  "points": [[x, y, z, face], ...] // 2 à 32 points : le centre, à un rayon de la surface,
                                   // et la face (1 à 6 : +x, −x, +y, −y, +z, −z), absente en l'air
}
{
  "id": "pipe-1",
  "profile": "pipe",
  "color": "green",            // palette fermée des tuyaux (§ 3.1)
  "radius": 0.04,              // 1,5 à 15 cm
  "clamps": true,              // colliers de fixation, environ 1 par mètre
  "points": [[x, y, z], ...]   // 2 à 32 points ; les coudes sont calculés entre eux
}
```

- Les points sont ceux que le jeu dessine. Pour un tube, il n'y a pas de tronçon calculé entre deux clics, donc pas d'`anchors` à garder pour l'édition.
- Limites : 32 points par tube, et le plafond actuel de 32 tracés par niveau, partagé par tous les profils.
- Un tube n'est pas une entité : il n'entame pas la limite de 150 objets par salle.

### 3.1 Couleurs

Comme pour les lignes, des **palettes fermées**. Elles garantissent un contraste lisible et un tube sans texture.

- **Câbles** : noir, gris, rouge, bleu, jaune, vert-jaune (terre).
- **Tuyaux**, d'après les couleurs d'identification des fluides : vert (eau), rouge (incendie), jaune (gaz), bleu (air), gris (vapeur ou divers), orange (huile ou acide), plus métal brut.

### 3.2 Rendu d'un câble : nu, sous gaine ou en canalisation (v57, lot T2)

Demandé par l'auteur : un câble électrique peut être dessiné sous trois formes, au choix (`look`).

| Rendu | Ce qu'on voit | Pose dans l'outil | `radius` | Coût d'une portée droite, plaquée / en l'air (hors bouts) |
|---|---|---|---|---|
| `bare` (défaut) | câble souple, 3 côtés, il pend entre deux points en l'air | par les points cliqués, « Mou » | rayon du câble | 4 / 6 triangles |
| `conduit` | gaine ronde rigide (type IRL), 6 côtés, coudes comme un tuyau, jamais de creux | à angle droit, `Maj` libre | rayon de la gaine, 16 à 50 mm de diamètre | 6 / 12 triangles |
| `busbar` | canalisation électrique préfabriquée : conduit plat, deux fois plus large qu'épais, faces planes, angles en onglet | à angle droit, `Maj` libre | demi-épaisseur : section de 6 × 3 à 12 × 6 cm | 6 / 8 triangles |

- **Pourquoi sur le câble, et pas un quatrième profil** : c'est le même objet électrique, avec la même palette de couleurs ; une gaine ou une canalisation peut devenir un câble nu d'un clic, sans changer d'identifiant. Le rayon reste la distance du centre à la surface : la pose de l'outil (§ 5) ne change pas.
- **Combiner** : une canalisation le long d'un mur ou au plafond, puis des câbles (nus ou sous gaine) qui en descendent vers les appareils. La scène du Lab en montre une, avec une gaine qui en descend.
- Le maillage reste unique pour tous les tubes : une gaine ou une canalisation n'ajoute **aucun appel de dessin**.
- **Mesuré** dans la scène du Lab : canalisation de 4,2 m plaquée, **10 triangles** ; gaine de 3 points plaquée avec un coude, **28 triangles**. La scène passe de 776 à **814 triangles**.
- La version de la salle passe à **v57** (migration identique). Un ancien jeu refuserait le champ `look` et ignorerait le tracé, sans refuser le niveau (voie B, § 7).

## 4. Rendu

### 4.1 Géométrie

Un tube est une suite d'**anneaux** reliés par des quadrilatères. Une portée droite n'a que 2 anneaux. Quatre règles le gardent léger (décidées avec l'auteur après l'étude, qui comptait environ 6 000 triangles pour la salle chargée) :

1. **Contre une surface, seule la moitié visible.** Une portée dont les deux points sont sur la même face (le 4e nombre du point) et qui la longe n'a que sa moitié tournée vers la pièce. Ses bords sont posés sur la surface : rien ne se voit dessous. Un câble y devient une arête de 2 faces, dont les normales le font paraître rond.
2. **Peu de côtés** : 3 pour un câble en l'air, 6 pour un tuyau. Les normales sont lissées autour du tube.
3. **Des anneaux seulement où le tube tourne.** Un câble qui pend a autant de segments qu'il en faut pour rester à 3 mm de sa parabole (au plus 6). Un coude de tuyau a 2 segments.
4. **Pas de bouchon** au bout qui entre dans sa surface : ce bout est prolongé d'un rayon et la touche.

| Élément (mesuré) | Triangles |
|---|---|
| Câble droit en l'air (3 côtés, 2 bouchons) | 8 |
| Câble plaqué : une portée et ses deux bouts | 6 |
| Câble de 2 m qui pend de 30 cm | 38 |
| Tuyau droit en l'air (6 côtés, 2 bouchons) | 20 |
| Tuyau en L en l'air | 56 |
| Tuyau en L plaqué au mur | 28 |
| Collier sur un tuyau plaqué | 4 |
| **Salle chargée : 15 câbles et 6 tuyaux** | **776** |

- **Câble** : il passe par les points cliqués, avec un angle vif à chaque point, comme un câble tenu par un clip. Une portée en l'air pend d'un creux parabolique, `sag` × sa portée horizontale ; une portée presque verticale pend droit. L'étude prévoyait une courbe de Catmull-Rom : elle aurait demandé des anneaux le long des murs pour un gain invisible.
- **Tuyau** : segments droits, et un coude en arc de rayon 1,5 × diamètre à chaque point intérieur. Si deux points sont trop proches pour le coude, le coude rétrécit. Le coude est plaqué si les deux portées le sont sur la même face.
- **Câble de terre** : vert, avec une bande jaune portée par les couleurs de ses sommets, sans triangle de plus.
- Pas de texture, pas d'UV.

### 4.2 Appels de dessin

- **Un maillage pour tous les tubes du niveau**, avec un seul matériau et les couleurs par sommet : **+1 appel de dessin par niveau** qui a des tubes, quel que soit leur nombre.
- Les tubes reçoivent les ombres et ne projettent pas d'ombre en v56. Les tuyaux épais pourront en projeter plus tard, après mesure.
- Pas d'ombre de contact (docs/03).

### 4.3 Pourquoi pas le maillage des lignes au sol

Le matériau des lignes au sol a un décalage de profondeur (`polygonOffset`) pour ne pas scintiller avec le sol. Sur un tube, ce décalage le ferait passer devant les bords des murs où il entre. Les tubes ont donc leur propre matériau, et leur propre appel de dessin.

### 4.4 Profils de qualité

- Le trajet, la couleur et le rayon ne changent jamais avec le profil.
- À 776 triangles pour la salle chargée (2,6 % du budget Éco de 30 000), le profil Éco ne réduit rien.

### 4.5 Coût mesuré (lot T0)

| Poste | Mesure |
|---|---|
| Appels de dessin | **+1** par niveau avec des tubes (navigateur, scène du Lab) |
| Triangles | **776** pour la salle chargée de 15 câbles et 6 tuyaux |
| Processeur, chargement | **0,8 ms** médiane pour la salle chargée (Node, 30 essais) |
| Processeur, image | rien |
| Module des tracés, à la demande | **+2,45 ko gz** pour les tubes (0,96 → 3,4 ko), chargé seulement si le niveau a des tracés |
| Schéma complet des tracés | 1,3 ko gz, à la demande, partagé avec le Studio |
| Premier téléchargement du jeu | **401,7 → 401,5 ko gz** (§ 7) |

## 5. L'outil dans « Construire »

C'est l'outil « Ligne au sol » (`T`), renommé **« Tracé »**, avec trois profils dans sa barre : **Ligne au sol**, **Câble**, **Tuyau**.

### 5.1 Poser un tube

1. On choisit le profil, la couleur et le rayon dans la barre.
2. Un clic sur une surface (sol, mur, plafond, objet) pose un point.
   - Le clic vise la boîte de l'objet (`pickHit`, sans lecture de pixels GPU), et la normale est celle de la face touchée.
   - Le point est décalé du rayon le long de la normale : le tube ne s'enfonce jamais dans la surface.
   - Aimant : grille de 5 cm dans le plan de la surface.
3. L'aperçu du tube suit le pointeur.
4. Entrée ou double-clic termine. Retour arrière retire le dernier point. Échap abandonne.

### 5.2 Tuyaux à 90°

- Par défaut, chaque segment de tuyau est **parallèle à un axe**, comme une vraie installation. Le nouveau point garde deux coordonnées du précédent : celles de l'axe le plus proche de la direction du pointeur.
- `Maj` maintenu : segment libre.
- Si le point visé n'est pas sur l'axe, l'outil ajoute un coude : un segment le long de la surface, puis un segment vers le point.

### 5.3 Câbles

- Le câble passe par les points cliqués, sans contrainte d'angle.
- Un curseur **« Mou »** règle le creux de tout le câble. À 0, il est tendu.

### 5.4 Modifier un tube

Ce sont les gestes des lignes au sol :
- un clic sur un tube le choisit (rayon contre capsules, analytique) ;
- chaque point a une poignée, qu'on fait glisser le long des surfaces ;
- Alt + clic sur une portée insère un point ;
- `Suppr` retire le point choisi, ou le tube entier s'il n'en reste que deux ;
- changer la couleur, le rayon, le mou ou les colliers : une seule annulation.

### 5.5 Ce que fait l'outil livré (lot T1)

- **Bouton « Tracé »** (`T`) dans les outils de la vue ; trois boutons de profil en tête de sa barre : Ligne au sol, Câble, Tuyau. Choisir un tube ou une ligne passe sur son profil.
- **Clic sur une surface** : le rayon vise les boîtes des objets montrés (pas les volumes invisibles ni les objets masqués ou découpés). La face vient de la normale de la boîte ; une face de biais (objet tourné) donne un point sans face, donc sans demi-tube. Aimant de 5 cm dans le plan de la surface, quel que soit le pas de la grille.
- **Tuyau à 90°** : un clic ajoute un chemin parallèle aux axes, de 1 à 3 segments. D'abord le long des axes communs aux deux surfaces, puis vers la surface d'arrivée, puis sur elle. Un coin garde la face du départ tant qu'il est sur sa surface. Retour arrière retire tout ce qu'un clic a ajouté. `Maj` : segment libre.
- **Câble** : il passe par les points cliqués ; « Mou » est un curseur de 0 à 0,5, lu au lâcher (une annulation).
- **Diamètre** : câbles 10, 16, 24, 40 mm ; tuyaux 4, 6, 8, 12, 16, 24 cm. Changer le diamètre d'un tube posé décale ses points posés le long de leur normale : il reste contre ses surfaces.
- **Poignées** : une croix 3D par point ; on la glisse, le point suit les surfaces sous le pointeur.
- **Choisir un tube** : outil Sélection, ou Vue avec `Maj`. Le test rayon contre segment est analytique ; une surface devant le tube l'emporte.
- **Diagnostics** : `data-route-profile`, `data-tube-draft`, `data-tube-selected`, `data-tube-path`, `data-tube-probe` → `data-tube-probe-screen`.
- **Limites** :
  - ~~un point d'un tuyau qu'on fait glisser peut rendre ses segments voisins obliques~~ : corrigé au lot T6, un tuyau, une gaine ou une canalisation est redressé à angle droit (§ 5.7) ;
  - un clic dans le vide (sans surface) ne pose rien : un point en l'air se règle après coup dans le JSON ;
  - le Studio grandit de **+4,4 ko gz** (morceau d'édition du Lab chargé à la demande, 83,5 → 87,9 ko gz) ; le jeu ne change pas (401,5 ko gz).

### 5.6 Fenêtre « Tracés » et « Relier deux objets » (lot T4)

Retour de l'auteur après T3 : l'outil n'était pas intuitif, et **rien n'était généré dans le Lab**. Deux causes :

- **Défaut** : dans une salle sans tracé au départ, le module de rendu des tracés n'était jamais chargé. Le tracé était enregistré mais pas dessiné, aperçu compris. Corrigé : `View.setRoutes` charge le module au premier tracé (test navigateur dans la démo Réveil).
- **Ergonomie** : une barre sur le haut de la vue, avec des raccourcis clavier seulement (Entrée, Retour arrière, Échap). Rien ne disait quoi faire ensuite.

**Fenêtre flottante, non modale** (`apps/floating-window.ts`, réutilisable) :
- on la déplace par sa barre de titre (souris, ou flèches du clavier sur le titre) ; elle reste dans la vue, et sa place est gardée dans le navigateur ;
- « − » la replie sur son titre, « × » quitte l'outil ;
- la vue garde ses clics autour d'elle ; les clics et les touches dans la fenêtre restent à la fenêtre.

Pour ce type d'outil d'édition, c'est jouable : une fenêtre non modale laisse cliquer dans la vue, qu'un dialogue modal bloquerait, et l'auteur la pousse hors de son chemin.

**Contenu, de haut en bas** (`apps/route-tool.ts`) :
1. **Quoi** : Marquage, Câble, Tuyau.
2. **Modèle** : les modèles de l'asset (`content/route-presets.ts`, données pures, une liste par asset). Un modèle règle tout d'un clic : couleur, taille, style, solide. Il règle aussi la **règle** qui pose le tracé entre deux objets.
3. **Méthode** : « Point par point » (l'outil des lots L1 et T1), ou « Relier deux objets ».
4. **Étapes** : la marche à suivre, l'étape en cours en évidence, les étapes faites barrées. Elles se mettent à jour à chaque clic.
5. **Boutons** de ce que font les touches : « Terminer », « Dernier point », « Annuler », actifs seulement quand ils servent. Un refus (point sur le précédent, tracé trop court) s'affiche en clair sous les boutons.
6. **Réglages** du tracé suivant, ou de celui qui est choisi : les barres des lots précédents, rangées dans la fenêtre.
7. **Dans la salle** : chaque tracé, avec sa couleur et son genre. Un clic le choisit ; la corbeille le supprime (une étape d'annulation).

**Relier deux objets** (`content/route-connect.ts`, pur) :
- deux clics : le premier objet (ou un mur), puis le second. L'objet sous le pointeur est encadré, le premier reste encadré ;
- le tracé part du flanc du premier qui fait face au second, sur l'axe où ils sont le plus éloignés, et arrive sur le flanc du second qui lui fait face. Entre les deux, il va à angle droit en « Z » : jusqu'à mi-chemin, en travers, puis la suite ;
- les règles des modèles :
  - **au sol** : à plat, sur le sol, en contournant les meubles entre les deux objets (même calcul que les marquages, largeur du tube) (câble au sol, câble de terre, tuyau-obstacle) ;
  - **le long des murs** : à la hauteur du modèle, l'objet rejoint son mur le plus proche, le tracé longe ce mur, tourne les coins, et rejoint l'autre objet par son mur. Un objet collé à son mur (pas la place derrière) est rejoint par son côté le long du mur. Deux objets sur deux murs qui se font face : par le mur qui les joint (deux coins), du côté le plus court ; sans mur entre eux, refusé (eau, gaine) ;
  - **à une hauteur** : contre les deux flancs, dans la hauteur de chaque objet, jamais sous le sol, en descendant à mi-chemin si l'autre est plus bas (eau 60 cm, gaz et gaine 1 m, incendie 1,2 m). Si quelque chose barre le « Z » à cette hauteur (une baie, une armoire ; pas un meuble plus bas, que le tuyau survole), le tracé en fait le tour : chaque côté de départ et d'arrivée est essayé, le routeur des marquages cherche le passage dans la tranche de hauteur du tuyau, et le plus court chemin libre l'emporte (un coude compte 50 cm). Aucun passage : refusé, avec le conseil du plafond ;
  - **par le dessus** : d'un dessus à l'autre, le câble pend (câble suspendu) ;
  - **par le plafond** : monte au plafond, le longe, redescend sur l'autre (canalisation, collecteur). Le plafond compte même quand l'éditeur le cache ;
  - un marquage part devant le flanc de l'un et arrive devant le flanc de l'autre. L'outil des lignes le fait contourner les meubles si le modèle le dit ;
- **en chaîne** : après une liaison réussie, le second objet devient le départ de la suivante (« Relié à « Bureau ». Cliquez l'objet suivant… »). Échap ou « Annuler » arrête la chaîne ; changer d'asset aussi ;
- le modèle dont les réglages sont ceux affichés est marqué (bouton enfoncé) ; une retouche à la main le démarque ;
- le résultat passe par le même chemin qu'un tracé dessiné : schéma, attaches (§ 8.1), boîtes des tuyaux solides (§ 8.3), une étape d'annulation. Il est choisi, prêt à être retouché.
- **Refus expliqués** : deux objets collés ; pas de plafond au-dessus ; le même objet cliqué deux fois ; le sol ou le plafond cliqué.

**Mesuré** : le jeu passe de 404,2 à **404,3 ko gz** (chargement du module des tracés au premier tracé). Le morceau d'édition du Lab passe de 89,4 à **95,1 ko gz**, chargé à la demande : fenêtre, modèles, règles.

**Limites** :
- la fenêtre couvre une partie de la vue : on la déplace ou on la replie ;
- « Relier » lit la boîte de chaque objet, pas sa forme : un objet tourné librement est relié par sa boîte englobante ;
- le contournement au sol ne vaut que pour « Relier » ; en point par point, l'auteur place lui-même ses coudes ;
- « le long des murs » ne longe pas plus de trois murs, et ne contourne pas ce qui est posé contre eux (il passe derrière s'il y a la place, sinon le long de leur côté) ;
- le contournement en hauteur suit une grille de 10 cm : un passage plus étroit que le tuyau et sa marge n'est pas pris.

### 5.7 Tubes rigides redressés (lot T6)

Un tuyau, une gaine ou une canalisation va à angle droit. Avant T6, il ne le restait qu'au tracé : un point glissé, ou un objet déplacé qui emportait ses points attachés, laissait des parties en biais.

`squareTube` (`content/tube-route.ts`, pur) les redresse :
- chaque partie en biais reçoit les coudes de `squareLeg`, la règle du tracé (le long de la face d'où elle part, puis la plus longue distance) ;
- un coude à moins de 2 cm du point d'avant ou d'après est retiré : la partie reste très légèrement en biais plutôt que refusée ;
- un point au milieu d'une partie droite est retiré quand il est en l'air, ou sur la même face que ses deux voisins, pour que les points ne s'accumulent pas au fil des glissés. Un point posé sur une autre face reste ;
- au-delà de 32 points, le tube reste tel quel.

Il sert à deux endroits :
- **glisser un point** (outil « Tracé ») : l'aperçu montre déjà le tube redressé, puis l'enregistrement le garde ;
- **objet déplacé, tourné ou redimensionné** (`followTubes`, § 8.1) : redressement, puis attaches retrouvées, puisque des points ont pu être ajoutés ou retirés.

Un câble nu n'est jamais redressé : il passe par ses points.

## 6. Ce que le système ne fait pas en v56

- **Collision** : les tubes sont du décor et le robot passe au travers. Un tube sur le trajet du robot donne un avertissement dans la vérification du niveau (lot T2, § 6.1). Depuis v61 (lot T3c, § 8.3), un tuyau peut être **solide**.
- **Suivre un objet déplacé** : un tube posé sur un objet ne le suit pas quand on le déplace. Les **ports** (§ 8) régleront ça.
- **Bouger en jeu** : un tube posé sur une trappe ou un tiroir ne bouge pas avec eux.
- **Évitement automatique en 3D** : il demanderait une grille en volume, chère pour un gain faible. Les tubes suivent les murs, où il y a peu d'obstacles, et l'auteur choisit le trajet point par point.
- **Chemins de câbles** (profil en U plat) : c'est un troisième profil, à faire après les mesures de T0.

### 6.1 Avertissement « tube sur le trajet du robot » (lot T2)

`content/tube-checks.ts`, pur. Une partie d'un tube barre le passage quand, en un point (tous les 10 cm) :

- son dessus dépasse le sol de plus de 2,5 cm (un câble fin au sol se franchit) et son dessous est plus bas que le robot (38 cm) ;
- il est au-dessus d'un sol du plan, et à plus de 30 cm (rayon du robot + 10 cm) de tout grand objet et de tout mur : un tuyau le long d'un mur n'est pas sur le passage.

Un avertissement par tube, avec un point du passage barré. La scène du Lab n'en donne aucun.

## 7. Paquet du jeu : la validation des tracés hors du premier téléchargement

Décidé avec l'auteur (voie B de l'étude, ADR 0131) :

- Le schéma de la salle (`room.ts`) n'accepte dans `routes` que des objets `{ id, profile }`, au plus 32.
- Le schéma complet des trois profils est dans `content/route-schema.ts`. Il est lu avant tout usage d'un tracé :
  - par le module de rendu chargé à la demande, qui ne dessine pas un tracé invalide et le signale dans la console ;
  - par le Studio : la vérification du niveau donne une erreur par tracé invalide, et l'outil « Ligne au sol » ne lit que les lignes valides.
- `routesOf` donne les tracés valides, valeurs par défaut appliquées ; `routeIssues` donne les erreurs : schéma, identifiants en double, points à moins de 2 cm.
- Le schéma JSON du Studio remet le schéma complet des tracés à sa place.
- **Mesuré** : le jeu passe de 401,7 à **401,5 ko gz**, au lieu des 401,3 estimés. Le schéma des lignes au sol était plus petit que prévu.
- Un niveau avec un tracé invalide s'ouvre quand même dans le jeu, sans ce tracé. Avant, il était refusé.

### 7.1 Plan 2D et Resource Monitor (lot T2)

- **Plan d'étage** : quand il s'ouvre sur le plan de la salle, il dessine ses tracés valides, en lecture seule. Les lignes au sol en bandes de leur couleur et largeur (en tirets si elles le sont) ; les tubes à leur largeur vue de dessus, dans leur couleur, pleins s'ils passent sous 1,2 m, en tirets au-dessus (la convention des plans). Diagnostic : `data-plan-routes` sur le canevas.
- **Resource Monitor** : le recensement de la scène compte le maillage des lignes au sol, celui des tubes et ceux des lignes sur un support mobile, dans une famille **« Tracés »**. Triangles et appels de dessin y apparaissent ; avant, ils n'étaient comptés nulle part.

## 8. Plus tard : ports et câbles de signal

- **Ports** : certains objets du kit (baie serveur, panneau de brassage, prise industrielle, vanne, réservoir, générateur, transformateur) déclarent des points d'attache. Un tube dont un bout est sur un port **suit l'objet** quand on le déplace dans le Studio, dans le même commit, comme le recalcul des lignes au sol.
- **Câble de signal** : un câble relié à une liaison existante (`links`) s'allume avec le signal.
  - Il sort du maillage commun : **+1 appel par câble**, au plus 8 par niveau.
  - Il devient un **indice** : aucun profil ne doit le masquer, il faut une représentation de secours et un test de lisibilité (AGENTS.md).

### 8.1 Tubes qui suivent leur objet (v58, lot T3a)

Fait autrement que prévu : **pas de ports déclarés par les objets du kit**, mais des attaches déduites de la géométrie, valables pour tout objet.

- Données : `attach: [{ "point": 2, "to": "cuve" }]` sur un câble ou un tuyau (v58, migration identique). Au plus une attache par point ; `routeIssues` refuse un point absent ou attaché deux fois.
- **L'outil n'a rien à demander** : à chaque enregistrement d'un tube (fin du tracé, point glissé, inséré ou retiré, changement de la barre), chaque point posé sur la face d'un objet mobile y est attaché (`attachFor`). Les murs, sols, plafonds et autres structures du plan ne bougent pas : pas d'attache.
- **Dans le même commit** que le déplacement de l'objet (`followTubes`, après le recalcul des lignes au sol) : un point attaché suit la position, l'angle et la taille de l'objet. Sur un objet agrandi, il garde sa part de la face et sa distance à elle ; tourné d'un quart de tour, il garde une face ; tourné librement, il la perd (plus de demi-tube). Une seule annulation défait les deux.
- Un objet supprimé libère ses points : ils restent où ils sont.
- **Limites** : seuls les points attachés bougent, les autres restent ; depuis le lot T6, un tuyau, une gaine ou une canalisation retrouve ses angles droits (§ 5.7), un câble nu passe toujours par ses points. Un objet tourné en échangeant ses dimensions au lieu de son angle n'est pas suivi correctement.
- **Mesuré** : jeu inchangé (401,6 ko gz) ; schéma des tracés 1,35 → 1,49 ko gz ; Studio 88,3 → 89,0 ko gz.

### 8.2 Câbles de signal (v59, lot T3b)

- Données : `"signal": "interrupteur"` sur un câble (v59, migration identique) : l'objet dont il montre l'état. Au plus **8** par salle (`routeIssues`) ; une source absente de la salle est une erreur de la vérification du niveau.
- **Rendu** : un câble de signal sort du maillage commun. Il a son maillage et son matériau : **+1 appel de dessin chacun**, 8 au plus. Éteint, il a sa couleur. Quand l'objet est actif, il brille en **vert** (`#5df08f`, la couleur « validé » du langage lumineux) à l'intensité d'un témoin allumé (`ACTIVE_GLOW`). Il clignote avec l'horloge commune quand l'état est temporaire, et reste fixe si le niveau ou le joueur coupe le clignotement : les mêmes règles qu'un témoin.
- **Indice** (AGENTS.md) :
  - aucun profil de qualité ne le touche : ni LOD, ni ombre, ni texture ; la lueur est émissive et ne dépend d'aucune lampe ;
  - la représentation de secours est l'objet lui-même : un câble de signal ne montre que l'état d'un objet qui a déjà son témoin. Si le module des tracés ne se charge pas, le câble manque, mais l'état reste lisible sur l'objet ;
  - **test de lisibilité** (navigateur, `tubes.spec.ts`) : un câble noir devant le robot, interrupteur éteint puis allumé. On compte les pixels verts de l'image avant et après, et le câble doit en ajouter plus de 150.
- **Dans l'outil** : la barre d'un câble choisi a une liste « Signal », avec les sources des liaisons de la salle d'abord, puis ses autres mécanismes. Le signal appartient au câble : le suivant part sans.
- **Resource Monitor** : chaque câble de signal est une ligne « Câble de signal « id » » de la famille « Tracés ».
- **Scène du Lab** : le câble rouge des baies, qui mène à l'interrupteur, s'allume avec lui. La scène a un appel de dessin de plus.
- **Mesuré** : lisibilité, **0 → 337 pixels verts** sur l'image quand l'interrupteur s'allume (rendu logiciel) ; jeu inchangé, **401,6 ko gz**. Le module des tracés passe de 1,16 à 1,44 ko gz, le schéma de 1,49 à 1,55 ko gz, le Studio de 89,0 à 89,2 ko gz.
- Piège évité : importer `light-language` dans le module des tracés le coupait du premier téléchargement en morceau partagé, et le jeu passait à 402,9 ko gz (35 fichiers). La vue donne l'intensité d'un témoin allumé, et le module ne l'importe pas.

### 8.3 Tuyaux solides (v61, lot T3c)

- **Données** : `"solid": true` sur un tuyau (v61, migration identique ; v60 est la physique du déplacement, docs/56). Ses boîtes de collision sont rangées avec lui, dans `bodies` : au plus **64**, alignées sur les axes de la salle, au millimètre.
- **Boîtes** (`content/tube-solid.ts`, pur) :
  - une partie droite le long d'un axe donne **une boîte**, un rayon autour de ses deux centres : elle couvre aussi le coude à chaque bout ;
  - une partie en biais est coupée en morceaux d'environ un diamètre, chacun dans sa boîte, pour rester près du tube. Les morceaux s'allongent si le tuyau dépasserait 64 boîtes.
- **Qui les calcule** : le Studio, à chaque changement de la salle (`withSolidBodies` dans le commit de l'éditeur), quelle que soit la cause : barre de l'outil, poignées, objet qui emporte le tuyau (§ 8.1), JSON collé. Des boîtes qui ne sont pas celles des points (niveau retouché à la main) sont une erreur de la vérification du niveau.
- **Le jeu** lit `bodies` dans le schéma de la salle (la seule partie d'un tracé qu'il vérifie, voie B) et les ajoute à ses corps, comme des murs immobiles (`routeBodies`) : le robot, la caméra, la lumière et les objets les heurtent. Ce ne sont pas des objets : ils ne comptent pas dans les 150, la logique ne les lit pas.
- **Un tuyau solide bas** (sous la hauteur d'une marche, 7 cm) se franchit comme une marche : c'est la règle des corps.
- **L'avertissement « tube sur le trajet »** (§ 6.1) ne vaut plus pour un tuyau solide : l'auteur a voulu l'obstacle.
- **Dans l'outil** : case « Solide » dans la barre d'un tuyau.
- **Scène du Lab** : un tuyau jaune de 12 cm posé au sol à l'ouest, solide.
- **Mesuré** : jeu 404,1 → **404,2 ko gz** (33 fichiers, le schéma de `bodies` et `routeBodies`) ; calcul des boîtes 0,8 ko gz dans le Studio, à la demande ; scène 828 triangles (+14), aucun appel de dessin en plus.
- **Limites** : les boîtes ne bougent pas en jeu (un tuyau sur une trappe reste où il est, § 6) ; un tuyau très en biais a des boîtes un peu plus grosses que lui (jusqu'à un rayon de plus dans les coins) ; les câbles et les canalisations restent du décor.

## 9. Découpage du code

| Module | Côté | Rôle |
|---|---|---|
| `content/room.ts`, `room-migrations.ts` | jeu | `routes` réduit à `{ id, profile }`, v56 |
| `content/route-schema.ts` | à la demande, partagé avec le Studio | schéma des trois profils, `routesOf`, `routeIssues` |
| `rendering/tube-mesh.ts` | jeu, à la demande | générateur pur, sans Three.js : demi-tubes plaqués, anneaux, creux, coudes, colliers, bouts |
| `rendering/floor-lines.ts` | jeu, à la demande | valide les tracés, puis dessine les lignes et les tubes (un maillage et un matériau pour les tubes) |
| `content/tubes-lab.ts` | Lab | scène de qualification « Câbles et tuyaux » |
| `content/tube-follow.ts` | Studio | attaches déduites, tubes qui suivent leur objet |
| `content/tube-checks.ts` | Studio | avertissement « tube sur le trajet du robot » |
| `content/tube-solid.ts` | Studio | boîtes de collision des tuyaux solides, à jour à chaque changement |
| `content/route-presets.ts` | Studio | modèles des trois assets et leur règle de pose (données pures) |
| `content/route-connect.ts` | Studio | « Relier deux objets » : le tracé entre deux boîtes selon la règle |
| `apps/floating-window.ts` | Studio | fenêtre flottante non modale, déplaçable, place gardée |
| `content/collision-bodies.ts` (`routeBodies`) | jeu | les boîtes rangées dans la salle, en corps immobiles |
| `content/tube-route.ts` | Studio | pur : clic sur une surface avec sa normale, décalage, contrainte d'axe, test de clic sur un tube |
| `apps/route-tool.ts`, `apps/tube-tool.ts`, `apps/floor-line-tool.ts` | Studio | outil « Tracé » : bascule de profil, outil des tubes (barre, croix en 3D), outil des lignes au sol |

## 10. Lots, tests et qualification

| Lot | Contenu | Tests |
|---|---|---|
| **T0** ✅ | Schéma v56 et migration, validation (§ 7), générateur de tubes, rendu à la demande, scène de qualification du Lab | Unitaires : triangles par cas, portée droite en 2 anneaux, coudes sans retournement, déterminisme, limites du schéma ; navigateur : la scène compte 1 appel de dessin pour les tubes, la salle tient sans leur module. **Mesuré** : 776 triangles, 0,8 ms, +2,45 ko gz à la demande, jeu −0,2 ko (§ 4.5) |
| **T1** ✅ | Outil « Tracé » : profils, clic sur surface et normale, tuyaux à 90°, mou, poignées, insertion, annulation | Unitaires de `tube-route` (8) ; navigateur : un câble du sol au mur, un tuyau à 90° du sol au mur, glisser un point, changer le diamètre, annuler deux fois, supprimer, choisir d'un clic. **Mesuré** : Studio +4,4 ko gz à la demande, jeu inchangé (§ 5.5) |
| **T2** ✅ | Rendu des câbles au choix : nu, sous gaine, en canalisation (v57, § 3.2) ; avertissement « tube sur le trajet du robot » (§ 6.1) ; tracés dans le plan 2D et famille « Tracés » du Resource Monitor (§ 7.1), qui font aussi la part de L4 pour les lignes au sol | Unitaires : profils de la canalisation (10 et 12 triangles, faces planes, onglet dans le plan du mur), gaine = tuyau, avertissement (4), recensement ; navigateur : poser une canalisation à angle droit, le plan montre les 24 tracés. **Mesuré** : scène 814 triangles (+38), pas d'appel de dessin en plus |
| **T3a** ✅ | Tubes attachés à un objet qui le suivent (v58, § 8.1) | Unitaires (5) : attaches déduites, refus des attaches fausses, déplacer, agrandir, tourner, supprimer ; navigateur : un câble posé sur la cuve la suit, une annulation défait les deux |
| **T3b** ✅ | Câbles de signal (v59, § 8.2) : un câble s'allume avec son objet ; plafond de 8, test de lisibilité | Unitaires (3) : plafond de 8, un maillage et un matériau chacun, allumage et diagnostic, source absente ; navigateur : lisibilité (pixels verts avant et après), la scène du Lab perd 2 appels sans le module |
| **T3c** ✅ | Tuyaux solides (v61, § 8.3) : une boîte par partie droite, rangées dans la salle, lues par le jeu | Unitaires (6) : boîtes d'un coude, d'une partie en biais, plafond de 64, mise à jour et boîtes périmées, schéma du jeu, le robot bute sur le tuyau solide et traverse le même en décor, plus d'avertissement ; navigateur : case « Solide », boîtes qui suivent le diamètre, retirées avec la case. **Mesuré** : jeu +0,1 ko gz, scène 828 triangles |
| **T4** ✅ | Fenêtre « Tracés » et « Relier deux objets » (§ 5.6) ; premier tracé d'une salle dessiné aussitôt | Unitaires (10) : règles au sol (avec contournement), en hauteur, par le dessus, par le plafond, le long des murs (même mur, un coin, deux coins, objet collé au mur), contournement en hauteur, refus, chaque modèle valide ; navigateur : premier tube dans la démo Réveil, relier la cuve au bureau (tuyau et marquage), liste et suppression, fenêtre déplacée et gardée, eau le long des murs en chaîne puis entre deux murs face à face. **Mesuré** : jeu +0,1 ko gz, Studio +5,7 ko gz à la demande |
| **T5** ✅ | Ressources (§ 11) : tubes et lignes sur le programme du décor ; tracés inchangés non reconstruits ; attaches retirées de l'export ; plans d'obstacles calculés une fois par liaison | Unitaire : l'export retire les attaches ; navigateur : la souris qui bouge sans changer le brouillon ne reconstruit rien, un brouillon qui change si. **Mesuré** : programmes compilés 21 → 19 (tubes) et 20 → 19 (lignes), soit autant qu'une salle sans tracé ; une image de souris dans l'éditeur 821 → 27 µs, 42 ko de moins envoyés au GPU |
| **T6** ✅ | Tubes rigides redressés à angle droit après un point glissé ou un objet déplacé (§ 5.7) | Unitaires : `squareTube` (déjà droit, coudes, coude trop proche, points inutiles) ; un tuyau suit son objet et reste droit, un câble nu non ; navigateur : un point de tuyau glissé en biais, le tuyau reste à angle droit |

## 11. Ressources consommées (lot T5, 2026-12-08)

Audit des câbles, tuyaux et marquages seulement ; les constats ailleurs dans le moteur sont rangés dans le backlog Low Resource ([docs/engine/low-resource/05 § 7](engine/low-resource/05-backlog-experimentation.md)). Mesures en conteneur, rendu logiciel : **non qualifié** sur matériel.

### 11.1 Joueur

| Poste | Mesure | Verdict |
|---|---|---|
| JavaScript au démarrage | 0,2 ko gz (chargeur) ; lignes 1,5 ko gz et tubes 6,0 ko gz chargés seulement si la campagne a des tracés | rien à gagner |
| Programmes de shader | avant : 21 (Câbles et tuyaux) et 20 (Lignes au sol) contre 19 sans tracé ; chaque matériau à part se compile pour chaque jeu de lumières préchauffé | **corrigé** : 19 partout |
| Construction à l'entrée de salle | 0,86 ms pour 24 tracés (schéma, maillage) | rien à gagner |
| Tick de simulation | boîtes des tuyaux solides : quelques µs par tick, dans le bruit (budget 50 ms) | rien à gagner |
| Appels de dessin | 1 pour les lignes, 1 pour les tubes, +1 par câble de signal (8 au plus), +1 par trappe traversée | gardé (fusionner les câbles de signal demanderait un programme de plus) |
| Mémoire GPU | 42 ko pour la salle Câbles et tuyaux ; index en 16 bits dès que possible | couleurs en 8 bits écartées : quelques ko, au prix de paliers dans les teintes sombres |
| Paquet du jeu | ancres et évitement déjà retirés ; `attach` (points posés sur un objet) partait encore | **corrigé** : retiré à l'export |

**Matériau partagé.** Les tubes et les lignes reçoivent les aplats du mode BD comme les objets du kit (`patchTones`). Ils prennent ainsi le programme des corps du kit au lieu d'en compiler un, pour chaque jeu de lumières. Le mode BD est actif par défaut. Les tubes y gagnent l'aspect des tuyaux du décor. Les lignes changent de 7 niveaux au plus sur l'image : mesuré par différence de captures avec `?bd=1`.

### 11.2 Éditeur

| Poste | Mesure | Verdict |
|---|---|---|
| Souris qui bouge, outil actif | chaque image de mouvement envoyait tous les tracés à la vue, qui reconstruisait lignes et tubes : 821 µs et 42 ko envoyés au GPU pour 24 tracés, même sans brouillon | **corrigé** : la vue compare au dernier tracé construit (27 µs) et ne reconstruit que si quelque chose a changé ; `data-route-builds` compte les constructions |
| « Relier » en hauteur, contournement | jusqu'à 16 chemins essayés, chacun refaisait le plan des obstacles | **corrigé** : un plan par tranche de hauteur et par liaison |
| Enregistrement d'une modification | boîtes des tuyaux 0,3 ms, attaches 0,0 ms, vérification du niveau 0,7 ms (24 tracés) ; rien n'est recopié quand rien ne change | rien à gagner |
| Fenêtre « Tracés » | redessinée une fois par image au plus, sur changement d'état de l'outil, jamais au mouvement de la souris | rien à gagner |

