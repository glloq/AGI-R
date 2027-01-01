# 141 — Dessiner ensemble ce qui bouge ensemble (DESSINS-1)

Étude et lot du 22 décembre 2026. But : moins d'objets dessinés à l'accueil de Complexe, par le moteur, sans changer l'image ni la carte. ADR 0213.

## Ce qui compte pour un dessin

Un dessin = un maillage et une matière. Chaque maillage contouré en coûte un deuxième (sa coque noire). Dans chaque carte d'ombre redessinée, un maillage qui projette une ombre compte encore une fois. Le moniteur du Lab additionne les maillages des pièces vues ensemble : pour Complexe, accueil et salle rouge.

Mesure sur `main` (195bde6), jauge « PC modeste » : **247 dessins pour 100**.

| Quoi | Dessins | Pourquoi |
| --- | --- | --- |
| Deux bras jaunes | 56 | 14 morceaux par bras (une articulation × une couleur), chacun avec sa coque |
| R-01 | 20 | 8 pièces articulées et leurs coques, crampons, yeux, camisole, batterie |
| Décor fixe fusionné | 20 | un lot par matière et par rôle d'ombre, une coque pour tout |
| Mécanismes (boutons, haut-parleurs, bornes…) | ≈ 75 | corps, voyant, coque : 3 chacun |
| Portes, caisses, tapis, robots mobiles | ≈ 60 | corps et coque : 2 chacun |
| Cartons de l'étagère | 8 | posés en biais, donc tenus hors du décor fusionné |

## Fait

1. **Modèles articulés** (`rendering/joined-model.ts`) : les morceaux dont la matière ne diffère que par la couleur forment un maillage. La couleur passe dans les sommets ; chaque sommet suit l'articulation qui portait son morceau (squelette de Three.js, un os par sommet). 28 → 2 dessins par bras. Vaut pour tout modèle importé, articulé ou non.
2. **R-01** (`rendering/robot-skin.ts`) : même principe, un maillage pour le corps, un pour les chenilles. 20 → 8 dessins, dans tous les niveaux.
3. **Objets du kit posés en biais** : ils rejoignent le décor fixe, un lot par assemblage, qui garde son contour. 8 → 2 dessins pour les quatre cartons de l'étagère.

Résultat : **247 → 177** dessins (−28 %). Étage de ZIA : 111 → 101.

## L'image

Deux versions du jeu, même instant, mêmes caméras, 960 × 540 : 1 à 4 pixels d'écart sur 518 400 sur les vues sans écran animé, dont 27 vues de R-01 (3 modes, bras au repos, bras écartés, camisole). Trois vues montrent aussi des écrans et une lampe qui clignote : elles diffèrent déjà entre deux prises de `main`.

## Programmes gardés pour la visite

Three.js supprime un programme avec son dernier matériau : revenir dans une salle recompilait tous ses shaders, alors que le contexte WebGL est gardé (docs/32, C5). À la fermeture d'une vue, `keepPrograms` compte un usage de plus par programme lié ; la salle suivante le retrouve par sa clé. Complexe rouverte depuis Noir : environ 6 s → 1,4 s en rendu logiciel. Limite de 128 programmes par contexte. Les `ShaderMaterial` sont exclus : leur clé change à chaque matériau.

## Ce qui reste à part, et pourquoi

- **Un contour par objet.** Le numéro d'assemblage est un état de l'appel (stencil) : deux objets fusionnés perdent le trait entre eux. Fusionner les corps des boutons et des haut-parleurs dans le décor gagnerait une quarantaine de dessins, mais changerait l'image.
- **Voyants** : leur matière change avec leur état ; les fondre dans le corps demande un shader de plus.
- **Manettes à poignée** (levier, manivelle, sélecteur : 5 dessins chacune) : le même squelette les ramènerait à 3. Gain de 6 à l'accueil.
- **Cabine d'ascenseur** : ses quatre parois pourraient n'en faire qu'une. Gain de 3.

Complexe reste donc au-dessus de 100 : c'est la carte de test, greg l'accepte.

## Ce que les murs cachent (OMBRE-MURS-1, 30 décembre 2026)

Three.js écarte ce qui sort du champ, pas ce qu'un mur cache. `rendering/wall-shade.ts` tient chaque maillage contre les murs pleins, juste avant le dessin :

- vu de la caméra, ce qui est derrière un rectangle forme un cône ; une boîte entièrement dedans est cachée à coup sûr ;
- les morceaux d'un même mur qui se touchent n'en font qu'un, et une porte pleine fermée le prolonge jusqu'à ce qu'elle commence à s'ouvrir ;
- les sols et plafonds d'un même étage font un plan percé de trous : un objet de l'autre côté n'est dessiné que si une ligne de vue vers lui passe par un trou (ETAGE-VU-1) ;
- ce qui dépasse la coupe de l'étage du dessus n'est plus envoyé non plus ;
- dans le doute, l'objet est dessiné : maillages à os ou instanciés, matières dessinées par-dessus, ombres de contact, objets qui projettent une ombre quand les ombres sont redessinées.

Le module n'est chargé que pour un plan de plusieurs pièces, et ne sert pas dans l'éditeur. `data-wall-shade` dit combien de maillages ont été écartés. Une nouvelle porte du kit n'y compte que si son battant ne laisse aucun jour (`FULL_LEAVES`, vérifié par `tests/wall-shade.test.ts`).

L'étage du dessus n'est coupé que si rien n'y donne (`viewTops`, `rendering/room-mask.ts`) : un escalier droit, une trémie, une trappe, un ascenseur sans gaine ou une pièce ouverte le laissent voir d'en bas, et des pièces voisines par une ouverture. Une cage d'escalier murée ne le montre pas.
