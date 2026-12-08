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

**Modèle** : un nouvel élément du plan, `floorPlan.ducts[]` : un chemin orthogonal (comme un mur intérieur), d'une section fixe (intérieur 0,6 m de large, 0,5 m de haut) posé au sol. Ses bouts s'ouvrent sur une pièce par un passage bas (`crawl`) ou une **trappe**.

**Génération** : sol, deux parois et plafond du conduit (boîtes alignées, comme les murs), aspect « tôle de ventilation ». Un conduit traverse les murs qu'il croise (le mur est percé à sa section). Il compte dans le budget de 110 éléments.

**Règle de jeu, dans le runtime et pas par salle** : un volume « conduit » généré le long du chemin. Tant que le robot y est :
- il passe en **mode compact** (même si la salle ne l'autorise pas ailleurs), et ne peut pas en sortir ;
- la caméra passe en **vue robot** ; à la sortie, elle revient à la vue d'avant ;
- la hauteur du conduit (0,5 m) suffit au mode compact et pas au robot debout : la collision le confirme.

**Trappe commandée** : une option de l'ouverture au bout du conduit. Fermée, elle attend un signal (câblé dans Automatiser), comme une porte « S'ouvre à l'approche » décochée.

**Plan 2D** : un outil **Conduits** (touche D) qui se trace comme un mur intérieur (un clic par angle, Entrée). Là où le tracé traverse un mur, un passage bas de 60 × 50 cm est posé tout seul. Le conduit est dessiné en bande verte sous ses parois ; sa barre règle les trappes des deux bouts et le supprime (ses passages bas restent).

**Livré (PL-10)** : `content/floor-plan-ducts.ts` (validation, génération : deux parois et un toit par côté, coupés dans l'épaisseur des murs traversés ; trappe = battant qui monte sur un signal ; volume `zone` + `duct` qui commence 25 cm avant chaque bouche). Règle dans `World` : à l'entrée, mode compact même s'il n'est pas autorisé par la salle, M refusé (« impossible dans un conduit ») ; à la sortie, retour au mode d'avant dès qu'il tient ; l'instantané garde le mode à rendre (`duct`). La session impose la vue robot (Q et Échap sans effet) et rend la vue d'avant. Limite : la trappe monte à travers le toit du conduit (visible de l'extérieur pendant qu'elle est ouverte).

### 2.3 Téléportation invisible (étude, PL-11)

Principe : deux tronçons de conduit **identiques** (même section, même longueur visible, même éclairage, mêmes coudes). Le robot qui franchit un repère dans le tronçon A se retrouve au point correspondant du tronçon B, même orientation, même vitesse. Rien ne bouge à l'image parce que ce que la vue montre est le même des deux côtés.

Conditions pour que ça ne se voie pas :
1. **Placer le saut juste après un coude** : en vue robot dans 0,5 m de haut, on ne voit qu'un mètre ou deux après un coude. Le plan impose un coude dans chaque tronçon et le même nombre de mètres après lui jusqu'au repère.
2. **Même apparence** : les deux tronçons sont générés à l'identique (même matériau, même lampe « trace » ou aucune). Le plan refuse une paire qui ne correspond pas (longueur, sens du coude).
3. **Pas d'objet visible du saut** : la vue robot dans un conduit ne montre que le conduit ; les objets dans la portée visible des deux côtés sont signalés par la validation.
4. **Déterministe** : le saut est une action du monde (comme une sortie), rejouable ; l'instantané garde la position après le saut.

**Plan 2D** : une flèche de A vers B. Glisser sa pointe sur un autre conduit change la destination ; la barre de la flèche règle « dans un sens » ou « dans les deux ». Les conduits reliés partagent une couleur.

Limite : la téléportation reste dans un même document (même salle). Entre deux salles, une sortie ordinaire existe déjà (PL-8 la générera).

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

## 3. Lots

| Lot | Contenu | Critères |
|---|---|---|
| **PL-9** | ✅ Livré : un mur tracé qui ferme une partie d'une pièce la coupe en pièces distinctes | Tests purs (`tests/floor-plan-split.test.ts`) ; e2e « un mur ferme un coin » |
| **PL-10** | ✅ Livré : conduits (schéma v63), outil Conduits (D) qui pose les passages bas, volume qui impose compact + vue robot, trappes commandées, scène `?scene=conduit` ; plafond du jeu 412 ko ([ADR 0139](adr/0139-plafond-du-jeu-conduits.md)) | Tests purs et monde (`tests/floor-plan-ducts.test.ts`) ; e2e `floor-plan-ducts.spec.ts` (tracer, traverser) ; 19,7 images/s dans le conduit (rendu logiciel) |
| PL-11 | Téléportation invisible entre deux conduits, flèche éditable | Test monde (saut au repère, orientation gardée, rejeu identique) ; validation de la paire ; e2e « la flèche change de destination » ; comparaison d'images avant et après le saut |
| PL-12 | Réglages du plan dans l'inspecteur 3D, verrou visible, « Modifier dans le plan » | e2e « régler une pièce et un pilier depuis la 3D » ; verrou testé |
| PL-13 | Barre groupée, PL-2c, PL-2d | e2e (cote saisie, problème cliqué, copier/coller) |
| PL-5 à PL-8 | Niveaux, liaisons verticales, murs, bâtiments en plusieurs documents (docs/23) | Inchangés. Les conduits en hauteur (dans le faux plafond) attendent PL-5 |

Ordre : PL-9, PL-10, PL-12, PL-11, PL-13, puis PL-5. La téléportation passe après les réglages 3D, parce qu'elle a besoin de conduits finis et qu'elle est la plus risquée.

## 4. Questions pour le concepteur

PL-9 (découpe) :
1. La plus grande partie garde le nom, l'autre s'appelle « Nom (2) ». Préférez-vous que la nouvelle pièce prenne un nom neutre (« Pièce 3 ») ?
2. Les murs intérieurs déjà posés ne comptent pas encore comme bord : un mur neuf qui s'appuie sur un mur intérieur ne coupe pas la pièce. Faut-il qu'il le fasse (le mur intérieur deviendrait alors un vrai mur de pièce) ?

PL-10 (conduits) :
3. Conduits au sol seulement pour commencer (les conduits dans le faux plafond attendent les niveaux, PL-5) : d'accord ?
4. Section fixe 0,6 × 0,5 m, ou réglable par conduit ?
5. Dans le conduit, mode compact et vue robot **imposés**, puis retour à la vue d'avant en sortant : est-ce le comportement voulu, ou la vue robot reste-t-elle au choix du joueur ?

PL-11 (téléportation) :
6. Le saut toujours juste après un coude imposé par le plan : acceptable pour le design, ou voulez-vous aussi des sauts en ligne droite (plus visibles) ?
7. Flèche dans un seul sens par défaut, ou dans les deux ?

PL-12 (3D) :
8. Le verrou des murs, sols et plafonds : un cadenas dans l'inspecteur qui se referme quand on change de sélection, ou un réglage qui reste ouvert jusqu'à ce qu'on le referme ?
