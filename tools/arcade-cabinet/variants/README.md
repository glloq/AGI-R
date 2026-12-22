# Maillages source G0, G2 et G3

Maquettes low-poly à vitrines neutres, conservées pour le lot 3D des arcades AGI-R. Les trois coques sont chargées à la demande par `src/rendering/kit/arcade-shell.ts` (lot BORNES-1 pour G3). G1 reste la borne existante.

| Fichier | L × H × P (arrondi) | Écran | Triangles | Octets GLB |
| --- | --- | --- | ---: | ---: |
| arcade-g0.glb | 36 × 41 × 45 cm | CRT bombé carré 26 × 26 cm ; variante Compacte, 70° par rapport à la base | 238 | 27 232 |
| arcade-g2.glb | 47 × 35 × 28 cm | plat, 16:9 | 226 | 25 960 |
| arcade-g3.glb | 52 × 27 × 18 cm | console large sur dock, vitre neutre | 244 | 27 852 |

Unités glTF en mètres, Y vertical, face +Z, origine au bas de la coque. Deux objets : « Coque et commandes » et « Ecran ». Les trois vitres ont une couleur uniforme, sans motif, texture, effet, animation ni lumière. Les titres visibles dans certaines maquettes HTML n'ont pas été incorporés au GLB. Les commandes font partie de la géométrie.

Vérifié hors ligne : génération des GLB via le comparateur, rechargement via Three.js GLTFLoader, séparation de la vitre, couleur uniforme, absence de texture de vitre et compteur de triangles. Pas de test Blender, de cadrage R-01 dans le Lab ni de performance sur PC ancien à ce stade. Le futur raccord doit repérer la face d'écran et valider cadrage, approche et placement avant publication.

G3 V9 : console sur dock, commandes en relief, gâchettes L/R alignées et en retrait, Z rouge au dos. Les marquages L/R du comparateur ne sont pas exportés.
