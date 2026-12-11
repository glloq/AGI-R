# Escalier d'étage fini : caméra, côtés, main courante, placard (2026-12-11, réponses 283-286)

- Caméra : les escaliers et rampes l'arrêtent au volume sous leur pente (boîtes en marches, `slopeCameraBoxes`, couche caméra) ; « Collision avec la caméra » dans Config Mesh, « La caméra traverse » dans la fiche de l'escalier (`stairs[].camera: false`).
- Côtés de la volée (`stairs[].sides`, gauche puis droite) : auto (rien le long d'un mur, rambarde côté vide), rien, rambarde qui suit la pente (forme `stair-rail`, colliders en marches), mur jusqu'à l'étage du dessus. Main courante le long d'un mur, escaliers humains seulement.
- Dessous : plein, ouvert ou placard (`stairs[].closet`) : panneaux sous la volée, porte basse à battant au bout haut, ouverte par un volume d'approche (`closetLinks`).
- Complexe (réponse 287) : l'escalier de l'accueil devient humain (l'humanoïde monte, le tank passe par la cage), mode humanoïde autorisé, mur côté nord et rambarde qui suit la pente côté vide (une 2e rambarde, une forme dessinée de plus, ou un placard, font passer le couloir technique à 101 % du budget « PC modeste »).
- Pas de changement de version : `sides`, `closet` et `camera` sont des champs optionnels (règle MD-4). Tests : `tests/slope-camera.test.ts`, `tests/floor-plan-stair-trims.test.ts`, `tests/maps.test.ts`, e2e `floor-plan-storeys`, `game-export`, `maps` en local.
