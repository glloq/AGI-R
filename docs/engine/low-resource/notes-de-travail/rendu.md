# Rapport agent RENDU (main 50e46fd) — résumé conservé
## Boucle
- rAF unique run() session.ts:591-606, loop() :821 ; repos : setTimeout jusqu'à l'échéance (REST_SLEEP_MIN=17, :52, ADR 0052), wake() :630 ; onglet caché suspend() :488.
- Plafond : EngineClock.advance core/clock.ts:39-57 (échéance fractionnaire, 3 ticks max par passe, pas fixe 30 Hz). GRAPHICS_PROFILES core/graphics-profiles.ts:29-33 : éco 20 img/s échelle 0,65 ; normal 20 ; fluid 30.
- Dessin sur changement seulement : signature ~25 valeurs session.ts:869-874 (world.revision, view.revision, consoleKey, blinkKey) sinon idle.
- À chaque passe due même sans dessin : updateMood, view.animate (view.ts:855), signature, targets() (cache world.ts:2134), robotHud.update (littéral objet session.ts:1002), ~25 expose (cache Map :507).
- Par image dessinée View.draw view.ts:470-502 : stage() :524-848 (boucle dynamic : visibilité, position, portes, rotations, voyants ; écrans console ; suspension ; grousers ; roomLights.update/follow ; ombres de contact ; boucle optiques :753-770 ; projection.place ; caméra placeOrbit avec world.obstruction) ; drapeaux d'ombre ; info.reset ; setProjectionClip (4 Vector4 projection-clip.ts:49) ; renderer.render. scene.onBeforeRender view.ts:337-340 : RoomLightMask.prepare room-mask.ts:183-212, RoomLights.prepare room-lights.ts:261-264 (uniformes agiFixed*). Three : updateMatrixWorld, frustum, tri (sortObjects true).
- Sur invalidation : cartes d'ombre, applyReflections (reflectionsDirty), contact.setPatches (contactDirty), géométrie faisceau view.ts:660-667, peinture console/diapo (clé), estimation mémoire texture (clé session.ts:310), binder.bind.
- Chargement : constructeur View :286-426, buildStatics, precompile → compileAsync :511-521, warmShaders après 1re image (1 matériau/image :1603-1660).
## Géométrie
- Frustum culling défaut Three ; désactivé wires/guides/beam (view.ts:373,377,411), contact statique (contact-shadows.ts:342). Lots statiques : sphère englobant la salle (kit/scene.ts:100) → jamais écartés.
- FrontSide partout ; DoubleSide seulement animation/view-cone.ts:22.
- Fusion statique KitLibrary.buildStatic kit/scene.ts:316-367, clé genre|rôle d'ombre|matériau ; staticEntity content/static-entity.ts:8 (ni mécanisme, ni saisissable, ni angle libre) ; jamais en édition (view.ts:1204).
- InstancedMesh : seulement grousers robot (robot-lowpoly.ts:219, matrices :321).
- Faces cachées présentes : hiddenTriangles kit/build.ts:29, kit/solids.ts:256, ADR 0058. docs/engine/06 PÉRIMÉ (faces cachées, 106 assets → 515 ADR 0106, décor à la demande kit/decor-lots.ts).
- Absents : LOD, visibilité pièce/étage, portails, occlusion. world.visible (view.ts:558). OPTIC_LAYER pour projections.
- Attributs : kit = position, normal, color Float32, NON indexé, sans UV (mesher.ts:295-302). Surfaces + UV mètres-monde (surfaces/patches.ts:44). Décor découpé + agiFixedCell (kit/scene.ts:99). Indexé : ombres de contact seulement. Aucune quantification.
- ≤ 5 900 tris, ≤ 80 appels/salle ; showcase 23–80 ; avec découpe LO-8 3 000–9 300 tris/image (docs/engine/22 §6.4). Budget 600 tris/asset (build.ts:7).
## Lumières
- HemisphereLight (view.ts:177) + LightProbe toujours en scène (:182). fillHarmonics fill-light.ts:28 (3 soleils 120° en SH ordre 2), appelé dans setLighting view.ts:1152, jamais par image.
- Soleil DirectionalLight :146, fitShadow :1031. Lampe robot SpotLight :151, bascule par visible (:737) → autre jeu de programmes → préchauffage.
- Projecteur : 3 SpotLight avec map (robot-photo.ts:410).
- Lampes de salle : PointLight/SpotLight réels créés pour toutes (room-lights.ts:71-112), visible suit planLights (content/light-budget.ts), extinction = intensité 0 (:193). Créneaux suivent le robot par pas 0,5 m (follow :159).
- Lampes au sommet : patchFixedLights fixed-lights.ts:150-170 (onBeforeCompile + customProgramCacheKey |agi-fixed-lights). FIXED_LIGHTS=8 tous profils. Uniformes agiFixedCount/Position/Color/Shape/Axis + carte pièces (:47-58). Par sommet : 1 lecture texture, puis par lampe allumée length, pow, fenêtre de portée, smoothstep spot (:113-135). Varying vAgiFixed ajouté à directDiffuse. Décor découpé 0,5 m sur faces atteintes (subdivide.ts, reachedByLamps :83).
- Masque pièce : DataTexture R8, cellule 5 cm, côté ≤ 1024, Nearest sans mips (room-mask.ts:18-20,172-179). 1 lecture/fragment, agiPointRooms/agiSpotRooms réécrits avant chaque rendu. Clé |agi-room-mask.
- Écart doc/code : docs/03:23 annonce 2048² en Qualité ; code plafonne 1024 (graphics-profiles.ts:32, setShadowQuality(512|1024) view.ts:1180).
## Ombres
- shadowMap.autoUpdate=false (view.ts:323), PCFShadowMap. shadowsDirty redessine toutes les lumières projetantes (:476-492). dirtyLights cible lampe robot (:686-693) et spots projecteur (:773). AUCUNE invalidation spatiale : porte/objet qui bouge salit tout (:582,610,616). Bloc poussé 5 Hz max (pushed-shadows.ts, ADR 0086).
- Tailles : soleil 512/1024 ; lampe robot 512 (:402) ; spot salle = profil, ponctuelle = moitié/face (room-lights.ts:147) ; projecteur 512/1024 (robot-photo.ts:365).
- Filtre : correctif global shadowmap_pars_fragment, 1 lecture si shadowRadius<=0 (shadow-filter.ts:25-37). Robot exclu des cartes (noCachedShadow :410).
- Ombres de contact ADR 0076 : ShaderMaterial SDF rect arrondi (contact-shadows.ts:236-267), patchs fixes en 1 appel, petit maillage par mobile, 2 quads robot CanvasTexture 64² (:206).
## Matériaux
- MeshStandardMaterial presque partout (kit/scene.ts:127,145 ; états :237 ; surfaces/library.ts:31 ; decal.ts:27 ; robot ; tapis). MeshBasicMaterial : écran console, jauge, cône, gizmo, zones. ShaderMaterial : ombres de contact. LineBasicMaterial : faisceau, fils. Ni Lambert ni Phong.
- Caches : 4 finitions ; stateMaterials état:couleur ; surfaces id|rugosité|émission ; géométries asset|taille|couleur|axe|pente|clue|glows|quart|tilt (kit/scene.ts:201).
- Correctifs globaux ShaderChunk (view.ts:23-25) : projection-clip.ts, shadow-filter.ts, reflections.ts.
- Programmes : 17–24/salle ; 55/56/62 après préchauffage. Transparences : marquages (transparent, alphaTest 0.05, depthWrite false), contact, cône ; opacité animée binder.ts:388-391 needsUpdate. releaseLinkedShaders shader-release.ts.
## Textures
- SurfaceLibrary recréée par vue (view.ts:296). Procédurales 256² peintes à la 1re demande (library.ts:47, procedural.ts:369). Repli 128² puis échange pour importées (:55-62). Mur 128² (wall-finish.ts), marquages 256/512 (decal.ts:20), console 256×176 (console/screen.ts:19), diapo 512²×3 (robot-photo.ts:292), tapis DataTexture.
- Filtrage défauts Three (trilinéaire, mipmaps générés), anisotropie jamais réglée, tout RGBA8, pas d'atlas, pas de compressé (D13 ; WebP transport ADR 0099). Mémoire estimée texture-memory.ts 3–17 Mio Éco, 15–31 sinon. VRAM réelle NON MESURÉE.
## Bloquants
- getContext('webgl2',{antialias:false}) renderer-pool.ts:47 ; alpha, powerPreference non précisés. getParameter 2× à la création (:52-53). Pas de setPixelRatio (1). setSize(w,h,false) CSS×échelle plafonné 1920×1080 (view.ts:538-545). Résolution adaptative option core/resolution-governor.ts.
- readPixels plein cadre : seulement prise de photo (robot-photo.ts:153). Aucun getError/finish. isContextLost 1×/salle (session.ts:916).
- debug.checkShaderErrors reste true → getProgramInfoLog, 2× getShaderInfoLog, LINK_STATUS au 1er usage de chaque programme (WebGLProgram.js:825-829).
- GpuTimer.poll gpu-timer.ts:43 benchmark seulement. Lab : thumbnails.ts:60, model-preview.ts:24 autres contextes. PMREM 1×/visite en Qualité.
## Allocations par image (stage)
- world.position() tableau neuf par entité dynamique (:560) ; :676 (tableau+4 toFixed), :688 (clé lampe), :705 (fermeture) ; Vector3 neufs :715,:726(2),:728-729,:795,:806,:810 ; toArray :801-802 ; room-lights.ts:255 ; robot-photo.ts:465 ; room-mask.ts:197-198 (2 tableaux), :71 (liste+tri). View.expose relit dataset (:1663). Code mort View.box/materials/tilt/normal (view.ts:98-102,428).
## friendly-turing
- 105 commits d'avance, 46 de retard. + src/geometry (3 821 l : compile, decimate, boolean, bevel, uv…), rendering/mesh-asset/ ; three-asset.ts : géométries INDEXÉES (Uint16/Uint32), groupes par matériau, fusion par matériau (mergedAssetObject), DoubleSide par matériau. transform-gizmo.ts, setRobotGhosts, closeEyes. Chemin de rendu en jeu inchangé. Absents là-bas : core/graphics-profiles.ts, resource-census.ts, kit/decor-lots.ts.
## Rejetés
- Saut lumières sans effet ADR 0049 D15 ; fusion corps mécanismes D26 ; BSP/PVS/LOD/instancing/KTX2/Meshopt/quantification D13, 06 §7 ; lumière cuite et sondes ADR 0056 ; A2–A7, D4–D6, E1, E3, E4, reflets Normal : docs/engine/26, D34–D36 ; masque sans plan D31 ; édition hors View D27 ; atlas (32 axe 3).
## Travail évitable (C constaté / H hypothèse)
1 C view.ts:753-770 boucle toutes entités + scene.getObjectByName par optique chaque image.
2 C jusqu'à 3 parcours de scène par rendu : room-mask.ts:187, rendererLightOrder + tri sans condition (:200), patchScene fixed-lights.ts:176 ; +0,04 à +0,40 ms/image mesuré (22 §6.5).
3 C invalidation d'ombre globale, 6 faces par ponctuelle (L2 non fait).
4 C mipmaps régénérés à chaque repeinte console et diapos 512² (P6 non fait).
5 C buildStatics refait tout (hiddenTriangles compris) à chaque changement de découpe/pack/modèle (view.ts:205,1018,1081) ; 2 caches non partagés (kit/scene.ts:201, :323) ; procédurales repeintes par vue. P1 : 7–29 ms/salle.
6 C allocations par image. 7 C matrixAutoUpdate jamais désactivé. 8 C checkShaderErrors actif (H coût sync 55–90 programmes). 9 C alpha par défaut alors que fond opaque (view.ts:328). 10 C docs à corriger (03 : 2048² ; 06).
