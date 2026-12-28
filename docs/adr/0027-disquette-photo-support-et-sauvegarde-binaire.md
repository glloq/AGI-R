# ADR 0027 — Disquette photo comme support, sauvegarde binaire des photos

Date : 2026-12-01. Statut : accepté. Lot O1 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Contexte

Avant ce lot, la disquette photo rouge (schéma v10) n'était qu'une **capacité** : la porter autorisait « Garder ». La photo vivait dans le robot, pas dans la disquette. Deux conséquences :
- la photo restait projetable après qu'on avait posé la disquette ;
- elle était enregistrée comme une data URL JPEG dans le JSON du point de reprise.

## Décision

1. **Une photo par disquette photo.** Le monde (`RobotProjector`) garde la photo de chaque disquette photo de la salle, par entité.
   - La photo n'est lisible et inscriptible **que si le robot porte la disquette**.
   - Une disquette posée ou insérée garde sa photo, mais le projecteur ne peut plus la lire. S'il ne reste rien à projeter, il s'éteint au tick (`settle`).
   - Avec plusieurs disquettes photo portées, le joueur choisit la disquette active (« Disquette ▸ »).
2. **Schéma de salle v11.** Une disquette photo peut porter :
   - `photo` : une photo enregistrée par l'auteur (image `img-` ou `tex-` et code d'indice facultatif) ;
   - `writeProtected` : une protection en écriture.

   Ces champs sont refusés sur les autres types de disquette. La migration v10 → v11 est l'identité.
3. **Pas de blocage définitif.** La dernière photo et la photo d'une disquette gardent chacune leur contenu précédent pour **une** annulation (action `photo-undo`). Une disquette protégée refuse l'écriture et l'annulation.
4. **Identité d'une disquette** : sa clé de transport (`carry.key`) si elle voyage, sinon `salle.entité`. Les pixels (`RobotPhoto`) sont rangés sous cette clé. La photo suit donc la disquette de salle en salle. À l'entrée d'une salle, le monde adopte les contenus connus du robot avant l'instantané initial.
5. **Sauvegarde v3.**
   - Le point de reprise liste `photos` : disquette, révision, taille et contenu logique. Le JSON n'embarque plus aucun pixel.
   - Les images sont des Blobs PNG (sans perte, ce qui préserve les cellules des secrets visuels), dans le store IndexedDB `photos` (base `agi-r` v2), sous la clé `disquette#révision`.
   - Le point de reprise et les Blobs sont écrits dans **une seule transaction**. Les Blobs qui ne sont plus référencés sont supprimés dans la même transaction : aucune accumulation de photos remplacées.
   - Une sauvegarde v2 est migrée : sa mémoire photo va sur la première disquette photo de la campagne, puis elle est réécrite en PNG.
6. **Photo d'une projection.** Prendre une photo pendant que le projecteur est allumé recopie dans la nouvelle photo les images et le code de la photo projetée (`projectedInFrame`).
   - Caméra et projecteur partagent l'axe de la tête : la projection est centrée dans le cadre, à l'échelle rapport de prise / rapport de projection.
   - Une option **exposition fixe** évite que l'exposition automatique ne détruise l'information d'une photo à la suivante.
   - Il n'y a jamais de lecture et d'écriture d'une même texture : la photo et la diapositive sont des canvas 2D distincts.
7. **Campagne.** Une disquette photo voyageuse (`photo-floppy`) est posée dans le coin sud-ouest de l'atelier. Elle est facultative : le chargement le plus lourd possible reste de trois objets, sous la limite de quatre.

## Conséquences

- La console AGI-R n'affiche pas encore la photo d'une disquette photo insérée.
- L'annulation n'est pas sauvegardée : après un rechargement, il n'y a plus de photo précédente.
- La recopie d'une projection ignore le trapèze. Elle suppose aussi que la projection est visible, ce qui est une décision géométrique et non une lecture de pixels.
- Lab et Studio ne sauvegardent pas les photos : seule la campagne a un point de reprise.
