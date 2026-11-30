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
5. Cliquer sur « Jouer ici » pour ouvrir le test 3D dans une autre page du même onglet. « Retour au Studio » restaure les fichiers de cet essai depuis IndexedDB pour poursuivre l’édition ou exporter le JSON et le GLB. Les manipulations faites dans la salle jouable restent locales à cet essai.

L’enveloppe est garantie à la génération. Une validation géométrique des enveloppes modifiées ou importées, les ouvertures internes, l’édition 3D et la composition de plusieurs composants demeurent des jalons distincts.

## Bibliothèque de prefabs

Le formulaire **Prefab** insère une console câblée, une porte avec console imbriquée, une porte reliée à un bloc et une plaque de poids, un établi industriel ou un banc optique avec filtre amovible. L’origine est un décalage en mètres dans la salle. Chaque insertion est une seule commande d’édition et se répercute immédiatement sur le plan.

Le moteur développe les pièces, les décalages des sous-ensembles et leurs liaisons avant validation. Chaque instance reçoit un préfixe unique. La porte et le voyant d’une instance suivent uniquement sa propre console. Le résultat reste une salle JSON v1 exportable vers le runtime et vers GLB. Les instances développées se modifient en tant qu’entités ordinaires. La mise à jour automatique d’instances déjà placées et la création de prefabs utilisateur depuis Studio restent à faire.

Pour le prefab de poids, sélectionner le bloc ou la plaque dans le plan pour saisir sa masse ou son seuil, puis appliquer les paramètres.

Pour le banc optique, sélectionner le filtre ou le détecteur dans le plan pour régler son spectre. Le détecteur peut aussi accepter toutes les couleurs.


## Atelier de construction

La colonne gauche rassemble les outils de création et les prefabs. Le plan 2D occupe le centre de l’espace de travail. La page d’édition fonctionne sans contexte WebGL. Le test charge sa propre vue et sa trace de signaux. L’inspecteur à droite permet de régler position, dimensions, couleur et finition, ainsi que les paramètres disponibles pour le type d’objet. Les connexions se créent et se suppriment depuis la section Signaux. La suppression d’un élément référencé demande de déconnecter ses liens au préalable. Les fichiers, le JSON et le catalogue restent accessibles dans le panneau repliable en bas.

### Placement sur le plan

Glisser un objet dans le plan modifie ses coordonnées X et Z. L’altitude Y se règle dans l’inspecteur. Le menu **Accrochage** propose 25 cm, 10 cm ou un placement libre. Le plan reste à la même échelle pendant le glissé. Un relâchement valide un seul déplacement dans l’historique, et Échap annule le glissé en cours. Après sélection, les flèches déplacent aussi l’objet quand le plan a le focus. En mode libre, elles déplacent de 1 cm.
