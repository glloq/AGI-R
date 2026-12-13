# 92 — Plateformes réglables et intuitives (lots PF)

Étude courte, 2026-12-13. Demande de greg (17 h 16 UTC) : les plateformes ont surtout besoin de
réglages de style et d'une pose intuitive. Suite de docs/73 (P-0 à P-5, E-1 à E-8 faits).

## 1. Ce qui existe

- Famille « Plateformes » des Outils (content/equipment.ts) : boutons texte (Plateforme, Ascenseur,
  Rampe, Escalier de plateformes, Pont sur un trou, Salle de sauts, Tremplin, Toboggan, Tapis
  roulant, Trou noir, Point de reprise, Caillebotis, Passerelle). Pas d'image, pas de glisser.
- Plateforme paramétrique (forme `platform`, geometry/platform.ts, apps/platform-panel.ts) :
  largeur, profondeur ≤ 4 m, hauteur ≤ 2 m, forme, 5 styles, bords (rambarde 50 cm), mouvement
  à plusieurs points (P-2), piège (P-3), tremplin (P-4). Toujours un bloc plein jusqu'au sol, sauf
  la forme « Pont » (deux pieds).
- Trou noir (`zone.pit`) : R-01 arrive sur le sol noir et repart aussitôt (aucune chute vue).
- Rampe et toboggan : prefabs figés (`prefab:ramp`, `prefab:slide`), réglables seulement par la boîte.
- Tapis roulant : pièce `floor-belt` droite. Les conduits (docs/81) savent déjà les points 3D,
  les poignées et le passage entre pièces.
- Le Catalogue sait déjà les images (renderThumbnails) et le glisser dans la vue (dragStart/drop).

## 2. Lots, priorité de 0 à 10

| Lot | Contenu | Prio | Coût jeu |
|---|---|---|---|
| **PF-1 Deux plateformes, liaison et couleurs** | Deux cartes séparées « Plateforme robot » et « Plateforme humaine » (mezzanine : 1 à 4 m de haut, jusqu'à 8 m, rambarde à 1 m). Nouveaux réglages : liaison mécanique (bloc plein, volante, pieds au sol, consoles au mur le plus proche, suspentes au plafond), couleur (teinte du style ou 6 couleurs), longueur/largeur. Paramètres optionnels de la forme : pas de version. | 10 | ~0,5 ko (géométrie) |
| **PF-2 Vraie chute dans le trou noir** | R-01 tombe de quelques centimètres sous le plan noir ; la caméra reste fixe au-dessus 0,8 s (réglable dans « En cas de chute ») avant la reprise. | 9 | ~0,3 ko |
| **PF-3 Images et glisser-déposer** | Les modèles de chaque famille des Outils en images (mêmes vignettes que le Catalogue), glissés dans la vue 3D ou cliqués ; la pose ouvre la fiche dans l'inspecteur. | 9 | 0 (Studio) |
| **PF-4 Rampes réglables et liées** | Forme paramétrique `ramp` (longueur, montée, largeur, bords, style, couleur, glissante) ; bouton « Ajouter une rampe » sur un bord de plateforme : la rampe se colle au bord choisi et suit la hauteur (gestion plateforme/rampe). | 8 | ~0,5 ko |
| **PF-5 Lien vers Animer** | Dans la partie « Mouvement » de la fiche : bouton « Ouvrir dans Animer » sur le clip `~p<objet>`. | 6 | 0 |
| **PF-6 Tapis roulant par points** | Tapis posé comme un conduit (points 3D, poignées, coudes), apparence dans l'inspecteur, passage entre pièces repris des conduits. | 6 | ~1 ko |
| **PF-7 Rambardes de tracé** | Rambarde de plateforme au choix parmi les styles de l'outil Rambardes (barreaux, tôle, vitrée…), tracée automatiquement sur les bords libres. | 4 | 0 à 0,5 ko |

Ordre : PF-1, PF-3, PF-2, PF-5, PF-4, PF-6, PF-7. Complexe (carte crash test) reçoit à chaque lot
de quoi tester vite, sans dépasser ses budgets (salle de ZIA 39/40 matériaux, couloir 100 objets).

## 3. Questions (700-719)

- **700** Liaison « au mur » : la plateforme se colle d'office au mur le plus proche et se tourne
  vers lui (reco), ou garde sa place avec des consoles qui vont jusqu'au mur ?
- **701** Plateforme humaine : rambarde à 1 m sur les côtés libres et escalier/échelle à poser à
  part (reco), ou une échelle intégrée ?
- **702** Trou noir : 0,8 s par défaut, réglable de 0 à 3 s ; la chute dure aussi ce temps (reco) ?
- **703** Rampe liée : elle suit la plateforme quand celle-ci bouge ou change de hauteur (reco), ou
  reste indépendante une fois posée ?
- **704** Tapis par points : même tracé que les conduits mais au sol seulement (reco), ou aussi en
  pente entre deux hauteurs ?
- **705** Lien avec Animer : le mouvement d'une plateforme est un clip généré par le moteur. Le bouton
  « Ouvrir dans Animer » doit-il (a) montrer ce clip dans Animer en lecture, modifiable seulement dans la
  fiche (reco, rien ne se perd), ou (b) le convertir en vrai clip d'Animer (plus de réglages, mais la fiche
  « Mouvement » ne le gère plus) ?

## 4. Fait

PF-1, PF-2, PF-3 : docs/status/2026-12-13-pf-1-pf-3.md. PF-4, PF-6 : docs/status/2026-12-13-pf-4-pf-6.md.
