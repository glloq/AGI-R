# 60 — Tracés : points 3D, nouveaux tracés et générations très bas coût

Date : 2026-12-09. Demande de greg (2026-12-09) : « améliorer la manipulation des points 3D des tracés ; lister d'autres tracés pour remplir une salle facilement et donner des capacités d'énigmes ; des générations ultra bas coût utiles à la construction d'un monde (petites rambardes qui bloquent sans cacher, ligne de veilleuses espacées, bandeau LED…), les moins chères d'abord ». Suite de [docs/55](55-cables-et-tuyaux.md) (câbles et tuyaux) et [docs/58](58-onglet-construire.md) (lot C4).

## 1. Lot TR-1 : manipuler les points en 3D (fait)

Avant : une croix glissée suivait seulement les surfaces. Un point en l'air ne se réglait qu'en tapant ses coordonnées, et l'ajout d'un point passait par Alt+clic ou par la liste.

| Geste | Effet |
|---|---|
| Glisser une croix posée sur une surface | inchangé : elle suit les surfaces, sur la grille de 5 cm |
| **Maj** en glissant | le point monte ou descend le long de la normale de sa surface (verticale pour un point en l'air) et quitte la surface ; l'axe suivi est tracé en long |
| Glisser une croix **en l'air** | elle glisse dans son plan horizontal, à sa hauteur |
| **Ctrl** (⌘) en glissant un point en l'air | il revient sur la surface sous le pointeur |
| Petits **« + » bleus** au milieu de chaque partie | glissés, ils ajoutent un point là où on les lâche ; lâchés sur place, au milieu |
| **Flèches** (X, Z), **Page↑ / Page↓** (hauteur) | décalent le point choisi de 5 cm ; Alt : 1 cm. Un pas d'annulation chacun, comme pour un objet |
| Point choisi | trois axes colorés le traversent (X rouge, Y vert, Z bleu) |

Code : `content/tube-points.ts` (pur, testé : axe de levée, coordonnée qui détache de la surface, droite la plus proche du rayon, plan horizontal, milieu) ; `apps/tube-tool.ts` (glisser, poignées « + », touches, axes). Les coordonnées tapées passent par la même règle (`withCoordinate`).

## 2. Pistes suivantes pour les points (non faites)

Par ordre d'intérêt estimé :

1. **Accroche aux objets et aux autres points** : aimanter un point au centre d'une face d'objet, au point d'un autre tracé ou à l'axe d'un tuyau (déjà fait pour les tés) en glissant, avec un repère visuel.
2. **Sélection de plusieurs points** (Maj+clic) et déplacement groupé ; « aligner » deux points sur un axe.
3. **Hauteur constante d'un tronçon** : glisser une partie entière (pas seulement un point) parallèlement à elle-même.
4. **Mesures dans la vue** : longueur de la partie et hauteur au-dessus du sol affichées près du point pendant le geste.
5. **Grille réglable** pour les tracés (5 cm aujourd'hui), reprise du réglage « Grille » de la barre.

## 3. Nouveaux tracés, du moins cher au plus cher

Le moteur sait déjà dessiner en **un seul appel de dessin** tous les tubes d'une salle (géométrie générée, sans texture, `tube-mesh.ts`) et donner des **boîtes de collision** à un tracé (tuyaux solides, docs/55 § 8.3). Un nouveau tracé qui réutilise ces deux briques ne coûte que quelques centaines de triangles et aucun appel de dessin, aucune texture, aucun programme de shader. Ce qui coûte : une vraie lumière (même « trace », ADR 0137 : 8 à la fois au plus), la transparence, une texture, un objet animé par tracé.

Coût : **0** = rien de plus que des triangles dans le maillage commun ; **+1** = un appel de dessin de plus pour toute la salle ; **+n** = un par tracé ; **€** = lumière ou effet par pixel.

| # | Tracé | Ce qu'il génère | Coût | Utilité, énigmes |
|---|---|---|---|---|
| 1 | **Plinthe / bande murale / bordure** | bande plate le long des murs ou d'un bord de sol (profil rectangle bas) | 0 | habille une salle en un geste ; repère de couleur (code couleur d'une zone) |
| 2 | **Rambarde basse / garde-corps** | poteaux espacés (50 cm à 1 m) + 1 ou 2 lisses, solides, ajourés | 0 (+ boîtes de collision) | bloque le robot sans cacher la carte (balcon, fosse, bord de quai) ; une section amovible = passage à ouvrir |
| 3 | **Cordon de délimitation** | poteaux + câble mou (le mou existe) | 0 | file d'attente, zone interdite ; cordon décroché par un mécanisme = passage |
| 4 | **Main courante murale** | tube rond + supports réguliers | 0 | escalier, couloir ; repère de hauteur |
| 5 | **Goulotte / chemin de câbles** | profil en U ouvert, posé ou suspendu | 0 | range les câbles ; à suivre pour trouver une source |
| 6 | **Rail au sol / au plafond** | profil en I ou double barre | 0 | prépare un futur mécanisme qui glisse le long d'un rail (chariot, caméra, projecteur) |
| 7 | **Ligne de veilleuses espacées** | petits plots lumineux sans éclairer (couleur émissive, pas de lumière) | +1 (tous les éléments lumineux d'une salle dans un seul maillage émissif) | guide dans une salle sombre (ADR 0137) ; ordre d'allumage = code |
| 8 | **Bandeau LED continu** | bande fine émissive le long d'un tracé | +1 (même maillage que 7) | balisage, couleur d'état d'une zone |
| 9 | **Veilleuses ou bandeau reliés à un signal** | comme 7–8, allumés par un objet (comme les câbles de signal) | +n (un par tracé relié, plafonné comme les câbles de signal : 8) | suivre le chemin qui s'allume ; circuit à rétablir ; état d'une porte visible de loin |
| 10 | **Grillage / clôture** | cadre + barreaux fins (géométrie, pas de transparence) | 0 mais plus de triangles (à plafonner) | voir sans passer, plus haut qu'une rambarde |
| 11 | **Vannes et raccords sur un tuyau** | volant posé sur un point du tuyau, mécanisme « interrupteur » | objet du kit (+n) | réseau de tuyaux : fermer la bonne vanne ; suivre le tuyau jusqu'à sa vanne |
| 12 | **Barrière laser** | faisceau entre deux poteaux (laser existant, docs/27) | € (borné : 8 branches laser) | à couper ou contourner ; avec miroirs, énigme optique |
| 13 | **Veilleuses qui éclairent vraiment** | lampe « trace » tous les n mètres | € (8 lumières fixes au plus) | à réserver aux salles qui en ont besoin ; à éviter par défaut |

Recommandation (validée par greg le 2026-12-09) : un lot **TR-2** qui ajoute les profils 1, 2, 3 et 4 (géométrie seule, réutilise tubes et boîtes solides), puis **TR-3** pour 7 et 8 (un maillage émissif commun), puis **TR-4** pour 9 (signal). 5, 6 et 10 viennent ensuite ; 11 et 12 relèvent des mécanismes (mini-jeux), plus tard.

Ces tracés s'ajoutent comme modèles dans « Tracés » du catalogue (lot C3), à côté des marquages, câbles et tuyaux, avec leurs règles de pose existantes (au sol, le long des murs, en hauteur).

## 4. Questions de retour (TR-1)

1. **Maj** pour monter / descendre et **Ctrl** pour revenir sur une surface : naturel, ou préfères-tu des poignées de flèches (gizmo) sur le point choisi, comme pour les objets ?
2. Un point en l'air glisse **à sa hauteur** : bon réflexe, ou faut-il qu'il suive les surfaces par défaut comme un point posé ?
3. Les **« + » bleus** au milieu des parties : visibles et utiles, ou trop chargés sur un long tube ?
4. Flèches **X / Z dans les axes du monde** (comme les objets) ou **relatives à la caméra** ?

## 5. Questions pour la suite (choix des tracés)

1. L'ordre TR-2 (plinthe, rambarde, cordon, main courante) puis TR-3 (veilleuses, bandeau) te convient-il ?
2. Rambarde : hauteur fixe (environ 1 m, le robot bute) ou réglable ? Le robot en mode compact doit-il passer dessous ?
3. Veilleuses et bandeau : allumés en permanence d'abord, le lien à un signal ensuite — d'accord ?

## 6. Lot TR-2 : bordures (fait)

Un profil de tracé de plus, `barrier` (« Bordure », schéma v71), avec quatre sortes :

| Sorte | Ce qui est généré | Solide par défaut |
|---|---|---|
| `plinth` (Plinthe) | bande rectangulaire de sa hauteur (5 à 20 cm), deux fois son « rayon » d'épaisseur ; contre un mur, elle se pose une épaisseur devant lui | non |
| `railing` (Rambarde) | poteaux au plus tous les mètres, lisse haute et lisse à mi-hauteur | oui |
| `cord` (Cordon) | poteaux chromés sur socle aux points cliqués, corde de la couleur choisie qui pend de poteau à poteau | oui |
| `handrail` (Main courante) | contre un mur : barre à 5 cm du mur sur pattes tous les 1,2 m ; ailleurs : barre sur poteaux | non |

- **Données** (`route-schema.ts`) : `kind`, `color` (gris, noir, blanc, jaune, rouge, métal, bois), `height`, `radius`, `points` (posés sur les surfaces, sans décalage), `solid`, `bodies`, `attach`.
- **Rendu** (`tube-mesh.ts`) : avec les pièces des tubes (poteaux, barres à coudes arrondis, corde qui pend), dans le **même maillage** que les câbles et tuyaux : aucun appel de dessin, aucune texture, aucun programme de shader en plus. Une rambarde de 3 m : environ 300 triangles.
- **Collision** (`tube-solid.ts`) : toutes les bordures du catalogue sont solides (réponse de greg du 2026-12-09 : plinthe et main courante bloquent aussi le robot). Une bordure solide reçoit des boîtes du sol à sa hauteur (main courante au mur : du sol à la barre, aussi profonde que ses pattes), 4 cm d'épaisseur au moins, une par partie droite (morceaux de 25 cm pour une partie en biais), tenues à jour par le Studio comme celles des tuyaux solides. Le jeu les lit sans le schéma des tracés.
- **Outil** : « Bordures et rambardes » dans « Tracés » du catalogue et dans la fenêtre « Tracés » (modèles Rambarde, Rambarde basse, Cordon, Main courante ; la plinthe en est retirée le 2026-12-09 à la demande de greg : elle deviendra une option de la pièce dans le plan 2D, avec deux styles, et la sorte `plinth` reste lue pour les tracés déjà posés) ; réglages sorte, hauteur, épaisseur, couleur, solide ; les gestes des points du lot TR-1.

### Questions de retour (TR-2)

1. Rambarde à 1 m avec lisse à mi-hauteur : la bonne silhouette, ou une lisse de plus (bas) ?
2. Cordon : poteaux à chaque clic (pas de poteaux intermédiaires) — d'accord ?
3. ~~Plinthe~~ : réponse de greg (2026-12-09) : pas dans les tracés, mais une option de la pièce dans le plan 2D.
4. Faut-il une **rambarde amovible** (une partie qui s'ouvre sur un signal) avant TR-3 ?

## 7. Lot TR-3 : balisage lumineux (fait)

Profil de tracé `glow` (« Balisage lumineux », schéma v71) :

| Sorte | Ce qui est généré |
|---|---|
| `dots` (Veilleuses) | petits disques de 2 à 6 cm debout sur leur surface, tous les 25 cm à 2 m (`spacing`) |
| `strip` (Bandeau LED) | bande plate de 2 à 6 cm de large posée sur sa surface, le long des points |

- **Coût** : tous les balisages d'une salle forment **un seul maillage**, dessiné avec un matériau non éclairé (`MeshBasicMaterial`, couleurs aux sommets, sans tonalité) : **+1 appel de dessin** et **+1 programme de shader** pour la salle (le programme non éclairé, très simple, sans lumière), quel que soit leur nombre ; **aucune lumière** du moteur. Une veilleuse : 18 triangles ; un bandeau : 4 triangles par partie.
- Ils gardent leur couleur dans le noir (ADR 0137) : un chemin à suivre dans une pièce sombre, le bord d'une marche, une sortie.
- Couleurs : blanc, blanc chaud, bleu, vert, rouge, ambre. Modèles : Veilleuses (au sol, 50 cm), Balisage de sortie (vert, le long des murs à 30 cm), Bandeau LED (blanc, murs à 2 m), Bandeau bleu (au sol).
- Diagnostic : `data-glow` (triangles du balisage) sur le canevas.

### Questions de retour (TR-3)

1. Taille par défaut des veilleuses (4 cm) et largeur du bandeau (3 cm) : assez visibles de loin ?
2. Faut-il un léger halo autour des veilleuses (un disque transparent : +1 appel de dessin, transparence) ou rester sans ?
3. TR-4 (fait, § 8) : faible quand l'objet est éteint (18 %), allumé quand il est actif, clignotant quand l'état est temporaire — la bonne lecture, ou éteint complètement ?

## 8. Lot TR-4 : balisage allumé par un signal (fait)

- Un balisage (veilleuses ou bandeau) peut montrer l'état d'un objet (`signal`, comme un câble de signal) : **absent** (non dessiné, réponse de greg du 2026-12-09 ; d'abord faible à 18 %) tant que l'objet est éteint, **allumé** quand il est actif, **clignotant** quand l'état est temporaire.
- Coût : un maillage et un matériau non éclairé par balisage relié (+1 appel de dessin chacun) ; avec les câbles de signal, **8 au plus par salle** (vérification du niveau). Le reste du balisage garde son maillage commun.
- Réglage : liste « Signal » de la fenêtre « Tracés », comme pour un câble.
- Mesure (rendu logiciel, salle « veilleuse ») : un bandeau vert de 2 m devant le robot passe de 0 à environ 12 900 pixels verts à l'image quand l'interrupteur est actionné (`construire-bordures.spec.ts`).

Usages d'énigme : le chemin qui s'allume quand une porte s'ouvre, l'état d'un circuit visible de loin, un code à lire dans l'ordre d'allumage.
