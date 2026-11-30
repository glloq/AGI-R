# Suivi d’avancement — moteur, Sandbox et étapes suivantes

Mis à jour le 2026-11-30 (fusion de la branche `claude/zen-heisenberg-xhasfb` dans `main`). Ce document résume où en sont le moteur et la Sandbox et ce qu’il reste à faire, dans l’ordre recommandé. Le détail des preuves, des mesures et des limites est dans [STATUS](STATUS.md). Les critères d’acceptation des lots sont dans la [roadmap](08-roadmap.md) et dans la [spécification Sandbox](15-sandbox-objectives.md).

**Légende.** ✅ fait et testé (unitaire et e2e) · 🟡 partiel · ⬜ à faire · 🔬 qualification matérielle à faire (rien n’est qualifié sur anciens PC tant qu’aucune mesure n’existe).

## 1. Moteur (lots P0–P9)

| Lot | État | Ce qui existe | Ce qui manque |
|---|---|---|---|
| P0 Socle | ✅ | TypeScript strict, Vite, horloge fixe 30 Hz, rendu 20/30 FPS, bus, schémas validés et migrés (v1 → v2 → v3) | — |
| P1 Rendu | 🟡 🔬 | WebGL 2, kit low poly à matériau unique, fusion statique, R‑01 fusionné par pièce, rendu à la demande au repos, ombres sur invalidation, budgets de lumières par profil, fuite de renderers corrigée | Mesures GPU (B01/B02), gestionnaire d’assets général, textures configurables |
| P2 Robot et collisions | ✅ 🔬 | Chenilles, tête orientable et abaissable, lampe, photo, zoom, pince ; rampes, marches de 7 cm, chute, passages bas ; caméra orbitale bornée à la pièce | Physique des objets (chute, empilement), collisions orientées (OBB) |
| P3 Blender | 🟡 | Export et import GLB de salle avec `agirId`, `agirAsset` et `agirIndicator` ; pack de kit éditable dans Blender ; allers-retours réels testés avec Blender 5.3 | Proxys de collision, ancres et pivots, animations, mapping manuel |
| P4 Mécanismes | ✅ | 39 types de mécanismes avec ports typés, table de traits exhaustive, ascenseurs (bouton, cycle, auto), lampes commandables, capteurs de lumière | Règles d’actions générales |
| P5 Optique | 🟡 🔬 | Rayons, miroirs, filtres, photo projetée, moiré et chiffre masqué, ombres-indices par spot garanties dans tous les profils | Projection multi-faces, combinaison d’images, B04 |
| P6 Salles et sauvegarde | ✅ | Campagne de 6 salles, sauvegarde v2 avec instantanés complets, essais de batterie, reprise | Transfert d’inventaire entre salles, carnet |
| P7 Studio et Lab | 🟡 | Studio 2D avec plan, inspecteur, prefabs, kit et pack ; Sandbox de 28 scènes chargées à la demande, rejeu vérifiable | Édition dans la vue 3D, rotation, matériaux et textures (voir § 3) |
| P8 Benchmarks et Pages | 🟡 🔬 | CI, Pages, B07, endurance de 50 transitions sans croissance | Série B01–B06 sur matériel réel |
| P9 Contenu | 🟡 | Campagne « Complexe R‑01 » terminée au clavier en e2e | Playtests humains, difficulté, nouvelles salles utilisant rampes, lumières et batterie |

## 2. Sandbox (lots SB)

| Lot | État | Livré | Reste |
|---|---|---|---|
| SB‑01 Socle Lab/session | ✅ | Catalogue léger chargé à la demande, pause, pas d’un tick, actions typées au tick, instantané et restauration, jeton contre les chargements obsolètes | Extraire caméra et HUD de `session.ts` |
| SB‑02 Éditeur commun | 🟡 | Plan 2D, inspecteur, annuler/rétablir, prefabs, éléments du kit, rampes, ascenseurs, lampes | Édition 3D dans la Sandbox, rotation versionnée, arbre de scène |
| SB‑03 Matériaux et textures | ⬜ | Kit à couleurs par sommet, finition « panneaux industriels » | Tout le § 3 |
| SB‑04 Photo et projecteur | 🟡 | Photo, projection sur une face, moiré, chiffre masqué | Projection multi-faces avec carte de profondeur |
| SB‑05 Préhension | 🟡 | Pince, miroir mobile, pose contrôlée | Ancres de prise, objets plus variés |
| SB‑06 Lumière et ombres | ✅ | Ambiance, soleil optionnel, 6 styles de lampe, spots, budgets, ombre-indice garantie, capteurs | Débogage des cônes et des cartes d’ombre, éclairage précalculé |
| SB‑07 Physique étendue | 🟡 | Terrain cinématique, gravité du robot, ascenseurs | Chute et empilement des objets, OBB |
| SB‑08 Diagnostics et rejeu | 🟡 | Rejeu versionné, export JSON, vérification dans la page | Couches de débogage (colliders, rayons, cônes) |
| SB‑09 Persistance et échanges | 🟡 | Schéma v3, migrations, brouillon Studio, pack de kit actif | Manifeste d’assets (textures), import/export groupé |
| SB‑10 Benchmark et gate | 🟡 🔬 | B07, endurance, budgets de lumières | Collecteur long, mesures B01–B06 sur matériel |

## 3. Étapes suivantes : Sandbox entièrement éditable et personnalisable

Objectif : construire, habiller et tester une pièce entière dans la Sandbox, sans passer par le JSON, avec des textures pour les murs, le sol et le plafond. Ces textures servent de style ou portent des indices (symboles, codes, marquages au sol). Chaque étape est une tranche jouable et testée, dans l’ordre.

### E1 — Mode Édition dans la Sandbox (SB‑02)
- Bascule Jouer/Éditer. En édition : simulation arrêtée et caméra libre (orbite déjà bornée à la pièce, plus le déplacement du point visé).
- Sélection en 3D par rayon sur les AABB du monde (réutiliser `intersectBox`), contour de sélection, inspecteur partagé avec le Studio.
- Déplacement à la souris par axe, avec la grille du Studio. Un glisser donne une seule commande d’annulation. Le monde n’est reconstruit qu’au relâchement.
- Retour en jeu sur un instantané du document. « Réinitialiser » rejoue l’état initial.
- **Acceptation** : placer trois objets, relier une porte, annuler et rétablir, jouer puis revenir à l’édition sans perte. E2e et test de non-régression des 28 scènes.

### E2 — Rotation versionnée (schéma v4)
- `yaw` par quarts de tour : la collision AABB reste exacte en permutant largeur et profondeur. Migration v3 → v4 sans perte.
- Rotation libre plus tard, seulement avec des OBB testées (pas de rotation visuelle présentée comme collision).
- **Acceptation** : rampes, portes et luminaires tournés ; collisions, rayons et photos cohérents.

### E3 — Matériaux de surface procéduraux (SB‑03, sans téléchargement)
- Bibliothèque `surface-materials` à identifiants stables : béton, métal brossé, tôle à pastilles, carrelage, bois, peinture écaillée, grille, panneaux industriels (l’existant devient un matériau parmi d’autres).
- Chaque matériau est généré en `CanvasTexture` au plus 512² (économique) ou 1 024², mis en cache par signature et partagé.
- Schéma : `surface` par entité, `{ material, tint, scale, offset, rotation, roughness, metalness }`, avec option par face (`top`, `bottom`, `north`, `south`, `east`, `west`) pour peindre sol, murs et plafond séparément.
- UV en mètres (projection triplanaire simple sur boîte) : un carreau garde sa taille physique quelle que soit la taille du mur.
- **Fusion** : les lots statiques sont groupés par matériau. Budget de matériaux distincts par salle, affiché dans le Studio.
- **Acceptation** : sol carrelé, murs béton et plafond grille, sans hausse de plus de 2 appels de rendu par matériau ; scène de référence L06 ; captures comparées avec tolérance.

### E4 — Textures importées et pack de textures
- Import PNG, JPEG ou WebP dans le Studio et la Sandbox. Validation du type réel, de la taille (2 048 px au plus) et du poids.
- Stockage dans IndexedDB sous un identifiant de contenu (`tex:<empreinte>`). Les object URLs sont révoquées.
- Pack de textures exportable et importable, comme le pack de kit. Le manifeste versionné référence les textures par identifiant, sans URL arbitraire.
- Espace colorimétrique sRGB pour la couleur, linéaire pour les données. Mipmaps activées, sauf pour les textures marquées « indice ».
- **Acceptation** : import puis rechargement de la page ; texture manquante remplacée par une texture de secours visible, et message explicite.

### E5 — Décalques et indices peints (murs, sol, plafond)
- Nouvelle entité `decal`, posée sur une face de solide : image importée, symbole du kit (flèches, chiffres, glyphes) ou texte court rendu en canvas. Elle n’a ni collision ni effet sur la logique.
- Option `clue: true` : jamais réduite ni compressée, ni retirée en économique, ni fusionnée, avec une résolution minimale garantie. Un test de lisibilité en économique (capture et contraste) est obligatoire.
- Décalque révélé par la lumière (visible seulement sous une lampe donnée, ou en ultraviolet via la lampe du robot), calculé par la même géométrie que les capteurs de lumière pour rester rejouable.
- **Acceptation** : un code peint au plafond, visible en levant la caméra, ouvre un terminal ; un marquage au sol n’apparaît que sous la lampe du robot.

### E6 — Styles de salle (thèmes)
- Préréglages qui combinent les matériaux du sol, des murs et du plafond, l’éclairage, la teinte du kit et le décor : atelier, laboratoire propre, chaufferie, archives.
- Appliquer un style passe par une seule commande annulable. La couleur des luminaires et l’ambiance sont réglées ensemble.
- **Acceptation** : changer de style sans modifier la logique ni la solution (test de rejeu identique avant et après).

### E7 — Échanges, Blender et qualification
- L’export GLB inclut les UV et les textures des surfaces ; le pack de textures est séparé. Aller-retour Blender testé avec une texture modifiée.
- Mesure de la mémoire des textures (octets estimés), budget de moins de 128 Mio en normal. Endurance de 50 transitions avec textures.
- Qualification matérielle B01–B06 sur anciens PC : tant qu’elle n’est pas faite, tout reste **NON QUALIFIÉ**.

## 4. Dettes techniques suivies

- `session.ts` mélange entrées, caméra, HUD et cycle de vie : à découper avant E1.
- Les blocs poussés et les objets restent sur leur plan horizontal : ni chute, ni ascenseur, ni empilement.
- Les rampes ne bloquent pas les rayons ; la pente est limitée à 0,3 par le schéma.
- Aucun temps GPU ni aucune mémoire vidéo mesurés ; la CI teste les fonctions, pas les performances matérielles.
- Pas de playtest humain de la campagne ni des nouvelles scènes.
