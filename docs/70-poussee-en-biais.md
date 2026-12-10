# 70 — Poussée des caisses en biais : état du moteur et trois prototypes

Date : 2026-12-09. Statut : **choix fait le 2026-12-10 : B (pivot), intégré** (ADR 0151). Questions 27 à 30 sans réponse : recommandations appliquées.

Demande : pousser une caisse doit suivre l'angle du tank, et non plus seulement deux axes, en tenant compte des frottements du sol et de la caisse. Le tout doit rester très économe et adapté au moteur (plafond du jeu ≈ 412 ko).

## 1. Ce que le moteur fait aujourd'hui

- **Poussée au contact** (ADR 0086, `World.pushAhead`) : le robot avance axe par axe (x puis z). Quand un axe est refusé par une caisse seule, la caisse glisse **selon la normale de la face touchée**, et rien d'autre. En biais, le robot longe la caisse et finit par la quitter.
- **Matériaux physiques** (ADR 0132, schéma v60, `content/physics-materials.ts`) : déjà là et déjà utilisés.
  - Chaque surface a `grip` (adhérence au démarrage), `friction` (frottement en glissement), `drag` (résistance), relatifs au béton = 1. Dix préréglages : béton, métal, poli, huilé, bois, caoutchouc, glace, plastique, gravier, personnalisé.
  - Le contact caisse/sol est combiné : le plus glissant l'emporte.
  - Une caisse peut avoir `mass`, `threshold`, `resistance`, `inertia` (elle glisse après le lâcher), `gravity`, `slide` (descend les rampes).
  - `PushBlocks.effort` : démarrer coûte masse × adhérence, avancer masse × frottement, comparé à la capacité du mode (compact 60 kg, grand 40, humanoïde 25). Trop lourd, la caisse ne bouge pas ; lourde, elle va moins vite.
- **Ce qui manque** :
  - l'angle : la caisse ne part jamais en diagonale ;
  - le frottement **entre l'avant du robot et la caisse** (il décide si la caisse suit le tank ou glisse sur son pare-chocs) ;
  - l'adhérence **des chenilles** dans l'effort : sur la glace, le compact pousse 60 kg comme sur le béton ;
  - la rotation d'une caisse poussée par un coin (pas de boîte orientée pour les mécanismes).

## 2. Les trois prototypes

Code : `prototypes/poussee-angle/models.ts` (fonctions pures, vue de dessus, sans allocation voulue). Banc : `npx vitest run --config prototypes/poussee-angle/vitest.config.ts` → `resultats.json`, `trajets.svg`. Les constantes viennent du moteur (vitesse de poussée 0,45 m/s, rayon du robot, gravité, tableau des matériaux).

- **A. Coulomb au contact.** La caisse reste alignée. La part de la poussée le long de la face passe tant que tan(angle) ≤ μ du contact robot/caisse : la caisse suit alors exactement le cap du tank. Au-delà, elle part de biais à atan(μ) de la normale et le robot glisse sur sa face. C'est la loi physique réelle d'un poussoir plat sur une boîte sans rotation : la direction ne dépend ni de la masse ni du frottement du sol (ils ne jouent que sur l'effort, comme aujourd'hui).
- **B. Pivot (rotation).** La caisse a un lacet. Modèle quasi statique de Lynch (surface limite ellipsoïdale) : une poussée décentrée la fait tourner jusqu'à se mettre à plat contre l'avant du tank, puis elle suit le cap. Test robot/caisse par axes séparateurs (SAT) entre deux boîtes orientées.
- **C. Forces.** Les chenilles donnent une force bornée (capacité du mode × adhérence des chenilles sur ce sol, qui baisse avec la vitesse). La caisse a une vitesse, une masse et le frottement de Coulomb du sol : elle accélère, glisse et s'arrête d'elle-même. Pas de rotation.

## 3. Mesures

### Coût d'un pas au contact (Node, machine de développement, minimum de 7 séries ; non qualifiant)

| | Actuel | A. Coulomb | B. Pivot | C. Forces |
|---|---|---|---|---|
| Calcul du modèle | 79 ns | 103 ns | 220 ns | 125 ns |
| Code minifié (gzip), cœur seul | 1,2 ko (0,7) | 1,4 ko (0,8) | 2,7 ko (1,4) | 1,3 ko (0,7) |
| Coût moteur ajouté, estimé | — | 1 `slide` de plus quand la caisse va en diagonale : **4,7 µs** dans la salle de 120 obstacles | 2 `slide` + SAT ; lacet dans l'état, la sauvegarde, le rendu, les plaques | 1 caisse éveillée de plus par pas (`advance`) |
| Taille ajoutée au jeu, estimée | — | **+0,5 ko** | **+4 à 6 ko** | **+1 à 1,5 ko** |

Pour comparaison, un pas de poussée coûte déjà 72 à 110 µs dans cette salle (signaux et optique recalculés, ADR 0086), sur 33 ms. Les quatre modèles sont donc négligeables en temps ; la différence est dans la taille et le travail d'intégration.

### Comportement (caisse bois 20 kg sur béton, compact, poussée de 4 s décalée de 12 cm)

| Cap du tank | Actuel | A. Coulomb | B. Pivot | C. Forces |
|---|---|---|---|---|
| 15° | 0,77 m, part à 15° du cap, le robot décroche | 1,58 m, **suit le cap** | 1,40 m, tourne de 16° puis suit | 1,22 m, suit (0,7°) |
| 30° | 0,47 m, part à 30° du cap | 1,52 m, 6° du cap | 1,18 m, tourne de 112° (se remet à plat de l'autre côté) | 1,28 m, 6° du cap |
| 45° | 0,32 m, part à 45° | 1,23 m, 21° du cap, le robot glisse sur sa face | 1,63 m, poussée par le coin, ne tourne pas (équilibre instable) | 1,11 m, 18° du cap |
| 60° | 0,35 m | 1,47 m, 6° du cap | 1,11 m, tourne de 28° | 0,78 m, le robot finit par décrocher |

- Glace sous la caisse : mêmes directions pour A et B (loi de Coulomb) ; C glisse 26 à 31 cm après le lâcher, contre 6 mm sur béton.
- Caisse longue 0,8 × 0,4 : B la fait tourner nettement (45° à 63°), A et C la poussent sans rotation.
- Dessin des trajets : `trajets.svg` (et l'image jointe au fil).

## 4. Avantages et inconvénients

**A. Coulomb au contact** (recommandé)
- \+ Suit l'angle du tank, physiquement juste pour une caisse qui ne tourne pas ; utilise le frottement des matériaux existants.
- \+ Très petit (+0,5 ko), aucune donnée nouvelle, aucune migration ; s'intègre dans `pushAhead` et `slide`. Les énigmes existantes restent faisables (poussée droite inchangée).
- − Une caisse poussée par un coin ne tourne pas.

**B. Pivot (rotation)**
- \+ Le plus réaliste et le plus « vivant » : la caisse pivote, se cale contre le tank.
- − Lourd pour le moteur : lacet à sauvegarder, à dessiner, à tester contre les murs (boîte englobante ou boîtes orientées), contre les plaques de poids, les tapis, les ascenseurs et les empilements. +4 à 6 ko, alors que le jeu est tout près de son plafond : il faudrait économiser ailleurs.
- − Change le jeu : une caisse tournée ne passe plus dans un couloir à sa largeur, ne se pose plus à plat sur une plaque. Les énigmes existantes deviennent plus dures.

**C. Forces**
- \+ La masse et les frottements se sentent (démarrage lent, vraie glissade sur la glace) ; l'adhérence des chenilles compte.
- − Change la sensation de poussée fixée par l'ADR 0086 (vitesse plafonnée et constante) ; à 30 Hz, il faut soigner l'instabilité du contact.
- − Double l'inertie existante (`inertia`, glissement `GLIDE`) : deux façons de faire glisser une caisse.

**Commun aux trois, indépendant du choix** : faire dépendre la capacité de poussée de l'adhérence des chenilles sur le sol (sur la glace, le tank patine au lieu de pousser). Quelques lignes dans `effort`.

## 5. Questions au concepteur

- **26.** Quel modèle intégrer ? Recommandation : **A**, éventuellement B plus tard pour les seules caisses marquées « pivotantes ».
- **27.** Le frottement entre l'avant du robot et la caisse : on prend le matériau de la caisse (bois 0,45, caoutchouc 0,5 plafonné, métal 0,4, glace 0,03…) contre un pare-chocs fixe du robot ? Recommandation : oui, sans nouveau réglage.
- **28.** La capacité de poussée dépend-elle de l'adhérence des chenilles (le tank patine sur la glace) ? Recommandation : oui.
- **29.** Montrer le glissement du robot sur la face de la caisse (petit indice dans la vue, poussière ou bruit) ? Recommandation : non pour ce lot, le mouvement suffit.
- **30.** La poussée par appui sur E reste-t-elle sur l'axe dominant (pas fin de 2 à 10 cm) ? Recommandation : oui, elle sert au placement précis.
