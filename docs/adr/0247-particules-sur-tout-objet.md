# ADR 0247 — Les particules sont un réglage de l'objet posé

Date : 2026-12-24. Statut : accepté. Demande de greg. Détail : [docs/175](../175-particules.md).

## Décision

1. Les particules sont un champ facultatif de toute entité, réglé dans Construire. Meshs donne le réglage de départ d'un asset ; Animer n'en décide que le débit.
2. Un seul lot par pièce les dessine, écrit par le processeur et chargé à la demande.
3. Les particules des machines ne sont plus des morceaux de leur modèle, mais des valeurs d'origine que l'auteur change ou retire.

## Pourquoi

Un mur ou un meuble du kit n'a ni asset ni clip : placer le réglage dans Meshs ou dans Animer seul l'aurait refusé à la plupart des objets. Des formes opaques évitent le tri et la transparence, chers sur un vieux PC : d'abord des billes, puis des images découpées, dix fois moins de triangles (PARTICULES-2).

## Conséquences

Aucune montée de schéma. Orchestrer lit les mêmes données que le jeu, donc rien n'est caché. Les machines perdent quelques dizaines de triangles.

## Retour arrière

Retirer la ligne `particles` de `visuals.ts` éteint le dessin sans toucher aux niveaux.
