# ADR 0137 — Lumière sans soleil par défaut, lampes « traces », pièce sombre et halo de la lampe du robot

Date : 2026-12-08. Statut : accepté. Rédigé sous le numéro 0132 et le schéma v55 sur la branche, renuméroté à la fusion (0132 désigne sur `main` la physique du déplacement ; le schéma est v62). Implémenté, testé et mesuré en rendu logiciel, **non qualifié matériel**. Documents : [étude 09](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/low-resource/09-memoire-et-style-bd.md) (§ 7 quinquies), ADR 0005 (pièce fermée), ADR 0022 (lampes dans leur pièce), ADR 0016 (budget d'ombres), ADR 0045 § 2 (salle sombre), ADR 0085 (lampes du plan), ADR 0128 (budget du jeu).

## Contexte

Jusqu'ici, une salle qui ne disait rien de sa lumière recevait un soleil à ombre portée : une lumière calculée par pixel et une carte d'ombre de plus, dans presque toutes les scènes du Lab et les modèles de salle du Studio. Les lampes des pièces portaient en outre l'essentiel de la lumière (puissance 3 à 6, portée 5 à 6 m).

Mesure du soleil seul (robot qui tourne, lampe éteinte, trois alternances de deux passes, `data/turn-rate-sun-vs-fill.log`) : le retirer rend +11 à +22 % d'images par seconde, la cadence « après » touchant le plafond de 20 images par seconde.

Décisions de l'auteur (2026-12-08) :

1. retirer le soleil par défaut et migrer toutes les salles ; les trois soleils d'ambiance (à 120°, sans ombre) portent l'ambiance ; le soleil à ombre reste possible, à la demande ;
2. une lampe éclaire très légèrement une zone autour d'elle, à moindre coût ;
3. dans une pièce sombre sans lumière, la lampe du robot éclaire là où elle pointe, légèrement autour, et projette des ombres ; le système s'y adapte.

## Décision

### 1. Lumière standard : trois soleils, pas de soleil à ombre

- `sun` vaut `false` par défaut dans le schéma (v62). Le soleil à ombre reste une option de l'auteur (panneau « Lumière », `sun: true`), avec ses réglages (`key`).
- Une salle sans bloc `lighting` reçoit la **lumière standard** (`STANDARD_LIGHTING`, `content/room.ts`) : ambiance 1,2, trois soleils d'ambiance d'intensité 1,8, ombre de contact. `room.lighting` est désormais toujours présent.
- La salle sombre (`darkRoom`, veilleuse, ombre de la lampe du robot, avertissements du Studio) se lit sur **ambiance + intensité des trois soleils**, toujours sous 0,4 et sans soleil.
- Deux scènes gardent le soleil à ombre, comme scènes reproductibles de cette capacité : « hauteurs » (B02 du banc) et la salle des matériaux.

### 2. Migration v61 → v62 (`content/room-migrations.ts`)

| Salle v54 | Devient |
| --- | --- |
| aucun bloc `lighting` | inchangée : prend la lumière standard |
| bloc avec `sun: false` | garde sa lumière ; l'ambiance laissée à l'ancien défaut (2) est écrite |
| bloc avec soleil (allumé ou non dit) | `sun: false` ; la part du soleil sur le sol passe dans les trois soleils : + intensité × sin(élévation) / 1,72, dans la couleur du soleil, plafonnée à 2 ; `key` est gardé |
| lampe sans puissance ou sans portée | reçoit l'ancien défaut (3 et 5 m) : elle éclaire comme avant |

Les contenus du dépôt (scènes du Lab, cartes de présentation, styles et modèles de salle) sont convertis par la même règle ; les niveaux publiés sont régénérés (`npm run game:package`). Le jeu ne lit que la version courante.

### 3. Lampes « traces »

- Une lampe neuve vaut 1,2 sur 3 m (3 sur 5 m avant). Les lampes des thèmes du plan (`THEME_LIGHTS`) valent 0,9 à 1,8 sur 3 à 3,5 m.
- Aucune astuce de rendu nouvelle : ces lampes passent déjà par le chemin fixe (lumière aux sommets, 8 à la fois, hors du budget par pixel, `fixed-lights.ts`). Une portée courte réduit aussi les triangles ajoutés par la découpe du décor autour des lampes.
- La lumière d'un plan suit son niveau d'ambiance par les trois soleils (`planLighting`) : niveau 0,9 = lumière standard.
- Une lampe d'énigme garde ce que son auteur lui donne : puissance, portée et `shadows` explicites ne changent pas.

### 4. Pièce sombre d'un plan

- Est sombre la pièce d'un plan où **aucune lampe n'est allumée au départ, alors qu'une autre pièce en a** (`darkRooms`, `content/engine-settings.ts`). Les lampes sont les entités lumière de la salle : générées par le plan, posées à la main ou apportées par un préfabriqué. Un plan sans aucune lampe n'a pas de pièce sombre : sa lumière est celle du niveau.
- Dans une pièce sombre, l'ambiance et les trois soleils tombent à 30 % (`DARK_PART`), sans lumière en plus.
- **Le test est fait aux sommets, pas aux pixels.** Chaque sommet compare un point au sol aux rectangles des pièces sombres (`darkRects`, 16 au plus) : quelques comparaisons, sans branchement ni texture. Un pixel ne fait que multiplier son ambiance par le résultat.
- Un sommet du décor ne regarde pas sa propre position, souvent posée exactement sur la limite d'une pièce (coin d'un sol, arête d'un mur) : il regarde le **centre de sa case**, juste devant sa face (`CELL_ATTRIBUTE`, l'attribut déjà écrit pour les lampes fixes). Tous les sommets d'une case répondent donc pareil : une face est toute sombre ou toute éclairée, sans dégradé.
- Les faces du décor **à cheval sur la limite** d'une pièce sombre sont découpées en cases de 0,5 m (`acrossDark`), quelle que soit la portée des lampes ; les autres restent entières. La limite est donc juste à une demi-case près (0,25 m), sous l'épaisseur des murs sauf au seuil d'une porte. Réveil : 900 → 2 304 sommets de structure ; hangar : 1 044 → 2 280.
- Un centre de case posé exactement sur une limite (dessus d'un mur, tableau d'une porte) compte dans la pièce sombre, à 1 cm près (`DARK_SLACK`) : sans cela, l'arrondi de chaque sommet déciderait pour lui.
- Les objets mobiles (robot, caisses, portes) n'ont pas de case : chacun de leurs sommets regarde sa propre position. Le robot s'assombrit en franchissant le seuil.
- L'éditeur ne découpe pas son décor (chaque objet y reste entier) : il garde le test par pixel (`AGI_DARK_EXACT`), exact, hors du chemin du joueur.
- Seuls les niveaux dont le plan a une pièce sombre compilent ce test (`AGI_DARK`). Les autres ne paient rien.
- Un niveau dont le plan a une pièce sombre compte comme sombre pour la lampe du robot : elle projette son ombre dans tous les profils (règle de l'ADR 0045 § 2 étendue).
- En édition, l'éclairage de travail montre la pièce à pleine ambiance ; l'éclairage « du jeu » la montre sombre.

### 5. Halo de la lampe du robot

- La lampe du robot éclaire son cône comme avant et, en plus, **10 % de sa lumière tout autour d'elle sur 3 m** (`HALO`, `rendering/room-mask.ts`).
- Le halo est écrit dans le calcul du spot existant : pas de seconde lumière, pas de lecture d'ombre en plus. Il décroît avec le carré de la distance, (1 − d²/portée²)², sans racine ni puissance, et ne dépasse jamais sa part : le châssis du robot ne brûle pas.
- Le halo reste dans la pièce de la lampe, comme toute lampe. Hors du cône, il n'a pas d'ombre ; dans le cône, l'ombre portée reste noire.
- Le correctif de shader du masque de salle est donc posé sur les matériaux de toutes les salles. Le test de pièce, lui, n'est compilé que dans une salle à plan (`AGI_ROOMS`) : une salle sans plan ne paie ni variation, ni lecture de texture.

### 6. Budget du jeu

Le jeu chargeait les thèmes du plan (1,6 ko gz) pour une seule fonction, les rectangles d'une pièce. Elle a son module (`content/room-rects.ts`). JavaScript initial du jeu : 404,0 → 403,6 ko gz, sous le plafond de 404 ko, qui ne change pas. Après la fusion de `main` (plafond 411 ko, ADR 0133) : 411,0 ko gz, au plafond, sans marge.

## Mesures

1280 × 720, rendu logiciel, résolution fixe, passes alternées de l'ancienne (`5863c96`) et de la nouvelle construction.

**Banc B01–B06, profil Normal** (`docs/engine/low-resource/data/render-bench-x-*-normal-*.json`, version retenue, deux passes alternées par construction, images par seconde) :

| Scénario | Avant | Après | Écart | Ce qui change dans la scène |
|---|---|---|---|---|
| B01 kit | 18,33 | 18,31 | −0,1 % | plan sans pièce sombre : lampes « traces » |
| B02 hauteurs | 16,60 | 17,10 | +3,0 % | soleil gardé : rien n'y change, écart à lire comme du bruit |
| B03 bureaux | 14,49 | 15,49 | +6,9 % | plan sans pièce sombre : lampes « traces » |
| B04 optique | 12,85 | 15,74 | +22,5 % | plan dont les lampes portent des ombres ; cause non isolée |
| B05 cinq salles | 13,84 | 15,42 | +11,4 % | quatre salles sur cinq perdent leur soleil |
| B06 hangar | 16,87 | 16,74 | −0,8 % | plan à pièce sombre (les deux passes s'écartent de 16 % avant comme après : bruit) |
| **Moyenne** | **15,50** | **16,47** | **+6,3 %** | |

La série précédente, sur la version 4 (`docs/engine/low-resource/data/render-bench-v-*.json`), donnait +10,9 % en moyenne (B05 +27,2 %, B04 +29,4 %, B06 −4,2 %). L'écart entre les deux séries dit le bruit de la machine de mesure : B03, B04 et B05 gagnent nettement dans les deux ; B01, B02 et B06 restent dans le bruit.

En Éco, les six scénarios touchent le plafond de 20 images par seconde avant comme après (première version mesurée) : aucun écart lisible.

**Robot qui tourne** (`docs/engine/low-resource/data/turn-rate-lx24-sommets.log`, série B, version retenue, deux alternances de deux passes de 10 s) :

| Scène | Lampe du robot | Avant | Après | Écart |
|---|---|---|---|---|
| plateformes (soleil retiré) | éteinte | 14,78 | 19,30 | +30,6 % |
| photo (soleil retiré) | éteinte | 17,40 | 19,45 | +11,8 % (plafond atteint) |
| laboratoire (plan, deux lampes à ombre) | éteinte | 10,75 | 12,15 | +13,0 % |
| hauteurs (soleil gardé) | éteinte | 15,80 | 16,43 | +4,0 % (bruit) |
| kit (plan sans pièce sombre) | éteinte | 18,65 | 18,00 | −3,5 % (bruit) |
| « lampe » (salle noire) | allumée, halo | 15,88 | 15,60 | −1,7 % (bruit) |
| réveil (plan à pièce sombre) | éteinte | 19,05 | 17,92 | −5,9 % |
| réveil | allumée, halo | 14,07 | 14,38 | +2,1 % |
| hangar (plan à pièce sombre) | éteinte | 18,25 | 17,80 | −2,5 % |

**La pièce sombre d'un plan ne coûte plus de façon mesurable.** Testée par pixel (version 4), elle coûtait 5 à 15 % dans les deux niveaux qui en ont une (réveil, hangar). Testée aux sommets, deux séries encadrent zéro : série A, réveil 17,75 → 19,05 (+7 %) et hangar 16,40 → 17,65 (+8 %) ; série B, réveil −5,9 % et hangar −2,5 %, quand « kit », qui n'a pas de pièce sombre, bouge de −3,5 % dans la même série. Les huit passes réunies : réveil 18,40 → 18,49, hangar 17,33 → 17,73. Trois navigateurs en parallèle sur « réveil » : 16,6 à 17,6 images par seconde avant, 16,3 à 17,7 après, 30 pas de simulation par seconde des deux côtés. Ce qui reste par pixel est une multiplication et une variation interpolée ; son poids sur une carte graphique réelle n'est pas mesuré. Bissection des versions 1 à 4 : `docs/engine/low-resource/data/turn-rate-lx24-bisect.log`.

Le test du navigateur qui marche dans « réveil » après export (`tests/e2e/game-export.spec.ts`) échouait dans les passes complètes : il était le seul à marcher (`goTo`) sans avoir installé l'horloge simulée, la marche n'avançait qu'à 14 % du rythme prévu (11 à 15 pas de simulation pour 100 tours de boucle, avant comme après ce lot) et il tenait en 25 à 29 s sur 30. Il installe maintenant l'horloge comme son jumeau des démos et a la marge des scénarios longs (60 s) : 15 réussites sur 15 à trois en parallèle. Chronométré seul, il dure autant sur l'ancienne construction que sur la nouvelle.

## Conséquences

- Les scènes à soleil converties gardent leur niveau de lumière sur le sol mais perdent l'ombre portée du soleil et sa direction : le relief y est lu par l'ombre de contact, les aplats et le contour.
- Les salles sans bloc de lumière et les plans changent d'image : moins de lumière des lampes, plus d'ambiance. Les quatre démos ont été comparées (planche jointe à la livraison).
- Une pièce sombre est décidée au chargement : une lampe qu'une énigme allume plus tard dans une pièce sombre y pose sa trace, sans relever l'ambiance.
- Une lampe d'énigme éteinte au départ laisse sa pièce sombre ; une lampe allumée au départ, même faible, l'en sort.
- L'ombre de la lampe du robot, demandée dans tous les profils dès qu'un plan a une pièce sombre, vaut pour tout le niveau : en Éco, une carte d'ombre de 512 est redessinée quand le robot éclairé bouge.
- Un plan à pièce sombre ajoute des sommets au décor (les faces à cheval sur sa limite sont découpées) et une multiplication par pixel : sans effet mesurable sur la cadence en rendu logiciel.

## Limites

- Rendu logiciel seulement ; aucune mesure sur matériel.
- Les valeurs de la lumière standard, des traces, du halo (10 %, 3 m) et de la pièce sombre (30 %) sont un premier réglage, jugé sur captures ; elles tiennent en quatre constantes.
- La part du soleil reportée sur les trois soleils est juste pour un sol horizontal ; un mur face à l'ancien soleil reçoit moins qu'avant, un mur à contre-jour davantage.
- Le Studio ne signale pas encore, dans « Moteur & performances », qu'un plan a une pièce sombre (seule la salle sombre par ses données y est dite).
- La veilleuse des commandes et l'humeur « entrée dans le noir » du robot suivent encore la salle entière (`darkRoom`), pas la pièce sombre d'un plan.
- Au-delà de 16 rectangles de pièces sombres dans un plan, les suivants ne sont pas assombris.
- La limite d'une pièce sombre suit les cases du décor : à 0,25 m près là où une face traverse la limite (seuil d'une porte). Une face plus longue que 24 m y garde des cases plus grandes (48 cases au plus par côté).
- Un objet mobile à cheval sur un seuil est dégradé d'un sommet à l'autre, pas coupé net.

## Retour arrière

- Soleil : `sun: true` dans la lumière d'une salle (panneau « Lumière »). Rien n'est retiré du moteur.
- Traces : puissance et portée d'une lampe, ou `THEME_LIGHTS`.
- Halo : `HALO.share = 0`. Pièce sombre : `DARK_PART = 1`.
