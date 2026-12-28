# 208 · Dessiner les boîtes de collision d'un objet

Lot BOITES-1 (2026-12-28). Manque relevé en refaisant les niveaux 1 à 3 (`docs/200`) : pour des barreaux ou un guichet, l'auteur ne pouvait que voir les collisions dans Construire, ou refaire l'objet dans Meshs.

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
- Pas de dessin pour ce que le moteur heurte par sa boîte entière : objet que R-01 pousse ou porte, objet à mécanisme, rampe, escalier, pièce du plan. L'inspecteur dit pourquoi.

## Dans le code

- `src/content/drawn-boxes.ts` : calculs, sans vue. `src/apps/box-tool.ts` : gestes et barre.
- Données : les `colliders` existants, et `mesh.lod: 'drawn'`, une valeur de plus d'un champ facultatif (pas de montée de schéma). Le moteur ne change pas.
- `compoundBoxes` rend aussi les boîtes d'une forme paramétrique et d'un modèle importé, tournées avec l'objet ; avant, repasser une plateforme en « Automatique » perdait les siennes.
- Meshs garde son mode Collisions, pour des boîtes qui valent pour tous les exemplaires d'un modèle.
