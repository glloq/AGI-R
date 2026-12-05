# ADR 0084 — Types et aspects des portes du plan, choisis en images

Date : 2026-12-05. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v37 (additif, migration identité). Non qualifié sur matériel.

## Contexte

Retour d'usage sur la fenêtre « Plan d'étage » : choisir le type d'une porte avec une vue en image, dans le plan et dans l'inspecteur quand une porte est choisie, selon qu'une pièce est derrière ou non.

- Les types d'ouverture étaient des boutons de texte (outil) et une liste déroulante (barre de la porte choisie). La liste proposait « Passage » ou « Arche » sur un mur extérieur, alors que le plan les refuse.
- Toutes les portes du plan étaient un panneau gris uni. Le kit a pourtant une vingtaine de portes low poly (bois, vitrée, coupe-feu, sas…), qui savent déjà être des portes (`mechanisms: ['door', 'slider']`).
- L'inspecteur de la vue 3D ne montrait, pour une porte du plan, que ses réglages de signal ; son type ne se changeait que dans le plan.

## Décision

1. **Aspect d'une porte (`floorPlan.doors[].look`, v37).** Liste fermée (`DOOR_LOOKS`), chaque aspect est un modèle du kit (`DOOR_LOOK_SPECS`, `src/content/floor-plan-data.ts`) avec les types auxquels il va :
   - porte qui monte ou coulissante : bois, bureau, vitrée, coupe-feu, industrielle, étanche à volant, sas, rideau métallique, grille, chambre froide, grange, ascenseur, et **murée** (seulement sans pièce derrière : elle ne s'ouvre jamais) ;
   - passage bas sans pièce derrière : **chatière** (par défaut), **grille d'aération**, **trappe basculante**.
   - Sans aspect : le panneau uni d'avant (aucune salle existante ne change).
2. **Construction** (`floorPlanEntities`) : le battant prend le modèle et sa couleur du kit, tourné vers la pièce. Sa boîte reste l'ouverture : collisions, mécanisme `door` et volume d'approche ne changent pas. Un aspect qui ne va pas (`doorLook`) est ignoré au lieu d'être refusé : une porte murée qui reçoit une pièce derrière redevient une porte unie qui s'ouvre ; une chatière, un passage bas ouvert. Ainsi un ajout de pièce ne rend jamais le plan invalide.
3. **Ce qui est proposé suit le mur** (`openingKindsFor`, `doorLooksFor`) :
   - pièce derrière : les cinq types, et les aspects qui s'ouvrent ;
   - mur extérieur : porte et passage bas (et le type actuel), et les aspects fermés en plus ;
   - outil, avant le clic : tout, l'aspect n'étant posé que s'il va au mur cliqué (`StrokeOptions.look`).
4. **Une rangée d'images, trois endroits** (`src/apps/plan/door-picker.ts`) :
   - types : pictogrammes dessinés en 2D (mur vu de face, ouverture, battant et sens d'ouverture) ;
   - aspects : vignettes des modèles, rendues une fois par visite par le moteur de vignettes du catalogue (`renderThumbnails`, contexte WebGL temporaire, une image par image affichée), en reprenant celles que le catalogue a déjà faites ;
   - endroits : barre de l'outil Portes (aspects en une rangée qui défile, la barre garde sa hauteur), barre de la porte choisie, et section « Portes et ouvertures » de l'inspecteur quand une entité `plan-door-*` est choisie. L'inspecteur reconstruit la structure par `applyFloorPlan` (un pas d'annulation), comme « Appliquer » du plan.
5. `restyleDoor` (pur) change le type ou l'aspect : un nouveau type prend sa hauteur usuelle (une arche monte au plafond), un aspect qui ne va pas au type est retiré.

## Conséquences

- Schéma v37 : `look` facultatif ; l'étape v36 → v37 ne change que la version.
- Aucune logique propre à une salle : les aspects sont des modèles du kit, posés comme les autres entités de structure.
- Coût : une porte avec aspect est un modèle low poly au lieu d'une boîte (quelques dizaines de triangles de plus) ; aucun changement de boucle de rendu ni de simulation. Les vignettes ne sont rendues qu'à l'ouverture d'une rangée d'aspects, jamais pendant le jeu. Pas de mesure de performance faite.
- Limite : le sélecteur « Modèle » générique de l'inspecteur peut toujours changer le modèle d'une porte du plan, mais la prochaine reconstruction depuis le plan le remplace. L'aspect de la porte, lui, est gardé dans le plan.
- Scène reproductible : `?scene=plan-interieur` (porte vitrée coulissante vers l'atelier, porte murée et grille d'aération sur l'extérieur).
