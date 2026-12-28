# 208 · Dessiner les boîtes de collision d'un objet

Lots BOITES-1 et BOITES-2 (2026-12-28). Manque relevé en refaisant les niveaux 1 à 3 (`docs/200`) : pour des barreaux ou un guichet, l'auteur ne pouvait que voir les collisions dans Construire, ou refaire l'objet dans Meshs.

## Ce que fait l'auteur

1. Choisir l'objet, puis inspecteur › **Physique et collisions** › **Dessiner les boîtes**.
2. **+ Boîte**, puis glisser un rectangle sur l'objet : la boîte le traverse de part en part. Sans boîte au départ, le rectangle est demandé tout de suite.
3. Régler la boîte choisie (orange) : ses boules blanches tirent ses faces ; la glisser la déplace le long de la face saisie ; les flèches et Page↑ Page↓ la bougent de 5 cm (Alt : 1 cm) ; Suppr la retire.
4. **Terminer**, Échap ou un clic ailleurs. Rien à valider : chaque geste est déjà gardé, et s'annule avec Ctrl+Z.

Un clic au même endroit passe à la boîte de derrière. « Boîtes du modèle » (ou « Boîte entière ») oublie le dessin.

## Règles

- 12 boîtes par objet, au pas de 1 cm, toujours dans la boîte de l'objet (cadre gris) : limites déjà en place dans le moteur.
- Un objet qui n'arrêtait rien devient solide avec sa première boîte. La dernière retirée, toute sa boîte arrête R-01.
- Les boîtes suivent l'objet déplacé, tourné ou agrandi. Changer son modèle ou sa forme les garde.
- Elles ne changent pas l'image de l'objet, sauf son ombre de contact et le trait à son pied, qui suivent ce qui touche le sol.
- Pas de dessin pour un petit objet porté à une main (il n'arrête pas R-01), un objet à mécanisme, une rampe, un escalier ou une pièce du plan. L'inspecteur dit pourquoi.

## Objets que R-01 pousse, traîne ou porte à deux bras

Sans dessin, un tel objet se heurte par sa boîte entière, même s'il a des pieds. Avec un dessin, ce sont ses boîtes qui comptent, et elles avancent et tournent avec lui :

- compact, R-01 passe sous une table ; tête levée, il heurte le plateau et la pousse ; contre un pied, il la pousse et la fait tourner ;
- la table passe par-dessus une caisse basse, sauf si un pied la touche ; une caisse se pousse sous la table ;
- ce qu'on pose va sur la boîte du dessous : l'assise d'une chaise, une étagère, le plateau. Il part avec l'objet ;
- la lumière et la caméra passent entre les pieds ;
- les boîtes les plus basses descendent jusqu'au pied de l'objet : il ne s'enfonce jamais dans le sol ;
- dans les mains de R-01, l'objet garde sa boîte entière, pour ne pas accrocher les murs par un pied.

« Boîtes du modèle » part des boîtes du meuble quand il en a. Rendre l'objet fixe, puis de nouveau poussé, garde le dessin.

## Dans le code

- `src/content/drawn-boxes.ts` : calculs, sans vue. `src/apps/box-tool.ts` : gestes et barre.
- Données : les `colliders` existants, et `mesh.lod: 'drawn'`, une valeur de plus d'un champ facultatif (pas de montée de schéma). Pour un objet fixe, le moteur ne change pas.
- Objet que R-01 bouge : `collisionBodies` rend une `BlockPart` par boîte, même identifiant, avec `whole` (l'objet) et sa place dans l'objet. `World.position` et `PushBlocks` la placent d'après l'objet ; ce qui est poussé, tenu ou gardé reste l'objet. Un niveau sans objet de ce genre suit le même chemin qu'avant.
- `compoundBoxes` rend aussi les boîtes d'une forme paramétrique et d'un modèle importé, tournées avec l'objet ; avant, repasser une plateforme en « Automatique » perdait les siennes.
- Meshs garde son mode Collisions, pour des boîtes qui valent pour tous les exemplaires d'un modèle.
