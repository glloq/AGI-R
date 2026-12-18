# 2026-12-18 — Assemblages animés dans Meshs (lot MA-1)

Branche `claude/project-thread-5fap3m`, base `342c210`. Demande de greg (2026-12-18) : gérer l'ajout des assemblages animés dans l'atelier Meshs.

## Ce qui change
- Un assemblage (porte prête, trappe, herse, sas, ascenseur…) s'ouvre dans Meshs en **un mécanisme éditable**, dans un onglet à part :
  - chaque pièce visible devient une copie éditable de son modèle du kit, à sa taille et à sa place (quart de tour gardé) ;
  - un battant à gonds devient une pièce mobile qui **tourne autour de sa ligne de gonds** (groupe « Gonds · … » à la charnière, 90° vers le côté d'ouverture) ; un vantail coulissant, une coulisse, un ascenseur une pièce qui **glisse** le long de sa course ; durée reprise de la porte ;
  - les blocs de logique (portes ET/OU, minuteries…) et les images restent au niveau (Automatiser) : aucune logique cachée dans le modèle, et le message le dit ; tapis, bras articulés et animations restent fixes dans le modèle (réglés dans Animer), le message le dit aussi ;
  - famille de coût : « Porte ou armoire » s'il y a une porte, sinon « Machine » ou « Mobilier ».
- Trois entrées :
  1. **Construire** : assemblage choisi d'un bloc → bouton « Ouvrir l'assemblage dans Meshs › » en tête du panneau Assemblage ;
  2. **Bibliothèque de Meshs** : section « Assemblages animés » (21, lue dans « En mouvement » du catalogue, jamais tenue à la main), filtre Kit ou Tout, cherchable, dans Récents ;
  3. **Accueil de Meshs** : les assemblages posés du niveau en tête de « Modifier un objet du niveau ».
- Le niveau ne change pas : « Publier » fait du mécanisme un modèle du catalogue. Remplacer l'assemblage posé par ce modèle n'est pas fait (sa logique, ses liens et ses boutons sont des objets du niveau).

## Fichiers
- `src/content/assembly-motion.ts` (léger) : entités d'un prefab (enfants compris), pièces visibles, mouvement d'une pièce, assemblages posés.
- `src/rendering/mesh-asset/assembly-source.ts` (chargé à la demande) : conversion en asset mécanisme.
- `src/apps/mesh-editor/{index,library,welcome}.ts`, `src/apps/assembly-panel.ts`, `sandbox-editor.ts`, `lab-editing.ts`, `style.css`.

## Tests
- `tests/mesh-assembly-source.test.ts` : porte de bureau (gonds, sens d'ouverture vérifié par la pose à 100 %), les 21 assemblages animés se convertissent (pièce mobile ⇔ mouvement rigide), coulisse, assemblages posés.
- `tests/e2e/meshs-assemblages-animes.spec.ts` : Construire → Meshs (mécanisme, 1 pièce mobile, groupe Gonds), puis bibliothèque (double porte, 2 pièces mobiles).
- Lancés : typecheck, lint, `vitest run` entier (429 fichiers, 4422 tests verts), navigateur ciblé (ce test + construire-assemblage, meshs-accueil, meshs-bibliotheque : 5/5). Suite complète : CI de la PR.
- Poids du jeu : inchangé (modules du Lab seulement, conversion à la demande).

## Limites, suite possible
- Pas de remplacement de l'assemblage posé par le modèle publié (choix à faire avec greg si utile).
- Coût : une porte de bureau convertie fait 488 triangles (cible « Porte » 100-500) ; l'onglet Optimisation peut alléger.
- Inclinaisons (`tilt`) et angle libre des pièces ignorés (rares dans les assemblages).

## Où tester
Construire › Catalogue › Assemblages › Portes : poser « Porte battante de bureau », cliquer dessus, « Ouvrir l'assemblage dans Meshs › », puis Configuration › Pièces mobiles › Essayer. Ou Meshs › Kit › « Assemblages animés ».
