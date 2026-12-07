# ADR 0118 — Gestes de R‑01 gardés par les modifications, fichier d'animations v2

Date : 2026-12-06. Statut : accepté. Documents : docs/36 § 12.7, docs/40 § 10. Suite de l'ADR 0112 (gestes).

## Contexte

Les gestes de R‑01 (`animations.gestures`, schéma de salle v48) sont rangés à côté des clips et des caméras. Plusieurs fonctions réécrivaient les animations d'une salle en ne reprenant que `{ clips, cameras }`, et perdaient donc **tous les gestes** en passant :

| Action de l'auteur | Fonction |
|---|---|
| supprimer un objet animé (Construire) | `removeEntityReferences` |
| supprimer une animation lue par un bloc | `removeClip` (passe par la précédente) |
| donner les pistes d'un objet à un autre | `reassignEntity` |
| supprimer une caméra virtuelle | `removeCamera` |
| poser ou retirer une ambiance (Construire) | `setAmbiance` |
| importer un fichier d'animations | `importLibrary` |

Rien ne le signalait : la salle restait valide tant qu'aucune action « Geste » ne visait un geste perdu ; sinon l'action devenait « (absent) ». Par ailleurs, le fichier d'échange `agi-r-animations` (v1) ne portait pas les gestes : une animation qui fait faire un geste arrivait dans une autre salle sans lui.

## Décision

1. Toute réécriture des animations part de l'objet existant (`{ ...animations, clips, cameras }`) : ce qu'elle ne touche pas passe tel quel. Une suite de tests (`tests/animation-gestures-kept.test.ts`) appelle chaque fonction ci‑dessus sur des animations avec gestes.
2. Le fichier `agi-r-animations` passe en **version 2** : champ `gestures` (0 à 16). Un fichier v1 reste lu (aucun geste). L'export écrit la v2.
   - « Exporter cette animation » emporte les gestes joués par ses pistes Robot (et par les clips qu'elle entraîne) ; « Exporter la bibliothèque » les emporte tous ; un geste s'exporte seul depuis Robot › Gestes.
   - À l'import, un identifiant de geste déjà pris est renommé (`gestureIdOf`) et les actions « Geste » du fichier suivent. Une action vers un geste ni dans le fichier ni dans la salle est retirée et signalée. Au‑delà de 16 gestes dans la salle, le surplus est nommé et n'est pas importé (jamais de salle invalide).
3. Un seul chemin d'import (`apps/animation-editor/library-import.ts`) pour la bibliothèque et pour le volet des gestes.

## Conséquences

- Les salles déjà abîmées (gestes perdus avant ce correctif) ne sont pas réparées : les gestes perdus ne sont plus nulle part. Le brouillon de secours (ADR 0117) ou un export antérieur peuvent les rendre.
- Une application qui ne connaît que la v1 refuse un fichier v2 (`version` littérale) : elle n'existe pas hors de ce dépôt.
