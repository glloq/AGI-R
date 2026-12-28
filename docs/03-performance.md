# Contrat performance — anciens PC

## Obligatoire
- Profil normal : 20 FPS cible (50 ms/image). Profil fluidité facultatif : 30 FPS max (33,333 ms/image). Aucun 60 FPS même sur GPU puissant. Le plafond concerne le rendu 3D visible (incluant les previews), pas la lecture d'entrées ni la simulation.
- Une boucle requestAnimationFrame ordonnance le rendu selon horloge monotone, sans soumettre plusieurs frames pour rattraper un retard. Conserver l'échéance fractionnaire pour 30 FPS à 60 Hz et autres taux d'écran ; ne pas réinitialiser la cadence à chaque callback ni confondre période avec durée GPU. Compter les rendus réels, pas les callbacks. Tests sur horloge simulée 60/75/120/144 Hz et retard d'onglet ; tolérance de mesure aux frontières de fenêtre, pas de dépassement soutenu. Rendu initial exceptionnel, transitions et changement de profil ne doivent pas créer de boucle concurrente.
- Pause onglet caché, mode idle à la demande lorsque pertinent sans casser animations/temporisations utiles. Limiter fréquences coûteuses (ombres, reflets, écrans), travail décoratif désactivable.
- Référence initiale proposée : Full HD 1920×1080, DPR = 1 maximum, résolution native jusqu'au plafond 1080p. Profil économique 50–75 % interne, interface native ; résolution dynamique optionnelle, jamais imposée au test normal.
- WebGL 2 obligatoire pour prototype : détecter capacités, limites textures, erreurs contexte et rendu logiciel ; écran explicite d'incompatibilité. Pas de promesse WebGL1.
- Les indices fonctionnels restent lisibles et résolubles dans tous les profils. Ne pas réduire les textures critiques, désactiver les ombres requises ni remplacer une géométrie utile au zoom. Proposer fallback ciblé (projection locale/masque haute précision, LOD verrouillé) et qualifier par test.

## Budgets initiaux (non mesurés)

Depuis l'[ADR 0149](adr/0149-normal-meme-image-que-qualite.md) (2026-12-09), **Normal dessine la même image que Qualité**, à 20 images par seconde au lieu de 30 : mêmes lumières, ombres, cartes et reflets. Les lampes de pièce sans ombre sont calculées aux sommets dans tous les profils ([docs/170](170-lumieres-par-piece.md)).

| Ressource salle visible | Eco | Normal | Qualité |
|---|---:|---:|---:|
| FPS cible | 20 | 20 | 30 max |
| Triangles principaux | 30k | 75k | 200k |
| Draw calls principaux | 50 | 100 | 200 |
| Lumières dynamiques | 2 | 6 ([ADR 0149](adr/0149-normal-meme-image-que-qualite.md)) | 6 |
| Lumières avec ombres | 1, demandée par l'auteur (spot d'indice, lampe à `shadows`) ; ni soleil ni lampe du robot ([ADR 0037](adr/0037-chargement-selon-les-besoins-du-niveau.md)), sauf la lampe du robot dans une salle sombre ou dans un niveau dont le plan a une pièce sombre : +1 ([ADR 0045](adr/0045-budget-lumiere-complet-et-lumieres-fixes.md), [ADR 0137](adr/0137-lumiere-sans-soleil-lampes-traces.md)) | 3 | 3 |
| Lampes de salle éclairées au sommet, hors budget dynamique : sans ombre ni reflet, aucune lumière du moteur de rendu ([ADR 0056](adr/0056-lampes-fixes-au-sommet.md)) | sans limite de nombre ([docs/209](209-lampes-sans-limite.md)) ; compter les lampes par pièce | sans limite | sans limite |
| Spots du projecteur photo (créneaux réservés, avec ombre, comptés dans le total, [ADR 0045](adr/0045-budget-lumiere-complet-et-lumieres-fixes.md)) | 3 | 3 | 3 |
| **Total lumières dynamiques, pire cas** | 5 | 9 | 9 |
| **Total cartes d'ombre, pire cas** | 5 (salle sombre) | 6 | 6 |
| Shadow map (plafond ; en service : 512², 1024², 1024², [ADR 0135](adr/0135-style-bd-nettete-ombres-aplats.md), [ADR 0149](adr/0149-normal-meme-image-que-qualite.md)) | 512² | 1024² | 2048² |
| Textures courantes | 512² | 1024² | 2048² |
| Corps dynamiques | 5 | 15 | 30 |
| Particules | 50 | 200 | 1000 |

Cible normal : 150 appels totaux max indicatifs (inclure passes supplémentaires), textures résidentes estimées <128 MiB, total CPU/GPU estimé à surveiller ; téléchargement initial Player <10 Mo compressés ; cible RAM machine 4–8 Go. Mesurer et ajuster budgets via ADR, jamais le contrat FPS sans accord utilisateur. Le nombre de passes est plus important que le seul nombre de triangles.

Filtrage des ombres ([ADR 0046](adr/0046-ombres-une-lecture-et-reglages-moteur.md)) : une lecture de la carte par pixel dans tous les profils depuis le style BD ([ADR 0135](adr/0135-style-bd-nettete-ombres-aplats.md), à l'essai) ; un niveau peut imposer le bord doux (cinq lectures). Résolution adaptative ([ADR 0048](adr/0048-resolution-adaptative.md), [ADR 0135](adr/0135-style-bd-nettete-ombres-aplats.md)) : activée par défaut avec l'accord de l'auteur, le joueur la coupe dans « Réglages », un niveau peut l'interdire ; jamais sous la moitié des pixels de l'écran par axe ; jamais dans le test normal ni dans le Benchmark. Mesures et état de qualification : [docs/engine/11](engine/11-benchmarks.md).

Budgets de conception du Lab ([docs/51](51-resource-monitor.md), [ADR 0095](adr/0095-resource-monitor-budgets-de-conception.md)) : cinq profils cibles par niveau (Ultra Low → Éco, Low Spec et Balanced → Normal, Standard et Libre → Qualité), seuils initiaux non mesurés. Ils ne remplacent pas ce tableau : une valeur au-delà d'un chiffre ci-dessus reste signalée dans tous les profils, même quand le budget de conception est plus large.

## Rendu
Baked lightmaps/AO pour décors, matériaux simples non éclairés si approprié, instancing et fusion par matériau des éléments statiques sans indice critique ni interaction séparée. Frustum culling, LOD taille écran tenant compte du FOV jumelles. Limiter transparence, overdraw, matériaux, taille render targets. KTX2/Meshopt en option après mesure ; pas de compression destructrice des indices. DPR plafonné, aucun post-traitement obligatoire, pas de GI temps réel, point lights avec ombres à éviter (six faces). Lumière d’ambiance orientée : une sonde de lumière (harmoniques sphériques, trois soleils sans ombre, ADR 0018) plutôt que plusieurs lumières directionnelles. Shadow map sur invalidation des casters/lumières ; shadow camera locale, proxies validés. Reflets planaires à la demande, profondeur de récursion 0. Écrans CanvasTexture actualisés seulement lors d'un changement. Précharger shaders et assets avant contrôle joueur si possible.

## Mesure
B01 géométrie/materials/instances ; B02 lights/shadows ; B03 robot/collisions ; B04 optique/reflets/shaders ; B05 transitions et leak ; B06 salle mixte et boucle complète. Seed, caméra et trajectoire déterministes, versions, profil, résolution, navigateur, GPU/pilote, OS, CPU/RAM, date/commit. 10 s échauffement puis 120 s mesure, 3 runs. Distinguer intervalle entre présentations, CPU frame work, GPU timing si extension disponible (sinon N/A), mémoire estimée et compteurs renderer.info incluant toutes passes. Export JSON et CSV, pas de données personnelles envoyées automatiquement.

Gate matériel normal proposé : sur Intel HD 520/8 Go (HD 4400/4600/4 Go profil économique), 1080p natif pour normal, moyenne >=19 FPS et <=20 FPS + tolérance 0,5, p95 intervalle <=~55 ms (tenir compte vsync/quantification), p95 travail CPU et GPU séparément <45 ms si mesurable, pas de pauses >250 ms hors transition explicite ; maximum 30 FPS soutenu. Tester 50 allers-retours et vérifier absence de croissance monotone ressources après échauffement, état restauré. HD 4000 exploratoire, UHD 620 complémentaire. Un CI headless avec rendu logiciel peut tester la fonctionnalité mais ne qualifie pas ces FPS. Tout résultat matériel non mesuré = NON QUALIFIÉ.
