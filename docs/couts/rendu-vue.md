# Rendu : vue, caméra, animations dessinées

- **Contenu** : le reste de `src/rendering` (`view.ts`, animation, projections, photo).
- **Mesuré** (2026-12-11, 3e2c1fa) : 22,2 ko gz initiaux ; `view.ts` 14,8. Image : Normal = Qualité à 20 images/s (GR-2, ADR 0149), Qualité 30.
- **Déjà fait (ne pas refaire)** : OP-5 (chaque vue construite dans son profil, reflets de l'éditeur après la première image) ; OP-9 (lumière de travail de l'éditeur au budget Éco).
- **Pistes restantes** : code d'édition encore dans `view.ts` (OP-2, ~2 ko) ; compter les shaders compilés à l'ouverture après tout changement de rendu.
- **Revu le** : 2026-12-10.

## Grain des matières (branche dot/lab-grain-meshs, 2026-12-16)

Grain opt-in, préparé à la demande : quatre recettes RGBA 64² partagées par vue, soit au plus 85,3 Kio de texels (mipmaps comprises, hors mémoire du pilote). Une lecture logique en plus sur un fragment de matière activée et perturbation locale de la normale, aucun passage supplémentaire, aucune géométrie. Le GLB embarque les paramètres, pas les images de grain. Les autres matériaux gardent leur shader. Sans mesure matérielle, aucun gain ou objectif FPS n'est déclaré qualifié. Voir [le rapport](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/status/2026-12-16-grain-lab.md).

## Grain léger par défaut des revêtements (2026-12-18)

Murs, sols et plafonds intégrés sans grain choisi reçoivent un grain léger (`src/rendering/surfaces/grain-lite.ts`) : une lecture de la même image 64² aux coordonnées de la face, qui fait varier le ton et la rugosité. Pas de dérivées ni de normale inclinée, aucune image ni matière en plus (même clé, budget « PC modeste » de Complexe inchangé à 100 %). Coupé en Éco comme le relief. Banc B01 en rendu logiciel (SwiftShader, 4 cœurs) : Normal 7,0 → 6,4 images/s, Éco inchangé (18,0 → 18,6) ; le grain complet par défaut coûtait 7,1 → 4,5 et a été écarté. Voir [le rapport](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/status/2026-12-18-grain-par-defaut.md).

## Contour par assemblage (RENDU-1, 2026-12-16)

Le contour lit le numéro d'assemblage dans le stencil (état des appels existants, aucune passe). Le décor fixe contouré reste fusionné en une classe d'encre (`rendering/ink-classes.ts`, chaque classe en plus coûte ses lots et une coque, +3 appels dans le hall de Complexe) ; capsule en une coque reposée, tête de R-01 et lueur en une. Budget « PC modeste » de Complexe inchangé (100 %). Mesures et options (1 à 4 classes) : [le rapport](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/status/2026-12-16-rendu-1.md).

## Pièces articulées dessinées ensemble (DESSINS-1, 2026-12-22)

Un modèle articulé et R-01 sont dessinés en un maillage par matière, chaque sommet suivant son articulation (`joined-model.ts`, `robot-skin.ts`) : bras jaune 28 → 2 dessins, R-01 20 → 8. Les objets du kit posés en biais rejoignent le décor fusionné, un lot par assemblage. Complexe (accueil et salle rouge) : 247 → 177 dessins. Coût : deux shaders de plus dans Complexe (36 → 38), +0,1 ko au jeu, un petit squelette (texture d'os) par modèle. Les programmes liés restent pour la visite (128 au plus) : Complexe rouverte en 1,4 s au lieu de 6 s en rendu logiciel. Voir docs/141 et l'ADR 0213 ; ce qui reste à regrouper y est listé.

## Projecteurs d'images (PROJ-1, 2026-12-22)

Par projecteur allumé : un plan (texture d'écran, comme un écran plat) et un faisceau de 4 triangles additifs, soit 2 appels de dessin en plus de l'appareil (168 à 600 triangles). Deux petits shaders, compilés au premier projecteur ; aucune lumière. Ombres (PROJ-2) : aucune passe si rien n'est dans le faisceau ; sinon un masque de 288 × 144 pixels au plus par projecteur, redessiné quand un objet y bouge (R-01 : 5 à 8 appels par image, autant pour l'éclairer s'il est à l'écran, PROJ-3) ; décor fixe dessiné une fois. `projector-picture.ts` et les peintres d'animations sont chargés à la demande. Complexe en édition, vue d'ensemble : 352 → 366 appels, 28 397 → 29 861 triangles (jauge 233 → 241 %) pour deux projecteurs, une toile et un interrupteur. Voir [docs/135](../135-projecteurs.md).

## Petit aperçu de la caméra (CAMERA-1, docs/144)

En édition seulement, quand une cinématique est ouverte dans Animer : un second rendu de la scène dans un coin (150 à 320 px de large), avec les images déjà dues, donc jusqu'au double des appels de dessin de ces images. Rien en jeu. Le bouton « Petit aperçu » le coupe.

## Pièces en vue (BASE-1, 2026-12-22)

Sur un plan d'au moins 6 pièces à un étage, le décor fixe est fusionné par pièce et seules les pièces en vue sont dessinées (`content/room-sight.ts`, chargé à la demande). Carte Usine, 740 objets, open space : 166 → 46 dessins, 139 660 → 32 827 triangles ; halle : 149 → 61, 141 041 → 69 947. Changer de pièces en vue redessine les ombres une fois. Construire le décor de cette carte : environ 1,2 s de calcul sur la machine de mesure (2,2 s avant le 2026-12-23). Voir docs/162 et l'ADR 0234. Depuis le 2026-12-23 (BASE-2), ce qui touche plusieurs pièces suit la même règle (4 groupes au plus) et les cases d'éclairage passent à 1 ou 2 m loin des lampes : halle côté ligne 72 817 → 66 095 triangles, 77 → 84 dessins ; WC 27 821 → 15 597 triangles, 44 → 40 dessins.

## Le jeu sans le code du Lab (OPTIM-10, 2026-12-30)

455,0 → 447,8 ko gz au démarrage hors boot, mêmes 7 fichiers : les méthodes que seul le Lab appelle sont retirées au build du jeu ([docs/153](../153-demarrage-en-peu-de-fichiers.md)). Rien ne change par image.

## Animation et repères au sol à la demande (OPTIM-11, 2026-12-31)

451,7 → 447,6 ko gz au démarrage hors boot ([docs/153](../153-demarrage-en-peu-de-fichiers.md)). Piste restante : ombres des objets mobiles (0,9 ko), mais presque tous les niveaux s'en servent.

## Aides de l'éditeur hors du jeu (RESSOURCES-1, 2027-01-01)

451,3 → 446 ko gz au démarrage hors boot : `rendering/editor-aids.ts` n'est créé que pour une vue d'édition ([docs/153](../153-demarrage-en-peu-de-fichiers.md)). Le jeu ne crée plus ces objets ; l'image est la même.

## Caméra d'arrivée et passages étroits (JOUEUR-2, 2027-01-02)

+ 0,4 ko au démarrage. En vue de derrière, la largeur libre autour de R-01 est lue à chaque image (8 segments contre les solides à 1,2 m) : 24 µs par image dans Complexe sur la machine de mesure (le placement de la caméra en prend 127). Une borne d'arcade dessine en plus la lumière de son écran au sol : 1 dessin, 120 triangles, rien en Éco. Voir docs/status/2027-01-02-joueur-2.md.
