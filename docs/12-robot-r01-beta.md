# Robot AGI-R R-01 — asset bêta V4.1 (retiré du jeu)

> **Retiré le 3 décembre 2026** ([ADR 0059](adr/0059-retrait-du-r01-detaille.md)). Le jeu n’affiche plus que le R‑01 low poly (`src/rendering/robot-lowpoly.ts`). Le GLB, son `rig.json`, l’option « robot détaillé » et le code qui l’affichait sont supprimés ; ils restent dans l’historique Git (dernier commit qui les contient : `7cd9bfa`). Le visualiseur autonome `public/robot/r01-v4-1-preview.html` reste, comme référence de forme. La suite de ce document décrit l’état d’avant le retrait.

Le modèle V4.1 est validé visuellement par le créateur pour la bêta. Le modèle est chargé dans le moteur partagé par Player, Lab, Studio et Benchmark. Le robot en boîtes sert de secours si le chargement échoue.

## Fichiers
- `public/models/robot/r01-v4-1.glb` : GLB 2.0 original (256 220 octets), 180 nœuds, 64 maillages glTF, 12 matériaux. 4 777 triangles pour toutes les instances de géométrie, pas pour une frame nécessairement visible. SHA-256 dca2336d24a9dafe6197b2c5b90c730faf12d49c07e837beff9bd309c1520a6f.
- `public/robot/r01-v4-1-preview.html` : HTML autonome original (381 356 octets), visualisation WebGL2 et secours Canvas2D, export GLB et commandes d'articulation. SHA-256 1614b1e7d046bbff068abfc057968dbf46b062c89abc421a84feeac8baec9b6e. Ouvrir directement depuis le disque, ou via le serveur Vite et le base path Pages. Ce viewer est une référence isolée, pas un second moteur de jeu à intégrer.
- `public/models/robot/r01-v4-1.rig.json` : métadonnées de raccordement extraites du DATA original (transforms source, ID, hiérarchie, chemin chenilles et paramètres initiaux). Format spécifique asset v1, à valider par le futur adaptateur ; ce ne sont pas des données physiques qualifiées.

## Design figé pour bêta
Robot jouet industriel jaune/blanc, flancs carénés sur deux chenilles type tank, tête à jumelles en avant du corps, cou télescopique et logement ouvert à l'avant (yeux visibles tête rentrée), projecteur d'image escamotable au sommet de la tête et lampes latérales. Un bras unique avec pince à mâchoires parallèles sort derrière une trappe basse large rayée jaune/noir, charnière vers le bas. Batterie intégrée à l'arrière et six voyants de charge. Aucun mode boule. Corps facetté et simplifié ; pas de redesign pendant l'intégration bêta.

## Raccordement (Codex)
1. Inspecter `src/rendering/view.ts`, `src/runtime/robot.ts`, `src/runtime/world.ts`, `src/apps/session.ts` et le pipeline GLB existant. Conserver l'API World et les interactions, les tests de salles et le robot provisoire comme fallback explicite de chargement. Utiliser GLTFLoader asynchrone, URL fondée sur import.meta.env.BASE_URL (Vite public/), cache/ownership et annulation ; pas de deuxième WebGLRenderer ni de boucle RAF issue du HTML.
2. Créer un adaptateur RobotVisual / RobotRig séparé de View et du contrôleur métier. Le GLB est Y-up, unités mètres, avant +Z ; le moteur actuel se déplace face à -Z (les yeux et la lampe du robot provisoire sont à z négatif). Insérer un groupe visuel tourné de PI autour de Y sous le groupe robot ; ne pas inverser la logique World ni les axes des autres entités. Vérifier la convention via tests mouvement/visée.
3. Résoudre les nœuds par userData.agirId (r01-index), pas par noms potentiellement dupliqués ou renommés au chargement par Three.js. Lire les paramètres du sidecar. **Attention** : le GLB contient la pose exportée compacte avec bras déployé ; ce n'est pas une pose neutre. Initialiser explicitement le rig et appliquer un état normal bras rangé/projecteur fermé avant le premier rendu. Les extras visibleInPreview ne sont pas une propriété glTF standard de visibilité ; gérer explicitement les sous-arbres masqués. Pas de clips d'animation intégrés : le HTML contient les formules de mouvement. Ne pas importer le GLB robot comme RoomModel/entité de salle.
4. Reproduire les mécanismes du viewer en fonctions testables : Head_Yaw/Pitch (r01-106/107) ; Neck_stage_0..2 (103..105), Projector_Hatch/Deploy (131/134), Side_Light_L/R (117/127), Arm_Rotating_Cover (138), Arm_Base/Shoulder/Slide/Elbow/Wrist (148/150/152/154/157), Jaw_L/R (160/167), anchors caméra/projection/pince (176/177/178). 24 patins par côté : r01-39..62 et 78..101. Synchroniser avec déplacement/rotation réels, conserver la cadence de rendu existante 20 FPS normal / 30 max ; interpolation indépendante des FPS. Les animations ne doivent pas changer le gameplay sans mise à jour explicite des capacités.
5. Conserver initialement les dimensions/collisions, vitesses et portée de gameplay de robotDimensions (radius 0.2 m, height 0.38 m, eyeHeight 0.34 m, reach 0.85 m, speed 1.3 m/s). Ce sont les paramètres existants, pas des mesures de la nouvelle géométrie. Mesurer enveloppes du modèle avant de modifier hitbox, hauteur compacte, ancrage caméra et portée réelle de pince. Éviter les blocages en salles existantes ; collisions du bras et du cou à vérifier, interlocks trappe/bras/tête/projecteur. Pas de mode boule ni de batterie consommable imposés.
6. Lampes : partager la logique d'éclairage/visée existante et aligner progressivement avec les ancres de tête. Les deux blocs lumineux du GLB sont géométriques ; limiter à une lumière dynamique réelle lorsque possible. Projection fonctionnelle et saisie physique restent à implémenter via les systèmes existants. Les six voyants de batterie du dos montrent la charge depuis le 2026-12-22 (docs/status/2026-12-22-batterie-dos.md). Ne pas prétendre que les énigmes optiques sont résolues par le viewer.
7. Optimisation : mesurer tous les draw calls (les nombreux patins et petits meshes peuvent coûter plus que les triangles) ; instancing de patins et fusion par matériau des pièces statiques après validation des pivots/IDs. Ne pas fusionner les pièces animées ; préserver le GLB source pour Blender. LOD et shadow proxy à ajouter si nécessaires. Disposer ressources non partagées, ne pas libérer un asset encore utilisé par une autre View.
8. Tests : intégrité GLB/IDs/parents/anchors, correspondance sidecar, état initial neutre, forward, transitions compact/normal/étendu, trappe avant ouverture du bras et inverse à la fermeture, pince et projection, disparition des équipements rangés, absence d'erreurs et de régressions sur les salles. Tests aller-retour Blender, collisions et benchmark matériel. Mettre à jour STATUS.md avec preuves réelles.

## Limites connues
Modèle accepté pour bêta, non qualifié sur ancien GPU. Le viewer précédent a été testé en Canvas2D ; WebGL2 matériel, performances, LOD, collision entre pièces, shaders fonctionnels et clips d'animation restent à qualifier. L'HTML et le GLB sont les originaux vérifiés byte pour byte via les SHA Git. Ne pas traiter le HTML comme une dépendance du Player.


## Intégration en jeu

Le groupe visuel Y-up pivote de π pour placer l’avant dans le sens de marche du moteur. Le runtime prépare la pose normale à partir du sidecar, ferme la trappe et le projecteur, range le bras et place le modèle au sol avec une hauteur visuelle de 0,38 m. Le contrôleur et sa boîte de collision conservent leurs paramètres. Les chenilles utilisent deux lots instanciés et suivent les déplacements et changements de cap du robot. Le modèle GLB analysé est partagé entre les vues de la page. Chaque vue possède ses instances.

Lancer `npm run dev`, puis ouvrir **Player** ou **Lab** pour déplacer le robot en jeu. Le lien **Atelier R‑01** ouvre le visualiseur original pour essayer séparément le cou, le bras, la pince et le projecteur. Les commandes d’articulation de l’atelier restent propres à ce visualiseur. La qualification GPU sur ancien PC reste ouverte.


## Vue embarquée et photographie

**A** sélectionne la caméra embarquée. L’orientation à la souris et les commandes de tête pilotent la vue et la direction de projection. **E** copie la prochaine image du rendu déjà cadencé dans une photo de 768 px maximum sur son plus grand côté. **P** affiche la dernière photo sur la première surface solide visée. Le rectangle est limité aux dimensions de la face touchée. Le lecteur photo peut déverrouiller une porte lorsque l’image projetée contient l’indice configuré. Le centre de la vue et les obstacles déterminent l’indice à la capture. La photo reste disponible entre les salles pendant la visite du Player.


La capture lit les pixels du framebuffer juste après le rendu de la vue embarquée et affiche une vignette de contrôle. Le projecteur remplace sa texture lorsque la taille de la photo change. En marche arrière, Q et D braquent progressivement le châssis pendant que le robot recule.


En vue embarquée, la conduite suit les chenilles. Avec **Q/D**, le châssis peut pivoter à l’arrêt ou tourner en avançant ou en reculant. **Z/S** commandent la translation dans son axe. Les vitesses linéaire et angulaire montent progressivement et sont freinées au relâchement. La marche arrière est limitée à 65 % de la vitesse avant. Le mouvement de la tête à la souris est amorti indépendamment de la conduite. Les flèches offrent les mêmes commandes. En caméra extérieure, les déplacements latéraux restent relatifs à la caméra.

## Règle des jambes du R-01 bêta (greg, 2026-12-15)

Règle durable pour le design (Blender) et pour le mouvement en jeu. Chaque jambe est une chaîne de
six pièces séparées, de bas en haut :

1. **Chenille** : la référence fixe au sol. Rien ne la bouge pendant un changement de posture,
   sauf la suspension quand le joueur se déplace.
2. **Pied** (base du vérin) : posé au centre de la chenille et fixé à elle.
3. **Partie centrale du tibia** (télescopique) : articulée sur le pied, elle se plie vers l'avant
   par rapport à la chenille et au sol.
4. **Genou** : le haut du tibia, avec la barre de liaison et de rotation du genou. Il coulisse
   dans la partie centrale.
5. **Cuisse** : elle tourne autour de la barre du genou.
6. **Bassin / châssis** : il porte les hanches.

Dans l'export de greg, ces pièces sont `track_l`, `foot_l` (le cube gris, matériau
`Material.001`, est la partie centrale), `knees_slider_l` et `thigh_l`. Dans
`tools/robot-beta/convert.mjs`, elles correspondent à `PIVOT_track_L` → `PIVOT_shin_L` (rotation
au pied) → `SLIDE_knee_L` (coulisse) → `PIVOT_hip_L`. Le genou doit toujours rester posé sur le
haut du tibia.
