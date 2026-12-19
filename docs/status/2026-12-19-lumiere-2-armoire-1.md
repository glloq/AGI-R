# LUMIERE-2 et ARMOIRE-1 — notes reportées du plan global (notes 31 et 71)

Fil « Finir les notes reportées du plan global » (2026-12-19). Bilan de toutes les notes encore
ouvertes et décisions : docs/111.

## LUMIERE-2 (note 31) — un sprite par veilleuse

- Chaque veilleuse d'un balisage est un quad face caméra (`src/rendering/glow-dots.ts`) au lieu
  d'un petit cylindre : **2 triangles et 4 sommets au lieu de 16 et 18** (mesuré par
  `glowMesh` avant le lot : 32 triangles pour 2 veilleuses, 48 pour 3).
- Toutes les veilleuses simples d'un niveau dans un dessin ; opaques, sans tri ni mélange ; +1
  programme seulement si le niveau en a. Veilleuses commandées par un signal : un maillage chacune,
  caché tant que l'objet est éteint (comme avant). Bandeaux LED inchangés.
- Diagnostic : `data-glow` (triangles des balisages) et `data-glow-dots` (nombre de veilleuses).
- Mesure sur 3 balisages (24 veilleuses + 1 bandeau) : `data-glow` = 54 (avant : 384 + 6 = 390).
- Poids : module dans le morceau `floor-lines` chargé à la demande, 0 octet au premier chargement.

## ARMOIRE-1 (note 71) — armoire électrique à commutateurs

- Outils › Interactions › Actionneurs › « Armoire électrique à commutateurs » (groupe
  `electric-cabinet`) : porte basculante (charnière en haut), poignée basse, 3 commutateurs Q1-Q3
  à 3 positions (0, I, II), voyant vert, schéma au mur (II, I, II). Réglée, elle allume son voyant ;
  son bloc « Armoire réglée » se relie dans Orchestrer à une porte.
- Aucun champ de schéma ajouté (types existants : selector, compare, and, switch, door + swing).

## Complexe

Pas de partie ajoutée : l'accueil de Complexe est à 100 % du budget « PC modeste » (tout mesh en
plus fait 101 % et bloque l'export) et les deux lots n'ajoutent pas de mécanisme au moteur
(LUMIERE-2 allège un tracé existant, ARMOIRE-1 assemble des mécanismes existants). Pour tester :
Lab, n'importe quelle salle, Outils › Lampes › Veilleuses (tracer quelques points) et Outils ›
Interactions › Actionneurs › Armoire électrique.

## Tests

- En entier : typecheck, lint, tests unitaires (vitest).
- Ciblés : `barriers.test.ts` (veilleuses en sprites, bornes du maillage), `tube-winding.test.ts`
  (les veilleuses n'ont plus de faces à orienter), `electric-cabinet.test.ts` (nouveau : groupe
  valide, poignée, réglage, voyant), e2e `construire-bordures.spec.ts` « balisage » (2 tests).
- Suite navigateur complète : sur la PR prête (CI).
