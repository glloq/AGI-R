# 0044 — Modèles importés : visuel seul, manifeste validé, mécanisme articulé déterministe

Date : 2026-12-02. Conception et guide : [docs/37](../37-modeles-importes.md).

## Contexte

Le pipeline Blender (P3, [docs/05](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/05-blender.md)) savait remodeler une salle entière (GLB par `agirId`) ou les assets existants du kit (pack). Un auteur ne pouvait ni **ajouter** un objet nouveau, ni faire bouger une **partie** d’un objet, ni jouer une **animation** de Blender. Les ancres, les pivots, le mapping manuel et l’annulation d’un réimport manquaient aussi.

## Décision

- **Un modèle importé est un visuel.** Les entités le désignent par `importedModel: 'mdl-…'` (schéma v19, migration v18 → v19 sans autre changement). Collision, interaction et signaux restent dans le JSON. Sans le modèle, le kit dessine l’entité.
- **Manifeste de données validé** (`modelManifestSchema`, zod), jamais de code. Il contient :
  - la taille et le centre mesurés ;
  - l’usage ;
  - les collisions `COL_` (fractions de la boîte) ;
  - les pièces mobiles (nœud, tourne ou glisse, axe local, course, entrée, durée, positions) ;
  - les clips (nom, lecture `in`, `value` ou `loop`).

  Les octets d’origine et le manifeste sont stockés dans IndexedDB (`agi-r-assets` v3, magasin `models`) et revalidés à chaque chargement.
- **L’usage donne un mécanisme existant** (décor, objet, interrupteur, porte, coulisse, levier, manivelle) dont le modèle entier est le visuel. Il ne crée aucun nouveau comportement de jeu.
- **Un seul nouveau mécanisme, `articulated`**, à ports fixes `in` (oui/non) et `value` (nombre). Les ports restent statiques par type, la validation des liaisons ne change pas. Il n’a aucun effet logique. Ses pièces et ses clips suivent les entrées au temps de simulation, avec un lissage déterministe (`eased`) : le rejeu reste exact, et rien n’est rendu au repos.
- **Échanges avec Blender sans perte.** Le manifeste voyage dans les extras du GLB (`agirModel` en chaîne JSON, `agirPart` sur les pièces). Ces extras sont écrits par réécriture du seul bloc JSON, et les propriétés personnalisées de Blender les gardent.
- **Réimport non destructif.** Un diff pur relie les pièces par `agirPart`, puis par nom. Une référence cassée bloque le remplacement jusqu’à son mapping ou son retrait. Les réglages de l’auteur et les objets posés ne changent pas. Une version précédente est gardée.
- **Priorité des visuels** : GLB de salle > modèle importé > pack de kit > kit. Les modèles se chargent après la première image, comme le pack.

## Conséquences

- Les salles v18 restent valides. Le paquet de salle passe en v2 (images et modèles) et lit toujours le v1.
- Les collisions des pièces mobiles ne sont pas modélisées (AABB seulement). Les nœuds `INT_`, `SOCKET_`, `ANCHOR_` et les LOD sont signalés et ignorés.
- Les fixtures sont générées par Blender (`tools/blender/make_model_fixtures.py`). L’addon et l’aller-retour sont vérifiés avec le module `bpy` 5.3 quand `AGI_R_BLENDER` est défini.
- Rien n’est encore mesuré sur matériel ancien. Les budgets (8 000 triangles, 24 maillages) restent à confirmer par le protocole B01–B06.
