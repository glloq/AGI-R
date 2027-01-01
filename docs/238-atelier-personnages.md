# 238 · L'atelier Personnages

Demande de greg (2026-12-29) : un onglet spécialisé pour les animations et les réactions des personnages, ennemis ou non, et de R-01, qui puisse grandir : plusieurs modes comme R-01, l'évolution d'un boss. Le cadrage complet (cahier des charges, étude, maquette, plan) est dans [docs/personnages](personnages/plan-de-travail.md). Ce document dit ce qui existe.

## 1. Qui fait quoi

| Atelier | Ce qui s'y règle |
| --- | --- |
| **Personnages** | Le corps du personnage : tous ses mouvements, d'origine ou modifiés, ses humeurs, jusqu'où va chaque pièce. **Aucun déplacement dans le niveau** |
| **Construire** (inspecteur) | Ses points de déplacement, ce qui déclenche chaque animation, ce qui le fait changer de mode |
| **Orchestrer** | Les mêmes déclenchements, écrits comme des réactions du niveau : rien n'est caché |
| **Animer** | Les mêmes animations, au milieu de celles du niveau. Jamais un passage obligé |
| **Meshs** | La forme, et les limites des pièces d'un modèle qu'on a fait soi-même |

## 2. L'écran

Refait le 2026-12-30 sur maquettes validées par greg : tous les personnages, tous leurs petits mouvements, rien du monde où ils se déplacent.

- Bouton **Personnages** entre Animer et Orchestrer, ou `atelier=personnages` dans l'adresse. Niveau d'essai : `scene=personnages` (un de chaque, et un boss en trois phases).
- **À gauche** : R-01 et les personnages du niveau. « + Ajouter… » en pose un près du départ (`placeNear`). « Dupliquer » refait le personnage choisi, avec ses mouvements, ses humeurs et ses réactions (`copyCharacter`). Puis ses **humeurs** (les modes, § 4) ou les formes de R-01, et **tous ses mouvements** : ▶ joue un mouvement sur place, son nom l'ouvre. Au-delà de seize mouvements, les groupes se replient et une recherche apparaît. Sans mention : celui du jeu. « modifié » : le vôtre. « ajouté » : un mouvement de plus.
- **Au centre** : le personnage seul, sur place. Rien ne s'y déplace. Dessous, **Essayer** (R-01 approche, le touche, lui tire dessus…), puis **les étapes du mouvement** en cartes : cliquer une étape montre sa pose, « + Étape » en ajoute une là où le corps passait déjà, « Retirer » l'enlève. Chaque carte montre **l'image du personnage** à cet instant (`step-pictures.ts` : la vue de l'atelier, une petite image à la fois, R-01 compris). **Cliquer une partie du corps** ouvre ses curseurs à droite et ferme les autres (`animation-editor/body-regions.ts`). **Timeline** déplie les pistes d'Animer, limitées à ses pièces, pour les réglages fins.
- **À droite**, des onglets : **Mouvement** (Modifier ce mouvement, Rythme, Ampleur, la pose pièce par pièce, Revenir à l'original), **Caractère** (avec « Regard et repos »), **Réactions** (seulement les moments réglés ; « + Ajouter » pour un autre), **Combat** (tirs, points faibles et fin ; tout le tir d'un slime s'y règle). Pour R-01 : Mouvement et **Réglages** (formes, conduite, capacités). Son départ, ses stations de recharge, sa batterie et ses chutes sont dans Construire, avec un lien.
- **La forme compacte de R-01 n'a pas de mouvements ici** : le joueur y voit toujours par ses yeux (greg, 2027-01-01). Ses réglages restent, et un niveau qui en avait déjà les garde.
- **Tablette et téléphone** : sous 900 px, les personnages en une ligne, la vue, les essais et les étapes, puis les mouvements. Le volet de droite reste à côté de la vue sur une tablette, et passe dessous sur un téléphone.

### Comportement

`src/apps/character-editor/behaviour.ts` reprend les mêmes réglages que l'inspecteur de Construire, sans ce qui place le personnage dans le niveau (patrouille, trajet, caisse portée, portes ouvertes).

| Personnage | Caractère | Réactions |
| --- | --- | --- |
| Slime, boss | curieux ou chasseur, vue, vitesse, sauts, endormi au début (ses canons : Combat) | voit R-01, le perd de vue, le touche… |
| Robot chien | réagit ou non, distance, le suit de la tête, l'attend, vitesse | approche, départ, arrêt sur son trajet |
| CLERK | distance d'accueil, attend E, texte du refus, code, referme | chaque moment du contrôle |
| Z-PET | distance, bavard ou non, hauteur, débit et grain de la voix | réveil, contact, départ… |
| Robots mobiles | vitesse, suit R-01, sur demande | rejoint R-01, dépose sa caisse |

Avec une humeur choisie, ce qui lui est propre vient d'abord, puis ce qui vaut dans toutes.

### Regard, repos et variantes

- **Regard et repos** (`character-editor/life.ts`, `entity.life`, ou `modeTraits[mode].life` pour une humeur) : ce qu'il regarde (R-01 ou un objet), la vivacité et l'angle de son regard, sa respiration, ses clignements, et ses petits mouvements faits de temps en temps. Chacun ne propose que ce que son corps sait montrer (`content/character-life.ts`). « Le laisser vivre » le montre, R-01 au loin.
- **Variantes** (`entity.variants`) : jusqu'à quatre versions de plus d'un mouvement. Le jeu en tire une au hasard à chaque fois, l'originale comprise. Le tirage ne dépend que de la partie : la même partie donne les mêmes mouvements.
- **Pas calés sur la vitesse** : la version de l'auteur d'un déplacement va plus vite ou plus lentement avec le personnage, pour tous ceux qui se déplacent.
- Ce qui lui arrive passe avant ses petits mouvements.

### Essayer, et comprendre

- **Essayer ici** (`stage.ts`, `trial.ts`) : R-01 approche, s'en va, le touche (E) ou lui tire dessus, dans la vue de l'atelier. C'est le vrai monde du jeu, 14 secondes, dans l'humeur montrée ; seul R-01 est conduit, et un personnage qui a un trajet reste à sa place. Rien n'est écrit dans le niveau.
- À droite : ce qu'il fait, s'il voit R-01 et sinon pourquoi, chaque mouvement et changement d'humeur avec sa cause, ce qui retient ses réactions. Si rien ne répond, l'essai le dit et dit où le régler. Un clic sur une ligne ouvre le mouvement ou la réaction.
- **Suivre pendant le test…** : lance le niveau et ouvre « Personnages » dans les Contrôles du test (docs/203), avec la même lecture (`src/apps/character-watch.ts`), pour ce personnage ou le plus proche de R-01. « Régler ce personnage » ramène à l'atelier.

### Mouvements d'origine

`builtMoves(entity)` (`src/content/built-moves.ts`) liste ce que le personnage fait de lui-même : la marche du chien, les gestes de CLERK, le saut d'un slime. `entity.moves` associe à un mouvement l'animation qui le remplace, `entity.modeTraits[mode].moves` dans une humeur seulement. Le jeu joue cette version quand le mouvement d'origine aurait joué (`src/runtime/own-moves.ts`, chargé à la demande) ; une pièce que la version ne bouge pas garde le mouvement d'origine. Bouger « Rythme » ou « Ampleur » sur un mouvement d'origine en crée la version modifiée. L'ampleur se mesure autour de la pose au repos et s'arrête à la course des pièces.

Un slime a des pièces à lui (hauteur, largeur, bascule, paupières, regard, chenille, canons : `src/content/slime-joints.ts`). Animé, il reste dessiné sur son corps (`src/rendering/slime/place.ts`).

## 3. Animations et degrés de liberté

- **Quatre types** : déplacement, action, réaction, comportement (`clip.role`, facultatif). Sans choix, le type se lit dans ce qui lance l'animation.
- **À chaque étape d'un trajet** (en avançant, au départ, à chaque point) : `route.move`, `route.play`, `route.legs[].play`. Le robot s'arrête à un point au moins le temps de l'animation. Pour un trajet « Tout seul ».
- **Selon ce qu'il fait** : gestes de CLERK, du Z-PET et du chien ; événements d'un robot qui porte ou d'un slime. Ce sont des réactions.
- **Autres déclenchements** : n'importe laquelle de ses animations quand un bouton, une porte, une zone ou un autre objet fait quelque chose, dans tous ses modes ou dans un seul (`content/character-plays.ts`). « Choisir quand il le joue › » de Personnages mène droit à ces lignes.
- **Un mouvement ajouté** se nomme, change de type ou d'humeur, se duplique et se supprime à droite. La supprimer retire ce que les ateliers ont écrit pour la jouer ; une réaction faite à la main l'empêche et est nommée. Une animation encore vide reste à son personnage (`clip.owner`).
- **Degrés de liberté** : `entity.limits`, par pièce, dans son unité. Animations et gestes s'y arrêtent. ▶ montre la course. Une roue ou une brosse n'est bornée que dans ses animations. Un modèle fait dans Meshs garde ses limites là-bas.

## 4. Les modes

Un personnage peut avoir de deux à douze modes : calme puis en colère, plié puis debout, phases d'un boss.

- **Données** : `entity.modes` nomme une mémoire d'étapes du niveau. Ses étapes sont les modes, sa valeur de départ le mode de départ. Aucun moteur nouveau (`src/content/character-modes.ts`).
- **Dans Personnages**, un mode s'appelle une **humeur** : « + Humeur », puis pour chacun son nom, s'il commence ainsi, l'animation jouée en y passant, celle jouée en boucle tant qu'il y reste, et ce qu'il a en propre (`entity.modeTraits`) : degrés de liberté, vitesse (robot mobile, slime), comportement et canons (slime). Une animation peut appartenir à un mode (`clip.mode`) : la barre des modes filtre la liste. Une humeur ajoutée s'ouvre aussitôt, son nom à taper. « Il y passe » liste ce qui l'y amène ; « + Ce qui l'y amène » en ajoute, sur place : ce sont les mêmes lignes que dans Construire. Dans un niveau sans tir laser, « reçoit un tir laser » le donne à R-01, comme « Donner le tir laser à R-01 » dans « Combat ». Un boss se fait donc de zéro sans quitter l'onglet.
- **Modes tout prêts** : « Calme, puis en colère » et « Boss en trois phases » (un tir laser reçu, une phase de plus ; R-01 reçoit le tir laser ; un slime sans canon tire dès la phase 2). Tout se change ensuite.
- **Dans Construire**, « Humeurs » : les passages. « Devient Furieux, depuis Normal, quand… » lui-même, un autre objet, la fin d'une de ses animations, ou un certain temps. Les gestes, le trajet et les animations d'après les événements se choisissent pour tous les modes ou pour un seul, qui remplace alors le choix commun.
- **Trajet d'un mode** (`modeTraits[mode].way`, robot mobile et slime) : celui de tous ses modes, le sien (aller et retour, ou en boucle) ou « il reste à sa place ». On choisit le mode dans Construire, puis ses points se tracent et se tirent dans la vue. Le robot finit son tour, revient à sa place, puis prend l'autre trajet ; un slime en change tout de suite. Pas pour un robot qui suit ou porte.
- **Mode de départ** : ses animations et ses passages « après un certain temps » partent du début du niveau.
- **Dans Orchestrer** : chaque passage, chaque animation de mode est une réaction ordinaire. Le choix commun dit lui-même dans quels modes il ne joue pas. Un passage écrit à la main y reste réglable, et Construire le signale.
- **Renommer** suit partout où le mode est nommé. **Supprimer** retire ce que les ateliers ont écrit ; une réaction faite à la main qui l'utilise encore empêche la suppression et est nommée.
- **R-01** garde ses trois formes et leurs réglages. La barre range ses animations par forme.
- **Mouvements de R-01** (`src/apps/character-editor/robot-moves.ts`) : ses 25 réactions et petits tics d'attente (« Oui », « Surprise », « Soupire »…) et ses gestes se listent et s'ouvrent comme les mouvements des autres. « Modifier ce mouvement » écrit un geste du niveau à partir de la pose du jeu, en dix étapes au plus ; `settings.robotMoods` dit quel geste remplace quelle réaction. La version de l'auteur garde la priorité et le moment de l'original, avec sa durée et ses sons. Elle ne tourne pas d'elle-même vers ce qui l'a provoquée. Durée, ampleur, côté (au hasard, à l'endroit, en miroir : [245](245-humanoide-anime.md)), étapes en cartes, pose par partie du corps. « Réglages fins » ouvre le volet « Gestes » d'Animer (courbes, sons, « Viser », « Poser »). Un geste ajouté se joue à la place d'une réaction, ou par une réaction d'Orchestrer. Un niveau a au plus 32 gestes. L'humanoïde a ses propres versions ([245](245-humanoide-anime.md)).
- **Conduite de R-01** (`settings.robotDrive`, `src/content/robot-drive.ts`) : vitesse, rotation, accélération, freinage, boost, saut, perte en montée, adhérence, dérapage au boost et force de poussée, pour toutes ses formes ou une seule. Le niveau garde des parts de la conduite habituelle ; l'écran montre ce qu'elles donnent (m/s, °/s, cm). Quatre conduites toutes prêtes : prudente, vive, lourde, sportive. Une animation qui conduit R-01 garde la conduite habituelle, pour laquelle elle a été écrite. L'aide au saut de Construire compte avec la forme de départ.
- Copier un personnage dans Construire ne copie pas ses modes ; « Dupliquer », ici, les copie, avec les réactions qui parlent de lui. « Il garde son humeur au niveau suivant » reste à l'original.

## 5. Essayer dans Complexe

Le robot chien de l'accueil a deux modes, **Content** et **Vexé**. Quand R-01 approche, il donne la patte. Quand R-01 s'en va, il se vexe : il boude, tourne à peine la tête, et si R-01 revient trop vite, il refuse au lieu de donner la patte. Douze secondes plus tard, il pardonne.

Un boss déjà posé : niveau **Personnages** (`scene=personnages`), « Tester », X pour tirer. Dans un niveau vide : « + Ajouter… », Slime, « Toutes prêtes… », « Boss en trois phases ».

## 6. Règles

- **Rien n'est copié** : un seul document, un seul historique.
- **Un personnage se reconnaît à ce que le moteur sait jouer**, jamais à son nom.
- **R-01 n'est pas un objet du niveau** : il se choisit par `selectRobot()`.
- **Un seul atelier ouvert** : le dernier demandé gagne (`leaveAteliers`, `lab-editing.ts`).
- Champs facultatifs seulement : pas de montée de schéma.

## 7. Combat et fin

Réglables pour toutes les humeurs, ou pour une seule. Le jeu n'en lit que des champs facultatifs.

- **Au contact** (`slime.grab`) : la batterie qu'un slime chasseur prend à R-01 chaque fois qu'il le touche (2 % d'origine). Un curieux ne blesse pas : Combat le dit et propose « Le rendre chasseur ». Si seules certaines humeurs sont chasseuses, elles sont nommées. Le réglage vaut pour toutes ses humeurs, et se trouve aussi dans Construire, à côté des canons.
- **Avant de tirer** (`slime.aim`, `modeTraits[mode].aim`, `slime.rest`) : combien de temps un slime vise avant de tirer (1,2 s d'origine), et son repos entre deux tirs. Le mouvement « Viser » joue pendant ce temps.
- **Points faibles** (`entity.armor.sides`, ou `modeTraits[mode].armor`) : devant, derrière, à gauche, à droite, dessus, vus de l'avant du personnage. Ailleurs, il pare.
- **Encaisse** (`armor.hits`) : combien de tirs avant que « reçoit un tir laser » arrive. Deux déclencheurs de plus : « encaisse un tir » (chacun) et « pare un tir ». « Ses réactions » choisit le mouvement de chacun. Les tirs déjà encaissés sont gardés dans la sauvegarde.
- **Sa barre de vie** (`content/life-bar.ts`, `rendering/life-bars.ts`) : au-dessus de lui, dès que R-01 a son laser. Elle compte les tirs qui restent avant l'humeur où il est hors d'action, lus dans ses passages et dans « Encaisse » (boss de la carte Personnages : 4 tirs) ; sans cette humeur, ceux qui restent avant « reçoit un tir laser », puis elle se remplit. Montrée d'origine pour un slime, ou un personnage à qui l'on a donné des points faibles ou plusieurs tirs à encaisser ; une case la montre ou la retire (`entity.lifeBar`). Aucune barre si un tir ne lui fait rien, s'il est hors d'action, ou s'il dort sans avoir été touché.
- **Vaincu quand elle est vide** : un bouton sous la barre ajoute les humeurs « En forme » et « Vaincu » et le tir qui mène de l'une à l'autre (aussi dans « Toutes prêtes »).
- **Il est** (`modeTraits[mode].out`) : en action, **vaincu**, **en panne** ou **endormi** dans cette humeur. Hors d'action, il ne voit plus R-01, ne bouge plus, ne tire plus. Sa pose est une animation ordinaire du niveau, posée à la place de son repos (`content/character-ends.ts`) et modifiable. Un robot sans pièce mobile s'arrête, sans pose.
- **Réparé, réveillé** : c'est un passage d'humeur. CLERK et le Z-PET hors d'action répondent encore à E, pour cela. « En marche, puis en panne » est tout prêt.
- **Schéma** (`character-editor/mood-map.ts`) : les humeurs, une flèche numérotée par passage, et la phrase de chacun. Un clic sur une humeur l'ouvre ; un clic sur une phrase ouvre ses passages dans Construire.

## 8. Partager, entendre, se souvenir

- **Modèle** (`content/character-tempers.ts`) : peureux, joueur, gardien, ou agressif pour un slime. Un choix règle la vue, l'allure et les réactions du robot chien, du Z-PET, de CLERK ou d'un slime. Ce sont les réglages ordinaires, tous modifiables ensuite.
- **Ce qu'il voit et entend** (`character-editor/senses.ts`) : un plan vu de dessus, avec la portée de sa vue, celle de son ouïe et ce qui cache R-01.
- **Ouïe** (`entity.hears`, 1 à 15 m) : R-01 fait du bruit à pleine vitesse, en tombant et en se cognant. Le robot chien et le Z-PET le remarquent ; un slime va voir, même derrière un mur, sans pouvoir tirer. CLERK, dérangé dans son travail, tape sur le comptoir et réclame le silence (moment « entend R-01 faire du bruit »).
- **Se souvient de R-01** (humeurs toutes prêtes) : neutre, méfiant, ami. Un tir ou un autre mauvais coup rend méfiant ; une aide pardonne, une autre en fait un ami. C'est gardé jusqu'à la fin du niveau et dans la sauvegarde.
- **D'un niveau à l'autre** (SOUVENIR-1, `memory.carry`) : case « Il garde son humeur au niveau suivant » dans une humeur du personnage, éteinte au départ. Cochez-la dans chaque niveau où il revient, avec le même nom : l'humeur du même nom y revient. Une humeur que l'autre niveau n'a pas est ignorée. Vaut pour toute mémoire dans Orchestrer (« retrouvée dans les autres niveaux »). Gardé sur la machine du joueur ; recommencer un niveau ne l'efface pas.
- **Gestes tout faits** : proposés aussi dans « Ses réactions » et dans une humeur, à côté des animations du niveau. En choisir un l'ajoute.
- **Son d'une étape** : un son du niveau, ou la voix du Z-PET (événement `voice` d'une animation).
- **Enchaînement** : le fondu depuis la pose d'avant (`clip.fade`, 0,2 s pour un mouvement neuf) et la priorité entre deux mouvements (`clip.priority`). Les robots du kit reprennent déjà en douceur leur pose à eux. ▶ montre ce fondu depuis la pose de repos ; une étape choisie se voit telle quelle.
- **Utilisé dans** (`content/clip-uses.ts`) : chaque endroit qui joue le mouvement, ouvert d'un clic.
- **Copier vers…** (`content/character-copy.ts`) : un mouvement ou une humeur, vers un personnage du niveau fait des mêmes pièces. Ce qui mène à une humeur suit quand cela parle du personnage lui-même (un tir reçu, R-01 qu'il voit) ou du temps ; ce qui parle d'autres objets reste à choisir.
- **Son coût** : triangles du corps, clés de ses mouvements, place dans le fichier du niveau.

## 9. Le robot chien heurté par R-01

Demande de greg (2026-12-30) : un choc sur le côté lui fait perdre l'équilibre ou le fait tomber.

- **Réglages** (`companion.knock`, dans « Son caractère ») : la vitesse de choc qui le renverse (0,7 à 2,5 m/s) et le temps au sol (1 à 8 s). Un choc plus faible le fait tituber. Un chien neuf les a : 1,4 m/s et 1,5 s, donc R-01 qui roule (1,3 m/s) le bouscule et R-01 au boost le renverse. Un chien d'un niveau déjà fait ne change pas : une case à cocher.
- **Seulement sur ses côtés** : pris de face ou de dos, il tient. Il tombe du côté opposé au choc (`runtime/companions.ts`, `knocked`), et reste sur sa place : son volume solide ne bouge pas.
- **Deux gestes de plus**, « Perdre l'équilibre » et « Tomber sur le côté », modifiables comme les autres et demandés aussi par une réaction. Une version de l'auteur est retournée elle aussi selon le côté du choc : elle se règle d'un seul côté.
- **Une articulation de plus**, « Corps, bascule sur le côté » (±90°). Une copie faite avant dans Meshs ne l'a pas : elle fait le reste du geste sans basculer.
- **Trois déclencheurs** : « est bousculé », « est renversé », « se relève ». Tant qu'il est à terre, il ne fait aucun autre geste ; sa réponse se choisit sur « se relève ». « Se souvient de R-01 » compte une chute comme un mauvais coup.
- **Essayer ici** : « R-01 le bouscule » et « R-01 lui fonce dedans ».

## 10. Le corps des robots mobiles

Aspirateur, drone, AGV, AGV porte-palette et camion autonome n'avaient que leurs roues ou leurs hélices à animer.

- **Quatre articulations** (`content/body-joints.ts`) : leur corps monte, se cabre, penche et tourne, par-dessus leur trajet. Son bord le plus bas reste au sol (`rendering/kit/body-drive.ts`), et son volume solide ne bouge pas.
- **Neuf gestes tout faits** (`content/mobile-gestures.ts`) : saluer, oui, non, sursauter, sautiller, pirouette, regarder autour, trembler, bouder. « + Ajouter un geste tout fait » en fait une animation du niveau, à modifier étape par étape.
- **Leurs fins ont une pose** : vaincu, en panne, endormi, posée avec l'humeur comme pour les autres (§ 7).
- **Ils remarquent R-01** : « Réagit à R-01 », à quelle distance, et s'ils l'attendent sur leur trajet. Ce qu'ils jouent quand il approche ou s'en va est une réaction du niveau, choisie dans « Animations selon ce qu'il fait ». C'est le même champ que le chien (`entity.companion`), sans regard, sans gestes du chien ni chute.
- **Une copie faite dans Meshs** garde tout cela : son trajet, ses quatre articulations, et ses roues ou ses hélices qui tournent quand il avance (`rendering/kit/copy-travel.ts`). « Ouvrir dans Meshs », puis « Publier », la met à la place du robot, même quand il a un trajet. Avant ROBOTS-6, une copie posée sur un trajet glissait sans se tourner : elle fait maintenant face à sa route.
