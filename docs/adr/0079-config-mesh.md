# ADR 0079 — Config Mesh : un type de mesh, des registres par sous-système, des collisions cuites en boîtes

Date : 2026-12-05. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.

## Contexte

Le champ `solid` d'une entité décidait seul de tout : collision du robot, recul de la caméra, arrêt des faisceaux, de la projection photo et des lampes. Un objet ne pouvait pas être « un mur que le robot traverse mais que la caméra évite », « une vitre qui arrête le robot et laisse passer la lumière » ou « un mur invisible ». L'éditeur ne montrait pas non plus ce qu'un objet était pour le moteur, et la vue debug des collisions existait (`rendering/debug-layers.ts`) sans aucun accès dans l'interface.

Le moteur ne collisionne que des boîtes alignées sur les axes, ce qui garde la simulation légère sur les anciens PC. Les `colliders` d'une entité (au plus 12 boîtes, en fractions de sa boîte) existaient déjà pour les modèles du kit (« Plateau et pieds »).

L'audit avant implémentation a relevé trois doublons à éviter : la case « Plateau et pieds » (c'est un LOD), la section « Saisie » de la fiche de l'objet (c'est une interaction) et l'ombre portée (`castShadow`, déjà stocké).

## Décision

1. **Format v34, additif.** Une entité gagne `mesh`, objet facultatif et fermé (`src/content/mesh-config.ts`) :
   - `geometric` : la collision suit le maillage ;
   - `lod` : `primitive`, `compound`, `hull`, `simplified` ou `precise` ; absent, c'est « Automatique » ;
   - `lock` : le LOD est verrouillé ;
   - `robot`, `camera`, `optics` : `false` pour que ce sous-système ignore l'objet ;
   - `receiveShadow` : `false` pour ne pas recevoir les ombres ;
   - `hidden` : non dessiné en jeu.

   Chaque champ n'est écrit que s'il s'écarte du comportement par défaut. Une salle sans `mesh` se comporte exactement comme avant. La migration v33 → v34 est l'identité.

2. **Le type de mesh est déduit, jamais stocké.** Il en existe quatre :
   - zone → **volume déclencheur** (jaune) ;
   - non solide → **visuel uniquement** (gris) ;
   - solide avec `geometric` → **collision géométrique** (bleu) ;
   - sinon → **collision simplifiée** (vert).

   Le comportement physique est lui aussi déduit :
   - **dynamique** pour un bloc poussable ;
   - **cinématique** pour un objet déplacé par son mécanisme ou une animation ;
   - **statique** sinon.

   Changer de type ou de comportement est une conversion pure (`toKind`, `toLod`, `toPhysics`). Un décor solide devient bloc poussable, et inversement. La validation (`meshIssues`) refuse les combinaisons incohérentes : un LOD sans ses boîtes, un réglage de collision sur un objet non solide, un indice nécessaire masqué.

3. **Des registres par sous-système, construits une fois par salle** (`src/runtime/mesh-registry.ts`) :
   - `robot`, `ground`, `slopes` : déplacement, sol, rampes ;
   - `camera` : recul de l'orbite ;
   - `opaque` : faisceaux, projection photo, visée, lampes.

   Les listes partagent les objets de `collisionBodies`. Une porte ou un ascenseur y est donc trouvé là où il est. Un objet purement visuel n'entre dans aucune liste : il n'a pas de collider et ne coûte aucun test. Les registres sont reconstruits avec le monde, c'est-à-dire seulement quand la salle change.

4. **Collision LOD géométrique cuite en boîtes dans l'éditeur** (`src/content/collision-bake.ts`, pur ; `src/apps/collision-geometry.ts` lit le maillage du kit) :
   - **Enveloppe convexe** : 6 tranches horizontales, chacune l'empreinte du maillage à sa hauteur. C'est ce qu'une enveloppe donne à un robot qui roule au sol.
   - **Mesh simplifié** : voxels 4 × 4 × 4.
   - **Mesh précis** : voxels 8 × 8 × 8.

   Pour les voxels, l'intérieur est rempli par inondation depuis l'extérieur, les cellules sont fusionnées en boîtes, puis la liste est réduite à 12 boîtes au plus en fusionnant d'abord la paire qui ajoute le moins de vide. Le résultat est stocké dans `colliders`. **Le runtime ne voit jamais un maillage** et le jeu ne paie rien de plus. Un changement de modèle recalcule le même LOD. Si le LOD est verrouillé et que le nouveau modèle ne peut pas le donner, le changement est refusé.

5. **Verrouillage du LOD.** Un objet critique pour une énigme garde son LOD : ni un réglage de groupe, ni une sélection multiple, ni un changement de modèle ne le modifie.

6. **Héritage par groupe = application à la sélection.** Le bouton flèche d'une salle de l'arborescence sélectionne tout son contenu. Un réglage de « Config Mesh » s'applique alors à chaque objet qui l'accepte, en une seule modification validée, donc un seul pas d'annulation, et le panneau dit combien d'objets ont été laissés tels quels. Il n'y a pas d'héritage au runtime : la salle reste une liste plate d'entités, sans résolution en cascade à chaque pas ni à chaque chargement.

7. **Rendu.** `receiveShadow` est porté par la clé de lot des instances du kit. `hidden` retire l'objet du dessin en jeu, des ombres de contact et des ombres portées. L'éditeur le montre toujours, sinon un mur invisible ne pourrait plus être sélectionné. Un mesh masqué **garde ses collisions et arrête toujours la lumière** : pour une vitre invisible, l'auteur décoche aussi « Arrête la lumière ».

8. **Interface.**
   - La section « Config Mesh » se place juste avant « Apparence » et n'affiche que les réglages du type choisi : rien de la collision pour un visuel, ni l'éclairage pour un déclencheur.
   - « Voir les collisions » active les calques debug : boîtes vertes pour une collision simplifiée, bleues pour une géométrique, zones jaunes.
   - L'arborescence porte la marque colorée du type devant chaque nom. Elle regroupe tout par salle : la salle du document si elle n'a pas de plan d'étage, sinon une par pièce du plan, plus « Murs partagés » et « Hors des pièces ». Le robot et la lumière globale restent en tête.

## Conséquences

- Mesures (banc de simulation `npm run bench:sim`, 3 passages, `docs/engine/data/sim-bench-avant-mesh.json` contre `sim-bench-apres-mesh.json`) :
  - **0 différence d'état final** sur 384 scénarios ;
  - µs par pas : repos −7,8 %, conduite −15,4 %, conduite + lampe −15,6 %, conduite + projecteur −10,8 %.

  Le gain vient des boucles qui ne parcourent plus les corps visuels. Dans l'ensemble des scènes du Lab, ils forment 48 % des corps : 2 503 corps, dont 1 312 dans le registre du robot.
- La cuisson coûte entre 0,8 et 4 ms par objet en simplifié ou précis, et entre 7 et 16 ms en enveloppe (Node, une seule fois, dans l'éditeur).
- La case « Plateau et pieds » disparaît du Lab : c'est le LOD « Primitives combinées ». Elle reste dans l'atelier 2D. « Saisissable » passe dans « Config Mesh », sous « Interaction ».
- Une salle importée ou ancienne s'ouvre telle quelle : la parité de type est vérifiée sur toutes les scènes du Lab et de la campagne (`tests/mesh-config.test.ts`).
- Scène reproductible : `?page=studio&scene=config-mesh`.
- Limites :
  - Un modèle importé (GLB) garde ses boîtes : pas de cuisson depuis un maillage importé.
  - La cuisson suit le maillage du kit à la taille de l'objet, pas ses déformations d'animation.
  - L'enveloppe est en tranches, pas une vraie enveloppe convexe, puisque le moteur ne collisionne que des boîtes.
