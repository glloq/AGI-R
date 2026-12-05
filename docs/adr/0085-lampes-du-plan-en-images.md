# ADR 0085 — Lampes au plafond du plan, posées une à une et choisies en images

Date : 2026-12-05. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v38 (additif, migration identité). Non qualifié sur matériel.

## Contexte

Demande : gérer depuis le plan 2D la position et le style des lampes au plafond. Il faut pouvoir les choisir, les poser, les supprimer et choisir le modèle parmi les assets disponibles, en images d'assets et sans nom à l'écran. Le même choix doit exister dans l'inspecteur, pour ne pas obliger à passer par la fenêtre du plan.

Avant :
- une pièce n'avait qu'un interrupteur `lights` : une grille de lampes générée, dans le luminaire de son thème (plafonnier, ampoule ou réglette) ;
- on ne pouvait ni déplacer, ni retirer, ni changer une lampe de la grille ;
- le kit n'avait que trois lampes de plafond (`lamp-ceiling`, `lamp-bulb`, `lamp-strip`).

## Décision

1. **Lampes posées (`floorPlan.lamps`, v38)** : `{ id, x, z, look?, turn? }`, 48 au plus.
   - `look` est un modèle de lampe ; absent, c'est la lampe du thème de la pièce, qui suit donc un changement de style.
   - `turn` fait un quart de tour à une lampe longue (réglette, double tube).
   - Une lampe se pose dans une pièce, jamais au-dessus d'un pilier ni d'un mur intérieur (`lampProblem`, aussi dans `checkFloorPlan`).
   - Elle suit sa pièce quand celle-ci bouge et part avec elle. Une lampe laissée hors des pièces par un changement de forme est retirée.
   - Entité `plan-lamp-<id>` : lumière `point` dans le style du modèle (où pend la source), la couleur, l'intensité et la portée du thème de sa pièce, le haut de la boîte au plafond (l'ampoule pend comme avant).
2. **La grille générée ne change pas** (mêmes ids, places et luminaires). Quand l'auteur change une de ses lampes (la choisit pour un autre modèle, la glisse ou la retire), toutes les lampes générées de cette pièce deviennent des lampes posées, à la même place (`ownRoomLamps`), et `lights` passe à faux : la pièce garde exactement son éclairage, puis la modification s'applique (`editLamp`). Un câblage d'auteur vers une lampe générée de cette pièce est perdu, car son id change. C'est noté comme limite.
3. **Huit modèles**, tous des lampes du kit qui éclairent (`LAMP_LOOK_SPECS`) :
   - les trois lampes existantes : plafonnier, ampoule, réglette ;
   - cinq lampes nouvelles, low poly (lot 28, `src/rendering/kit/assets-lamps-28.ts`) : suspension industrielle, suspension globe, dalle LED, double tube fluorescent, hublot grillagé. Leurs parties `light` brillent quand la lumière est allumée, comme les autres lampes du kit.
4. **En images, sans nom à l'écran** (`src/apps/plan/lamp-picker.ts`) : vignettes des modèles rendues par le moteur de vignettes du catalogue, via le module commun `src/apps/plan/kit-pictures.ts`, partagé avec les portes. Le nom reste en infobulle et en nom accessible. Une première case, « lampe du style de la pièce », est un pictogramme.
5. **Dans le plan** :
   - outil **Lampes** (touche L), avec les vignettes dans la barre de l'outil ;
   - un clic dans une pièce pose une lampe ; un clic sur une lampe la choisit et permet de la glisser ;
   - barre de la lampe choisie : vignettes, quart de tour (lampe longue), « ce modèle pour toutes les lampes de la pièce » (`roomLampLook`), Suppr ;
   - les lampes sont dessinées avec l'outil Lampes ou le volet Lumière, une lampe longue comme sa barre. La Main les choisit quand le volet Lumière est ouvert ;
   - « Retirer les lumières » retire aussi les lampes posées ; « Éclairer toutes les pièces » et un style ne remettent pas de grille dans une pièce qui a ses lampes.
6. **Dans l'inspecteur** (section Éclairage, « Modèle de lampe »), pour toute lumière ponctuelle de plafond :
   - une lampe du plan change dans le plan, puis la structure est reconstruite (un pas d'annulation, la sélection suit la lampe) ;
   - une autre lumière prend directement le modèle, la taille et le style du modèle choisi, son haut là où il était.

## Conséquences

- Schéma v38 : `lamps` (défaut `[]`). L'étape v37 → v38 ne change que la version.
- Aucune logique propre à une salle. Les lampes passent par le budget de lumières existant (`light-budget`), qui décide par profil des lumières rendues. Aucune boucle de rendu ni de simulation ne change. Pas de mesure de performance faite : une lampe posée coûte autant qu'une lampe générée.
- Limites : les lumières traversent toujours les murs intérieurs (ADR 0083). Les lampes posées n'ont pas de réglage d'intensité dans le plan : ce sont celles du thème. Un réglage d'intensité fait dans l'inspecteur sur une lampe du plan est remplacé à la prochaine reconstruction depuis le plan, comme avant.
- Scène reproductible : `?scene=plan-interieur`. L'atelier a ses lampes posées une à une : deux doubles tubes tournés, une suspension industrielle, un hublot grillagé.
