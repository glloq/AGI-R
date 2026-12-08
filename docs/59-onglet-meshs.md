# 59 — Onglet « Meshs » : restructuration (onglets, types, accueil, apparence, recherche, coût)

Date : 2026-12-08. Branche `claude/project-thread-4ocmgm`. Suite de docs/53 (atelier Meshs) et docs/58 (Construire, bouton « Ouvrir dans Meshs »).

## 1. Demande (greg, 2026-12-08)

1. Des **onglets** sur la barre du nom de l'asset, avec une limite d'onglets ouverts et une mémoire optimisée pour l'onglet actif ; une **confirmation propre à l'atelier** quand on ferme un onglet modifié non enregistré.
2. Une **icône du type** travaillé : pièce simple, assemblage, mécanisme (mouvement, animation). La fenêtre et les réglages s'adaptent au type ; les onglets servent à modifier une pièce d'un assemblage.
3. Un **écran d'accueil** quand on ouvre Meshs sans pièce choisie dans le monde : créer un assemblage, modifier une pièce existante (forme, peinture, couleurs, UV…), assets par défaut ou importés.
4. **Catégories** des objets et **recherche** des assets pour les assemblages, à reprendre sérieusement.
5. « Matériaux industriels » n'est pas un asset mais un **style de couleur** : ouvrir un asset doit montrer son style, ses couleurs, ses réglages de lumière et d'ombre tels qu'en jeu ; choisir la couleur en sélectionnant les faces dans la vue 3D ; définir des **zones** du mesh aux caractéristiques propres (parties lumineuses).
6. Le **diagnostic de ressources** sert à montrer le poids et le coût du modèle ou de l'assemblage, selon le **type visé** choisi.
7. En éditant un asset placé dans le niveau : choisir entre **modifier une copie** (asset propre à l'objet) ou **modifier l'asset partout**.
8. (Ajout, 2026-12-08) Dans les assemblages, des **panneaux** portant une image ou un texte, économes en ressources : passer par l'outil d'optimisation des images du Lab (réduction et format optimal), la taille stockée et utilisée suivant la taille affichée en jeu.

## 2. Lots

| Lot | Contenu | État |
| --- | --- | --- |
| MR-1 | Onglets d'assets (limite 6, onglets inactifs allégés), boîte de confirmation de l'atelier, icône de type dans chaque onglet | fait (§ 3) |
| MR-2 | Écran d'accueil, type affiché dans la barre des modes, pièce d'un assemblage dans son onglet, choix « cet objet seul / tous » depuis le niveau | fait (§ 4) |
| MR-3 | Apparence : « Matériaux industriels » quitte la bibliothèque ; zones (finition, styles industriels, lumineuse, deux faces) ; faces choisies → zone ; ce que le jeu dessine | fait (§ 6) |
| MR-4 | Bibliothèque : filtres par source, kit rangé comme le catalogue de Construire, recherche classée, Entrée, récents | fait (§ 7) |
| MR-5 | Coût de l'asset selon le type visé, dans la ligne des ressources et en Optimisation | fait (§ 8) |
| MR-6 | Panneaux image ou texte : image dessinée à sa taille en jeu (mesure du panneau × netteté), WebP ou PNG dans le modèle publié, jauge « Images » | fait (§ 7 bis) |

## 3. MR-1 — Onglets

- **Un seul éditeur, plusieurs documents** (`apps/mesh-editor/tabs.ts`, `MeshTabs`). Le modèle (`MeshEditorModel`) reste l'unique éditeur : changer d'onglet **met de côté** l'asset édité (`park` : document, historique, état enregistré, sélection, mode, faces cachées) et **reprend** l'autre (`resume`). La vue, l'inspecteur et la bibliothèque ne changent pas.
- **Mémoire** : seul l'onglet actif garde l'historique complet (120 pas, 32 Mio estimés). Un onglet mis de côté n'en garde que les **20 derniers pas, 4 Mio au plus** (`History.compact`). Six onglets coûtent donc au plus 32 + 5 × 4 Mio estimés. Une seule vue 3D : seul l'asset actif est compilé et dessiné. L'infobulle de chaque onglet donne la mémoire gardée.
- **Limite : 6 onglets** (`MESH_TAB_LIMIT`). Au-delà, l'onglet **non modifié** le moins récemment utilisé se ferme, et le message le dit. Si tous sont modifiés, rien ne s'ouvre et le message demande d'en enregistrer ou fermer un.
- **Ouvrir** (bibliothèque, « Nouveau », « + », import GLB, brouillon repris, « Ouvrir dans Meshs ») ouvre un onglet ; un asset déjà ouvert est retrouvé dans le sien. L'onglet vide de départ est réutilisé par le premier asset ouvert. « Ouvrir dans Meshs » sur un objet déjà ouvert retrouve son onglet ; la publication met à jour l'objet de la salle d'où vient l'onglet (un lien par onglet).
- **Fermer** (×, clic du milieu) : un onglet modifié ouvre la **boîte de l'atelier** (`apps/mesh-editor/ask.ts`, `<dialog>` modal) : « Enregistrer et fermer », « Fermer sans enregistrer » (le brouillon de secours est effacé), « Annuler » (aussi Échap ou clic hors de la boîte). Fermer le dernier onglet laisse un asset vide. La suppression d'un asset de « Mes créations » passe par la même boîte. Plus aucun `window.confirm` dans l'atelier.
- **Clavier et souris** : flèches gauche/droite entre onglets (focus sur l'onglet), glisser un onglet pour le déplacer.
- **Type** (`apps/mesh-editor/kind.ts`, lu du contenu, rien d'enregistré) : *vide*, *pièce* (un mesh), *assemblage* (plusieurs pièces ou une référence à un autre asset), *mécanisme* (pièces mobiles ou clips). Icône en tête de chaque onglet ; elle change dès qu'on ajoute une seconde pièce ou une pièce mobile.

Tests : `tests/mesh-editor-tabs.test.ts` (5 : documents, historiques et sélections gardés, historique réduit à 20 pas, limite et fermeture du plus ancien non modifié, refus quand tous sont modifiés, fermeture, types) ; navigateur `tests/e2e/meshs-tabs.spec.ts` (deux onglets, type, annulation gardée, boîte de fermeture, aucune boîte du navigateur) ; `meshs-atelier.spec.ts` adapté (suppression confirmée par la boîte de l'atelier).

## 4. MR-2 — Accueil, type, pièces en onglet, copie ou tous

### 4.1 Écran d'accueil

Par-dessus la vue tant que l'asset de l'onglet est vide et intact (`apps/mesh-editor/welcome.ts`) ; il part dès la première pièce ou le premier choix. Trois colonnes :
- **Créer** : une pièce, un assemblage, un mécanisme (nomme l'asset, ouvre la bonne section de la bibliothèque et dit la suite), « Importer un GLB… ».
- **Modifier un objet du niveau** : les objets dont l'aspect est un modèle (pas les murs, sols, volumes de construction ni les décalques), avec le modèle qui les dessine ; recherche dès 8 objets. Un clic fait comme « Ouvrir dans Meshs ».
- **Ouvrir** : les 6 dernières « Mes créations », puis Kit par défaut, Modèles importés, Toutes mes créations (déplient la section de la bibliothèque).

### 4.2 Type dans la barre des modes

L'icône et le nom du type (Vide, Pièce, Assemblage, Mécanisme) ouvrent la barre des modes, en plus de l'icône de l'onglet. **Fenêtre selon le type : partielle.** Les modes restent tous montrés (un assemblage se modèle encore pièce par pièce) ; ce qui change déjà : l'accueil, la section de bibliothèque ouverte, ✎ sur les pièces d'un assemblage. Masquer des modes selon le type est une question de retour (§ 9.2).

### 4.3 Pièce d'un assemblage dans son onglet

Dans « Éléments », **✎** sur une pièce d'un assemblage (deux pièces visibles ou plus) l'ouvre **seule dans un onglet** (`piece-tab.ts`) : à l'origine, avec les matériaux de l'assemblage, choisie d'emblée. **« Rendre à l'assemblage »** (ou Ctrl+S, ou « Rendre à l'assemblage et fermer » à la fermeture) remet sa forme et ses matériaux dans le nœud : **une étape d'annulation de l'assemblage**. Une copie liée change avec sa source. Refusé avec un message : la pièce devenue plusieurs meshes, le nœud disparu, un matériau retiré qui sert ailleurs, l'assemblage fermé. Une pièce ne se publie pas seule. ✎ sur une référence à un autre asset ouvre cet asset dans son onglet.

### 4.4 Cet objet seul ou tous

« Ouvrir dans Meshs » (ou l'accueil) sur un objet dont le modèle dessine aussi d'autres objets du niveau (même élément du kit, ou modèles publiés du même asset) ouvre la boîte de l'atelier : **« Cet objet seul (copie) »** (un asset à part, nommé « modèle · objet » ; la publication ne change que cet objet) ou **« Tous (n objets) »** (l'asset d'origine ; la publication donne le nouveau modèle à tous, en une étape d'annulation du niveau). Un objet seul de son modèle s'ouvre sans question.

Tests : `tests/mesh-editor-pieces.test.ts` (3 : pièce seule et retour, refus, objets de l'accueil) ; navigateur `tests/e2e/meshs-accueil.spec.ts` (accueil, assemblage, ✎, Rendre à l'assemblage, une annulation ; « Tous » puis « Cet objet seul » sur les chaises de « Bureaux », niveau exporté vérifié).

## 5. MR-3 — Apparence

- Le mode **Peinture** s'appelle **Apparence** (même touche 3, mêmes outils de vue : pinceau, remplir, pipette, pastilles du niveau).
- **« Matériaux industriels » quitte la bibliothèque** : ce n'était pas un asset. Les 15 teintes deviennent les **styles industriels d'une zone** (couleur et finition ensemble).
- Une **zone** est un matériau de l'asset, présenté pour ce qu'il fait en jeu : nom, couleur, **finition** (Mat, Satiné, Brillant, Métal brossé, Métal poli, Caoutchouc, ou « Sur mesure »), styles industriels, **Lumineuse** (brille selon l'état de l'objet), **Deux faces** (plaque fine, grillage), réglages fins (rugosité, métal) repliés ; Affecter, Choisir ses faces, Supprimer.
- **Faces choisies** dans la vue (clic, rectangle, « Même couleur ») : « Nouvelle zone » ou « Zone lumineuse » en font une zone à la couleur courante, en une étape (`model.newZone`).
- **En jeu** : appels de dessin, zones lumineuses, zones à deux faces ; l'affichage « Solide » montre couleurs et finitions du jeu ; l'ombre portée reste réglée par objet dans Construire.
- Schéma inchangé (les zones sont les matériaux `agi-r-mesh-asset` existants).

Tests : `tests/mesh-editor-pieces.test.ts` (zone lumineuse en une étape, refus sans faces) ; navigateur `meshs-apparence.spec.ts` ; `meshs-atelier.spec.ts` (peint avec une pastille du niveau au lieu de la section retirée) et `meshs-paint.spec.ts` réussis.

## 6. MR-4 — Bibliothèque

- **Filtres** sous la recherche : Tout, Formes, Kit, Mes créations, Importés.
- **Kit rangé comme le catalogue de « Construire »** (`library-index.ts`, `kitGroups`) : un groupe replié par famille et section (« Décor › Bureau », « Portes › Portes coulissantes »…), avec son nombre ; les éléments que le catalogue ne liste pas finissent en « Autres · catégorie ». Un groupe n'est construit qu'à son ouverture (515 boutons évités).
- **Recherche unique et classée** sur toute la bibliothèque (formes, kit, créations, importés), accents et casse ignorés, tous les mots requis, aussi dans le groupe (« bureau » trouve le mobilier de bureau) : le nom qui commence par la recherche d'abord, puis un mot du nom, puis le reste ; 60 résultats au plus, chaque élément du kit avec son groupe. **Entrée** prend le premier résultat (réglages d'une forme, élément du kit ajouté, création ouverte).
- **Récents** en tête (10, gardés par le navigateur : clé `agi-r-meshs-recent`, liste de clés relue avec méfiance).
- « Matériaux industriels » n'y est plus (§ 5). Un double-clic ajoute aussi les Profilés et Pièces mécaniques telles quelles (seules les Primitives le faisaient).

Tests : `tests/mesh-library-index.test.ts` (3 : chaque élément du kit dans un seul groupe, classement de la recherche, récents) ; navigateur `meshs-bibliotheque.spec.ts`.

## 7. MR-5 — Coût selon le type visé

- **Type visé** = la famille de l'asset (Petit décor, Bouton, Objet ramassable, Mobilier, Porte, Terminal, Machine, Machine articulée, Robot complexe), choisie dans « Asset » ou dans « Coût en jeu ».
- **Jauges** (`cost.ts`, `assetCost`) contre le budget du type : triangles (haut de la fourchette de la famille), appels de dessin (2 pour un petit décor … 10 pour un robot), mémoire estimée (36 octets par triangle compilé, borne haute). Le chiffre de l'asset est la part de la jauge la plus chargée ; états comme la barre du niveau : ✓ jusqu'à 60 %, ! jusqu'à 85 %, !! jusqu'à 100 %, ▲ au-delà, « refusé » au-delà de la limite du moteur (20 000 triangles).
- **Conseils** : Simplifier, Partager les matériaux, trop de zones lumineuses, zones à deux faces ; « léger » quand tout va bien.
- **La ligne des ressources du niveau** (sous l'en-tête du Lab) montre, tant que Meshs est ouvert, le coût de l'asset de l'onglet : type visé, triangles, appels, mémoire, pourcentage ; un clic ouvre Optimisation. La ligne du niveau revient en quittant Meshs.
- **Optimisation** commence par « Coût en jeu » (type visé, jauges, conseils), puis le diagnostic d'avant.

Tests : `tests/mesh-editor-cost.test.ts` (3) ; navigateur `meshs-cout.spec.ts`.

## 7 bis. MR-6 — Panneaux image ou texte

- **Bibliothèque › Formes › Panneaux** (et la recherche « panneau ») : « Panneau texte » (0,8 × 0,4 m) et « Panneau image… ». Le second ouvre un choix parmi les images du Lab (celles de Construire) ou en importe une (`storeTexture` : contrôles, WebP sans perte si plus petit, ADR 0099). Le panneau prend les proportions de l'image, un mètre sur son grand côté.
- Un panneau est un quad (UV 0..1) sur une **zone à lui** : le matériau porte `picture` (schéma v7, migration v6 → v7 sans donnée). N'importe quelle zone dont les faces ont des UV peut aussi recevoir un texte ou une image (Apparence › zone › « Panneau : Texte / Image… »), par exemple l'écran d'un terminal.
- **Taille en jeu** (`content/mesh-asset-pictures.ts`) : les mètres couverts par une unité d'UV, mesurés sur l'asset tel que le jeu le dessine (échelles des nœuds et des assets référencés comprises), × la **netteté** : Économe 128, Normale 256 (défaut), Fine 512 px/m. Chaque côté entre 16 et 1 024 px, proportions gardées ; une image n'est jamais agrandie au-delà de ses pixels. Un panneau de 0,8 m en Normale : 205 × 102 px.
- **Dessin** (`apps/mesh-editor/pictures.ts`) : l'image d'origine est réduite par moitiés (`shrink` de `loading/game-images`, l'outil d'export des images du jeu) ; le texte est écrit à la plus grande taille qui tient (coupé aux mots, centré), encre choisie sur la couleur de la zone.
- **Publication** : les images entrent dans le GLB à cette taille — **WebP** (`EXT_texture_webp`) pour une image, **PNG** pour un texte (bords nets). Sous une image, les sommets sont blancs (glTF multiplie l'image par `COLOR_0`). Le message de publication donne les tailles écrites. Une image absente de ce navigateur laisse le panneau en couleur unie, et le message le dit.
- **Vue** : la vue montre l'image à la taille du jeu (même dessin), redessinée quand le texte, la netteté ou la mesure changent ; 24 images gardées au plus.
- **Coût** : jauge « Images » (RGBA8 + mipmaps, ×4/3) contre un budget du type visé : 512 Kio pour un petit décor ou un objet, 160 Kio pour un bouton, 700 Kio pour un meuble ou une porte, 1,4 Mio pour un terminal ou une machine, 2,8 Mio pour un robot. Conseil au-delà : netteté Économe ou panneaux plus petits. Apparence › En jeu donne le nombre d'images et leur mémoire ; chaque panneau sa taille en pixels.

Tests : `tests/mesh-asset-pictures.test.ts` (6) ; navigateur `meshs-panneaux.spec.ts` (texte, netteté, import d'une image, publication : WebP et PNG dans le GLB).

## 7 ter. Affiches du jeu (images déposées par greg)

- greg a déposé 61 PNG (« poster … », 20,3 Mio) dans `src/content/images` (commit f8779dd), à contrôler, mettre à une taille optimale et convertir.
- Contrôle : 60 images distinctes (« ordre » est le même fichier qu'« équilibre », gardé une fois), 218 à 390 px de large sauf « sourir » (1 122 × 1 402 px). Les PNG pesaient 140 à 570 Kio pour ~360 px : des illustrations à grain, mal servies par le PNG.
- Conversion (`tools/optimize-posters.py`, outil d'auteur) : 512 px au plus sur le grand côté, alpha retiré quand il est partout opaque, **WebP qualité 85** : **2,2 Mio** pour les 60 (37 Kio en moyenne), sans écart visible côte à côte. Le WebP sans perte donnait 11,7 Mio, le PNG optimisé 16,3 Mio. Les PNG d'origine restent dans l'historique git.
- `src/content/images/posters.json` + `content/poster-library.ts` : identifiants `img-poster-…`, libellés « Affiche AGI-R « … » ». La liste et les fichiers se chargent **à la demande** : le premier chargement du jeu ne change pas (411,8 ko). Une salle peut nommer une affiche (décalque, panneau), le Lab les propose dans les choix d'images de Construire et dans « Panneau image » de Meshs (rubrique « Affiches du jeu »). Une affiche est réduite encore à la publication d'un asset Meshs selon la taille du panneau.

Tests : `tests/poster-library.test.ts` (fichier, taille réelle du WebP, poids, pas de fichier hors liste).

## 8. Limites connues

- Fenêtre selon le type partielle : tous les modes restent montrés (§ 9.2).
- Une pièce d'assemblage ne revient qu'avec « Rendre à l'assemblage » ; sa position dans son onglet ne revient pas (seulement sa forme et les zones).
- Le coût compte une copie de l'asset : combien de fois il est placé dans le niveau reste l'affaire de la barre du niveau.
- Panneaux : le source de l'asset nomme l'image du Lab (`tex-…`) ; un asset copié dans un autre navigateur sans l'image garde un panneau en couleur unie à l'édition (le modèle publié, lui, contient l'image). L'export Blender ne porte pas encore les images.
- Rien n'est qualifié sur matériel ; mesures en rendu logiciel seulement.

## 9. Questions de retour

### 9.1 MR-1

1. **Six onglets** au plus : assez, ou trop pour un vieux PC ?
2. Au-delà, l'onglet non modifié le plus ancien se ferme tout seul (avec un message). Préférez-vous un refus avec un message ?
3. Un onglet inactif ne garde que **20 pas d'annulation**. Suffisant ?
4. « Nouveau » et « + » font la même chose (un asset vide dans un nouvel onglet). On retire « Nouveau » au lot MR-2, quand l'écran d'accueil arrive ?

### 9.2 MR-2

1. L'accueil : les trois colonnes (Créer, Modifier un objet du niveau, Ouvrir) vous conviennent-elles ? Autre chose à y mettre (modèles de départ, brouillons) ?
2. Faut-il **masquer des modes selon le type** ? Proposition : pièce sans « Assemblage » (sauf pour ajouter une pièce, qui la fait passer assemblage), assemblage sans « Modélisation » ni « UV » (on passe par ✎), mécanisme avec un mode « Mouvement » à part (pièces mobiles et clips, aujourd'hui dans Configuration).
3. « Cet objet seul » est proposé en premier. Le bon choix par défaut ?
4. Une pièce modifiée dans son onglet ne revient qu'avec « Rendre à l'assemblage ». Préférez-vous qu'elle revienne toute seule à chaque modification ?

### 9.3 MR-3

1. « Peinture » renommé « Apparence » : d'accord ? — **Oui** (greg, 2026-12-08 : pour gérer l'apparence d'un asset chargé).
2. Les six finitions (Mat, Satiné, Brillant, Métal brossé, Métal poli, Caoutchouc) suffisent-elles ? Il faudrait d'autres caractéristiques de zone (verre transparent, zone qui clignote, zone « signal » liée à l'état) ?
3. L'ombre portée reste un réglage de l'objet dans Construire. Voulez-vous un réglage par défaut porté par l'asset ?

### 9.4 MR-4

1. Le kit rangé comme le catalogue de « Construire » vous convient-il, ou faut-il des catégories propres à Meshs (par forme : caisses, tubes, panneaux…) ?
2. Faut-il des **favoris** en plus des récents ?

### 9.5 MR-5

1. Les budgets d'appels de dessin par type (2 pour un petit décor, 10 pour un robot) sont-ils les bons ?
2. Voulez-vous un **type visé « pièce d'assemblage »** (budget partagé avec l'assemblage) ?

### 9.6 MR-6

1. Les trois nettetés (128, 256, 512 px/m) et la Normale par défaut : le texte d'un panneau de 0,8 m est-il lisible en jeu ? Faut-il une netteté par défaut plus haute pour les textes ?
2. Un panneau est une seule face (visible d'un côté). Voulez-vous un panneau épais (plaque avec un dos) en plus ?
3. Le texte : une police, centrée, à la plus grande taille qui tient. Faut-il choisir l'alignement, la police (machine, manuscrite) ou un cadre ?
4. Les budgets de la jauge « Images » par type vous paraissent-ils justes ?
5. Affiches : les libellés reprennent tes noms de fichiers (« sourir », « donees », « interupteurs ») ; je les corrige ? Faut-il les ranger par série (AGI-R, style, rouge, jaune) dans les choix d'images ?
