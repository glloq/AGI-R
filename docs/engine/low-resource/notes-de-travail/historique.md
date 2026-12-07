# Rapport agent TECHNIQUES HISTORIQUES — points clés + sources (conserver)
Portée : lu en entier = MDN (repo mdn/content), sources id Software, Black Book Abrash, GBATEK, blog V8, browser-compat-data, registre Khronos, README meshoptimizer, RENDER.C Descent, three r187 local. Autres URL : extraits de recherche seulement. NV = non vérifié.
## Corrections à docs/engine/03
1. Firefox n'expose ni KHR_parallel_shader_compile ni WEBGL_multi_draw (BCD). r187 : WebGLProgram.isReady() renvoie true tout de suite sans l'extension → compileAsync = setTimeout 10 ms ; BatchedMesh retombe sur 1 appel + uniforme par instance → aucun appel économisé sur Firefox. (vérifié localement : WebGLProgram.js:951-960, WebGLBufferRenderer.js:33)
2. MeshLambertMaterial r187 éclaire PAR FRAGMENT (lights_lambert_fragment ; vérifié meshlambert.glsl.js:106). Manuel three « per vertex » périmé. Explique E4 +1 %. #include par matériau : matcap 59, basic 61, lambert 83, phong 83, standard 87.
3. EXT_disjoint_timer_query_webgl2 : Chrome 70+ desktop, Edge 80+ ; absent Firefox (bug 1328882), Safari. Long Animation Frames : Chrome 123+. measureUserAgentSpecificMemory : Chrome 89+, isolation cross-origin. Firefox : seul delta rAF.
4. Textures 1 canal : MDN « Luminance8 may actually be RGBA8 », RGB8 « surprisingly slow » ; R8 non traité → mesurer.
5. Profondeur 16 bits : aucun gain (arrondi 4 octets/pixel, MDN).
6. meshopt_generateShadowIndexBuffer : index sur positions seules (boîte 24→8 sommets en passe de profondeur) ; meshoptimizer déjà dans node_modules.
7. Tables sinus : V8 a retiré sa table en 2014 (fdlibm, puis TurboFan). NV : Math.sin pas garanti identique au bit près entre V8 et SpiderMonkey → rejeu inter-navigateurs.
8. V8 scavenger parallèle ; SpiderMonkey nursery + tas incrémental.
## Doom
BLOCKMAP : MAPBLOCKUNITS 128, case→liste de lignes ; objet rangé dans la case de son centre (MAXRADIUS 32, bogues connus) → ranger dans TOUTES les cases couvertes, parcours par id croissant. REJECT : reject[pnum>>3] & (1<<(pnum&7)), pnum=s1*numsectors+s2 (p_sight.c). finesine FINEANGLES 8192, FRACBITS 16. COLORMAP 34 tables de 256. visplanes MAXVISPLANES 128.
## Quake
PVS RLE (model.c ; Abrash ch.64 : jusqu'à 10× surdessin sans PVS). Lightmaps : 1 échantillon / 16 texels, ≤17×17 par face ; pages 128×128 Q3. LIGHTSTYLES : styles[MAXLIGHTMAPS=4], 255=fin ; blocklights[i] += lightmap[i]*scale ; scale = (motif[(t*10)%len]-'a')*22, 'm'≈256 normal ; 64 styles max (bspfile.h, r_surf.c, r_light.c). Surface cache (Abrash ch.68). Light grid Q3 : pas 64×64×128, 8 octets/point (ambiante RGB, dirigée RGB, direction lat/long), interpolation 8 voisins, points dans murs exclus + renormalisation (tr_light.c). Areaportals Q2 : CM_SetAreaPortalState → FloodAreaConnections (floodnum), CM_AreasConnected (cmodel.c). Partition entités Quake : AREA_DEPTH 4, AREA_NODES 32 (world.c).
## Portails
Luebke & Georges 1995 (rectangle écran du portail ∩ parent, récursion ; miroir = portail à caméra réfléchie). Descent RENDER.C build_segment_list (largeur d'abord, window écran par segment). Thief (S. Barrett). Avec une pièce visible : gain nul ; test = 4 comparaisons par ouverture ; rectangle écran utilisable en scissor.
## PS1 / DS
PS1 : ordering tables, pas de z-buffer, affine. Crash (A. Gavin part 3) : polygones non texturés sur personnages, pupilles en polygones ; ≤800 polygones visibles (1300 Crash 2/3), « perfect occlusion and sort, with no runtime cost ». Spyro : deux versions du niveau (lointain en aplats). DS : 2048 polygones, 6144 sommets/image (GBATEK) ; textures palettisées ; toon table 32 couleurs.
## Mobiles / iGPU
PowerVR « Do not use discard » ; ordre opaque → alpha-test → fondu. Arm : avant→arrière. MDN : travail au vertex shader, éclairage par sommet « good enough », tampon réduit ; mediump sans effet desktop ; invalidateFramebuffer pour tuiles. three trie par renderOrder puis distance → dessiner la coque de salle (murs, sol) EN DERNIER ; meshopt_optimizeOverdraw à la compilation.
## Modernes
AO par sommet 0fps : (side1&&side2)?0:3-(side1+side2+corner), retourner la diagonale du quad. Half-Lambert (0,5·N·L+0,5)² (Valve). Ambient cube 6 couleurs (Mitchell 2006). SH irradiance 9 coefs (Ramamoorthi & Hanrahan 2001). Schlick F0+(1-F0)(1-cosθ)^5. Blinn-Phong (N·H)^n. Ombre planaire Blinn 1988 (pochoir contre double noircissement).
## Arithmétique
Fast inverse sqrt : instruction matérielle 0,85 ns vs 3,54 ns Core 2. DDA Amanatides & Woo 1987 (tMax, tDelta). V8 elements kinds : 21 sortes, transitions à sens unique ; -0/NaN/Infinity → doubles ; trou → holey ; pas lire au-delà de length. SoA : bancs non concluants.
## MDN WebGL best practices
getError = flush + round-trip, ≥1 ms ; proscrire get*, checkFramebufferStatus, getBufferSubData, readPixels synchrone (→ PIXEL_PACK_BUFFER + fenceSync + clientWaitSync). Shaders : compiler tout, lier tout, puis vérifier LINK_STATUS seulement ; COMPLETION_STATUS_KHR. Tampon de dessin réduit à taille CSS constante. alpha:false peut coûter cher sur certaines plateformes. texStorage + texSubImage ; mips +33 %. VAO ; attribut 0 toujours activé. Supprimer les objets sans attendre le GC. webglcontextlost. three r187 powerPreference 'default'.
## Top 10 transposables
1 lightstyles (4 contributions cuites par sommet + vecteur de poids) ; 2 areaportals (remplissage du graphe de pièces à chaque porte) ; 3 BLOCKMAP + DDA ; 4 light grid Q3 pour mobiles ; 5 Half-Lambert + ambient cube ; 6 ordre de dessin/surdessin (coque en dernier, pas de discard) ; 7 géométrie de profondeur dédiée aux ombres ; 8 AO par sommet ; 9 REJECT bitset conservatif ; 10 budgets durs + indices en géométrie.
## À ne pas transposer
BSP/PVS/visplanes/edge list/s-buffer ; tables sinus/virgule fixe/rsqrt ; ordering tables/vertex snapping/affine ; palettes/COLORMAP/toon/surface cache ; hachage spatial/arbre AABB dyn/BVH runtime/radix ; BatchedMesh (Firefox) ; mediump ; visibilité par position caméra/double niveau/imposteurs ; lectures GPU synchrones.
## Sources
S1 MDN WebGL best practices https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
S2 Doom https://github.com/id-Software/DOOM | S3 Quake https://github.com/id-Software/Quake | S4 Quake II https://github.com/id-Software/Quake-2 | S5 Quake III https://github.com/id-Software/Quake-III-Arena
S6 Abrash Black Book ch.64,68,70 https://github.com/jagregory/abrash-black-book
S7 https://doomwiki.org/wiki/Reject ; https://zdoom.org/wiki/BLOCKMAP ; https://doomwiki.org/wiki/Colormap ; https://doomwiki.org/wiki/Visplane_overflow
S8 Sanglard https://github.com/fabiensanglard/gebbdoom ; https://fabiensanglard.net/quake2/quake2_software_renderer.php ; https://fabiensanglard.net/duke3d/build_engine_internals.php
S9 Teller 1992 https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/6250.html
S10 Luebke & Georges 1995 https://articles.tomasparks.name/publications/Luebke1995.pdf
S11 Descent https://github.com/videogamepreservation/descent | S12 Thief https://nothings.org/gamedev/thief_rendering.html
S13 Gavin https://all-things-andy-gavin.com/2011/02/04/making-crash-bandicoot-part-3/
S14 https://psx.arthus.net/sdk/Psy-Q/DOCS/TECHNOTE/ordtbl.pdf ; https://pikuma.com/blog/how-to-make-ps1-graphics
S15 https://www.hardcoregaming101.net/spyro-the-dragon/ | S16 GBATEK https://github.com/mgba-emu/gbatek
S17 PowerVR https://docs.imgtec.com/starter-guides/powervr-architecture/html/topics/rules/do-not-use-discard.html ; Arm https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mali-performance-5-an-application-s-performance-responsibilities ; Intel https://www.intel.com/content/dam/develop/external/us/en/documents/4th-gen-core-graphics-dev-guide.pdf
S18 Nettle S-Buffer FAQ https://www.gamedev.net/tutorials/programming/graphics/s-buffer-faq-r668/
S19 meshoptimizer https://github.com/zeux/meshoptimizer
S20 Mitchell et al. 2006 https://advances.realtimerendering.com/s2006/Mitchell-ShadingInValvesSourceEngine.pdf ; https://developer.valvesoftware.com/wiki/Half_Lambert ; https://developer.valvesoftware.com/wiki/Ambient_cube
S21 Ramamoorthi & Hanrahan 2001 https://cseweb.ucsd.edu/~ravir/papers/envmap/index.html
S22 Schlick 1994 https://diglib.eg.org/handle/10.2312/6905 ; Blinn 1977 https://microsoft.com/en-us/research/wp-content/uploads/1977/01/p192-blinn.pdf ; Blinn 1988 via https://www.mathematik.uni-marburg.de/~thormae/lectures/graphics1/graphics_11_1_eng_web.html
S23 0fps AO https://0fps.net/2013/07/03/ambient-occlusion-for-minecraft-like-worlds/
S24 Amanatides & Woo 1987 https://www.eecs.yorku.ca/~amana/research/grid.pdf
S25 Teschner 2003 https://cgweb.informatik.uni-freiburg.de/publications/2003_VMV_collisionDetectionHashing.pdf
S26 Catto GDC 2019 https://box2d.org/files/ErinCatto_DynamicBVH_GDC2019.pdf ; Wald 2007 https://www.sci.utah.edu/~wald/Publications/2007/ParallelBVHBuild/fastbuild.pdf ; I-COLLIDE https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/cohen95.pdf
S27 V8 https://v8.dev/blog/elements-kinds ; https://v8.dev/blog/trash-talk
S28 SpiderMonkey https://firefox-source-docs.mozilla.org/js/gc.html ; https://hacks.mozilla.org/2014/09/generational-garbage-collection-in-firefox/
S29 https://github.com/mdn/browser-compat-data ; https://bugzilla.mozilla.org/show_bug.cgi?id=1328882 ; https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/
S30 three https://threejs.org/manual/en/materials
S32 Sweeney Unreal Zones https://www.zx.net.nz/mirror/unreal.epicgames.com/zones.htm
S33 ericw-tools light https://ericw-tools.readthedocs.io/en/latest/_sources/light.rst.txt
