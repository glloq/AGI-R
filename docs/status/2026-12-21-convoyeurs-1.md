# 2026-12-21 — CONVOYEURS-1 et 2 : convoyeurs tracés par points 3D, caisses portées

Demande de greg (2026-12-21 10 h 29). Détail : docs/132, ADR 0204.

## Fait

- `room.conveyorLines` (facultatif, sans migration) et `src/content/conveyor-line.ts` : un convoyeur
  par côté, pieds jusqu'au sol, pentes en rampe (60 cm/m au plus), virages à angle droit qui portent
  en diagonale, habillage Nu / Barres de guidage / Grilles / Rebords, côtés ouverts aux virages.
- Mécanisme `conveyor` : champs d'aspect `legs`, `sides`, `sidesOpen` ; modèle `conveyor` du kit
  qui les dessine (lit en pente, pieds sous la boîte), clés de cache de la vue mises à jour.
- Lab : Outils › Déco › Industrie › « Convoyeur par points » (`src/apps/conveyor-tool.ts`) ;
  inspecteur « Convoyeur tracé » ; « Habillage » sur la fiche d'un convoyeur seul.
- Moteur (`runtime/push-blocks.ts`) : une caisse portée franchit 2 cm entre deux bandes ; une pente
  convoyeur porte toute caisse (montée, descente).
- Complexe : `parties/95-convoyeurs-traces.ts`, ligne « convoyeur-hall » le long du mur des mini-jeux du hall
  (départ au sol, pente à 80 cm, deux virages, barres de guidage) et une caisse qui la parcourt.
  199 objets (plafond de `tests/complexe.test.ts` relevé de 193 à 199).

## Où tester dans Complexe

1. En jeu, hall : la caisse part du début de la ligne (près des cônes), monte la pente, longe le mur des portes rouge et sombre et
   tombe au bout (≈ 15 s). R-01 peut monter au départ (bande au sol) et se faire porter.
2. Dans le Lab, Outils › Déco › Industrie : choisir « convoyeur-hall », glisser un point, Page↑ sur
   un point choisi, changer l'habillage (Grilles, Rebords).
3. Tracer une nouvelle ligne : « Tracer un convoyeur », clics au sol, Page↑ pour une pente, Entrée.

## Tests

- Typecheck, lint : OK. Vitest complet : 4 728 tests verts avant les derniers ajouts, puis ciblés
  (conveyor-line, conveyor-line-kit, mechanism-fields, complexe, complexe-convoyeurs-traces).
- Navigateur ciblé : tests/e2e/convoyeurs-traces.spec.ts (nouveau). Suite complète : CI de la PR.
- Poids du jeu : 435,9 ko gz (cible 450).

## Limites, suite

- Tronçons selon X ou Z seulement (angle libre = convoyeurs tournés dans le moteur, à décider).
- Une commande de toute la ligne en un lien dans « Orchestrer » ; « + » au milieu d'un côté.
