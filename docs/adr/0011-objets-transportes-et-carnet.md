# ADR 0011 — Objets transportés entre salles et carnet du robot

Date : 2026-11-30. Statut : accepté.

## Contexte

Le lot P6 demande un objet obtenu dans une salle et utilisé dans une autre (« item différé »), ainsi qu’un carnet. Jusqu’ici, chaque salle gardait son propre inventaire. Un module ramassé restait lié à sa salle, et aucun indice rencontré n’était consigné.

## Décision

1. **Identité par clé, données dans chaque salle** : un item déclare `carry: { key, home }`. Les salles qui partagent une clé décrivent le même objet. Une seule salle le possède au départ (`home: true`), ce que le manifeste vérifie. Les autres le déclarent absent (`home: false`), ce qui permet à leurs socles de l’attendre sans règle spéciale dans le moteur.
2. **État** : chaque monde sait quels objets transportés sont ailleurs (`away`, champ facultatif de l’instantané de salle). La `Journey` porte le sac du robot pour les salles qui ignorent l’objet. Le point de reprise v2 gagne `bag` et `notes`, avec des valeurs par défaut : aucune nouvelle version n’est nécessaire.
3. **Invariant** : un objet se trouve à un seul endroit (une salle ou le sac). Une restauration qui le viole est refusée en bloc. Le redémarrage d’une salle le préserve : ce qui est ailleurs reste ailleurs, et ce que le robot avait apporté lui est rendu.
4. **Carnet** : un module pur (`runtime/notebook.ts`) ne note que du texte tiré des données (question et indice de terminal, réponse acceptée, disquette lue, texte d’un indice photographié). Les indices photographiés sont repérés par la géométrie (`photographedClues`), jamais par les pixels. Une note par élément, sans doublon, 60 notes au plus. L’interface est une boîte de dialogue modale (touche N) commune au Player, au Lab et au Studio.

## Conséquences

Les salles existantes ne changent pas. Une campagne peut créer des allers-retours (fusible de la salle des relais vers le cœur). Le carnet ne garde pas d’image, pour limiter la sauvegarde IndexedDB. Restent à faire : l’affichage 3D d’un objet transporté, un playtest humain et l’usage du carnet pour des indices progressifs.
