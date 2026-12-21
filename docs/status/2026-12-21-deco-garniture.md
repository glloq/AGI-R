# DECO-1 : outil Déco › Garniture, garniture choisie dans l'inspecteur (2026-12-21)

Demande de greg (2026-12-21, fil « Ajouter un outil Déco de meubles garnis ») : réutiliser les assemblages de mobilier garni dans un outil de Déco (Construire › Outils), poser par glisser-déposer, puis choisir dans l'inspecteur comment le meuble est rempli. Le choix doit marcher pour le mobilier et, plus tard, pour tout asset qu'on peut assembler de plusieurs façons.

## Coût mesuré avant de coder (main 406596b)
- Jeu : 0 ko. `dressed-prefabs.ts` n'est pas dans le build du jeu, qui ne lit que les objets posés (≈ 1 ko de données brutes par meuble garni).
- Lab : ≈ 0,3 ko gz par garniture écrite. Les variantes de DECO-1 sont calculées, pas écrites : ≈ 1,5 ko gz pour le tout (chunk `pieces`).
- Objets : 5,4 en moyenne par meuble garni, meuble compris (3 à 11) ; ≈ 700 triangles (350 à 2 400). Les objets du kit rejoignent les lots fusionnés du meuble.

## Fait
- **Garnitures** (`src/content/dressed-prefabs.ts`) : `GARNISHES` = Nue, Rangée (le garni écrit), Clairsemée (un objet sur deux), En désordre (objets décalés, le dernier tombé devant le meuble). Elles sont tirées de chaque garni, donc tout nouveau meuble garni les reçoit. `garnishOf` reconnaît la garniture d'après les objets posés (« retouchée » s'ils ont bougé), si bien qu'aucun champ de schéma n'est ajouté. `regarnish` remplace seulement les objets de la garniture (même `parent` et `assembly`, non solides). Le meuble garde son id, sa place, sa taille, sa couleur et ses liens, et ce qu'on a posé dessus à la main reste. Un meuble nu du Catalogue prend son propre assemblage `dressed-<meuble>-<n>`.
- **Outil** : Construire › Outils › Déco › **Garniture** (`EQUIPMENT.furnishing`, `src/content/equipment.ts`). Il présente les 26 meubles en vignettes, rangés par pièce (`DRESSING_ROOMS` : bureau, atelier, labo, serre, cuisine, chambre, entretien). Un clic pose le meuble au centre ; on peut aussi le glisser dans la vue. Sous les vignettes, la liste « Garniture de la salle ».
- **Inspecteur** : section « Garniture » (`src/apps/garnish-panel.ts`) au-dessus de « Assemblage », avec 4 boutons et le nombre d'objets. Elle s'affiche pour le meuble, pour un de ses objets, et pour tout meuble nu du kit qui a un garni. Un clic vaut un pas d'annulation, et tout l'assemblage reste choisi.

## Tests
- Unitaires : `tests/dressed-prefabs.test.ts` (5 nouveaux : reconnaissance, meuble gardé, objet posé à la main gardé, meuble nu du Catalogue, ≤ 11 objets, tous les garnis rangés) ; `tests/complexe-mobilier-garni.test.ts` (étagère de Complexe). `npm test` : 490 fichiers verts. Lint et typecheck verts.
- Navigateur : `tests/e2e/construire-garniture.spec.ts` (pose depuis l'outil, Rangée → Clairsemée → En désordre → Nue).
- Budget du jeu : 435,6 ko gz sans le boot, inchangé.

## Où tester
- Complexe, pièce sombre : cliquer l'étagère de réserve garnie, puis section « Garniture » de l'inspecteur.
- Toute salle : Outils › Déco › Garniture, glisser un meuble, puis changer sa garniture.

## DECO-2 : plus de vie et meubles industriels (greg, 2026-12-21 10 h 50)
- **Rien n'est parfaitement droit** : chaque objet d'une garniture est tourné de quelques degrés (champ `angle` existant, motif fixe `LEAN`), et trois fois plus en désordre (20° au plus). Les objets solides posés au sol restent d'équerre, pour garder des collisions simples.
- **Arrangements** : un meuble peut se garnir de plusieurs façons (`Dressing.arrangement` + `more`, `arrangementsOf`). L'inspecteur montre une rangée « arrangement » au-dessus du style. `garnishOf` rend `{ garnish, arrangement }`.
- **Postes complexes** : un objet `beside` est posé solide au sol à côté du meuble, avec ses collisions du kit (par exemple le chariot, la bouteille de gaz et l'extincteur du poste de soudure).
- **Nouveaux** : établi (Mécanique, Électronique, Réparation de robot, Poste de soudure) ; étagère (+ Bacs de pièces) ; rayonnage (+ Bacs de pièces, Caisses et bidons) ; palette (Cartons, Caisses, Fûts, Bidons) ; table d'atelier (Atelier, Électronique, Pause) ; armoire à produits (2 jerricans et un extincteur à côté) ; casier ; armoire à rideau (Bureau, Atelier). Il y a 31 meubles en 8 groupes, et 11 objets au plus par arrangement.
- Tests : tous les arrangements sont vérifiés (objets dans la boîte du meuble ou solides au sol à côté, sans chevauchement, au moins un objet tourné) ; l'e2e passe l'établi en poste de soudure. `npm test` : 491 fichiers verts.

## DECO-3 : plus de meubles, rangés par contexte de pièce (greg, 2026-12-21 11 h 39)
- 13 meubles garnis de plus, soit 44 en 12 groupes de pièces : bureau et accueil (+ coffre-fort), **salle de contrôle** (table à plans), **archives** (rayonnages mobiles, étagère de classeurs, meuble à fiches), atelier, stockage, **robotique** (casiers de robots), **électricité et serveurs** (baie serveur avec extincteur au sol, rack de batteries), labo et soins (+ table optique), serre (+ meuble à graines), cuisine, chambre et vestiaire (+ armoire penderie avec panier à linge, meuble à chaussures), entretien et sanitaires (+ meuble vasque).
- Nouveaux arrangements : bureau (Administratif, Informatique, Chercheur) ; paillasse (Chimie, Biologie).
- Mêmes tests : chaque arrangement est vérifié (dans la boîte ou solide au sol à côté, sans chevauchement). L'e2e compte 44 meubles.

## Suites possibles
- D'autres arrangements et postes (diable chargé, poste de contrôle, quai de chargement), toujours à 8-11 objets au plus pour les PC modestes.
- Même section pour d'autres assets assemblables de plusieurs façons : il suffit de leur donner une table de variantes comme `dressings`.
