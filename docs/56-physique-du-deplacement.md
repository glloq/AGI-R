# 56 — Physique du déplacement et vivacité de R‑01 (lots PHY‑01 à PHY‑11)

Date : 2026-12-07. Décisions : [ADR 0132](adr/0132-physique-du-deplacement.md) (architecture), [ADR 0133](adr/0133-plafond-du-jeu-physique.md) (plafond du jeu, appliqué à la fusion sur `main`). Numéros pris à la fusion : sur la branche ce document était le 54, le schéma le v55, les ADR 0129 et 0130. Suite de l'[ADR 0086](adr/0086-poussee-au-contact.md) (poussée au contact). Contrat de performance : [docs/03](03-performance.md).

**État : implémenté, testé (unitaire, intégration, navigateur en rendu logiciel), mesuré sous Node sur la machine de développement. Non qualifié sur matériel.**

Ce document tient lieu d'audit (§ 1), de description du modèle (§ 2 à 8), de guide d'auteur (§ 9), de procédure de qualification (§ 10 à 12) et de bilan (§ 13 à 15).

## 2. Principe

Le moteur reste **cinématique** : une position, un cap, une hauteur de sol, des boîtes alignées. Aucun moteur physique générique, aucun solveur de corps rigides, aucune collision mesh‑mesh, aucun raycast Three.js. Trois ajouts :

1. le **sol décide** de ce que les chenilles obtiennent (adhérence, friction, pente) ;
2. le **centre de gravité** décide si un bord porte encore le robot ;
3. les **blocs** qui le demandent ont une masse, une inertie et une gravité.

Tout ce qui ne change pas le jeu (inclinaison de la coque, vibrations, rebond) est **visuel** et ne coûte rien à l'arrêt.

Règle de non‑régression : sur la surface de référence (béton), à plat, au sol et sans glissade en cours, le pas suit **exactement** l'ancien chemin de code. Le sol de base et toute entité sans `physics` sont cette surface.

## 3. Conduite (PHY‑02)

`TrackedDrive` sépare le moteur et le sol.

- **Moteur** (`advance`) : inchangé. La pente et la résistance du sol ne font que borner la vitesse de pointe.
- **Sol** (`slide`) : la vitesse réelle rejoint celle des chenilles à `TRACTION × adhérence` (6 m/s² sur béton). Quand il faut ralentir, c'est la friction qui compte. En l'air : 60 % (3,6 m/s², de quoi finir un saut sur place vers une marche).

Ce que le joueur voit :

| Effet | Cause |
|---|---|
| Départ patiné sur glace ou huile | l'adhérence borne l'accélération ; les chenilles tournent plus vite que le robot n'avance (crampons animés) |
| Freinage long | la friction borne la décélération |
| Dérapage en virage | la vitesse réelle garde sa direction pendant que les chenilles tournent |
| Vitesse de pointe réduite | `drag` du sol (gravier : −20 %) |
| Montée plus lente, descente plus rapide | `slopeFactor` : montée `1 − climb × sinus`, plancher 0,2 ; descente jusqu'à +30 % |
| Glissade sur pente | si `sinus > adhérence × cosinus`, la gravité tire : `g × (sinus − friction × cosinus)` |
| Glisse le long d'un mur | collisions axe par axe inchangées ; la glissade reprend la vitesse réellement parcourue |

L'approche automatique d'un terminal (`approachStep`) reste un déplacement guidé : elle ne dérape pas, mais subit collisions et équilibre. Les trajets de cinématique passent par les chenilles, donc par le sol.

## 4. Appuis, équilibre et bords (PHY‑03)

### 4.1 Contact

`groundContact` rend la hauteur du sol **et le corps qui la donne**, sans recherche de plus : c'est la requête que `settle` faisait déjà. De ce corps viennent le matériau, la normale (rampe) et le support de l'équilibre. Entre corps de même hauteur (dalles voisines), celui sous le centre du robot gagne.

### 4.2 Équilibre

Regardé seulement au‑dessus du sol de base, hors rampe et hors saut.

- Le robot tient tant que le point sous son **centre de gravité** a un sol à moins d'une marche. Il peut donc dépasser un bord de près de la moitié de sa longueur.
- À vitesse, ce point **devance** le robot de `lead × vitesse` : arriver vite sur un bord est plus risqué que s'y arrêter.
- Passé le bord, il **vacille** pendant `tip` secondes (selon le mode). Reculer à temps le rattrape ; la marge se regagne en 0,3 s. C'est l'hystérésis : pas de bascule sur un simple frôlement, pas de règle rigide des 50 %.
- Sinon il **bascule** : il glisse hors de son support à 0,9 m/s jusqu'à ce que son empreinte le quitte, puis la gravité fait le reste. Jamais à travers un mur.

Deux dalles jointives, une marche basse, un ascenseur à quai ne font pas vaciller : le point a un sol.

**Conséquence dans la campagne (« Puits des niveaux »).** Le lest de la mezzanine se pousse dans le vide par l'ouverture du garde‑corps. Dès qu'il tombe, plus rien ne retient R‑01, qui roule encore une quinzaine de centimètres sur son élan. Selon l'instant où la touche est relâchée, son centre s'arrête entre 15 cm avant le bord et 5 cm après (dans le navigateur, sur 12 décalages d'horloge : x de 1,152 à 1,349 pour un bord à 1,2 ; un cas sur douze au‑delà). Avant la physique, il restait posé là, le centre dans le vide. Maintenant il vacille, puis bascule après `tip` s'il ne recule pas, et retombe sur le lest 1,2 m plus bas. Ce n'est pas une impasse : la plaque est enfoncée et la sortie est à ce niveau (`tests/levels-room.test.ts`, deux tests). Le parcours navigateur de la campagne recule du bord après la poussée, comme un joueur.

### 4.3 `BASE_FLOOR`

Étudié, **gardé** : toutes les salles existantes s'appuient sur ce sol implicite en béton à y = 0. De vrais vides (fosses) demanderaient de le retirer salle par salle, avec migration ; hors périmètre, noté au § 15.

## 5. Réactions visuelles (PHY‑04)

`DriveFeel` (`src/runtime/drive-feel.ts`) lit la télémétrie `World.motion` et rend une pose **ajoutée** à celle des humeurs, sur les mêmes articulations. Aucun mesh, aucun clip, rien dans la sauvegarde.

| Réaction | Source |
|---|---|
| Se cabre au départ, pique au freinage | accélération réelle le long du cap |
| Penche en virage et en dérapage | vitesse × rotation, vitesse latérale |
| Penche vers le vide au bord | `teeter` et sa direction |
| Vibre sur sol rugueux | `rough` au‑delà de 0,25, fonction du temps seul |
| S'écrase à la réception | durée de chute, moins sur sol amorti (`damping`) |
| La tête compense 60 % | pour garder le regard stable |
| Crampons qui patinent | `motion.spin` : écart chenilles / sol |
| Peur au bord, surprise en dérapage | réactions `fear` et `surprise` existantes |

À l'arrêt, `update` ne calcule rien et rend `undefined` : aucune image n'est demandée. « Animations réduites » et la vue robot la coupent. Elle ne touche ni les lasers, ni la caméra, ni les collisions, ni le projecteur : ils lisent la position logique. Le contour et les aplats du mode BD suivent la pose comme pour les humeurs.

## 6. Les trois modes (PHY‑05)

`ROBOT_MODES[mode].drive` dans `robot-body.ts` :

| | Tank compact | Tank debout | Humanoïde |
|---|---|---|---|
| Centre de gravité (`cog`, m) | 0,12 | 0,20 | 0,38 |
| Adhérence (`grip`, ×) | 1,15 | 1 | 0,85 |
| Perte en montée (`climb`) | 0,45 | 0,6 | 0,9 |
| Poussée (`push`, kg) | 60 | 40 | 25 |
| Avance du centre de gravité (`lead`, s) | 0,03 | 0,06 | 0,12 |
| Délai avant bascule (`tip`, s) | 0,5 | 0,35 | 0,22 |
| Amplitude des réactions (`lean`) | 0,6 | 1 | 1,5 |

Le compact est stable, lent à basculer et fort ; l'humanoïde est expressif, glisse plus tôt et bascule vite. Sur béton à plat, les trois roulent comme avant.

Écarté : une pente maximale par mode. Elle aurait fermé des escaliers à l'humanoïde dans des salles existantes.

## 7. Matériaux physiques (PHY‑01)

Schéma **v60** : `entity.physics`, optionnel. Indépendant du matériau graphique.

| Preset | Adhérence | Friction | Résistance | Amortissement | Rugosité |
|---|---|---|---|---|---|
| Béton (référence) | 1 | 1 | 0 | 0,6 | 0,2 |
| Métal | 0,85 | 0,8 | 0 | 0,4 | 0,1 |
| Métal poli | 0,6 | 0,5 | 0 | 0,3 | 0 |
| Métal huileux | 0,25 | 0,15 | 0 | 0,3 | 0 |
| Bois | 0,9 | 0,9 | 0,02 | 0,7 | 0,2 |
| Caoutchouc | 1,3 | 1,3 | 0,05 | 0,9 | 0,1 |
| Glace | 0,15 | 0,06 | 0 | 0,2 | 0 |
| Plastique | 0,75 | 0,65 | 0 | 0,5 | 0,05 |
| Gravier | 0,8 | 0,9 | 0,2 | 0,8 | 0,8 |
| Surface personnalisée | valeurs du béton, à régler | | | | |

- **Stockage** : seul ce qui diffère du preset et des valeurs par défaut est écrit. Béton sans réglage : pas de `physics` du tout.
- **Résolution** : une fois par salle, au chargement. Une salle sans `physics` ne consulte jamais la table.
- **Combinaison** de deux surfaces en contact (bloc sur sol) : la plus glissante décide (minimum de l'adhérence et de la friction), les résistances s'ajoutent (plafond 0,9), l'amortissement et la rugosité prennent le maximum.
- **`support: false`** : un solide bas (moins de 7 cm) n'est plus franchi en roulant ; il arrête, comme un rail.
- **Écarté** : la restitution (rebond). Rien ne rebondit dans le jeu ; le rebond de la coque est visuel (`damping`).

## 8. Blocs poussés (PHY‑06, PHY‑07)

Un bloc **sans `physics`** se pousse exactement comme avant (ADR 0086). Dès qu'il en porte un, il a une dynamique :

| Réglage | Effet |
|---|---|
| `mass` (kg) | Démarrer : `masse × adhérence + seuil` ≤ poussée du mode. Entretenir : `masse × friction`. Vitesse : part de 0,45 m/s, entre 25 % et 100 %. Vide : tous les modes poussent. |
| `resistance` | part de la vitesse perdue par le bloc lui‑même |
| `threshold` (kg) | effort de décollage ajouté |
| `inertia` (0 à 1) | part de sa vitesse gardée quand R‑01 le lâche ; il glisse ensuite selon la friction |
| `gravity` | bascule quand son centre dépasse un bord, puis chute progressive. Sinon : posé d'un coup, comme avant. |
| `slide` | repose sur les rampes et les dévale si la pente dépasse l'adhérence |
| `carry: false` | ce qui est posé dessus reste sur place |
| matériau | surface de contact du bloc, combinée à celle du sol |

Gardés : le poids logique `weight` (plaques), le pas de E de 2 à 10 cm (exact, refusé si le bloc est trop lourd), l'empilement, les convoyeurs, les ombres `PushedShadows`.

**Sommeil** : un bloc au repos n'est dans aucune liste parcourue. Aucun bloc éveillé : `advance` n'est pas appelé.

Non fait, et absent de l'interface : poussée en chaîne, rotation et renversement des blocs. Un bloc reste aligné sur les axes, y compris sur une rampe.

## 9. Guide d'auteur : « Propriétés physiques »

Lab, inspecteur, section **Config Mesh**, sous « Comportement physique », avant « Apparence ». Repliée ; son titre donne le matériau.

1. Choisir un **matériau physique**. Les valeurs du preset s'affichent en grisé : elles ne sont pas stockées.
2. Au besoin, saisir une adhérence, une friction ou une résistance. « Valeurs du preset » y revient.
3. Pour un bloc à pousser : masse, résistance, seuil, inertie, gravité, glissement. Le poids logique et le pas de E restent dans « Fonctionnement ».
4. « Réglages avancés » : amortissement, rugosité, « Sert de support », « Emporte ce qui est posé dessus ».

- N'apparaît que ce que le moteur utilise pour l'objet : rien pour un objet visuel ou un déclencheur ; pas de réglages de bloc pour un décor fixe.
- Sélection multiple : la modification s'applique à tous les objets qui l'acceptent ; les valeurs différentes s'affichent « mixte ».
- Une modification = une étape d'annulation. Duplication, import et export gardent `physics`.
- Convertir un objet (bloc → statique, solide → visuel) retire les propriétés devenues sans objet.
- Un asset du kit ajouté depuis le catalogue arrive avec son matériau (plateformes et armoires en métal, caisses et palettes en bois).
- Le sol d'une pièce du plan garde son matériau quand le plan est redessiné.

Conseils : gardez le béton partout où la conduite doit rester classique ; réservez huile et glace à des zones courtes et lisibles (couleur, motif) ; un bloc de plus de 25 kg ferme un passage à l'humanoïde, de plus de 40 kg au tank debout.

## 10. Diagnostic du Lab (PHY‑10)

« Analyser et optimiser », onglet **Mesures**, « Afficher le diagnostic physique ». Reste affiché après la fermeture.

- Dans la vue : appuis des chenilles (vert portés, rouge dans le vide), polygone d'appui, centre de gravité et son aplomb, normale du sol sur une rampe, vitesse demandée (gris) et réelle (cyan), blocs dynamiques (orange éveillés, gris endormis, croix rouge si le mode ne peut pas les démarrer).
- En texte : état (au repos, roule, pousse, glisse, en équilibre au bord, bascule, en l'air), support, appuis, équilibre, vitesses, adhérence et friction, blocs éveillés, effort du bloc poussé, compteurs de requêtes de sol et de tests de blocs.

La sonde (`physics-probe.ts`) est lue par la couche de débogage, chargée à la demande : le jeu ne l'importe pas. Elle n'est relue que si le monde a changé.

## 11. Optimisations Ultra Low Resources (PHY‑08)

- Pas fixe de 30 Hz, rendu 20 images/s, plafond 30 : inchangés. Aucun rendu supplémentaire.
- Chemin rapide à plat sur béton : l'ancien code, sans appel de `slide`.
- Le contact vient de la requête de sol déjà faite ; matériau et normale sans recherche.
- Équilibre : seulement au‑dessus du sol de base ; une requête de plus seulement quand le centre de gravité sort de son support.
- `trackSamples` en cache tant que rien n'a bougé : 4 requêtes de sol par image en moins à l'arrêt.
- Blocs endormis : hors de toute boucle. Surfaces combinées gardées tant que le bloc ne change pas de support.
- Télémétrie écrite dans un objet réutilisé ; aucune allocation ajoutée par pas hors poussée.
- Aucune géométrie, texture, passe GPU ni appel de dessin ajoutés en jeu. Aucune dépendance.
- Pas de grille spatiale : aucune mesure ne la justifie (§ 13).

### 11.1 Seconde passe : ce que le profil a montré

Après les lots, deux profils ont été relevés : les allocations d'un pas par fonction (`npm run bench:alloc`) et le JavaScript de dix secondes de conduite dans un navigateur (scène « physique », build non minifié).

**Constat.** Le JavaScript occupe environ 5 % du temps d'une image en rendu logiciel ; le reste est le rendu natif. Dans ces 5 %, trois gaspillages, tous antérieurs à la physique :

| Gaspillage | Cause | Correction |
|---|---|---|
| Une copie de position par corps mobile et par test de sol ou de mur | `World.position` reconstruit un triplet ; un bloc poussé n'est jamais « immobile » pour `where` | `where` rend la place enregistrée du bloc, sans copie (ces places sont remplacées, jamais modifiées) |
| Un itérateur alloué par test | paramètres et tailles déstructurés (`[cx, cy, cz]`) dans `surfaceUnder`, `hits`, `position` | lecture par indice |
| Scène optique retracée et graphe de signaux réévalué à chaque pas où un bloc bouge | `commitOutputs(…, true)` relance tout, même sans optique dans la salle | salle sans émetteur, miroir, lentille, filtre, séparateur, prisme, diaphragme ni récepteur : rien n'est retracé ; si aucune sortie n'a changé, le graphe n'est pas relu |
| Programme de shader recherché deux fois par image, dans toutes les salles | les crampons instanciés de R‑01 partageaient le matériau du corps (instancié, puis non) | un matériau propre aux crampons ; même nombre de programmes, d'appels de dessin et de triangles |

**Effet mesuré** (Node, machine de développement ; chiffres dans [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md)) : salle chargée au repos 9,2 → 4,4 µs par pas et 22 → 1,5 ko alloués ; en poussée 157 → 90 µs et 229 → 10 ko ; 104 scènes : −13 % au moins sur le pas, empreintes toutes identiques.

**Examiné, non changé.**

- *Animation de R‑01* : des transformations sur quelques groupes et des ressorts ; `updateMood` pèse 5 ms sur 10 s. Un squelette ou des cibles de morphing coûteraient plus. Rien de moins cher n'existe à comportement égal.
- *Matrices de Three.js* (`updateMatrixWorld`, 17 à 30 ms sur 10 s) : le décor fixe est déjà fusionné ; ce qui reste bouge. Figer des objets un par un risquerait des objets immobiles à tort dans l'éditeur.
- *Boucle d'image* : elle ne dessine déjà rien quand rien ne change (signature d'image).
- *Positions des mécanismes* (portes, ascenseurs, glissières) : encore copiées, environ 5 ko par pas dans la scène « physique ». Les rendre sans copie demande un tampon par corps ; gain faible.
- *Rendu natif* (95 % du temps ici) : il dépend du GPU. Le rendu logiciel de cette machine ne dit rien d'un vrai PC ancien.

### 11.2 Les réactions de R‑01 au sol, par image

Ce que la session et la vue font à chaque image dessinée pour que R‑01 suive son environnement, mesuré part par part (`npm run bench:feel`, µs par image de 50 000 µs, Node, machine de développement) :

| Part | Ce qu'elle fait | Salle nue, conduite | Salle chargée, conduite | Scène « physique », repos |
|---|---|---|---|---|
| sol | hauteur du sol sous les quatre bouts des chenilles | 1,6 → 0,7 | 11,0 → 3,3 | 15,6 → 3,1 |
| suspension | sept ressorts vers la pose de ce sol | 1,3 | 0,5 | 0,5 |
| coque | inclinaison, roulis, bord, secousse, réception | 0,3 | 0,4 | 0,1 |
| humeur | humeur et pente sous le robot | 0,6 | 1,8 → 1,2 | 1,2 → 1,0 |
| modèle | pose, tête, crampons le long des chenilles | 3,6 → 2,9 | 3,5 → 2,5 | 0,6 → 0,4 |
| **total** | | **7,4 → 5,8** | **17,2 → 7,9** | **18,0 → 5,1** |

**Ce qui dépendait de la salle.** La lecture du sol parcourait cinq fois tous les corps de la salle (la pente, puis les quatre contacts) : son coût suivait le nombre de corps, pas ce que le robot touche. Un seul parcours retient maintenant les corps à portée des chenilles (31,5 cm du centre au plus) ; les cinq tests ne lisent que ceux‑là. Les hauteurs sont les mêmes (`tests/suspension.test.ts` compare 600 poses à l'ancien calcul).

**Ce qui était recalculé pour rien.**

- Crampons : un objet et un `atan2` par crampon et par image ; l'angle ne dépend que du côté de la chenille (calculé une fois), le point est écrit dans un objet réutilisé. La chaîne alloue 11,8 → 6,3 ko par image en salle nue, pas de simulation compris.
- Pose du modèle : tableaux temporaires à chaque image, retirés.
- Pente sous le robot, demandée à chaque image par les humeurs : plus cherchée dans une salle sans rampe ni escalier.

**Ce qui reste.**

- Dans une salle où quelque chose bouge sans cesse (un convoyeur, un ascenseur), le sol sous un robot immobile est relu à chaque image : le cache est tenu par la révision du monde entier. Il coûte un parcours (3 µs dans la scène « physique »), plus cinq.
- Les deux tampons d'instances des crampons sont renvoyés au GPU à chaque image où les chenilles tournent. Faire défiler les crampons dans le shader (une phase par chenille) l'éviterait ; non mesuré, non fait.
- Les sept ressorts de la suspension et les trois de la coque sont avancés par pas de 1/120 s : 0,5 à 1,4 µs, laissés tels quels.

Toute la chaîne tient en 2 à 9 µs par image, soit moins de 0,02 % d'une image.

## 12. Déterminisme et compatibilité (PHY‑09)

- **Schéma v60**, migration v59 → v60 sans transformation ; paquet du jeu régénéré.
- **Instantané** : `drive.slip`, `blockMotion`, `balance`, `push`, tous optionnels. Un instantané d'avant se charge tel quel ; `load` relit le sol sous le robot.
- **Empreintes de `bench:sim`** : 416 couples scène × mode ; **407 identiques**. Les 9 autres sont `bureaux`, `plateformes` et `elevators` dans les trois modes de conduite : le trajet du banc y passe par des rampes et des bords, où le comportement change à dessein (§ 3, § 4). Tous les états au repos sont identiques.
- Vérifiés par les tests existants, inchangés : batterie, capteurs, plaques de poids, optique, terminaux, campagne, animations, réactions.
