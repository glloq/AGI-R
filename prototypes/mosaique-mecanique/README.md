# Mosaïque mécanique — prototype autonome

Ouvrir AGI-R-Puzzle-Rotatif.html localement, sans serveur ni réseau. Sélectionner une plaque, la déposer sur la surface, la tourner avec R, clic droit ou les boutons. Les plaques posées restent récupérables. Le mode dessus facilite le placement. Annuler et Recommencer servent à explorer sans sanction. Nouveau puzzle change la graine.

## Choix de conception
- Quatre formats : rectangle 4×3, carré 4×4, panneau 5×5 à encoches, cadre 6×6 à trou central.
- Les plaques sont des ensembles de cellules connexes. Les fusions aléatoires de cellules adjacentes construisent une partition complète ; les rotations et le mélange masquent la solution de génération.
- La victoire dépend uniquement de la couverture exacte de la cible, pas de l'identité des pièces à chaque emplacement. Aucune superposition ; aucune correspondance de couleur imposée. Retours arrière libres.
- Rendu 2,5D Canvas : projection de prismes à épaisseur, sans dépendance, sans ombres GPU, sans physique. Dessin redemandé lors d’une modification (au plus 20 Hz).
- Une graine reproduit le même puzzle. La V1 ne cherche pas à garantir une solution unique, ni à mesurer objectivement la difficulté.

## Adaptation au runtime AGI-R après validation du jeu
- Extraire le noyau logique TypeScript strict dans src/apps/mini-games/mosaic.ts, le dessin utilisant stageCanvas/sharpen/canvasPoint ou l'adaptateur Arcade existant selon l'entrée.
- Ajouter l'identifiant stable mosaic au catalogue G2 (éventuellement G3), métadonnées, règles, contrôles et icône ; conserver l'ancien catalogue historique de 18 jeux. Le choix de difficulté utilise la taille existante. Réutiliser la fenêtre commune, la validation du schéma, la gestion de victoire et les mécanismes d'écran existants ; le succès appelle context.win() une seule fois.
- Créer une scène reproductible et une entrée dans la fiche Lab, compléter les tests de catalogue, de génération et de victoire. Vérifier la réutilisation de la famille chargée à la demande : aucun coût pour un niveau n'utilisant pas ce jeu.
- Une version physique dans la salle (Three.js) pourra réutiliser exactement la même grille, un seul mesh extrudé par plaque et une sélection par raycast vers le plan local du plateau. Pas de nouveau moteur physique. Le prototype ne modifie aucun registre ni runtime.

## État de validation
- Node 24 : test autonome de 1 024 combinaisons (4 formats × 256 graines) ; couverture complète, déterminisme, connexité, rotations, rejet des positions hors plateau et remise en place.
- Les deux scripts JS de la page ont passé la vérification syntaxique Node.
- Le navigateur local n'a pas démarré (binaire Chromium absent) : interaction et rendu visuel à valider par l'auteur.
- Pas de mesure matérielle / budget du jeu principal : prototype indépendant, non chargé par le runtime. Aucun merge dans main.


## Évolution retenue : INTERLOCK V3

Le jeu de placement libre a servi de première exploration. L’auteur a validé le prototype INTERLOCK à axes fixes : les interférences physiques aux orientations finales imposent un véritable ordre des rotations. Ouvrir [AGI-R-INTERLOCK-V3.html](AGI-R-INTERLOCK-V3.html) en local pour retrouver le prototype validé.

La logique de production est dans `src/apps/mini-games/interlock-core.ts`, indépendante du rendu. Le jeu G2 `interlock` utilise la fenêtre commune via `interlock.ts`, avec six difficultés et des départs certifiés. Les 3 composantes légales représentent 9 037 états, 216 888 tentatives de rotation analysées ; 64 600 rotations autorisées, toutes réversibles. Tous les départs restent dans la composante de la solution unique. Le plateau Maître part de 13408572 pour la graine 0 : 44 coups minimum, et au moins 7 cellules déjà couvertes doivent être libérées temporairement.

Pour tester dans le Lab : Interactions › Mini-jeux, borne G2, sélectionner INTERLOCK, choisir Maître (taille 7), graine 0, « Essayer dans sa fenêtre ». Le panneau s’ouvre aussi en jeu avec E devant la borne. Règles et contrôles sont dans la fiche commune : clic, clic droit, flèches/Espace, R, U, T et H. Aucun réglage de schéma nouveau et aucun moteur de collision 3D supplémentaire.

Voir le compte rendu du lot dans `docs/status/2026-12-29-interlock.md` pour les vérifications et limites.
