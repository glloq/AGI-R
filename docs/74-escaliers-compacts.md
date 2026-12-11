# Escaliers et rampes : géométrie, encombrement, cage d'escalier

Retour de greg (2026-12-10, 20 h 34) : les escaliers et les rampes étaient dessinés en « cubes tirés en rectangle » ; l'escalier entre deux étages prend trop de place ; il faut des escaliers plus compacts sous lesquels on peut passer, en Z ou en colimaçon, voire une salle dédiée aux escaliers. Le petit ascenseur pour le robot replié est en pause (animation à imaginer).

## 1. Fait tout de suite : la géométrie

- **Escalier** : une seule peau en marches. Il a des contremarches et des marches, chaque flanc suit la découpe des marches, et le fond haut est fermé. Ancien modèle : un pavé par marche, du sol jusqu'à la marche, soit 12 triangles par marche avec des faces cachées les unes contre les autres. Nouveau : 8 triangles par marche, sans face cachée. Pour un escalier d'étage (48 marches), on passe de 576 à 388 triangles. Le nombre de marches ne change pas : contremarches de 6 cm, comme la surface de marche du moteur.
- **Rampe** : une surface en 8 bandes (bandes antidérapantes, hachures aux deux bords), un triangle par flanc et le fond haut. On passe de 96 triangles (8 pavés en coin) à 20.
- **Effet** : les escaliers et rampes des conduits, des seuils de porte et des niveaux existants en profitent sans changement de données.

## 2. Encombrement aujourd'hui

R-01 monte une pente de 1/2 au plus (`STAIRS_SLOPE`). Un étage fait environ 3,16 m (2,99 m de pièce, plus la dalle). L'escalier droit fait donc 6,3 m de long : il ne rentre pas dans une pièce de 6 m. C'est aussi un bloc plein jusqu'au sol, impossible à traverser.

| Forme | Emprise au sol (1 m de large) | Passage dessous | Coût |
|---|---|---|---|
| Droit (actuel) | 6,3 × 1 m | non | — |
| Droit, dessous ouvert | 6,3 × 1 m, dont environ 5,3 m libres en dessous (hauteur ≥ 45 cm, R-01 debout) | oui | faible : la peau des marches + une sous-face en pente ; le moteur ne prend la marche comme sol que si le robot arrive à sa hauteur |
| En Z (2 volées + palier) | 3,2 × 2,1 m | oui, sous la 2e volée | moyen : 2 escaliers du kit + 1 palier (une dalle) ; donnée `stairs[].shape: 'z'` |
| Colimaçon carré (4 volées autour d'un noyau) | 2,6 × 2,6 m environ | au centre et sous les volées hautes | moyen : 4 volées droites de 80 cm + paliers d'angle ; le moteur garde ses pentes droites |
| Colimaçon rond (vraie hélice) | 2,2 × 2,2 m | au centre | élevé : nouvelle surface hélicoïdale pour le moteur (pente variable en tournant), plus de triangles, chenilles du robot sur des marches en biais |
| Cage d'escalier | une petite pièce de 3 × 3 m sur les deux étages | — | moyen : un type de pièce du plan 2D qui contient l'un des escaliers ci-dessus, avec une porte par étage |

## 3. Recommandation

1. **Dessous ouvert par défaut** (lot ES-1) : l'escalier devient une volée sur une sous-face en pente. R-01 passe dessous dès qu'il y a 45 cm de haut. Le moteur ignore la marche tant que le robot n'est pas à sa hauteur, comme pour une passerelle.
2. **Escalier en Z** (lot ES-2) : l'auteur choisit droit, Z ou colimaçon carré dans la fiche de l'escalier du plan 2D. Le palier est placé automatiquement, le garde-corps suit.
3. **Colimaçon carré** (lot ES-3) plutôt que rond : même compacité ou presque, et le moteur garde ses pentes droites et sûres pour les chenilles.
4. **Cage d'escalier** (lot ES-4) : une pièce « Escalier » du plan 2D, de 3 × 3 m environ, présente sur les deux étages, avec le Z ou le colimaçon dedans et une porte à chaque étage. La pièce principale reste libre, et la cage peut être cachée comme une pièce (moins de dessin).
5. Petit ascenseur : en pause (choix de greg).

## 4. Questions (à partir de 160)

160. Dessous ouvert pour tous les escaliers d'étage (le bloc plein disparaît), ou au choix de l'auteur ?
161. Formes à proposer : droit, en Z et colimaçon carré (4 volées) ? Le colimaçon rond est coûteux pour le moteur et les chenilles : on l'écarte ?
162. Cage d'escalier : une pièce spéciale du plan 2D (outil « Cage d'escalier » qui la pose sur les deux étages avec ses portes), ou un réglage d'une pièce ordinaire (« cette pièce est une cage ») ?
163. Sous un escalier au dessous ouvert, faut-il un placard ou une cachette possible (porte basse), ou un simple vide ?

## 5. Réponses de greg (2026-12-10, 20 h 56 et 21 h 05)

- 160 : dessous ouvert au choix de l'auteur. 161 : droit, Z et colimaçon carré ; le rond est écarté. 162 : cage = pièce spéciale. 163 : on peut utiliser le vide dessous.
- Direction : les escaliers d'étage sont à taille humaine et ne se montent qu'en humanoïde. Le tank monte par les conduits ou par une cage d'escalier spéciale, optimisée pour le tank replié.
- 164 : marches humaines OK. 165 : spirale OK mais avec moins de tours par étage, plus une version en lacets ; un tapis roulant pour accélérer ? 166 : repli automatique avec le bouton d'action devant une cage ou un conduit, désactivable pour une énigme. 167 : nouvelle forme du moteur OK.
- Calcul : sur les marches du tank (pente 1/2), un tour carré d'environ 3,2 m de périmètre monte de 1,6 m. Une cage d'environ 1,4 × 1,4 m fait donc **2 tours par étage**.

Lots : ES-1 dessous ouvert et ES-2 marches humaines (faits, v87) ; ES-3 cage du tank (spirale, lacets ; fait, v88, `content/floor-plan-cages.ts`) ; ES-4 repli automatique (fait, v89, `World.foldOffer`, case dans les réglages du niveau) ; ES-5 tapis roulant (fait, v89 `stairs[].belt` : convoyeurs du moteur sur les volées).

## 6. Retour de greg (2026-12-11, 14 h) : lot ES-6

- Volées à tapis en **pente** au lieu de marches (moins de polygones : une rampe en bandes sous la bande qui défile). Une rampe portant un convoyeur peut aller jusqu'à 60 cm par mètre (pente des marches du tank) ; une rampe ordinaire reste à 30 cm.
- **Tapis arrêté** : la bande lisse ne tient pas les chenilles (`STOPPED_BELT`, adhérence 0,3, dans `World.grounded`). Le tank monte une trentaine de centimètres, puis glisse jusqu'au pied. Tapis en marche : adhérence normale, il est porté.
- **Cage en lacets fermée à l'étage** : le couloir que la dernière volée laisse libre reçoit un sol (`CageShape.deck`, dans l'entité des paliers, si la volée dessous garde 50 cm de passage) ; à l'étage, un garde-corps de 1,5 m l'entoure avec un passage ouvert de 1 m vers l'étage (petite pièce à gauche en sortant ; réponses 280-281) ; la sortie s'ouvre sur toute la largeur de la cage. La spirale garde son garde-corps de 1 m.
- Sans changement de schéma. Questions 280 à 289. Réponses de greg (14 h 20) : 280 garde-corps de 1,5 m ; 281 passage ouvert ; 282 il teste la glissade à ~30 cm.
