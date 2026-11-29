# Audit initial et construction dans Studio

L’audit part de l’intégration R-01 V4.1 et de la branche `main` contenant l’asset approuvé. La branche `studio-construction` réunit ces références. Le seul conflit au rapprochement concernait la documentation du robot. La version décrivant l’intégration en jeu a été conservée.

| Axe vérifié | Observation et suite |
|---|---|
| Horloge et rendu | Le moteur partagé cadence simulation à 30 Hz et rendu à 20/30 FPS. Les tests d’horloge simulés couvrent plusieurs fréquences écran. Le visualiseur autonome du robot possède son propre cycle. Les mesures sur anciens PC restent à faire. |
| Entités, événements et collisions | `World` valide les salles, exécute les commandes et publie les changements. Les obstacles et objets mobiles sont principalement des boîtes AABB. La définition v1 conserve un mécanisme principal par entité. La composition multi-composants et les colliders orientés restent ouverts. |
| Graphe de signaux | Les ports booléens et angulaires, l’ordre topologique et les retards explicites sont partagés. Les nouvelles liaisons de Studio passent par la validation existante. |
| Ressources, GLB et erreurs | Les vues libèrent leurs ressources et conservent les assets partagés selon leur propriétaire. Les boîtes englobantes du R-01 sont réutilisées entre vues. Le nettoyage des textures gère aussi les navigateurs sans constructeur `ImageBitmap`. |
| Player et sauvegarde | Les transitions gardent l’état entre l’atelier et son annexe pendant la session. IndexedDB conserve un point de reprise et les interrupteurs. L’inventaire global et les états des autres mécanismes restent à sauvegarder. |
| Lab et Benchmark | Le Lab réunit les scènes reproductibles. Benchmark expose les compteurs du rendu et des exports. Les scénarios et l’endurance du protocole matériel restent à qualifier. |
| Studio | Le premier éditeur visuel ajoute plan, sélection, placement, construction, liaisons et historique. Les données enregistrées restent des salles v1 jouables par le moteur actuel. |

## Utiliser le premier atelier de construction

1. Dans Studio, entrer les dimensions puis cliquer sur « Créer la salle fermée ». Le générateur produit le sol, le plafond, quatre murs jointifs et un départ libre.
2. Ajouter un bloc, un interrupteur, un voyant ou une porte verticale. Sélectionner l’élément dans le plan ou la liste pour modifier ses coordonnées. Le plafond reste visible en jeu et est omis du plan du dessus.
3. Sélectionner une source et une entrée libre, puis relier les signaux. Les incompatibilités et cycles sont refusés par le même validateur que celui du runtime.
4. Utiliser « Annuler » ou « Rétablir » pour les commandes de l’éditeur. Une saisie JSON manuelle ouvre un nouvel historique d’édition.
5. Cliquer sur « Jouer ici » pour tester la salle en 3D, puis exporter le JSON ou le GLB. Les actions jouées ne modifient pas le document.

L’enveloppe est garantie à la génération. Une validation géométrique des enveloppes modifiées ou importées, les ouvertures internes, les prefabs imbriqués, l’édition 3D et la composition de plusieurs composants demeurent des jalons distincts.
