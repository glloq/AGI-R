# Inspecteur contextuel — audit et proposition

Statut : décisions du concepteur prises le 2026-12-02 (§ 9, toutes les propositions acceptées) ; INS-1 à INS-6 implémentés et testés (voir [STATUS](STATUS.md), [ADR 0040](adr/0040-inspecteur-contextuel.md)). Audit sur `018087a` (2026-12-02).
Contrats en vigueur, que ce document ne remplace pas : [20 AGI-R Studio](20-agir-studio.md), [25 Inspecteur : apparence, UV et objets spécialisés](25-inspecteur-apparence.md) (lots IA-1 à IA-6), [22 Interactions focalisées](22-interactions-focalisees.md), [33 Réglages niveau](33-modal-reglages-niveau.md).

Demande du concepteur : l'inspecteur (panneau de droite de l'éditeur du Lab) ne doit montrer **que ce qui sert à éditer la carte**. Il a deux sujets principaux :
- l'**apparence** : la texture (simple ou placée par UV), ainsi que les textes et les images ;
- la **mécanique de jeu** : ce que fait l'objet.

Il doit s'adapter au type d'objet choisi, avec des cas particuliers pour le terminal, la porte et les actionneurs. Il doit être plus simple, sans perdre aucune possibilité d'édition.

## 1. Méthode

- Code lu : `apps/studio-markup.ts` (balisage de l'inspecteur), `apps/sandbox-editor.ts` (sections, nom, emplacement, signaux), `apps/entity-fields.ts` (matériau, marquage), `apps/object-panel.ts` (réglages par type, lecture, salle), `content/inspector-profile.ts` (quelles sections pour quel objet), `content/room.ts` (schéma v14 au moment de l'audit, v15 depuis INS-4).
- **Relevé réel** : build statique et Chromium. Dans 8 scènes du Lab (vitrine, portes, logique, kit, lumières, plateformes, lentilles, photo-masques), on a choisi 44 objets, un par type d'objet du catalogue, puis on a relevé chaque section, champ et bouton visibles et fait une capture de l'inspecteur. Le script du relevé est jetable et n'est pas versionné.
- Mesure : la hauteur de l'inspecteur à sa largeur par défaut (294 px), en pixels CSS. L'écran d'édition fait environ 900 px de haut.

## 2. État actuel

### 2.1 Trois couches qui écrivent dans le même panneau

| Couche | Fichier | Ce qu'elle affiche |
|---|---|---|
| Squelette | `studio-markup.ts`, `sandbox-editor.ts` | Nom ; « Apparence » (couleur, champs communs) ; « Interactions » (zone de l'object-panel + Signaux) ; « Emplacement et taille » ; ligne d'état |
| Champs communs | `entity-fields.ts` | Fieldset « Matériau » (faces, vignettes, teinte, motif, rotation, Placer la texture, rugosité, émission, métal) ; fieldset « Marquage peint » (orientation, contenu, texte, symbole, image, œuvre, cadre, document, visibilité, lampe, indice) ; « Plateau et pieds » |
| Réglages du type | `object-panel.ts` | Une section par type (affichage, éclairage, console, disquette, terminal, porte, sortie…), sinon la section générique (champs simples du schéma), puis « Panneau du joueur » (levier, manivelle), « Viser une cible », « Lecture (Inspecter) » pour **tous** les objets |

`inspector-profile.ts` choisit seulement 4 bascules : matériau, couleur, marquage, signaux. Le reste est décidé ailleurs, dans le code de chaque couche. Aucune description unique ne dit « pour ce type, l'inspecteur montre ceci ».

### 2.2 Hauteur mesurée de l'inspecteur

| Objet choisi | Hauteur | Écrans | Ce qui règle vraiment la mécanique |
|---|---|---|---|
| Rien (salle) | 677 px | 0,8 | — |
| Tapis, bibliothèque (kit) | 1 015 px | 1,1 | rien (décor) |
| Interrupteur | 1 392 px | 1,5 | **1 case** (« Allumé au départ ») |
| Plaque de présence, porte ET | 1 366 px | 1,5 | **0 champ** |
| Porte | 1 460 px | 1,6 | 2 champs |
| Sol | 1 652 px | 1,8 | 0 (apparence seulement) |
| Bloc sans matériau (support de panneau) | 1 851 px | 2,1 | 0 |
| Terminal | 1 924 px | 2,1 | 3 champs (+ 2 Ghost Protocol) |
| Console AGI-R | 2 786 px | 3,1 | 42 vignettes + 4 champs |
| Marquage texte « VITRINE AGI-R » | 2 678 px | 3,0 | 1 texte |
| Affiche | 2 913 px | 3,2 | 1 œuvre + 1 cadre |

Pour un interrupteur, la mécanique tient en une case. Elle occupe moins de 5 % de la hauteur. Le reste montre la lecture vide, les signaux **de toute la salle** et l'emplacement.

## 3. Constats

Gravité : 🔴 empêche ou trompe l'édition · 🟠 bruit ou doublon qui ralentit · 🟡 finition.

### 3.1 Transverses

| # | Constat | Gravité | Exemple relevé |
|---|---|---|---|
| T1 | **« Signaux » ne concerne pas l'objet choisi** : la source par défaut est le premier objet de la salle qui a une sortie (« Titre »), la destination la première entrée libre (« Plafonnier / in »), et « Connexion existante » liste les 14 liaisons de la salle sous forme d'identifiants (`ramp-switch → ramp-lamp / in`) | 🔴 | Interrupteur, porte, terminal, console : même contenu |
| T2 | **Doublon complet pour les marquages** : « Apparence › Marquage peint » et « Interactions › Affichage » règlent les mêmes œuvres, cadres et documents, et « Indice nécessaire » apparaît deux fois. « Affichage » propose un éditeur de document même pour un marquage texte ou symbole | 🔴 | Affiche : 3 écrans |
| T3 | **« Lecture (Inspecter) » affichée partout**, vide, avec 4 contrôles et un bouton, y compris pour le sol, un tapis ou une rampe | 🟠 | Les 43 objets relevés, lumières comprises |
| T4 | **Messages de refus affichés comme du contenu** : « Pas de matériau texturé : … réglez sa couleur. » (tous les mécanismes et modèles du kit) ; « Objet à saisir — Décor fixe. Pour qu'il se saisisse… » (sol, tapis, bibliothèque, rampe) | 🟠 | Sol : on y lit qu'un sol n'est pas saisissable |
| T5 | **Deux façons d'appliquer** : la plupart des champs s'appliquent seuls ; terminal, console, disquette, document, lecture et crans du levier exigent un bouton « Appliquer… ». Une modification non appliquée est perdue sans avertissement quand la sélection change | 🔴 | Terminal, console, disquette |
| T6 | **Champs bruts du schéma** dans la section générique : noms JSON (`presses`, `ratio`, `travel`, `halfAngle`), valeurs anglaises (`spherical`, `signal`, `horizontal`, `+z`), radians (« Angle (rad) = 1.5707963267948966 ») | 🟠 | Compteur, transmission, ascenseur, balise, lentille, coulisse |
| T7 | Message de section vide : « Aucun réglage simple : ce mécanisme se règle par ses liaisons (Signaux) **ou en JSON** ». L'éditeur JSON a pourtant été retiré (IA-1) | 🟠 | Voyant, portes logiques, séquence, plaque de présence |
| T8 | Ligne d'état « Mode édition : simulation en pause. Vue : glisser… » toujours en bas de l'inspecteur : c'est une aide de la vue | 🟡 | Tous |
| T9 | Textes d'aide longs sous chaque curseur (rugosité, émission, métal) et en tête de section : ils occupent plus de place que les réglages | 🟡 | Sol, bloc |
| T10 | « Emplacement et taille » est ouvert pour tous les objets et passe donc au même niveau que la mécanique. Il n'a ni rotation ni angle, alors que la vue les règle | 🟡 | Tous |

### 3.2 Apparence

| # | Constat | Gravité |
|---|---|---|
| A1 | Bloc sans matériau : **deux couleurs** l'une sous l'autre, « Couleur » (corps) et « Teinte » (matériau), sans qu'on sache laquelle agit | 🟠 |
| A2 | **La couleur d'un texte ou d'un symbole peint ne se règle pas** : le rendu utilise la couleur de l'entité (`paintMarking(marking, entity.color…)`), mais l'inspecteur masque « Couleur » pour les marquages | 🔴 |
| A3 | Placement de la texture : « Motif (m) » et « Rotation du motif » restent affichés alors qu'un placement « image sur la face » (UV `fit`) les remplace ; le mode n'est visible que dans une phrase de résumé | 🟠 |
| A4 | « Plateau et pieds : le robot passe dessous » (collisions) est rangé dans « Apparence » | 🟡 |
| A5 | Une lumière a ses réglages dans « Interactions › Éclairage », mais sa couleur n'est réglable que par 3 températures. La couleur libre et le style (ampoule, plafonnier, applique, réglette…) sont seulement dans le panneau flottant des lumières, ou absents | 🟠 |

### 3.3 Capacités que l'inspecteur ne permet pas d'éditer

Le schéma les accepte, des scènes livrées les utilisent ou peuvent les utiliser, mais aucun champ de l'éditeur du Lab ne les règle. Toute simplification doit d'abord les rendre éditables.

| Champ du schéma | Objet | Aujourd'hui |
|---|---|---|
| `decal.match` (écran de superposition : image attendue, calage, à travers les miroirs) | Marquage | Rien |
| `decal.document.style` (note ou panneau à touches) | Document | Rien |
| Couleur du texte et du symbole (`entity.color`) | Marquage | Masquée (A2) |
| `item.carry` pour une **disquette** | Disquette | La section Disquette remplace la section Objet à collecter : une disquette ne peut pas être emportée d'une salle à l'autre depuis l'inspecteur |
| `disk.face` (réaction de la console à la lecture) | Disquette | Rien |
| `ai-console.power` (allumée au départ) | Console | Rien |
| `sequence.steps` | Séquence | Rien (liste) |
| `slider.travel` (direction et course) | Coulisse | Rien (vecteur) |
| `light.style`, couleur libre | Lumière | Panneau flottant ou rien |
| `projector.elevation`, `light.yaw/pitch` | Projecteur, spot | Seulement par « Viser une cible » |
| `light-sensor.spectrum`, `receiver.spectrum` absents | Capteurs | Le champ n'apparaît que s'il existe déjà |
| `links[].factor` (rapport d'une liaison d'angle) | Liaisons | Rien |
| `castShadow` | Décor | Rien |

## 4. Matrice actuelle par type d'objet

« Lecture » et « Emplacement et taille » sont présents pour tous les objets relevés ; ils ne sont pas répétés dans le tableau. « Pas de matériau texturé » s'affiche pour 34 d'entre eux.

| Famille | Types | Apparence | Interactions (titre de section) | Verdict |
|---|---|---|---|---|
| Structure et boîtes | sol, mur, plafond, bloc | Matériau complet (+ Couleur si aucun matériau) | « Objet à saisir : Décor fixe… » | Bruit T3, T4, A1 |
| Décor du kit | tapis, bibliothèque, plante… | Couleur + refus | « Objet à saisir » | Bruit T3, T4 |
| Rampe, escalier | rampe | Couleur + refus | « Objet à saisir » | Bruit |
| Marquage | texte, symbole, image, œuvre, document | Marquage peint | **Affichage** (doublon) | T2, A2, `match` absent |
| Lumière | point, spot | — | Éclairage (+ Viser) | A5 |
| Terminal | terminal | Couleur + refus | Terminal + Ghost Protocol, bouton | T5 |
| Console AGI-R | console | Couleur + refus | Console, bouton | T5, `power` absent |
| Disquette | disquette | Couleur + refus | Disquette, bouton | T5, `carry` et `face` absents |
| Objet à collecter, socle | clé, serrure | Couleur + refus | Objet à collecter / Socle | Correct |
| Portes | porte, sortie | Couleur + refus | Porte (direction, distance, « Commandée par ») / Sortie | Correct ; coulisse et ascenseur en générique brut |
| Actionneurs | interrupteur, bouton temporisé, levier, manivelle, compteur | Couleur + refus | Typés (interrupteur, bouton) ou génériques (`presses`, Axe `z`) ; Panneau du joueur pour levier et manivelle | Inégal, T6 |
| Capteurs | plaques, capteur de lumière, détecteur, balise, zone, lecteur photo, matrice | Couleur + refus | Plaque de poids typée, le reste générique | T6, T7 |
| Optique | miroir, lentille, projecteur, filtre, prisme, séparateur, diaphragme | Couleur + refus | « Optique » générique | T6 |
| Logique | ET, OU, NON, XOR, bascule, minuterie, délai, séquence, seuils, sélecteurs | Couleur + refus | « Logique » générique, souvent vide | T7, `steps` absent |
| Mouvement | bloc à pousser, ascenseur, transmission | Couleur + refus | Typé (bloc) ou générique | T6 |

## 5. Proposition : un squelette unique, des fiches par famille

### 5.1 Règles

1. **Une information n'apparaît qu'une fois.** Pas de doublon entre sections (fin de T2).
2. **Pas de section vide ni de refus en contenu.** Une section sans réglage n'est pas affichée. La raison d'une absence (pourquoi un meuble n'a pas de matériau) passe dans une info-bulle sur le titre de la section (fin de T3, T4, T7).
3. **Tout s'applique seul.** Une liste, une case ou un curseur s'applique au changement. Un texte s'applique en quittant le champ ou avec Entrée. Chaque changement fait une étape d'annulation. Il n'y a plus aucun bouton « Appliquer… » (fin de T5).
4. **Le langage du joueur et de l'auteur, jamais celui du JSON.** Des degrés, des secondes, des mètres et des pourcentages ; des libellés français ; des noms d'objets plutôt que des identifiants (fin de T6).
5. **Le contexte d'abord.** Les connexions montrées sont celles de l'objet choisi (fin de T1).
6. **L'expert est replié.** Les finitions (rugosité, émission, métal), Ghost Protocol, les champs optiques fins et les coordonnées sont dans des sous-sections repliées. Leur état replié ou ouvert est retenu par le navigateur.
7. **Aucune capacité perdue.** Un test vérifie que chaque champ du schéma de chaque mécanisme est éditable, ou déclaré « réglé ailleurs » avec l'endroit (vue, plan d'étage, Réglages niveau, panneau des lumières).
8. **L'aide tient en une ligne.** Au-delà, elle passe dans une info-bulle « ? » à côté du champ (fin de T9).

### 5.2 Squelette (même ordre pour tous les objets)

```text
┌─ En-tête ─────────────────────────────────────────────┐
│ [icône de famille]  Nom (éditable)                    │
│ Type en clair (« Interrupteur », « Porte coulissante ») │
├─ 1. Apparence ───────── un seul mode, selon l'objet ───┤
│   Surface | Couleur du modèle | Affichage | Lumière    │
├─ 2. Fonctionnement ──── fiche de la famille ───────────┤
│   état de départ, réglages de jeu, aperçu du joueur    │
├─ 3. Connexions ──────── de CET objet seulement ────────┤
│   Entrées ← …   Sortie → …   + Relier (vue ou liste)   │
├─ 4. Lecture (E) ─────── repliée, sur demande ──────────┤
├─ 5. Place et taille ─── repliée ───────────────────────┤
└────────────────────────────────────────────────────────┘
```

- « Interactions » devient **« Fonctionnement »**. Le nom ne promet plus une interaction du joueur quand il s'agit d'un capteur ou d'une porte logique.
- Une section qui n'a rien pour l'objet disparaît : un tapis n'a qu'Apparence et Place et taille.
- **Rien de choisi** : résumé du niveau, bouton « Réglages niveau… », et « Câblage de la salle » replié (la liste des liaisons, avec des noms d'objets). C'est la seule place de la liste globale (voir Q4).
- **Sélection multiple** (hors périmètre du premier lot) : en-tête « 3 objets », puis seulement les réglages communs (couleur, matériau si tous l'acceptent).

### 5.3 Apparence : quatre modes, choisis par le type d'objet

| Mode | Pour | Contenu |
|---|---|---|
| **Surface** | murs, sols, plafonds, blocs, boîtes | Faces · Matériau · Couleur · Placement · Finition (repliée) |
| **Couleur du modèle** | décor du kit, mécanismes, rampes, escaliers | Une couleur, avec une rangée de couleurs récentes de la salle |
| **Affichage** | marquages et panneaux (textes et images) | Contenu en onglets · Côté affiché · Cadre |
| **Lumière** | lampes, plafonniers, spots | Couleur (libre + Chaud, Neutre, Froid) · Style · Intensité · Portée · Angle du faisceau |

**Surface : la texture, simple ou placée**

```text
Faces       [Toutes] [▢ dessus] [N] [S] [E] [O] [dessous]   ← aussi par clic dans la vue
Matériau    [vignettes : Couleur unie, béton, bois, … textures importées]
Couleur     [■]            (teinte du matériau, ou couleur pleine si « Couleur unie »)
Placement   (•) Motif répété   taille [0,50 m]  rotation [0° ▾]
            ( ) Image ajustée  [Placer sur la face…]  « remplit la face, 15° »
▸ Finition  (rugosité, émission, métal, « Valeurs du matériau »)
```

- **Une seule couleur** : sans matériau, c'est la couleur du corps ; avec un matériau, c'est sa teinte (fin de A1).
- **Le mode de placement est visible et exclusif** : « Motif répété » montre taille et rotation ; « Image ajustée » montre le bouton de la fenêtre UV et son résumé (fin de A3). La fenêtre « Placement de la texture » (IA-5) ne change pas.

**Affichage : les textes et les images**

Un seul éditeur remplace « Marquage peint » et « Affichage » (fin de T2) :

```text
Contenu   [Texte] [Symbole] [Image] [Œuvre] [Document]      ← onglets
  Texte    : texte · couleur · (Q3 : police, taille, fond, alignement, 2–3 lignes)
  Symbole  : vignettes · couleur
  Image    : vignettes des images livrées et importées
  Œuvre    : vignettes · cadre en vignettes
  Document : titre · lignes · style (Note | Panneau à touches) · aperçu
Côté affiché  [Vers −Z ▾]      (proposé à la pose selon le mur ; modifiable)
```

La couleur d'un texte ou d'un symbole redevient réglable (A2). Le style du document devient éditable. Ce qui touche au jeu passe dans Fonctionnement : visibilité, indice nécessaire, écran de superposition.

### 5.4 Fonctionnement : une fiche par famille

Les champs s'appliquent tous seuls. Les états de départ viennent en premier, puis les réglages, puis l'aperçu de ce que verra le joueur. « Commandé par » renvoie à la section Connexions.

**Portes et passages** (cas particulier demandé)

| Type | Fiche |
|---|---|
| Porte | **Ouverture** : Monte, Descend, Glisse vers ±X, Glisse vers ±Z · **Distance** (m) · « S'ouvre quand : *Interrupteur A* » (lien vers Connexions, ou « + Choisir ce qui l'ouvre ») |
| Coulisse ou volet | **Même fiche que la porte** (direction, distance : `travel` devient éditable) · **Angle pour la course complète** (°) · Bloque la lumière |
| Sortie | Verrouillée au départ · « Se déverrouille quand : … » · Mène à : salle suivante (campagne, lecture seule) |
| Ascenseur | **Fonctionnement** : Sur signal, Va-et-vient, Automatique · Course (m) · Vitesse (m/s) · Pause (s) |

**Actionneurs** (cas particulier demandé)

| Type | Fiche |
|---|---|
| Interrupteur | Allumé au départ |
| Bouton temporisé | Reste actif (s) |
| Compteur | **Nombre d'appuis** (au lieu de `presses`) |
| Levier | **Éditeur de crans visuel** : l'arc du panneau du joueur, avec des crans à glisser, « + cran » et « − cran », et les valeurs en degrés. Fini la saisie « −29 ; 0 ; 29 » et son bouton · Pivote autour de X, Y ou Z |
| Manivelle | Nombre de crans · Pivote autour de X, Y ou Z · aperçu du cadran |
| Plaque de présence | Aucun réglage. Une ligne dit ce qu'elle détecte (le robot et les blocs) |
| Plaque de poids | Seuil · aide : poids du robot et des blocs de la salle |
| Socle | Objet attendu (liste des objets de la salle, par leur nom) |

**Terminal** (cas particulier demandé)

```text
Question            [Quel code apparaît quand…        ]
Réponses acceptées  • R1   [×]
                    [+ ajouter une réponse]
Indice (facultatif) [                                  ]
Tester une réponse  [r 1 ] → ✓ acceptée               ← même règle que le jeu (normalizeAnswer)
▸ Ghost Protocol    (affiché seulement si le niveau l'active ;
                     sinon une ligne « Activer dans Réglages niveau »)
```

Le test de réponse évite de lancer le jeu pour vérifier une majuscule ou un espace : il applique la même normalisation que le runtime (`content/answers.ts`).

**Console AGI-R** : Allumée au départ (nouveau) · Visages possibles (vignettes, 16 au plus, compteur « 5 / 16 ») · Visage de repos · Message d'accueil · Disquettes acceptées (par nom).

**Disquette** : Étiquette · **Type** en boutons. Les champs suivent le type :
- Mémoire : texte, image, couleurs d'origine, réaction de la console (`face`, nouveau) ;
- Capacité : capacité accordée ;
- Photo : photo, code, protégée en écriture ;
- Accès, Système, Vierge, Corrompue : texte.

Pour tous les types, **« Emportée d'une salle à l'autre »** est commun avec les objets à collecter (fin du trou `carry`).

**Objets** :
- objet à collecter : emporté entre salles, identifiant partagé, présent au départ, « S'utilise dans : … » ;
- bloc à pousser : poids ;
- décor : « Prise par R-01 » (MAINS-3 ; avant, « Saisissable par la pince »), affiché **seulement** s'il est éligible ; « Le robot passe dessous » (plateau et pieds, qui quitte l'Apparence, A4) ; « Porte une ombre ».

**Affichage (marquage)** : Visibilité (toujours, sous la lampe du robot, sous une lampe de la salle choisie par son nom) · Indice nécessaire · ▸ **Écran de superposition** (nouveau : image attendue, calage automatique, à travers les miroirs).

**Capteurs** : capteur de lumière (lampe du robot, projecteur, **couleur détectée : toutes** par défaut) · détecteur (seuil, couleur) · balise à viser (portée, **demi-angle en degrés**) · lecteur photo (**indice attendu** choisi parmi les indices photo de la salle, et non un code tapé) · matrice (éditeur de grille cliquable 1, 0, ? au lieu de la chaîne `000010000`).

**Optique** : champs typés, avec des libellés français (Sphérique et Cylindrique, Horizontal et Vertical) et des angles en degrés. Les réglages fins (réflexion, transmission, dispersion) sont repliés sous « ▸ Réglages fins ».

**Logique** : un schéma des entrées et de la sortie, puis les seuls réglages utiles :
- bascule et délai : état de départ ;
- minuterie : durée ;
- seuils et fenêtres : en degrés ;
- **séquence** : ordre des entrées, éditable (nouveau).

ET, OU, NON et XOR n'ont pas de section Fonctionnement : leurs connexions suffisent.

**Lumière** : Allumée au départ · Ombres portées (avec la règle du spot unique) · Viser une cible.

### 5.5 Connexions : seulement celles de l'objet

```text
Connexions
  Entrée « in » (oui/non)  ← Interrupteur de la plateforme      [×]
  Sortie (oui/non)         → Plafonnier                          [×]
                           → Porte de la console                 [×]
  [+ Relier dans la vue]  [+ Relier à… ▾]
```

- Les noms des objets, et non leurs identifiants. Un clic sur un nom choisit cet objet.
- Une liaison d'angle montre son **rapport** (`factor`), éditable.
- Une entrée déjà reliée ne se propose plus. La liste « Relier à… » ne propose que les ports compatibles (booléen ou angle).
- Les fiches de Fonctionnement reprennent la ligne utile (« S'ouvre quand : … ») pour qu'on n'ait pas à descendre.

### 5.6 Lecture (E)

Repliée par défaut, et visible seulement si elle a du contenu. Sinon, un lien discret « + Ajouter une fiche de lecture ». Elle disparaît pour la structure (murs, sols, plafonds) et pour les lumières. Elle propose les images livrées et importées, et pas seulement les 12 œuvres. Pour un marquage indice, une ligne rappelle que le joueur le lit déjà de près.

### 5.7 Place et taille

Repliée par défaut. Résumé sur une ligne quand elle est repliée : « 0,16 × 0,12 × 0,10 m à (−5,2 ; 0,36 ; 1,6) ». Elle ajoute l'**angle** (degrés, autour de la verticale) pour les objets qui tournent librement. Pour la structure du plan d'étage, une seule ligne : « Se déplace dans Plan d'étage… » avec un bouton qui l'ouvre.

## 6. Ce qui sort de l'inspecteur

| Élément | Nouvelle place |
|---|---|
| Liste globale des liaisons de la salle | Panneau sans sélection, « Câblage de la salle », replié (voir Q4) ; les fils restent visibles dans la vue |
| « Mode édition : simulation en pause… » | Info-bulle ou aide « ? » de la vue |
| Refus « Pas de matériau texturé… » et « Décor fixe… » | Info-bulle sur le titre de section |
| Textes d'aide des curseurs de finition | Info-bulles « ? » |
| Message « … ou en JSON » | Supprimé |

## 7. Architecture proposée

- **`content/inspector-spec.ts`** remplace `inspector-profile.ts`. C'est une fonction pure et testable : `inspectorSpec(entity, room)` donne le mode d'apparence (`surface`, `model-color`, `display`, `light` ou aucun), la fiche de fonctionnement, les ports de connexion, la lecture (`clue`, `optional` ou aucune) et la place (`free`, `plan` ou `pinned`).
- **`content/mechanism-fields.ts`** : un descripteur par type de mécanisme. Chaque champ y a :
  - son libellé français ;
  - son widget : case, nombre avec unité et conversion degrés ↔ radians, choix avec libellés, liste, référence à un objet filtrée par type ;
  - son groupe : principal ou réglages fins ;
  - son aide en une ligne.

  Ce fichier remplace `fieldNames`, `fieldChoices`, `optionalFields` et `families` d'`object-panel.ts`. Les fiches sur mesure (terminal, console, disquette, affichage, levier) y sont déclarées. Leur widget reste du code dédié.
- **`apps/display-fields.ts`** : l'éditeur Affichage unique. Il réunit le fieldset marquage d'`entity-fields.ts` et `displaySection` d'`object-panel.ts`.
- **Test de couverture** (règle 7) : pour chaque type du schéma `mechanisms`, chaque clé est éditable ou déclarée « réglée ailleurs ». Ajouter un champ au schéma sans l'inspecteur fait échouer le test.
- **Coût** : l'inspecteur reste du DOM, construit à la sélection. Les vignettes et les modules de rendu restent chargés à la demande (docs/32 § 9). Le rendu 3D et la cadence 20/30 FPS ne sont pas touchés. On mesurera le temps de construction du panneau, avec un objectif sous 16 ms hors vignettes.

## 8. Lots

| Lot | Contenu | Tests |
|---|---|---|
| **INS-1 Nettoyage sans perte** ✅ | Connexions filtrées sur l'objet (avec noms et suppression par ligne) ; doublon Marquage/Affichage retiré ; « Objet à saisir » seulement si éligible ; refus et ligne d'état en info-bulles ; Lecture repliée et sur demande ; couleur du texte et du symbole réglable ; « passe dessous » dans Fonctionnement ; « Interactions » renommé « Fonctionnement » | e2e : pour un objet de chaque famille, seules les sections attendues sont visibles ; hauteur de l'interrupteur < 700 px |
| **INS-2 Descripteurs de champs** ✅ | `mechanism-fields.ts`, libellés français, degrés, fin des noms JSON ; champs manquants (§ 3.3) : `presses`, `ratio`, `travel`, `halfAngle`, spectres, `style`, `power`, `disk.face`, `carry` des disquettes, `document.style`, `slider.travel`, `sequence.steps`, `factor` | Unitaire : couverture du schéma ; conversions degrés ↔ radians à l'aller et au retour |
| **INS-3 Apparence Surface** ✅ | Couleur et teinte fusionnées ; placement Motif répété / Image ajustée exclusif ; finition repliée ; sélecteur de faces | Unitaire : couleur sans matériau ↔ teinte ; e2e : placement fit et export |
| **INS-4 Affichage unifié** ✅ | Onglets de contenu, couleur, style du document, écran de superposition (`match`) ; selon Q3, texte enrichi (police, taille, fond, alignement, lignes : **schéma v15** avec migration) | Unitaire : migration ; e2e : un texte coloré exporté et rejoué ; la superposition d'une salle d'optique est inchangée (test de rejeu) |
| **INS-5 Fiches spécialisées** ✅ | Terminal (réponses en liste, test de réponse) ; portes, coulisse, sortie et ascenseur homogènes ; levier (crans à glisser), compteur, plaques ; console ; disquette par type ; matrice en grille ; lecteur photo par indice ; tout sans bouton Appliquer | e2e terminal, porte et levier : modifier, changer de sélection, revenir, la valeur est gardée ; annulation en une étape |
| **INS-6 Connexions dans les fiches** ✅ | « S'ouvre quand », « Se déverrouille quand », « Allume » dans les fiches ; « Câblage de la salle » sans sélection | e2e : relier depuis une porte, puis voir la ligne côté source |
| **INS-7 Documentation** | docs/20 et docs/25 mis à jour, STATUS, ADR « inspecteur par descripteurs » | — |

Ordre : INS-1 d'abord (gain immédiat, aucune donnée touchée), puis INS-2, dont dépendent INS-5 et INS-6. INS-3 et INS-4 peuvent avancer en parallèle d'INS-2.

**INS-1 livré (2026-12-02)**, avec des éléments avancés d'autres lots, car les décisions Q1, Q2, Q4, Q5 et Q6 les rendaient immédiats :
- **Squelette** : nom, type en clair, Apparence, Fonctionnement, Connexions, Lecture (E) repliée, Place et taille repliée avec la taille sur sa ligne de titre. Une section sans rien pour l'objet disparaît. Le refus de matériau et l'aide des faces passent en info-bulle d'« Apparence ». Il n'y a plus de ligne d'état « Mode édition » ni de « Décor fixe ».
- **Connexions de l'objet** (`content/connections.ts`, pur et testé) : entrées avec leur source ou une liste « commandée par », sortie avec ses destinations et « Relier la sortie à », suppression par ligne, noms cliquables. Sans sélection, « Câblage de la salle » est replié.
- **Affichage unique** : le doublon Marquage/Affichage est retiré. Le contenu est dans Apparence ; visibilité et indice sont dans Fonctionnement. La couleur d'un texte ou d'un symbole est réglable, le style du document aussi (Note ou Panneau).
- **Plus de bouton « Appliquer »** : terminal, console, disquette, crans du levier et lecture s'appliquent seuls (INS-5 en partie).
- **Capacités rendues éditables** : disquette emportée d'une salle à l'autre, console allumée au départ, style du document (INS-2 en partie).
- **Défaut corrigé** : modifier l'apparence d'un affichage effaçait son écran de superposition (`match`). Le mécanisme garde désormais les champs que le panneau ne montre pas.

Hauteur mesurée de l'inspecteur, avant → après, à 294 px de large :

| Objet | Avant | Après |
|---|---|---|
| Interrupteur | 1 392 px | 646 px |
| Porte | 1 460 px | 636 px |
| Terminal | 1 924 px | 842 px |
| Sol | 1 652 px | 568 px |
| Bibliothèque (kit) | 1 015 px | 279 px |
| Affiche | 2 913 px | 1 014 px |
| Marquage texte | 2 678 px | 832 px |
| Console AGI-R | 2 786 px | 1 952 px |
| Disquette | 1 723 px | 1 103 px |

**INS-2 livré (2026-12-02)** :
- **`content/mechanism-fields.ts`** décrit chaque champ de chaque mécanisme : libellé français, unité, conversion (degrés affichés et radians stockés, pourcentages et fractions), réglage fin replié, condition d'affichage. Un champ peut aussi être réglé par une section dédiée (`custom`) ou ailleurs dans le panneau (`elsewhere`, avec l'endroit).
- **La couverture est double.**
  - Le type TypeScript exige une entrée pour chaque clé de chaque mécanisme.
  - `tests/mechanism-fields.test.ts` compare aux clés du schéma zod lui-même. Il vérifie aussi que chaque valeur des scènes livrées tient dans la plage de son champ.
- **Section générique réécrite sur les descripteurs** : cases, nombres avec unité et contrôle de plage, listes aux libellés français, textes et identifiants, ordre d'une séquence (+ A, + B, + C, retirer), ouverture d'une coulisse (direction et distance, comme la porte), transmission par canal d'un filtre. Le titre de section est le nom du type (« Lentille », « Compteur »), et non plus une famille.
- **Sections dédiées complétées** :
  - lumière : type ponctuelle ou spot, luminaire, direction et inclinaison du spot ;
  - disquette : réaction de la console ;
  - matrice photosensible : grille cliquable, colonnes et lignes qui gardent chaque case à sa place ;
  - affichage : écran de superposition (image attendue, calage, à travers les miroirs). C'était prévu pour INS-4.
- **Défaut corrigé** : un clic sur un bouton du panneau (séquence, case de matrice) ne redessinait pas le panneau, qui gardait l'ancien état tant que le bouton avait le focus.
- Le rapport des liaisons d'angle (`factor`) reste pour INS-6.

**INS-4 livré (2026-12-02)**, texte enrichi des affichages ([ADR 0041](adr/0041-texte-des-affichages-v15.md)) :
- **Schéma v15.**
  - Le texte d'un affichage passe d'une ligne de 24 caractères à 4 lignes de 40 caractères.
  - `textStyle` est facultatif : police (sans empattement, avec empattement, machine à écrire, toutes des polices système), gras, alignement, taille (20–100 % du plus grand texte qui tient), plaque de fond (couleur).
  - La migration v14 → v15 ne change que la version. Les anciens textes sont dessinés à l'identique et l'empreinte de rejeu est inchangée (testé).
- **Rendu** (`rendering/surfaces/marking.ts`) : lignes centrées verticalement, taille commune ajustée à la ligne la plus large, plaque sur toute la face. Un texte de plusieurs lignes est dessiné en 512 px au lieu de 256 pour rester lisible comme indice. La vue de lecture (E) garde le texte net et ses retours à la ligne.
- **Inspecteur**, adapté à l'usage (Q3) : six styles prêts. Chacun règle la police, l'alignement, la taille, la plaque et la couleur du texte :
  - Peint : le style d'origine, sans `textStyle` enregistré ;
  - Panneau : fond bleu, lettres blanches ;
  - Danger : fond jaune, lettres noires ;
  - Étiquette : écriture machine sur fond clair ;
  - Plaque gravée : laiton, avec empattement ;
  - Écran : vert sur fond sombre.

  Viennent ensuite les réglages fins (police, alignement, gras, taille, plaque) et la couleur du texte. Passer au contenu Texte propose « Texte » au lieu d'une erreur de schéma.
- **Défaut corrigé** : la valeur des curseurs de l'inspecteur flottait par-dessus leur libellé (style global d'`output`).
- Le contenu se choisit toujours dans une liste, et non dans des onglets. L'écran de superposition, la couleur et le style du document ont été livrés en INS-1 et INS-2.

**INS-5 livré (2026-12-02)** :
- **Terminal** :
  - une ligne par réponse acceptée, avec ×, et « + Ajouter une réponse » (12 au plus, une au moins) ;
  - « Tester une réponse » donne aussitôt le verdict du jeu (même règle `normalizeAnswer` : casse, espaces et composition Unicode ignorés) : acceptée, ancien code Ghost Protocol (si le niveau l'active), ou refusée ;
  - Ghost Protocol reste replié.
- **Levier** : dans l'aperçu du panneau du joueur, on choisit un cran (clic, glisser ou flèches), puis on le règle au curseur, en degrés. « + Cran après celui-ci » et « Retirer ce cran » complètent l'édition. Les crans restent strictement croissants, à 1° au moins l'un de l'autre, entre 2 et 12, dans ±180° (`moveDetent`, `addDetent`, `removeDetent`, purs et testés). La saisie de tous les crans à la fois reste possible.
- **Portes** : « S'ouvre quand : … » pour une porte, « Se déverrouille quand : … » pour une sortie verrouillée, avec le nom de la commande.
- **Mécanismes sans réglage** (plaque, zone, voyant, portes logiques, sélecteurs, somme d'angles) : une ligne dit ce qu'ils font. Un test vérifie que chacun en a une.
- **Défaut corrigé** : « Lecture (E) » pouvait rester masquée quand le panneau se remplissait après la sélection (elle ne se réaffichait jamais).

**INS-3 livré (2026-12-02)** :
- **Une seule couleur à l'écran.** Sans matériau, c'est la couleur du corps. Avec un matériau, c'est « Couleur du matériau », sa teinte (blanc : ses couleurs d'origine).
- **Placement exclusif** : « Motif répété » montre la taille du motif et sa rotation ; « Image ajustée à la face » les masque, car le moteur les ignore alors (`content/uv.ts`). Passer en image ajustée enregistre `uv: { mode: 'fit' }` ; revenir au motif retire le placement. « Placer la texture… » (fenêtre UV) reste offert dans les deux modes pour le décalage, l'échelle, l'angle et le miroir.
- Sans matériau, ni teinte ni placement ne s'affichent.
- La sélection des faces reste une liste (et un clic dans la vue). Le schéma de cube cliquable du § 5.3 n'est pas fait.

**INS-6 livré (2026-12-02)** :
- **La ligne utile du câblage est dans la fiche** : « S'allume quand » (lumière, voyant, projecteur commandé), « Monte quand » (ascenseur sur signal), « Se met en place quand » (filtre commandé), « Suit l'angle de » (coulisse, miroir, lentille, diaphragme, séparateur, prisme, transmission, seuils). Les portes et sorties avaient la leur depuis INS-5.
- *(Retiré par SN-2, [docs/35](35-signaux-crans-et-nombres.md) : les liaisons portent des nombres et les pièces leurs positions.)* **Rapport d'une liaison d'angle** (`links[].factor`) éditable dans Connexions, aux deux bouts de la liaison : l'angle reçu vaut celui de la source multiplié par le rapport (−16 à 16, négatif : sens inverse, 0 refusé). 1 n'est pas enregistré. Une liaison oui/non n'a pas de rapport.

Tous les lots du § 8 sont livrés. Restent hors lots, à décider : la sélection multiple dans l'inspecteur (§ 5.2), le cube de faces cliquable (§ 5.3), l'angle libre dans Place et taille (§ 5.7) et le temps de construction du panneau, non mesuré (§ 7).

## 9. Décisions du concepteur (2026-12-02)

Toutes les propositions sont acceptées. Pour Q3, le concepteur précise : enrichir le texte pour l'adapter à chaque usage.

| # | Question | Décision |
|---|---|---|
| Q1 | « Place et taille » repliée par défaut ? | Oui, avec un résumé sur une ligne. La vue (flèches, poignées) reste l'outil principal du placement |
| Q2 | La fiche de lecture (E), sur tous les objets ou sur certaines familles ? | Sur demande (« + Ajouter »), pour tout sauf la structure et les lumières |
| Q3 | Textes des panneaux : style enrichi (police, taille, fond, alignement, 2–3 lignes) dès INS-4, ou seulement la couleur pour l'instant ? | Dès INS-4 : c'est l'un des deux sujets principaux de la demande. Il faut le schéma v15 |
| Q4 | La liste de toutes les liaisons de la salle : la garder (panneau sans sélection, repliée) ou la retirer (fils dans la vue, connexions par objet) ? | La garder repliée dans le panneau sans sélection, pour relire un niveau |
| Q5 | Finitions (rugosité, émission, métal) repliées par défaut ? | Oui. Le matériau donne déjà des valeurs justes |
| Q6 | « Interactions » renommé « Fonctionnement » ? | Oui (capteurs et logique n'ont pas d'interaction du joueur) |
