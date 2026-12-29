# 234 · Notes d'auteur dans le niveau

Lot NOTES-1, demandes de greg du 2026-12-29 : des notes d'auteurs posées dans le niveau (« à finir », « changer cette porte »), et pouvoir en écrire une pendant un test sans le quitter. [ADR 0306](adr/0306-notes-d-auteur-dans-le-fichier-du-niveau.md). Code : `src/content/author-notes.ts`, `src/apps/note-tool.ts`, `src/apps/test-note.ts`.

## Pour l'auteur

| Où | Ce qu'on fait |
|---|---|
| Outils › Affichage et médias › Notes d'auteur | un clic dans la vue pose la note, le curseur est déjà dans son texte ; liste de toutes les notes du niveau |
| Inspecteur | texte, « C'est fait », Déplacer, Supprimer |
| Vue 3D et plan de Construire | une étiquette par note à faire, d'une couleur par auteur ; un clic l'ouvre |
| Arborescence › Niveau › Notes d'auteur | la même liste ; un clic y amène la vue |
| Pendant un test | **J** : la note va sur l'endroit du décor visé par la souris. Le test attend, on écrit, Entrée garde et le test reprend. « Noter », un écran tactile ou une souris hors du décor : le prochain clic dans la vue dit où. La note attend dans Construire |

- Posée sur un objet, la note le suit. Si l'objet est retiré, elle reste à sa place.
- « Signer » retient le nom de l'auteur dans son navigateur. Il est facultatif et jamais rempli tout seul.
- Une note faite quitte la vue et reste dans la liste.
- « Montrer les notes dans la vue » les cache toutes, sans rien retirer.

## Dans le fichier

`authorNotes`, champ facultatif du niveau : `id`, `text` (600 caractères), `at`, puis au besoin `on` (l'objet suivi), `author`, `date`, `done`. 200 notes au plus. Pas de changement de version du schéma.

« Exporter le niveau » les garde : un autre auteur les retrouve. « Exporter pour le jeu » et les niveaux préparés pour le site du jeu les retirent (`withoutEditData`), et une note ne garde jamais un objet que le joueur n'atteint pas (`level-reach.ts`). Quand on réunit deux versions d'un niveau, les notes de chacun sont gardées : leurs identifiants ne se répètent pas.

## Limites

- Pendant un test, la note posée sur un objet déjà déplacé se retrouve sur cet objet à sa place de départ, celle que montre Construire.
- Les niveaux d'exemple ouverts dans le Lab montrent leurs notes à tout le monde : ce sont des fichiers publics.
- Pas de réponse à une note : on complète son texte.
