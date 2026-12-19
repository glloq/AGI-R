# 116 — Assets 3D : inventaire et mise en état pour le monde du jeu

Demande de greg (2026-12-19) : repasser sur tous les assets 3D, repérer ceux qu'on peut simplifier
ou combiner en assemblage (suite de HABILLAGE-1 et -2), et vérifier que chaque asset de la
bibliothèque est prêt pour le monde du jeu (collisions, échelle, matériaux, coût, rôle dans
Meshs › En jeu). Lots en clair : ASSETS-1 à ASSETS-3. ADR 0188, questions 1360-1379 (aucune posée).

## Inventaire (main e42290c, mesuré par `node tools/model-audit/run.mjs`)

| Mesure | Valeur |
| --- | --- |
| Objets du kit procédural | 523 (+ R-01 basse résolution) |
| Triangles, faces cachées retirées | 84 839 en tout, médiane 136 par objet, maximum 504 (budget dur 600) |
| Plus de 400 triangles | 15 : soudure, transformateur, tabouret de labo, échelle à crinoline, porte étanche, tour hydroponique, plant de tomate, table NFT, étagère à champignons, portant, antenne relais, station météo, réservoir sur pylône, transmission à courroie, palan |
| Jamais posés dans la campagne ni les scènes d'exemple | 364 |
| Plus posés | bloc brut (430), module logique (155), voyant (104), plafonnier (90), interrupteur (69), caisse (62) : tous sous 140 triangles |
| Dessin hors de sa boîte | aucun (seul R-01 basse résolution, qui n'est pas un objet du kit) |
| Faces superposées visibles | aucune |
| Détails minuscules (< 4 % de la diagonale) | 6 524 triangles dans 164 objets ; gardés (boutons, étiquettes : des indices possibles) |

Piège corrigé : l'audit ne chargeait pas les 28 lots de décor (ADR 0106) et mesurait 440 objets
comme leur boîte de 12 triangles (« 14 934 triangles » au lieu de 84 839). `collect.ts` les charge.

## Ce qui n'était pas prêt pour le jeu

1. **Collisions** : seuls la table, le bureau, la table optique, la chaise et les encadrements de
   porte avaient des boîtes à eux ; 21 autres meubles laissent de la place sous eux (mesure
   `tools/model-audit/under.mjs` : part de l'empreinte libre sous 0,46 m, la hauteur de R-01) mais
   bloquaient R-01 avec leur boîte entière. → ASSETS-2.
2. **Meshs › En jeu** : un objet du kit ouvert seul dans Meshs repartait « décor, solide, sans
   boîte » : une table publiée depuis Meshs perdait la place dessous, un tapis devenait solide, un
   levier perdait son rôle. → ASSETS-1.
3. **Matériaux** : 88 % des objets n'ont pas de matériau physique ; au choc, R-01 les entendait
   tous comme du béton. → ASSETS-2 (famille du choc tirée de la finition du modèle).
4. **Échelle** : tailles de référence plausibles pour R-01 (0,4 m) ; les trois objets sous 8 cm
   (post-it, servo, cadran de cadenas) sont faits pour être posés sur autre chose. Les objets dont
   le dessin ne remplit pas la boîte (moins de 70 % sur un axe) sont soit plats, soit accrochés,
   soit maintenant à boîtes (douche de sécurité, bras robotisé, lidar, paperboard). La toile
   d'araignée était posée au sol et solide : elle part maintenant en hauteur (2,1 m), non solide.

## Simplifier ou combiner

HABILLAGE-1 et -2 ont mis nus 20 meubles et fait leurs versions garnies. Relu ici : les autres
meubles sont déjà nus (bureau, établi, plan de cuisine, table basse, table de cantine, comptoir
d'accueil) ; ce qui reste dans un modèle en fait partie (bouteilles du poste de soudure, outils
du panneau perforé, cloche du comptoir), comme les 8 gardés de HABILLAGE-2. Ce qui manquait, ce
sont les assemblages que l'auteur posait objet par objet. → ASSETS-3 : 6 mobiliers garnis de plus.

Pas fait, avec la raison : réduire les polygones des plus posés (tous sous 140 triangles, gain
invisible) ; retirer les détails minuscules (ce sont des indices possibles, AGENTS.md) ; fusionner
les variantes proches (plantes, colonnes) : chaque variante a sa forme, et les retirer obligerait
à migrer les niveaux pour presque rien.

## Lots

- **ASSETS-1** : Meshs › En jeu part du kit (`kitGameSetup`, pieces.ts) : solidité, rôle (porte,
  levier, manivelle, interrupteur, objet…) et boîtes de collision, quand l'objet commence un
  asset vide (ajouté à un autre asset, il en est une pièce). Ouvert depuis un objet du niveau, il
  reprend la solidité et les boîtes de cet objet.
- **ASSETS-2** : 21 meubles à boîtes mesurées (`kit-colliders.ts`, Studio seulement) : convoyeur,
  table NFT, semoir, table à plans, barrière levante, table de conférence, paperboard, douche de
  sécurité, barrière de chantier, lave-mains, gouttière de fraisiers, planche à repasser,
  escabeau, lidar, station météo, cabine de WC, pupitre de supervision, comptoir d'accueil, bras
  robotisé, table à dessin, portant. Famille du choc d'un objet sans matériau : sa finition
  (métal ou peint → métal, mat → bois, brillant → plastique).
- **ASSETS-3** : Bureau garni, Établi garni, Plan de cuisine garni, Table basse garnie, Table de
  cantine garnie, Comptoir d'accueil garni (26 mobiliers garnis en tout).

## Limites

- Les boîtes mesurées sont des parts de la taille de référence : un meuble très étiré garde des
  pieds proportionnels, un peu plus gros ou plus fins que ceux dessinés.
- Les niveaux déjà faits gardent leurs objets tels quels (aucune migration) : la place sous un
  meuble vient avec un meuble posé depuis le catalogue, ou en cochant dans l'inspecteur « Plateau et
  pieds : le robot passe dessous » (case qui apparaît maintenant pour ces 21 meubles).
