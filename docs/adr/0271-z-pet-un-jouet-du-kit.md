# ADR 0271 — Z-PET : un jouet du kit, sa voix calculée

Date : 2026-12-27. Lot Z-PET-1 (docs/199).

## Décision

- `z-pet` est un mécanisme de plus, aux champs facultatifs : sans montée de schéma ni migration.
- Le modèle R7 est rangé en données (`rendering/kit/z-pet-body.ts`, 503 triangles) et dessiné en un seul appel par un gréement du kit (lot 41). Pas de GLB à télécharger.
- Une pose est une valeur par articulation. Ses gestes, une animation du niveau et une copie faite dans Meshs passent par ces mêmes valeurs.
- Sa voix est calculée par le jeu et jouée par le lecteur de sons (`SoundPlayer.clip`), sans second moteur audio ni fichier.
- `content/puppets.ts` réunit ce que les ateliers savent des personnages animables (CLERK, Z-PET).

## Pourquoi

- La copie dans Meshs et les curseurs d'Animer étaient ce qui manquait à CLERK à sa première livraison : ils sont là dès le départ.
- Le GLB du prototype a des faces retournées et des coques ouvertes, et ne suit ni le contour ni la couleur du kit.
- La synthèse du prototype pèse 2 ko à la demande ; dix enregistrements en feraient des dizaines.

## Limites

- Ses phonèmes sont à lui : ils ne passent pas par COMPOUI, dont les voix ont un autre timbre.
