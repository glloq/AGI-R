# ADR 0142 — Onglets de l'atelier Meshs : un éditeur, des documents mis de côté

Date : 2026-12-08. Statut : accepté. Contexte : [docs/59 § 3](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/59-onglet-meshs.md).

## Contexte

L'atelier Meshs n'éditait qu'un asset à la fois ; en ouvrir un autre demandait d'abandonner le premier (`window.confirm`). L'auteur veut plusieurs assets ouverts en onglets (les pièces d'un assemblage côte à côte), avec une limite et une mémoire tenue, et une confirmation propre à l'atelier.

## Décision

- **Un seul `MeshEditorModel`**, une seule vue, un seul renderer prêté. Un onglet inactif garde un `ParkedAsset` : son `History` (objet tel quel), son état enregistré, sa sélection, son mode et ses faces cachées. Changer d'onglet = `park()` puis `resume()` ; aucune vue, aucun panneau n'est dupliqué.
- **Mémoire** : l'onglet actif garde l'historique complet (120 pas, 32 Mio estimés) ; un onglet mis de côté est réduit à 20 pas et 4 Mio (`History.compact`). **6 onglets au plus** ; au-delà, l'onglet non modifié le plus ancien se ferme ; si tous sont modifiés, l'ouverture est refusée avec un message.
- **Boîte de l'atelier** (`<dialog>` modal, `ask.ts`) au lieu de `window.confirm` : « Enregistrer et fermer », « Fermer sans enregistrer », « Annuler ».
- **Type de l'asset lu de son contenu** (pièce, assemblage, mécanisme), rien d'ajouté au schéma `agi-r-mesh-asset`.

## Conséquences

- Aucun changement de schéma, de moteur ni du jeu (budget du jeu inchangé, 411,7 ko).
- Un onglet inactif perd ses pas d'annulation les plus anciens au-delà de 20.
- Les brouillons de secours restent par asset (inchangés) : un onglet modifié non actif a déjà son brouillon.
