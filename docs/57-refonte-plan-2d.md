# Refonte du plan 2D : conduits, téléportation, découpe des pièces, liens avec la 3D

Date : 2026-12-08. Statut : étude courte et découpage en lots ; lots PL-9 et PL-10 livrés. Complète la [conception du plan d'étage](23-plan-etage-et-niveaux.md) (lots PL-1 à PL-8) et l'[étude des outils du plan](24-outils-plan-2d.md) (PL-2a à PL-2h).

Demande du concepteur (2026-12-08) :
- revoir l'interface et les contrôles du plan 2D pour y gérer facilement tout ce qui est prévu ;
- ajouter des **conduits de ventilation** : vue robot obligatoire, tête repliée (mode compact), entrée par une **trappe commandée** si le design le demande ;
- étudier une **téléportation invisible** jouant sur l'apparence des conduits, montrée sur le plan par une **flèche éditable** ;
- un mur tracé qui **coupe une salle** doit créer deux salles ;
- toute action du plan doit être **réglable dans la vue 3D**, sauf la position des murs, sols et plafonds, **verrouillée par défaut** (on peut la déverrouiller).

## 1. État au 2026-12-08 (vérifié dans le code)

| Sujet | État |
|---|---|
| Fenêtre du plan | Modale plein écran (`apps/floor-plan-dialog.ts`, 937 lignes) : outils Main, Pièce rectangle, Murs, Pilier, Portes et ouvertures, Lampes ; volets Styles, Lumière, Paramètres ; cinq modèles ; Annuler/Rétablir |
| Opérations pures | `content/floor-plan-ops.ts` (gestes), `content/floor-plan.ts` (génération, validation), `content/plan-rects.ts` (rectangles) |
| Murs | La cloison droite d'un mur à l'autre divisait déjà la pièce ; un mur à angles restait un mur intérieur même s'il fermait un coin (corrigé par PL-9) |
| Passage bas | Ouverture `crawl` de 0,6 × 0,55 m, fermée par une chatière si rien n'est derrière. Aucun conduit : pas de volume bas qui se prolonge |
| Mode compact | `robot-modes.ts` : tête rentrée, la vue robot ne fait que basculer. Le mode est choisi par le joueur parmi ceux autorisés par la salle ; rien ne l'impose dans une zone |
| Verrou de la structure | Murs, sols, plafonds et linteaux du plan ne bougent pas en 3D, sauf déverrouillage dans l'arborescence (`structureChange`, `sandbox-editor.ts`) |
| Réglages du plan en 3D | Portes (types et aspects en images) et lampes (modèle) se règlent dans l'inspecteur. Pièces (nom, style), piliers et murs intérieurs : seulement dans le plan |
| Lots ouverts | PL-2c (cotes, saisie au clavier, problèmes sur le plan, budget), PL-2d (sélection multiple, copier/coller), PL-5 à PL-8 (niveaux, liaisons verticales, murs, bâtiments en plusieurs documents) |

## 2. Propositions

### 2.1 Découpe d'une pièce par un mur (PL-9, livré)

Avec l'outil Murs, un tracé qui ferme une partie de la pièce (d'un mur à un autre, en ligne droite ou avec des angles) la coupe en autant de pièces que de morceaux :
- la plus grande garde la pièce (id, nom, contenu, lampes, murs intérieurs) ; chaque autre devient une pièce « Nom (2) » aux mêmes finitions ;
- un bout posé à moins d'un demi-mur d'un mur de la pièce l'atteint (le clic n'a pas besoin d'être exact) ;
- l'aperçu colore la nouvelle pièce et l'annonce (« coupe la pièce en 2 ») ; refusé si un morceau ferait moins de 50 cm ;
- un tracé qui ne ferme rien reste un mur intérieur, comme avant. Supprimer le mur avec la Main réunit les deux pièces (fusion déjà livrée).

Calcul pur : `regions()` (`plan-rects.ts`) découpe la pièce sur la grille de ses bords et des bouts du tracé, puis regroupe les cases que le tracé ne sépare pas.

### 2.2 Conduits de ventilation (PL-10)

**Modèle** : un nouvel élément du plan, `floorPlan.ducts[]` : un chemin orthogonal (comme un mur intérieur), d'une section fixe (intérieur 0,6 m de large, 0,34 m de haut) posé au sol. Ses bouts s'ouvrent sur une pièce par un passage bas (`crawl`) ou une **trappe**.

**Génération** : sol, deux parois et plafond du conduit (boîtes alignées, comme les murs), aspect « tôle de ventilation ». Un conduit traverse les murs qu'il croise (le mur est percé à sa section). Il compte dans le budget de 110 éléments.

**Règle de jeu (décision du concepteur, 2026-12-08)** : le conduit est **trop bas pour R-01 debout** (intérieur 34 cm : le tank compact mesure 28 cm, debout 38 cm). Le joueur le replie lui-même (M) pour entrer, et le redresse lui-même après. Dans le volume du conduit (une `zone` marquée `duct`), la caméra passe en **vue robot** et on ne peut pas la quitter ; à la sortie, la vue d'avant revient. Rien de propre à une salle dans le runtime : `World.inDuct` lit les volumes, la session tient la vue. Une salle qui a des conduits doit autoriser le mode compact (réglages du niveau).

**Trappe commandée** : une option de l'ouverture au bout du conduit. Fermée, elle attend un signal (câblé dans Automatiser), comme une porte « S'ouvre à l'approche » décochée.

**Plan 2D** : un outil **Conduits** (touche D) qui se trace comme un mur intérieur (un clic par angle, Entrée). Là où le tracé traverse un mur, un passage bas de 60 × 34 cm est posé tout seul. Le conduit est dessiné en bande verte sous ses parois ; sa barre règle les trappes des deux bouts et le supprime (ses passages bas restent).

**Livré (PL-10)** : `content/floor-plan-ducts.ts` (validation, génération : deux parois et un toit par côté, coupés dans l'épaisseur des murs traversés ; trappe = battant qui monte sur un signal ; volume `zone` + `duct` d'une bouche à l'autre). La session impose la vue robot dans le volume (Q et Échap sans effet) et rend la vue d'avant ; le mode reste celui que le joueur a choisi. Limite : la trappe monte à travers le toit du conduit (visible de l'extérieur pendant qu'elle est ouverte).

### 2.3 Téléportation invisible (étude, PL-11)

Principe : deux tronçons de conduit **identiques** (même section, même longueur visible, même éclairage, mêmes coudes). Le robot qui franchit un repère dans le tronçon A se retrouve au point correspondant du tronçon B, même orientation, même vitesse. Rien ne bouge à l'image parce que ce que la vue montre est le même des deux côtés.

Conditions pour que ça ne se voie pas :
1. **Placer le saut juste après un coude** : en vue robot dans 34 cm de haut, on ne voit qu'un mètre ou deux après un coude. Le plan impose un coude dans chaque tronçon et le même nombre de mètres après lui jusqu'au repère.
2. **Même apparence** : les deux tronçons sont générés à l'identique (même matériau, même lampe « trace » ou aucune). Le plan refuse une paire qui ne correspond pas (longueur, sens du coude).
3. **Pas d'objet visible du saut** : la vue robot dans un conduit ne montre que le conduit ; les objets dans la portée visible des deux côtés sont signalés par la validation.
4. **Déterministe** : le saut est une action du monde (comme une sortie), rejouable ; l'instantané garde la position après le saut.

**Plan 2D** : une flèche de A vers B. Glisser sa pointe sur un autre conduit change la destination ; la barre de la flèche règle « dans un sens » ou « dans les deux ». Les conduits reliés partagent une couleur.

**Livré (PL-11, [ADR 0141](adr/0141-teleportation-cachee-entre-conduits.md))** : outil **Téléportation** (T), glisser d'un conduit à l'autre ; le plan choisit l'endroit (milieu d'un côté de même longueur entre deux coudes pareils, côtés voisins pareils d'abord, puis le plus court) et le montre par une flèche violette (rouge en tirets si plus rien ne va). La barre de la flèche choisit le conduit d'arrivée dans une liste (au lieu de glisser sa pointe) et « Dans les deux sens ». Supprimer un conduit retire ses flèches. Validation : même sol et mêmes murs autour des deux endroits. Mesuré par comparaison d'images dans la scène `?scene=conduits-jumeaux` : l'image change au saut autant qu'à une poussée ordinaire (6,3 contre 6,9 d'écart moyen).

Limite : la téléportation reste dans un même document (même salle). Entre deux salles, une sortie ordinaire existe déjà (PL-8 la générera).

### 2.3b Hauteur des conduits, conduits surélevés et sous le sol (PL-10b, étude du 2026-12-08)

Demande du concepteur : régler **la hauteur intérieure** et **la hauteur de pose** d'un conduit, et pouvoir faire passer des conduits **sous les salles** (sol modifié, trappes de plancher). Les conduits relient deux salles du même niveau.

Contraintes du moteur, relevées dans le code :
- Le sol ne descend jamais sous 0 (`terrain.ts`, `BASE_FLOOR`) : « sous la salle » veut dire **un plancher surélevé** (plancher technique) dans la salle, et le conduit court dessous, sur le sol à 0.
- R-01 ne franchit que 7 cm de marche (`STEP_HEIGHT`) ; au-delà, il lui faut une rampe ou un escalier (pente montable : 0,45 replié, 0,6 debout). Tout dénivelé que le plan crée vient donc avec sa rampe.

Découpage :

| Lot | Contenu |
|---|---|
| **PL-10b-1** | ✅ Livré (schéma v65) : hauteur intérieure par conduit : 34 cm (R-01 replié, défaut) ou 45 cm (R-01 debout passe). Le passage bas du mur suit. Barre du conduit et outil. |
| **PL-10b-2** | ✅ Livré (schéma v66) : conduit posé à 25, 50, 75 cm ou 1 m (`ducts[].elevation`), sur un socle plein ; un seuil remplit le passage bas sous lui, qui s'ouvre jusqu'au toit. À chaque bouche, une rampe (jusqu'à 30 cm, pente 30 %) ou des marches (au-delà, 50 cm par mètre), longues de la montée divisée par la pente ; refus si elles n'ont pas la place dans la pièce. Choix « Posé à » dans l'outil, la barre du conduit et l'inspecteur 3D. Scène `conduits-sureleves`. Une téléportation demande deux conduits posés à la même hauteur. |
| **PL-10b-3a** | ✅ Livré (schéma v67) : sol d'une pièce surélevé (`rooms[].raise`, 15, 30, 50, 75 cm ou 1 m) : la dalle monte ; chaque ouverture vers une pièce plus basse prend un seuil à la hauteur du sol le plus haut (battant, linteau et volume d'approche posés dessus) et, dans la pièce basse, une rampe (jusqu'à 30 cm) ou des marches, larges comme l'ouverture. Refus : porte qui dépasse alors le haut des murs, marches sans la place ou sur un pilier, conduit dans une pièce surélevée (lot 3b). « Appliquer » monte avec le sol ce qui y est posé, et le départ de R-01. Barre de la pièce, inspecteur 3D (« Sol »), scène `sols-sureleves`. |
| **PL-10b-3b** | ✅ Livré (sans changement de schéma) : un conduit passe sous un sol surélevé assez haut (son toit + 5 cm de plancher) ; le sol y est coupé : dalle de sol sous le conduit, plancher mince dessus. Un bout du conduit dans une pièce surélevée sort par le sol : marches dans le conduit jusqu'au sol de la pièce, ouverture du plancher et du toit au-dessus (40 cm de plus avant les marches, pour la longueur de R-01) ; une trappe à ce bout devient une **trappe de sol** (modèle `floor-hatch`) qui glisse sous le plancher sur un signal. Un passage bas s'ouvre depuis le sol le plus bas. Refus : bout enterré (sol entre l'intérieur et le toit), dernier côté trop court pour les marches, sortie à cheval sur deux sols, sol trop bas au-dessus du conduit, conduit sur les marches d'une porte. Scène `sols-sureleves` : conduit du hall sous le contrôle. |
| **PL-10c** | ✅ Livré (schéma v68), réponses du concepteur du 2026-12-08 : hauteur intérieure libre de 23 cm à 1,5 m (valeurs proposées 23, 34, 45, 60, 80, 100, 150 cm ; sous 30 cm R-01 n'entre pas, le plan le dit) ; cinq habillages métalliques (`ducts[].look` : alu brossé, tôle galvanisée, tôle peinte, inox, métal rouillé) et des réglettes au plafond (`light`), choisis à la pose ; un fond métallique dans un conduit au sol ; l'arrivée d'une téléportation se change en tirant la pointe de sa flèche. Une téléportation demande deux conduits de même habillage et même lumière, plus des pièces de même sol et mêmes murs. |
| **PL-10d** | ✅ Livré (sans schéma), retour du concepteur du 2026-12-09 (« un conduit qui passe par l'extérieur des pièces, fermé partout sauf aux extrémités, avec juste un trou à la hauteur du conduit ») : un conduit peut passer hors des pièces entre ses deux bouches, qui restent dans des pièces ; chaque mur traversé reçoit un passage bas à la taille du conduit (posé par l'outil), sans clapet quand un conduit passe dedans ; le fond métallique continue à travers le mur ; refus d'un conduit qui longe un mur dans son épaisseur ou d'une bouche hors des pièces. Le plan se cadre sur les conduits aussi. Scène `conduits-dehors`. Suite prévue : réseau de conduits (embranchements, impasses qui téléportent vers un point choisi, montées et descentes), voir § 2.3d. |
| **PL-15** | ✅ Livré (schéma v69), demande du concepteur du 2026-12-09 (« il manque la gestion de la hauteur des pièces dans la vue 2D ») : `rooms[].height`, hauteur du plafond de la pièce de 2 à 8 m (valeurs proposées 2,2 à 6 m) ; absente, celle du plan. Plafond, murs intérieurs, piliers et lampes suivent leur pièce ; un mur entre deux pièces et son linteau montent au plafond le plus haut ; une ouverture tient sous le plafond le plus bas ; au moins 1,20 m entre un sol surélevé et le plafond. Réglable dans la barre de la pièce (« Plafond (m) ») et dans l'inspecteur 3D ; le plan l'écrit sous la pièce. |
| **PL-14a** | ✅ Livré (schéma v70), réponses du concepteur du 2026-12-09 (« gérer la hauteur, les montées et descentes des conduits qui passent entre 1 à N salles ») : `ducts[].levels`, hauteur du sol intérieur à chaque point (0 à 2 m) ; entre deux points de hauteurs différentes, le conduit monte ou descend au milieu du côté, par une rampe (jusqu'à 30 cm) ou des marches, sous un toit à la hauteur haute sur la pente et 40 cm de chaque côté (R-01 n'y touche pas le bord du toit bas). Un point entre deux côtés alignés reste (il sert à changer de hauteur). Refus : pente dans un mur, côté trop court, sortie par le sol d'un conduit en pente. Les passages bas s'ouvrent à la hauteur du conduit là où il passe. Une téléportation se place sur des côtés à plat de même hauteur. Plan : « Hauteur aux points » dans « Plus… » de la barre du conduit, hauteurs écrites aux points, pentes dessinées ; « Posé à » remet une seule hauteur. Le plafond d'une pièce monte avec un sol surélevé pour garder 1,20 m (réponse du 2026-12-09). Scène `conduit-pente`. |
| **PL-14b** | ✅ Livré (schéma v73), demande du concepteur du 2026-12-09 (« bloquer certains passages avec des ventilateurs dans les conduites ») : `ducts[].fans`, un ventilateur (modèle `fan` du kit) au milieu d'un côté à plat, en travers de l'intérieur ; c'est un vantail battant (`door` + `swing`) : un signal l'arrête et le rabat contre la paroi, R-01 passe. Refus : côté en pente, côté trop court (1,9 m), trop près d'un mur traversé ; pas de téléportation sur un côté à ventilateur. Plan : « Ventilateurs » (cases par côté) dans « Plus… », symbole ⊗ au milieu du côté ; à câbler dans Automatiser. Sans scène (les scènes d'exemple sont refaites par un autre fil). |
| **PL-14c** | ✅ Livré (sans schéma) : un embranchement est un conduit dont un bout est posé sur la ligne médiane du côté d'un autre conduit (l'outil y ramène un clic fait dans l'autre conduit), à 65 cm au moins de ses coudes. Là, l'autre garde sa coque (parois, toit, fond), sa paroi s'ouvre sur l'intérieur de la branche ; ni trappe ni bouche à ce bout, qui peut être hors des pièces. Refus : autre hauteur intérieure, autre hauteur de pose à cet endroit, sur une pente ou contre un ventilateur ; deux conduits qui se chevauchent ailleurs qu'à l'embranchement « se croisent ». |
| **PL-14d** | ✅ Livré (schéma v73), demande du concepteur du 2026-12-09 (« embranchements qui ne mènent à rien → point de téléportation qui fait revenir à un emplacement spécifique dans les conduits ») : `ducts[].capped`, un bout fermé par une paroi (une impasse), sans bouche ni trappe, qui peut être hors des pièces ; `portals[].fromEnd` + `at` : R-01 qui entre dans l'impasse est déplacé, 50 cm avant le fond, au point `at` de la ligne médiane d'un conduit (le même ou un autre), tourné le long de ce côté. Elle n'est pas cachée : l'auteur choisit le point. Refus : bout ouvert, dernier côté en pente ou plus court que 1,15 m, arrivée à moins de 65 cm d'un coude ou d'un bout, sur une pente, sur un ventilateur, à une autre hauteur, dans un conduit d'autre hauteur ou d'autre habillage, juste à côté de l'impasse. Plan : « Impasse » (au départ, à l'arrivée) dans « Plus… », barre épaisse au bout ; outil Téléportation : glisser depuis le bout fermé jusqu'au point d'arrivée, la pointe se tire encore. |
| **PL-16** | ✅ Livré (schéma v75), retour du concepteur du 2026-12-09 au matin (« placer un conduit entre 2 points directement et ça doit faire les ouvertures dans les murs », embranchements sans problème, intérieur « bien laid ») : sur les plans modèles, 58 % des conduits tracés d'une pièce à l'autre étaient refusés (passage bas posé tout seul qui chevauchait une porte ou un angle, ouverture existante refusée). Désormais un conduit perce lui-même les murs qu'il traverse (`wallHoles` : un trou de son intérieur, le mur reste autour), sans porte ajoutée ni règle de porte ; il passe par un passage ou une arche ; seule une porte à battant ou coulissante le refuse, nommée. Un bout posé sur un mur ou juste avant entre dans la pièce derrière, ouvert (la trappe du bout reste la porte commandée). Un embranchement se pose aussi cliqué à 15 cm du conduit, avec un message clair trop près d'un coude. Habillages refaits : parois, toit et sol distincts (panneaux, tôle ondulée, tôle à pastilles, caillebotis…), métal mat pour rester éclairé, dessous du toit clair ; `stone` (pierre) et `brick` (brique) ajoutés ; « Lumière » cochée par défaut. Tracés réussis au hasard sur les modèles : 42 % → 75 % (le reste : côtés trop courts, plan trop grand, porte à battant). Limite : le dessous du toit ne reçoit que la part « sol » de l'ambiance ; sans « Lumière », il reste sombre. |
| **PL-17** | ✅ Livré (schéma v77), demande du concepteur du 2026-12-09 (la plinthe quitte les tracés de Construire ; « une option dans le plan 2D pour indiquer si on met des plinthes autour de la pièce sélectionnée, 2 styles ») : `rooms[].skirting` = `painted` (peintes en blanc, 8 cm) ou `wood` (bois, 12 cm), choisi dans la barre de la pièce (« Plinthes »). Une planche par mur plein de la pièce, de son côté, posée sur son sol (surélevé compris), arrêtée aux ouvertures et autour des conduits qui percent le mur plus bas qu'elle ; aux coins, les planches en X vont au mur (ou entourent le bout de mur d'un coin saillant de L) et celles en Z s'arrêtent contre elles. Comptées dans la structure. Pas de plinthe le long des murs intérieurs ni autour des piliers (à demander). |
| **PL-18** | ✅ Livré (sans schéma), demande du concepteur du 2026-12-09 (conduit dehors sur Complexe) : la coque d'un côté de conduit (parois et toit) est une seule entité dont chaque boîte est une boîte de collision peinte à part (`surfacePatches` peint les `colliders`) ; elle traverse les murs sans être coupée, le trou du mur (`wallHoles`) prend toute la coque (70 cm, toit compris). Seul un passage bas ancien la coupe encore. Complexe : 97 éléments de structure avec deux conduits, 89 avec trois ; le conduit `conduit-dehors` sort de l'Accueil par son mur sud, longe le dehors et entre dans la Réserve noire (les jumeaux de la téléportation décalés pour lui laisser la place). |
| **PL-17b** | ✅ Livré (sans schéma), réponses du concepteur du 2026-12-09 (« oui » aux deux styles, « oui » aux murs intérieurs et piliers) : dans une pièce à plinthes, une bordure fait le tour du pied de chaque mur intérieur et de chaque pilier (une entité par mur intérieur ou pilier, une boîte de collision par morceau), coupée contre les murs, les autres pieds et les plinthes des murs ; les plinthes des murs s'arrêtent contre un mur intérieur ou un pilier posé à leur pied. Les plinthes peintes passent en enduit blanc lisse (la « peinture écaillée » donnait du bleu-vert). |
| **PL-17c** | ✅ Livré (sans schéma), retour du concepteur du 2026-12-09 à 17 h (« trop d'éléments de structure » avec les plinthes) : toutes les plinthes d'une pièce (murs, murs intérieurs, piliers) sont réunies en une entité de 12 morceaux au plus, chacun une boîte de collision peinte à part : une pièce coûte 1 ou 2 éléments au lieu d'un par planche (une pièce simple : 4 → 1, une pièce avec portes, pilier et mur intérieur : 10 et plus → 1 ou 2). |
| **PL-24** | ✅ Livré (schéma v79), demande du concepteur du 2026-12-09 (encadrements de porte et de trappe, maillage GR-8 du fil Optimisation, `frameFor`) : `doors[].frame` (`none`, `wood`, `painted`, `dark`, `metal`) ; absent, pas d'encadrement (les niveaux existants ne changent pas) ; l'outil Portes donne à une nouvelle ouverture l'encadrement de son type (`OPENING_FRAMES` : porte et passage peint clair, coulissante métal, passage bas peint sombre et plus fin, arche sans). Choix « Encadrement » dans la barre de la porte. Une entité par encadrement (3 boîtes), comptée dans la structure ; les plinthes s'arrêtent contre lui. Trappes de conduit : pas encore (`hatchFrameFor` prêt). |

La téléportation (PL-11) demande des conduits de même hauteur des deux côtés.

### 2.3d Conduits hors des pièces et réseaux (PL-10d, puis PL-14)

Retour du concepteur (2026-12-09) : poser les points entre deux murs, et que le conduit fasse son propre chemin hors des pièces, fermé partout sauf aux bouches, avec juste un trou dans les murs.

- **PL-10d (livré)** : un conduit va d'une pièce à une autre (ou ressort dans la même) en passant dehors ; ses bouches restent dans des pièces (dehors il n'y a pas de sol pour en sortir).
- **PL-14 (accepté le 2026-12-09)** : un réseau de conduits, en lots : 14a montées et descentes à travers 1 à N salles (livré), 14b ventilateurs qui bloquent un conduit, 14c embranchements (un conduit qui part d'un autre), 14d impasses qui ramènent par téléportation à un point choisi du réseau.

### 2.3e Réseau de conduits : feuille de route (demandes du concepteur du 2026-12-09, 10 h 29 à 10 h 43)

Demandes : un conduit dehors entre deux pièces sur la carte Complexe ; éditer facilement les conduits dans le plan (embranchements, téléportations, culs-de-sac) ; des points 3D avec leur hauteur, reliés automatiquement ; des conduits au ras du sol, sur toute la hauteur d'un mur, sous le sol (trou avec ou sans rampe), au-dessus d'une salle (avec ou sans grille pour la voir), en hauteur dans une salle (grilles sur les côtés ou dessous, en reprenant les modèles `duct-straight`, `duct-elbow`, `vent-cover`) ; grilles et ouvertures commandées ou automatiques ; culs-de-sac par une pente trop raide (le robot glisse et revient, ADR 0132) ou une montée à 90° ; trous vers un fond noir : la chute déclenche la fin de partie « déconnexion » ou une téléportation.

Constat (2026-12-09) : un conduit coûte cher en éléments de structure. Sur Complexe (97 sur 110), un conduit de deux côtés qui sort par un mur et entre dans une autre pièce ajoute 24 éléments (parois, toit et fond coupés à chaque mur traversé, lumière, zones) : 121, refusé. Un réseau ne tiendra pas sans changer la façon de construire un conduit.

| Lot | Contenu | Prérequis |
|---|---|---|
| **PL-18** | Conduit compact : un côté droit = une entité (forme `duct`, coque ouverte aux deux bouts : parois, toit, fond avec leurs habillages ; boîtes de collision tirées de la forme), qui traverse les murs sans être coupée. Environ 4 fois moins d'éléments. Puis le conduit dehors de Complexe (Accueil → Réserve noire). | — |
| **PL-19** | ✅ Livré en partie (2026-12-10) : points glissés, ajoutés d'un double-clic, retirés avec Suppr, hauteur par point dans la fiche ; reste le chemin tracé tout seul entre deux points. Édition dans le plan : points 3D (x, z, hauteur) posés et déplacés à la souris, chemin tracé tout seul entre deux points (coudes droits, montées), insérer ou retirer un point, embranchement depuis n'importe quel point, téléportation et cul-de-sac dans la barre du conduit. | PL-18 |
| **PL-20** | Placements : au ras du sol, gaine verticale sur toute la hauteur d'un mur, sous le sol (trou avec ou sans rampe), dans le plénum au-dessus d'une salle, suspendu dans une salle ; habillage tiré des modèles de gaine du kit. | PL-19 |
| **PL-21** | Grilles et ouvertures : grille fixe (on voit la salle à travers, côtés ou dessous), ouverture commandée par un signal ou automatique à l'approche. | PL-20 |
| **PL-22** | Culs-de-sac physiques : pente qui devient trop raide (transition douce, le robot glisse et revient), montée à 90°. | PL-19 |
| **PL-23** | Trou vers le noir : un trou dans le fond d'un conduit ou d'une salle ; la chute déclenche « déconnexion » (fin de partie) ou une téléportation vers un point choisi. | PL-18 |
| **PL-25** | ✅ Livré (sans schéma), demande du 2026-12-09, 17 h 07 : un bout de conduit cliqué sur un mur (ou juste avant) s'arrête sur la face du mur côté pièce (`wallMouths`) ; le mur n'est percé qu'à la taille de l'intérieur (`wallHoles(…, thickness)`, trou `mouth`), la coque s'arrête sur l'autre face, encadrement métal (`frameFor`, taille `crawl`) sur les deux faces, trappe dans le plan du mur ; les plinthes s'arrêtent aux montants. À travers une ouverture, le bout est toujours porté dans la pièce. Salle de test `tests/e2e/fixtures/salles/bouche-murale.json`. | PL-24 (encadrements) |
| **PL-25b** | Lumière des conduits (demande du 2026-12-10, 0 h 44) : intérieur noir dans une pièce éclairée (seul R-01 éclaire), débordement de lumière à chaque ouverture sur une pièce éclairée, comme aux portes (GR-5c). Données faites (`ductDarkBoxes`, `ductOpenings`) ; rendu par le fil Optimisation (masque des pièces, test en hauteur). | PL-25, GR-5c |

### 2.4 Toute action du plan réglable en 3D (PL-12)

- Ce que le plan crée (pièce, mur intérieur, pilier, porte, lampe, conduit, flèche de téléportation) se choisit dans la vue 3D, et l'inspecteur montre **la même barre de réglages** que le plan (une seule source : les fonctions de la barre contextuelle du plan, partagées). Un changement reconstruit depuis le plan, en un pas d'annulation, comme les portes aujourd'hui.
- Murs, sols et plafonds : **position verrouillée par défaut**. Le verrou devient visible là où l'on travaille : un cadenas dans l'inspecteur de l'élément (et non plus seulement dans l'arborescence), qui se rouvre ensuite tout seul au changement de sélection. Leur apparence reste réglable (elle sera gérée dans l'onglet Meshs, coordonné avec le fil « Construire »).
- « Modifier dans le plan » sur toute sélection issue du plan : ouvre le plan centré sur l'élément, sélectionné.

### 2.5 Interface du plan (PL-13, avec PL-2c et PL-2d)

Les outils passent de six à huit (Conduits, Téléportation). Pour rester lisibles, ils sont groupés dans la barre :

```text
[✋ Main] | Structure [▭ Pièce][⌐ Murs][▪ Pilier] | Passages [🚪 Portes][▤ Conduits][↗ Téléport] | [💡 Lampes] | Styles · Lumière · Paramètres
```

Et on termine ce que PL-2c/PL-2d prévoyaient : cotes en direct et saisie au clavier pendant un geste, problèmes hachurés sur le plan avec ⚠ cliquable, jauge de budget, sélection multiple et copier/coller.

**PL-26 (2026-12-10, maquette validée, questions 90 à 93)** : modal refait. Onglets d'étages dans l'en-tête, modèles de plan sous la roue dentée, barre d'outils en grandes icônes, Styles et Lumière sous « Niveau » ; menu de gauche toujours ouvert avec les réglages de l'outil choisi et la fiche de l'élément choisi (pas de fenêtre flottante près de la pièce, choix du concepteur).

### 2.6 Plan sur plusieurs étages (PL-5, priorité du concepteur le 2026-12-10)

Base : [docs/23](23-plan-etage-et-niveaux.md) § 2 et 3 (niveaux, dalles, trémies, liaisons). Ce qui existe déjà et sert : sol surélevé d'une pièce (`rooms[].raise`), hauteur par pièce (`rooms[].height`), conduits qui montent (`ducts[].levels`), limite de 250 objets par salle.

Proposition (à valider) :
- **Un seul document** pour 2 à 3 étages (simulés et dessinés ensemble) ; les grands bâtiments en plusieurs documents restent pour PL-8.
- **Schéma** : `floorPlan.levels: [{ id, label, elevation, height }]` et `level` sur pièces, piliers, murs intérieurs, ouvertures, lampes, conduits (absent : niveau 0) ; migration sans changement des plans existants.
- **Plan 2D** : onglets d'étages en haut (−1, 0, +1, ajouter, dupliquer, supprimer), l'étage du dessous en filigrane, les outils agissent sur l'étage choisi.
- **3D** : chaque étage généré à son altitude ; dalle entre deux étages (sol du dessus, plafond du dessous) percée d'une trémie là où passe une liaison.
- **Liaisons** (PL-6, juste après) : escalier, rampe, ascenseur (plateforme du kit), trappe avec échelle ; conduit vertical entre étages.
- **Coût** : un étage caché (au-dessus de la caméra) ne se dessine pas ; budget compté par étage et au total.

Questions au concepteur :
1. Un seul fichier pour 2 à 3 étages d'abord (plusieurs fichiers plus tard) ?
2. Combien d'étages au plus dans un fichier : 3 ?
3. Première liaison à livrer avec les étages : escalier, ascenseur, trappe avec échelle, ou conduit vertical ?
4. En jeu, l'étage du dessus est-il caché quand le robot est dessous (vue de dessus lisible), ou toujours dessiné ?
5. Dans le plan 2D, l'étage du dessous en filigrane suffit-il pour aligner les murs ?

Réponses (2026-12-10, 3 h 30) : un seul fichier ; 3 étages au plus ; d'abord escalier et conduit entre étages (avec ou sans téléportation), ascenseur et monte-charge plus tard ; étage du dessus caché quand le robot est dessous ; filigrane suffisant.

Livré (lots PL-13a, PL-5a/b, PL-6a, schéma v83) :
- **Schéma** : `floorPlan.storeys` (1 à 3, `{label}`), `storey` (1 ou 2, absent = rez-de-chaussée) sur pièces, piliers, lampes, murs intérieurs, conduits, portes ; `floorPlan.stairs[]` (`x`, `z`, `direction`, `width` 0,8–2 m, 4 au plus). Altitude d'un étage = plus haute pièce de l'étage du dessous (hauteur + sol surélevé) + dalle 15 cm (`storeyElevation`).
- **Génération** (`floor-plan-storeys.ts`) : chaque étage construit seul puis monté à son altitude, ids en double suffixés `-e<k>` ; escalier = forme `stairs` (pente 1/2) + 3 rampes, dalles du sol du dessus et du plafond du dessous découpées sur son emprise ; contrôle : départ dans une pièce de l'étage, arrivée dans une pièce de l'étage du dessus.
- **Plan 2D** : barre groupée (Main, Structure, Passages, Éclairage ; libellés courts, masqués sous 1440 px), onglets d'étages, « + Étage » (copie les pièces de l'étage du dessous), « Retirer l'étage » (dernier seulement), filigrane en pointillés de l'étage du dessous, outil Escalier (E) : posé dans le sens long de la pièce vers son centre, clic sur un escalier = quart de tour, Suppr avec la Main.
- **Réponses du concepteur (2026-12-10, 10 h 41, questions 64 à 66)** : pente 1/2 et largeur 1 m OK ; garde-corps des deux côtés (gardé) ; « + Étage » crée un étage **vide**, à dessiner sur le filigrane (fait : un plan d'étage peut être vide, signalé « aucune pièce » tant qu'il l'est, et rien n'y est construit ; une pièce dessinée reprend les finitions de la dernière pièce du plan).
- **Reste** : étage du dessus caché en jeu (fil Optimisation : masque des pièces par étage), conduit entre étages, test en jeu de la montée.
- Livré ensuite : PL-6b (conduit entre étages par téléportation) et PL-6c (chute d'un étage dans un conduit du dessous, repères d'étage sur le plan). greg (réponse 120) : pas de gaine pour monter ; on ne remonte que par une pente.

## 3. Lots

| Lot | Contenu | Critères |
|---|---|---|
| **PL-9** | ✅ Livré : un mur tracé qui ferme une partie d'une pièce la coupe en pièces distinctes ; PL-9b : nom neutre « Pièce N », les murs intérieurs existants comptent comme bords | Tests purs (`tests/floor-plan-split.test.ts`) ; e2e « un mur ferme un coin » |
| **PL-10** | ✅ Livré : conduits (schéma v63), outil Conduits (D) qui pose les passages bas, conduit trop bas pour R-01 debout, vue robot tenue dedans, trappes commandées, scène `?scene=conduit` ; plafond du jeu 412 ko ([ADR 0139](adr/0139-plafond-du-jeu-conduits.md)) | Tests purs et monde (`tests/floor-plan-ducts.test.ts`) ; e2e `floor-plan-ducts.spec.ts` (tracer, traverser) ; 19,7 images/s dans le conduit (rendu logiciel) |
| **PL-11** | ✅ Livré : téléportation invisible entre deux conduits (schéma v64), outil Téléportation (T), flèche, scène `?scene=conduits-jumeaux` ([ADR 0141](adr/0141-teleportation-cachee-entre-conduits.md)) ; corrige deux défauts de PL-10 (toit invisible en vue robot, coin extérieur ouvert) | Test monde (saut au repère, orientation gardée, rejeu identique) ; validation de la paire ; e2e « la flèche change de destination » ; comparaison d'images avant et après le saut |
| **PL-12** | ✅ Livré : section « Plan d'étage » en haut de l'inspecteur pour tout élément du plan (pièce : nom et style ; pilier : forme et côté ; conduit : hauteur et trappes ; téléportation : arrivée et sens ; portes et lampes : leurs images, déjà là), « Modifier dans le plan » qui ouvre le plan sur l'élément choisi, cadenas des murs, sols et plafonds qui reste ouvert jusqu'à ce qu'on le referme | e2e « régler une pièce et un pilier depuis la 3D » ; verrou testé |
| PL-13 | Barre groupée, PL-2c, PL-2d | e2e (cote saisie, problème cliqué, copier/coller) |
| PL-5 à PL-8 | Niveaux, liaisons verticales, murs, bâtiments en plusieurs documents (docs/23) | Inchangés. Les conduits en hauteur (dans le faux plafond) attendent PL-5 |

Ordre : PL-9, PL-10, PL-12, PL-11, PL-13, puis PL-5. La téléportation passe après les réglages 3D, parce qu'elle a besoin de conduits finis et qu'elle est la plus risquée.

## 4. Réponses du concepteur (2026-12-08)

1. Pièce coupée : **nom neutre** (« Pièce N »). Fait (PL-9b).
2. Un mur intérieur reste permis **tant qu'il ne ferme rien** ; un mur qui ferme une zone avec des murs intérieurs coupe la pièce, et la partie commune devient le mur des deux pièces. Fait (PL-9b).
3. Conduits **au sol**, **section fixe**. Fait.
4. Le joueur **active lui-même le mode compact** pour entrer (conduit trop bas pour R-01 debout) et le désactive lui-même à la sortie. Fait ; la vue robot reste tenue dans le conduit.
5. Téléportation : **emplacement choisi automatiquement**, le meilleur pour l'économie de ressources, en gardant la possibilité d'un labyrinthe plus tard. Pris en compte pour PL-11 : l'auteur relie deux conduits, le moteur choisit la paire de côtés.
6. Cadenas des murs, sols et plafonds en 3D : il **reste ouvert** jusqu'à ce que l'auteur le referme (PL-12).
