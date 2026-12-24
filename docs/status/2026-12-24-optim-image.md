# OPTIM-IMAGE : moins de travail refait à chaque image

Demande de greg (2026-12-24) : une passe d'audit sur le coût du jeu, puis son premier lot. Trois causes de travail refait à chaque image, sans effet sur ce qui est dessiné. Base : main `0982511`.

- **Lampes fixes** (`fixed-lights.ts`) : leurs quatre tables sont des `Float32Array` à plat. En tables de `Vector3`, Three.js les recopiait lampe par lampe pour chaque programme de chaque image (environ 40 dans Complexe).
- **Masque des pièces** (`room-mask.ts`) : `patchMaterial` retient pour quel plan chaque matériau a été corrigé et le quitte aussitôt ; il n'alloue plus rien (sept petits tableaux par matériau et par rendu avant).
- **Un matériau par sorte de maillage** : le contour a un jumeau pour les coques qui suivent un squelette (`Outlines.joined`), les crampons de R-01 ont leur matériau (`robot-beta.ts`). Un matériau porté par un maillage à os et par un maillage simple ou instancié changeait de programme à chaque passage de l'un à l'autre. Aucun shader de plus : les deux programmes existaient.
- Schéma : rien. Rien à regarder dans Complexe : l'image est la même.

## Mesures

Rendu logiciel (Chrome, SwiftShader, 2 cœurs), profil Normal, 1280 × 720, build non minifié. Les comptes sont exacts ; les durées sont celles de cette machine, une passe par build, machine au repos. **Non qualifié sur matériel.**

| Mesure | main | branche |
| --- | --- | --- |
| Changements de programme par image, Usine, R-01 qui roule | 3,6 | 0 |
| Changements de programme par image, Complexe au repos | 5 | 3 |
| Changements de programme par image, Complexe, R-01 qui roule | 10,1 | 7,4 |
| Envoi des tables de lampes, Complexe, 8 s en mouvement | 70,7 ms | 37,7 ms |
| `getProgram` de Three.js, même passe | 51,7 ms | 39,9 ms |
| Préparation avant rendu (`scene.onBeforeRender`), même passe | 54,5 ms | 43,7 ms |
| dont `patchMaterial` | 17,5 ms | 0,5 ms |
| Les trois, par image (96 et 97 images) | 1,84 ms | 1,25 ms |
| Image du jeu, Noir (R-01 vu de dehors) et Usine (lampes de pièce), au repos | référence | 0 pixel différent sur 770 036 |
| Poids du jeu (fichier `engine`, gzip) | 201 235 o | 201 442 o (+0,2 ko) |

L'audit annonçait environ 3 ms par image pour ces trois causes : cette première mesure avait tourné pendant que les bancs occupaient la machine. Refaite au calme, elles coûtent 1,8 ms par image dans Complexe et ce lot en retire 0,6.

## Limites, et ce qui reste

- **Projecteurs d'images** : les 3 changements par image qui restent au repos dans Complexe, et 7,4 en mouvement dans leur faisceau, viennent des passes de `projector-shadow.ts`. Elles habillent tout d'un seul matériau (`overrideMaterial`), maillages à os, instanciés et simples mêlés. Les séparer demande de prêter un matériau par sorte le temps de la passe, ou une passe par sorte : non fait ici, à voir avec le fil des projecteurs.
- **Parcours de la scène** : la scène est encore parcourue trois fois avant chaque rendu (masque, lampes fixes, ordre des lumières), 0,45 ms par image dans Complexe. Les éviter demande de savoir quand la vue ajoute ou remplace un objet.
- **Envoi des tables** : il reste un envoi par table et par programme (les appels WebGL eux-mêmes). Un bloc d'uniformes partagé n'est pas offert par Three.js aux matériaux standards.
- Les changements de programme sont comptés sur une copie du build où `setProgram` de Three.js est instrumenté ; aucun outil du dépôt ne les compte encore.
- Vu en passant, non traité : quand le robot de secours est dessiné avant l'arrivée du modèle, ses 9 géométries restent comptées par `renderer.info.memory` après le remplacement.

## Tests

- En entier : `npm run typecheck`, `npm run lint`, `npm test` (616 fichiers, 5874 tests), `npm run build` (jeu 430 ko gz, sous la cible).
- Nouveaux : `room-mask.test.ts` (un matériau déjà corrigé n'est plus touché, un autre plan ou une copie le sont), `joined-model.test.ts` (la coque d'un modèle articulé porte le jumeau ; sur R-01, aucun matériau n'habille deux sortes de maillage), `fixed-lights.test.ts` (tables à plat). Les deux gardes de `joined-model.test.ts` échouent sur main.
- Navigateur, ciblés (14 tests, tous verts) : `outline`, `lamp-glows`, `lampe-allumage`, `lumiere-pieces`, `floor-plan-lamps`, `play-warmup`, `warmup`, `robot-modes`. Choisis parce qu'ils dessinent le contour, les lampes de pièce, R-01 et le préchauffage des programmes, seuls touchés.
- Non lancée : la suite navigateur complète. Elle revient à la CI sur la PR prête.
