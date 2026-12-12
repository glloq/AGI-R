# Optimisation du jeu, du moteur et du rendu : étude courte et lots OP / GR

Date : 2026-12-09. Demande de greg : passes d'optimisation côté joueur, côté moteur, et améliorations graphiques du jeu, sans perdre la liberté de création du Lab.

## 1. Où on en est (mesuré le 2026-12-09, `main` 23915de)

`npm run build` puis `node tools/bundle-budget.mjs` (gzip 9) :

| Mesure | Valeur |
|---|---|
| JavaScript initial du jeu | **411,8 ko** gz, 33 fichiers, plafond 412 ko (marge 0,2 ko), objectif DP8 350 ko |
| Three.js | 142,5 ko (le plus gros morceau, partagé avec le Studio) |
| `session` (vue, session, humeurs, photo, HUD) | 63,3 ko |
| `terminal-engine` (moteur des terminaux, réactions, zod) | 48,9 ko |
| `build` (schéma des salles, kit, surfaces) | 39,7 ko |
| `world` (logique, optique, photo) | 37,4 ko |

Répartition par module (taille rendue avant compression, outil `generateBundle` local) : `kit/assets.ts` 120 k, `runtime/world.ts` 101 k, `rendering/view.ts` 57 k, `apps/session.ts` 57 k, **`runtime/terminal-engine.ts` 52 k**, `content/asset-kit.ts` 48 k, `content/room.ts` 47 k, `content/terminals.ts` 35 k, zod 60 k au total.

Ce qui ne rapporte rien : changer de minifieur. Terser (2 passes) contre le minifieur actuel sur les cinq plus gros morceaux : ±0,5 % (three +0,3 ko, session −0,4 ko). Écarté.

Constat utile : **la campagne publiée n'a aucun programme de terminal** (7 salles, `terminals` vide partout ; des entités `terminal` existent mais sans programme). Le moteur des terminaux (52 k rendus, ~10 ko gz) part pourtant au joueur avant la première image, parce que `world.ts` l'importe pour le construire. C'est exactement le cas que DP4 (docs/52) veut éviter : une mécanique qu'un niveau n'utilise pas ne doit rien lui coûter.

## 2. Principes

- Rien ne change pour le créateur : le Studio et le Lab chargent toutes les familles au démarrage, comme aujourd'hui.
- Le jeu charge une famille seulement si une salle de la visite en a besoin, **avant** la première salle (comme les lots de décor, ADR 0106, et les lignes au sol). Entrer dans une salle n'attend jamais.
- DP12 : un monde qui a besoin d'une famille absente **refuse de démarrer** avec un message clair, plutôt que de tourner sans le mécanisme.
- Chaque gain est mesuré avant/après, et le plafond du jeu est **abaissé** à la mesure (jamais relevé sans ADR).

## 3. Lots

| Lot | Contenu | Gain attendu | Risque |
|---|---|---|---|
| **OP-1** | Registre des familles de mécaniques (`runtime/families.ts`), première famille : les terminaux programmables. `world.ts` ne les importe plus ; le jeu les charge si une salle a des programmes ; Studio et tests les enregistrent d'office | ~10 ko gz sur le jeu | Faible : empreintes et tests des terminaux inchangés |
| **OP-2** | Modules d'édition hors de la session du jeu (reste de G7) : gizmo, pivot d'édition, sélection d'éditeur, `room-edit` | ~4 à 6 ko gz | Faible |
| **OP-3** | Famille optique et photo à la demande (projecteur, miroirs, disquettes) | ~8 ko gz pour une visite sans optique (pas la campagne actuelle, qui a la baie optique) | Moyen : `world.ts` les appelle à chaque tick |
| **OP-4** | Côté joueur : allocations par image et coût du tick mesurés (`bench:alloc`, `bench:sim`), corrections des points chauds trouvés | Moins de ramassage de mémoire, image plus régulière sur ancien PC | Faible |
| **GR-1** | Relief gratuit du kit (docs/engine/32 R2/L3) : bas des objets assombri, dessus éclairci, dans les couleurs de sommet, à la génération, avec un plafond de noirceur pour ne jamais masquer un marquage ; dans tous les profils | 0 au rendu, relief visible sous toutes les lampes | Moyen : changement d'aspect à valider à l'œil par greg |
| **GR-3** | Chanfreins low-poly des boîtes du kit (R3) | 0 au rendu (12 → 44 triangles par boîte) | Moyen : nombre de triangles à surveiller dans le Resource Monitor |
| **GR-2** (ajouté le 2026-12-09, demande de greg) | Normal dessine la même image que Qualité, à 20 images par seconde ([ADR 0149](adr/0149-normal-meme-image-que-qualite.md)) | Image plus propre en Normal | Charge GPU de Normal = Qualité à 2/3 des images |
| **GR-4** (ajouté le 2026-12-09, demande de greg) | Contour BD : trait plus fin au loin (pleine largeur jusqu'à 3 m, puis proportionnel à la distance, jamais sous 30 % ni sous un pixel) ; trait au pied des murs, des portes et des objets, dessiné par le matériau de l'objet lui-même (`rendering/ink-feet.ts`) | Détails lisibles au loin, objets posés « tenus » au sol ; aucune passe, aucun appel de dessin, aucune texture en plus | Faible : un flottant par sommet du décor, quelques opérations par pixel |

Ordre : OP-1, OP-2 (gagnent la marge qui manque au budget), puis GR-1 (ce que le joueur voit), OP-4, OP-3, GR-3.

## 3 bis. Bilan au 2026-12-09

| Lot | État | Mesure |
|---|---|---|
| OP-1 | fait | jeu 411,8 → 404,1 ko gz (404,4 après fusion de main) ; plafond 412 → 405 |
| OP-2 | reporté | ~2 ko gz seulement (gizmo, pivot) ; le reste du code d'édition est mêlé à `view.ts`, que le fil Construire modifie : à reprendre quand ce fil sera fusionné |
| GR-1 | fait, à valider à l'œil | 0 coût de rendu ; image avant/après dans les fichiers du projet |
| OP-4 | fait (première passe) | scène de physique en conduite 26 285 → 25 972 octets par pas |
| GR-2 | fait | Normal = Qualité à 20 images/s |
| GR-5a à GR-5d | fait, à valider à l'œil | Noir : luminance 5,6 → 3,6 ; jeu +1,2 ko gz (plafond 409 → 410) |
| GR-5e | fait (réponse de greg : adoucir le bord des cercles) | pénombre des spots 0,5, bord des aplats 0,18 |
| OP-5 | fait | ouverture du Lab sur Complexe (logiciel) : Éco 4,4 → 2,6 s, Normal 3,8 → 2,3 s |
| GR-7 | fait, à valider à l'œil | traits aux angles des pièces et sous le plafond, sans passe en plus (§ 6) |
| GR-8 | maillage et API faits ; branchement au plan par le fil Plan 2D | encadrements en mètres, 36 triangles, bords de trappe (§ 7) |
| GR-6 | fait (schéma v81) | contour et trait du pied retirables par objet (`mesh.outline: false`, Config Mesh) |
| GR-12 | fait | étages : lumière, pièces sombres et débordements tenus à leur étage ; étage du dessus coupé tant que le robot est dessous (§ 11) |
| GR-11 | fait, à valider à l'œil | intérieur des conduits noir même dans une pièce éclairée, lumière de la pièce aux bouches ouvertes (§ 10) |
| OP-8 | fait | une lumière qui n'apporte rien à un pixel (hors portée, hors cône, autre pièce) saute le modèle d'éclairage et l'ombre : même image au pixel près, Complexe Normal +9 % d'images/s en rendu logiciel |
| OP-7 | fait | 70 objets de décor du kit (lots 1, 2, 29) chargés à la demande : jeu 402,1 → 390,5 ko, plafond 392 |
| OP-6 | fait | moteur des animations et réactions chargé à la demande (famille `animation`) : jeu 409,7 → 401,9 ko, plafond 403 |
| GR-10 | fait | puissance de la lampe au choix du joueur (L), consommation de batterie selon la puissance (§ 9) |
| GR-9 | fait, à valider à l'œil | LED unique de la tête (cyclope), lampe à 8 m qui suit la tête, plus de lumière derrière une porte fermée (§ 8) |
| GR-4 | fait, à valider à l'œil | jeu +0,8 ko gz (plafond 408 → 409) ; 0 appel de dessin en plus ; image avant/après dans les fichiers du projet |
| OP-3, GR-3 | à faire | |

## 4. Questions de retour pour greg

1. GR-1 change l'aspect de tout le kit (bas des objets plus sombre, dessus plus clair) : plus fort, plus léger, ou un réglage par niveau ?
2. Les gains de poids abaissent le plafond du jeu : d'accord pour garder cette règle (chaque ko gagné est rendu au budget des futures mécaniques) ?
3. GR-4 : le trait au loin descend à 30 % de sa largeur à partir de 10 m. Plus fin encore, ou plus épais de près ? Le trait du pied a la largeur du contour à la même distance : il s'applique aussi au bas des objets accrochés aux murs (boutons, panneaux), où il double le contour. À garder ou réserver aux objets posés au sol ?

## 5. GR-5 : salles noires et transitions entre salles (demande de greg, 2026-12-09)

Retour de greg en jouant la carte Noir et les transitions sombre ↔ éclairé : sans lumière le monde doit être **quasi noir** ; l'émissif est **un choix du créateur seulement** ; le robot n'a que **deux petites LED avant qui éclairent 20 à 30 cm** ; le passage d'une pièce à l'autre est **trop brutal**, sans **débordement de lumière** par une porte ouverte ou une ouverture ; penser à la **lampe du robot entre deux salles** ; un **léger flou** entre les ronds de lumière, très bon marché, sans changer le style.

### Ce qui éclaire aujourd'hui une pièce sans lampe (lu dans le code)

| Source | Où | Valeur |
|---|---|---|
| Ambiance d'une pièce sombre du plan (`darkRooms`, ADR 0137) | `rendering/room-mask.ts`, `DARK_PART` | 30 % de l'ambiance du niveau |
| Mode de lumière « sombre » d'une pièce (EX-1) | `content/room-rects.ts`, `ROOM_LIGHT_TINTS.dark` | 3 % (le « plancher noir » conseillé, `BLACK_FLOOR`) |
| Lueur de nuit des commandes (ADR 0045 § 3) | `content/light-language.ts`, `NIGHT_GLOW.default` | 12 % d'émissif par défaut, sans que l'auteur l'ait demandé |
| Voyants allumés des mécanismes à état (indices fonctionnels) | `kit/scene.ts`, `ACTIVE_GLOW` | 65 % |
| Halo de la lampe du robot (ADR 0137) | `room-mask.ts`, `HALO` | 10 % sur 3 m, **lampe allumée seulement** |
| Limite entre pièces | `agiAmbientAt` : rectangle dedans ou dehors | marche franche, même porte ouverte |
| Lampe du robot | une lampe reste dans la pièce de son sommet (`agiSpotRooms`) | coupée net au seuil quand le robot passe une porte |

### Lots proposés

| Lot | Contenu | Coût de rendu |
|---|---|---|
| **GR-5a** Noir vrai | Pièce sombre du plan et mode « sombre » : ambiance à ~0 (plus 30 % ni 3 %). Lueur de nuit : 0 par défaut, elle n'existe que si l'auteur la règle (les niveaux qui comptent dessus la reçoivent écrite dans leurs données, pour garder leur image). Reflets d'environnement nuls dans une pièce noire | aucun |
| **GR-5b** LED du robot | Deux points de lumière à l'avant du robot, portée 25 cm, toujours allumés : un terme ajouté au morceau de shader qui fait déjà le halo (une position en uniforme, quelques opérations), pas une lumière Three.js de plus | quelques opérations par pixel |
| **GR-5c** Débordement par les ouvertures | Le plan connaît ses portes et ouvertures : pour chacune entre une pièce éclairée et une plus sombre, un disque de lumière au pas de la porte côté sombre (rayon ~1,5 m, teinte de la pièce éclairée, force suivant l'ouverture de la porte) et une petite hausse de l'ambiance de la pièce sombre. Calculé aux sommets avec le masque des pièces (déjà là), au plus 8 ouvertures | une boucle courte par sommet |
| **GR-5d** Lampe entre deux salles | Une lampe qui a sa carte d'ombre (la lampe du robot dans un plan sombre) n'est plus coupée par le masque des pièces : les murs l'arrêtent déjà par l'ombre, la porte la laisse passer | aucun |
| **GR-5e** Flou léger des ronds de lumière | Pénombre des cônes plus large et bord des aplats plus doux dans le noir (paramètres existants) | aucun |

Ordre : GR-5a et GR-5b ensemble (ce que greg voit tout de suite dans Noir), puis GR-5d, GR-5c, GR-5e. Chaque lot : mesure de luminance moyenne de l'image de Noir avant/après, images jointes.

### Questions pour greg

4. Les voyants **allumés** des mécanismes (un bouton actif, une porte déverrouillée) restent lumineux dans le noir : ce sont des indices de l'état du jeu, pas un choix de décor. On les garde ?
5. « Flou entre les ronds de lumière » : il s'agit bien d'adoucir le bord des cercles de lumière des lampes (au sol, aux murs), pas de flouter l'image ?

## 6. GR-7 : traits aux angles des pièces et sous le plafond (demande de greg, 2026-12-09)

Même astuce que le trait du pied (GR-4), sans passe ni texture : l'attribut `agiFoot` passe de 1 à 4 flottants par sommet (pied, distance sous le haut de la face, distances depuis le début et la fin de la face le long du mur). Le fragment compare chaque distance à la largeur du trait en pixels (`fwidth`).

- Les fins d'une face sont là où on la voit finir (`rimOf`, `ink-feet.ts`). Un mur en travers la cache jusqu'à son côté, et le trait tombe dans l'angle de la pièce. Un mur qui bute contre son extrémité fait aussi un coin. Seuls ces coins portent un trait vertical (greg, 2026-12-09 : seulement si le mur voisin est tourné de plus de 20°). Les murs du plan se coupent à angle droit : « en travers de la face » suffit, sans calcul d'angle, une fois à la construction du décor.
- Pas de trait vertical sur un mur qui continue dans le même plan (joint de deux segments), ni sur une fin libre : jambage d'une ouverture, morceau au-dessus d'une porte (linteau) ou à côté.
- Les faces de moins de 0,5 m (bout d'un mur, côté d'un pilier) n'ont pas de trait vertical. Chaque face d'un angle dessine 60 % de la largeur, pour qu'à deux elles fassent un trait plein.
- Sous le plafond : le haut de chaque face verticale de mur.
- Limite : seuls les murs peints (plan d'étage) ont leurs angles ; les murs du kit sans matériau peint n'ont que le trait du pied. Dans l'éditeur, déplacer un mur ne recalcule pas les angles de ses voisins avant la reconstruction de la vue.
- Coût : 12 octets de plus par sommet encré, quelques opérations par pixel des matériaux encrés ; jeu +0,3 ko gz.

## 7. GR-8 : encadrements de porte et bords de trappe (demande de greg, 2026-12-09)

Partage décidé avec le fil Plan 2D. Ce fil fournit le maillage et l'API (`src/content/opening-frame.ts`). Le fil Plan 2D ajoute le champ de porte au schéma du plan, l'appel dans `floor-plan.ts` et l'option dans l'inspecteur.

- **`frameFor(opening, options)`** rend une entité : des faces peintes sur trois boîtes (deux jambages et une tête), données comme colliders. Elle est fusionnée avec le décor et reçoit le contour et le trait du pied des objets. Elle fait 36 triangles.
- **Tailles en mètres (`FRAME_SIZES`)**, jamais étirées avec l'ouverture :
  - porte : jambage 7 cm, tête 7 cm, saillie 1,5 cm de chaque face ;
  - passage bas du robot : 4 cm.
- **Recouvrement de la coupe du mur.** L'encadrement entre de 12 mm dans l'ouverture et couvre ainsi la coupe du mur, sans deux faces au même endroit.
- **Tête.** Elle s'arrête au plafond. Une ouverture qui monte jusqu'au plafond n'a pas de tête.
- **`hatchFrameFor(hatch)`** pose quatre planches de 6 mm autour d'une trappe au sol. Elles ne bloquent pas le robot.
- **Styles (`FRAME_STYLES`)** : bois, peint clair, peint sombre (enduit, pas la « peinture écaillée »), métal.
- **Aucune modification du schéma des salles.** L'entité est un décor solide peint, déjà valide.

## 8. GR-9 : LED de la tête, lampe lointaine, portes fermées (retours de greg, 2026-12-10)

- **Une LED sur la tête.** Les deux LED basses de l'avant ne sont plus des sources : une seule, autour de la caméra de la tête (design cyclope), toujours allumée et faible. Elle éclaire environ 1 m devant la tête, un quart sur les côtés et rien derrière, et tourne avec la tête. C'est un terme du même morceau de shader que l'ancienne paire (une boucle de 2 devient un test), pas une lumière de Three.js : coût par pixel en baisse.
- **Lampe lointaine.** Portée logique 8 m (4 avant), soit environ 10 m dessinés. Elle décroît comme la distance (decay 1) et non son carré : même éclat à 1 m, nettement plus loin. Les capteurs et marquages répondent aussi jusqu'à 8 m.
- **La lampe suit la tête dessinée.** Elle est placée sur la tête telle qu'elle est dessinée (visée, cou et humeurs : hocher, baisser, balayer), en haut et en bas comme sur les côtés. La logique du jeu (capteurs) garde la visée du joueur.
- **Porte fermée.** L'ombre de la lampe s'arrêtait à 4 m alors que sa lumière allait plus loin : au-delà, Three.js éclaire tout, à travers murs et portes. Le plan lointain de l'ombre suit maintenant la portée dessinée. L'ombre est aussi redessinée quand un battant bouge, même si le robot ne bouge pas.

## 9. GR-10 : puissance de la lampe au choix du joueur (demande de greg, 2026-12-10)

- Touche **L** : faible (4 m), normale (8 m), forte (11 m), en boucle ; la barre d'état l'annonce. Changer de puissance ne coûte pas d'action.
- La batterie paie `lampPerSecond` du niveau multiplié par 0,5, 1 ou 2,5 : une lampe forte longtemps oblige à repasser par une borne de recharge.
- Réponse de greg (2026-12-10) : batterie très longue à vider. `lampPerSecond` par défaut 0,5 → 0,02 (schéma, batterie donnée par une capsule, Réglages niveau) : sur la batterie de 30 de la capsule, lampe normale 25 min, forte 10 min, faible 50 min. Un niveau qui fixe sa valeur la garde.
- Bouton tactile (réponse 68) : en haut à gauche, il montre la portée (4, 8, 11 m) et passe à la puissance suivante ; un appui sur l'icône de la lampe l'allume.
- La portée logique (capteurs, marquages) et la lampe dessinée (éclat, portée, plan lointain de l'ombre) suivent la puissance. Elle fait partie de l'état sauvegardé (`body.lampPower`, absent : normale).

## 10. GR-11 : intérieur des conduits noir (demande de greg via le fil Plan 2D, 2026-12-10)

- Dans un conduit fermé, l'ambiance de la pièce ne passe pas, ni ses lampes (la paroi les arrête ; leurs ombres sont éteintes) : seules la LED et la lampe du robot l'éclairent.
- À chaque bouche sur une pièce éclairée, la lumière de la pièce entre sur 0,9 m en s'éteignant (80 % au bord) ; une trappe la ferme en se fermant. Une bouche sur une pièce sombre n'apporte rien.
- Les boîtes noires viennent de `ductDarkBoxes` (`floor-plan-ducts.ts`), les bouches de `ductOpenings`, testées en 3D : le toit vu de la pièce et les parois vues de dehors gardent la lumière de la pièce.
- Jeu 390,6 → 392,2 ko gz (393,3 avec le visage animé TF-2 de main, plafond 394) : les boîtes et bouches sont lues dans les entités de la salle, sans charger le module des conduits.
- Coût : la grille des pièces porte un repère (+128) sur les cases au-dessus d'un conduit ; seuls ces pixels testent les boîtes (au plus 24) et les bouches (au plus 12). Le décor n'est pas découpé pour les conduits ; un plan sans conduit ne compile rien de plus.

## 11. GR-12 : étages (plan sur plusieurs étages du fil Plan 2D, 2026-12-10)

- Avant : la grille des pièces et les pièces sombres étaient à plat ; une pièce sombre de l'étage aurait assombri celle du dessous, et les lampes d'un étage auraient compté pour la pièce d'en dessous.
- Chaque étage est rangé dans ses propres rangées de la grille, comme posé à côté des autres (décalage en Z d'un pas égal à la profondeur du plan) ; un point prend l'étage de sa hauteur (à partir de 8 cm sous le sol de l'étage). Pièces sombres, débordements aux portes, bouches de conduits et lampes calculées aux sommets suivent. Une salle d'un étage : pas de décalage.
- Règle de greg : l'étage du dessus est caché tant que le robot est dessous. Un plan de coupe juste sous le sol de l'étage au-dessus du robot (le plafond de son étage reste), en jeu seulement ; le robot compte comme à l'étage dès 1 m sous son sol (haut de l'escalier). Le plan reste en place sur l'étage du haut (pas de recompilation des shaders en changeant d'étage).
- Jeu 393,4 → 394,1 ko gz, plafond 395 : la hauteur des étages est recalculée ici plutôt que de charger le module des étages de l'éditeur (4 ko) ; un test garde les deux calculs égaux.

## 12. OP-9 : ouverture du Lab rendue à sa vitesse (lenteur signalée par greg, 2026-12-10)

- Constat de greg : le Lab s'ouvre 2 à 3 fois plus lentement qu'avant ; l'usage reste fluide.
- Mesure (Complexe, `studio/?page=studio&edit=1`, rendu logiciel, réseau bridé à 20 Mbit/s et 80 ms) : tâches longues 1,7 s au 9 décembre midi, 4,5 s le 10 au matin ; 56 → 72 programmes de shader compilés. Octets réseau inchangés (JS 2,6 Mo, 60 images WebP).
- Bissection : la marche vient de GR-2 (§ 2, Normal = image de Qualité). L'éditeur, ouvert en Normal, prenait 6 lumières dynamiques, 3 ombres de 1024 px et les reflets, donc bien plus de variantes de shader à compiler avant la première image. Sur un vrai GPU, la compilation de shaders est la partie la plus lente d'une ouverture.
- Correction : sous la lumière de travail (état par défaut de l'éditeur), la vue prend le budget d'Éco (`View.lookProfile` : lumières, ombres, filtre d'ombre, pas de reflets). Les aperçus « allumé » et « au départ » et le jeu gardent l'image complète du profil ; passer de l'un à l'autre refait le plan d'ombres une fois.
- Après : tâches longues 2,8 s, 56 programmes. Le reste de l'écart (≈ 1 s en rendu logiciel) vient surtout des 51 affiches de Complexe, dessinées une par une dans l'éditeur (75 → 373 appels de dessin à l'ouverture), coût faible sur un vrai GPU ; en jeu elles restent fusionnées en un dessin.

## 13. GR-13 : halos des lampes (le « flou bon marché » demandé par greg, 2026-12-12)

- Chaque lampe de la salle (plafonniers, appliques, capsule) a un halo doux de sa couleur, d'autant plus grand et vif qu'elle est puissante (0,22 à 0,6 m), qui s'éteint, baisse ou change de teinte avec elle (interrupteur, animation, capsule qui s'ouvre). Une lampe éclairée par la voie fixe ou écartée par le budget garde son halo.
- Coût : un seul `InstancedMesh` pour toutes les lampes, quad tourné vers la caméra dans le shader, mélange additif, sans écriture de profondeur, sans passe ni cible de rendu. Le halo est avancé vers l'œil de son rayon pour que le plafond ne le coupe pas en deux. Les données ne sont réécrites que quand une lampe change. Mesure (Complexe, Normal, rendu logiciel) : 63,4 → 64,4 appels par image, 11,5 → 11,3 images/s (bruit).
- La lampe de tête du robot n'a plus de halo (retiré le 2026-12-12 : en 3e personne, il faisait un flash blanc autour de la tête, retour de greg) ; son faisceau (GR-14) montre où elle éclaire.
- Tous les profils, l'éditeur compris. Diagnostic : `data-lamp-glows` (lampes qui brillent).

## 14. OP-10 : un matériau pour toutes les formes d'un niveau (2026-12-12)

- Les formes paramétriques (marches, plateformes, tremplin…) prenaient chacune leur matériau alors qu'elles ne diffèrent que par leurs couleurs de sommet. Elles partagent maintenant celui du niveau (`loadImportedModels`) : salle de ZIA de Complexe 30 → 23 matériaux (budget « PC modeste » : 40).
- Aucun autre doublon exact dans Complexe (relevé matériau par matériau) : le couloir reste à 39/40, faits de surfaces différentes (voir question sur les finitions des conduits).

## 15. GR-14 : faisceau visible de la lampe du robot (2026-12-12)

- Allumée, la lampe de tête dessine dans l'air un cône de lumière pâle, vif près de la tête, nul à son bout (55 % de sa portée, 4 m au plus) et sur ses bords vus de biais : dans une salle noire, on voit où le robot éclaire.
- Coût : son module (0,4 ko) arrive avec la première lampe allumée ; un cône ouvert de 18 côtés, additif, sans écriture de profondeur, sans texture ni passe. Caché en vue robot (la caméra est dans la lampe) et quand le robot n'est pas dessiné. Mesure (Complexe, Normal, lampe allumée, rendu logiciel) : 78 → 80 appels par image avec les halos, images/s inchangées (10,2 → 10,2).
- Diagnostic : `data-lamp-beam` (`on`, `off`).

## 16. OP-11 : vignettes du catalogue gardées entre deux visites (2026-12-12)

- Constat : l'ouverture du Lab était remontée depuis OP-9 (tâches longues 2,8 → ~3,9 s, 56 → 72 shaders). Les vignettes du catalogue (~600) prennent un second contexte WebGL qui recompile les programmes de la vue et dessine une image par vignette, à chaque visite.
- Fait : les vignettes d'un build sont rangées dans IndexedDB (`agi-r-assets`, magasin `thumbnails`, version 7, un seul enregistrement clé `pictures` avec le commit du build). La visite suivante les affiche d'un coup et ne crée plus de contexte si tout est gardé ; un nouveau déploiement redessine tout. Le serveur de développement ne garde rien (son code change sous un même commit). Stockage refusé ou plein : on redessine, rien d'autre ne change.
- Mesure (Studio par défaut = Complexe en édition, réseau bridé 20 Mb/s, rendu logiciel, 3 visites après une première) : tâches longues 3,86 → 2,5-3,0 s, shaders 72 → 48, page calme 6,4 → 4,7-5,3 s. Première visite inchangée. Poids du jeu inchangé (Lab seulement).
- Diagnostic : `data-thumbnails-kept` et `data-thumbnails-drawn` sur `<html>`. Tests : `tests/thumbnail-store.test.ts`, `tests/e2e/vignettes-cache.spec.ts`.

## 17. GR-15 : petit halo des voyants allumés (2026-12-12)

- Un voyant allumé (interrupteur, bouton, capteur, disjoncteur…) a un petit halo à sa couleur (rayon 9 cm), qui clignote avec lui et s'éteint avec lui. Dans une salle noire, on repère les commandes de loin.
- Coût : aucun appel de dessin de plus, les halos des voyants sont des instances du dessin des halos des lampes (GR-13), reconstruit seulement quand les objets à voyant changent (chargement, édition). Le panneau d'une lampe, déjà nimbé par son halo, n'en ajoute pas. Mesure (Complexe, Normal, rendu logiciel) : 63,7-64,6 appels par image (64,4 avant), images/s inchangées. Poids du jeu : +0,3 ko.
- Diagnostic : `data-indicator-glows` (voyants nimbés), à côté de `data-lamp-glows` (lampes).

## 18. OP-12 : la structure fusionnée dans l'éditeur (2026-12-12, accord de greg, q. 401)

- Constat : l'éditeur dessinait chaque mur, sol, plafond et affiche à part : Complexe en édition coûtait ~458 appels par image, contre 64 en jeu, à chaque image où l'on tourne la vue.
- Fait (`rendering/edit-batches.ts`, chargé à la demande par l'éditeur) : les objets fixes sans contour (murs, sols, plafonds, linteaux, conduits, blocs simples) et les affiches fixes sont fusionnés par matériau, comme en jeu. Chaque entité garde son objet (sélection, recensement, inspecteur), caché tant que le lot le dessine.
- Le lot suit la coupe des murs de l’image même (passe faite après la coupe, juste avant le dessin) : jamais un mur dessiné deux fois. Ce que l’éditeur change par objet ne reconstruit rien : masquer (étage seul, plafonds), couper les murs près de la caméra, glisser ou « Essayer » une pièce ne réécrit que les plages de l'index dessinées. Un objet ajouté, modifié ou effacé est dessiné à part (ou retiré) jusqu'à la reconstruction, 0,4 s après la dernière modification.
- Mesure (Complexe en édition, rendu logiciel) : 475 → 229 appels par image (161 entités dans 24 lots) ; en tournant la vue 5 s, calcul 3,5-4,3 s → 2,4-3,0 s ; image identique au pixel près (3 pixels sur 600 000) ; ouverture du Lab inchangée (bruit) ; jeu +0,6 ko (le crochet dans `view.ts`).
- Diagnostic : `data-edit-batched` (entités dessinées par les lots / tenues), `data-edit-batch-calls`. Tests : `tests/edit-batches.test.ts`, `tests/e2e/edit-batches.spec.ts`.

## 19. Correctifs du 2026-12-12 après-midi (retours de greg)

- Halo de la lampe de tête retiré : en 3e personne, lampe allumée, il faisait un flash blanc autour de la tête. Le faisceau (GR-14) reste.
- Question 400 (accord de greg) : les conduits prennent la finition des murs (plus de rugosité ni de métal propres). Ils partagent donc les matériaux des murs. Couloir de Complexe, « PC modeste » : 39 → 37 matériaux sur 40, et ≈ 90 → 88 objets dessinés.

## 20. Pièce sans lampe, porte fermée : noire (2026-12-12, retour de greg)

- Constat de greg : dans les deux pièces sombres de Complexe (réserve noire, petite pièce sombre), porte fermée, de la lumière passait autour de la porte et éclairait murs et sols.
- Cause : la lumière qui déborde par une ouverture (GR-5c) était un disque autour de l'ouverture (1,6 m, plus 12 % jusqu'à 4,8 m), sans limite de pièce. Elle traversait donc les murs. Les portes fermées s'éteignaient bien. Mais les passages toujours ouverts d'à côté éclairaient les pièces voisines : passage des serveurs (couloir ↔ serveurs) sur la réserve, arche de la salle verte sur la pièce sombre.
- Correction (`room-mask.ts`) : chaque ouverture garde la pièce où elle mène (le côté le plus sombre). Chaque rectangle de pièce teintée garde sa pièce (`darkRoomIds`, uniforme `agiDarkIds`). Le test aux sommets ne donne la lumière d'une ouverture qu'à cette pièce. Le calcul se fait sans branchement, pour le même coût.
- Mesure : réserve et pièce sombre de Complexe, toutes lampes éteintes. Avant : sol orangé, robot éclairé, affiches et mur rouge lisibles. Après : noir, sauf la LED du robot (1 m devant la tête).
- Test : `tests/e2e/piece-noire.spec.ts` (Hangar, bureau sans lampe à côté d'une réserve ouverte sur le hall). Luminance au-dessus du robot : 1,51 sur 255 avant, moins de 0,8 exigé (≈ 0 après).
