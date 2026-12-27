# 169 — Les machines et robots de l'Usine dans Meshs (MESHS-9)

Demande de greg (2026-12-23) : dans Meshs, beaucoup des objets ajoutés avec la carte Usine ne bougent pas, et un cube bleu impossible à cacher les entoure.

## 1. Pourquoi rien ne bougeait
Le jeu dessine une machine (`kit/assets-decor-37.ts`) ou un robot (`assets-decor-34.ts`) en une fois, et place ses pièces par le code (`pose`). Meshs n'en recevait que la pose de repos, soudée en un seul bloc.

## 2. Ce que Meshs ouvre maintenant
`rendering/mesh-asset/machine-source.ts` lit **le même code que le jeu** : chaque pièce qui bouge devient une liaison (`Liaison · X`), et sa course est relevée sur un cycle puis écrite dans le clip `cycle`. Une machine redessinée dans le kit l'est donc aussi ici.

| Machine | Pièces mobiles |
| --- | --- |
| Arrivée de pièces | 2 volets |
| Laveuse, polisseuse, broyeur | 2 rouleaux, disques ou tambours |
| Presse à cubes, cabine de peinture, portique de contrôle | 1 vérin, pistolet ou barre |
| Bras, gros bras à fourches | 4 liaisons en chaîne |
| AGV, AGV à palettes | 2 roues |
| Camion autonome | 6 roues |
| Aspirateur robot | tourelle et brosse |
| Quadrupède | 20 (corps, tête, antenne, trois par patte ; docs/201 § 8) |
| Drone | 4 hélices |

- On les trouve dans Bibliothèque › Animés › « Machines et robots du kit », par la recherche, ou en ouvrant l'objet du niveau. Le mouvement est joué dès l'ouverture, jusqu'à « Arrêter ».
- Depuis « Objets », la machine s'ouvre de même quand rien n'est commencé ; ajoutée à un travail en cours, elle est un seul bloc fixe (le message le dit).
- Un assemblage (« Petite ligne de production ») garde les pièces mobiles de ses machines, dans la limite de 24 par asset ; au-delà, une note le dit.
- Une copie publiée à la place d'une machine de la ligne suit son travail (`ModelRig.update`, part du cycle).

- Depuis JOINTS-1 (docs/201 § 7), ces pièces ont aussi leurs curseurs dans Animer, sans copie ; Meshs et Animer lisent la même liste. Droite et gauche sont celles du robot (elles étaient inversées sur les AGV, le camion et le drone).

## 3. Limites
- Four de passage, palettes et place de palette : rien n'y tourne ni ne coulisse, ils restent fixes.
- Gouttes, étincelles, vapeur, peinture : effets du jeu, absents de la copie.
- Un bras de la ligne et un véhicule sur son trajet (sauf le robot chien, depuis CHIEN-2) gardent leur modèle dans le niveau : le jeu leur fait suivre les pièces ou le chemin.

## 4. La boîte bleue
Deux causes :
1. **Boîtes de collision**, dessinées dans tous les travaux de Meshs. Elles ne se voient plus que dans « Collisions », ou choisies dans « Éléments ».
2. **Volumes que le jeu ne dessine jamais** (zones, téléportations, jonction et sortie d'une ligne ; `content/unseen-volumes.ts`), convertis en vrais blocs bleus quand un assemblage s'ouvrait dans Meshs. Ils n'y entrent plus et ne sont plus proposés à l'accueil. Dans Construire, le bouton « Zones de détection » (ZONES-1) cache aussi ceux de la ligne.

**Suite (USINE-2, docs/161)** : la presse gagne deux mâchoires et deux portes, la cabine de peinture trois bras, et le tunnel de refroidissement s'ouvre avec ses trois ventilateurs.

**Suite (CLERK-3, docs/197 § 8)** : CLERK s'ouvre avec ses 21 pièces mobiles. Il n'a pas de clip « cycle » : ses gestes s'essaient dans « Gestes de CLERK ».
