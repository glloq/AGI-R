# ADR 0032 — Banc optique : chariot, cardan, pince étendue

Date : 2026-12-01. Statut : accepté. Lot O6 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Décision

1. **Montage sur chariot.** Le champ d'entité `mount` (v11) fait suivre à un mécanisme optique le déplacement d'une coulisse (`slider`), c'est-à-dire un chariot sur son rail.
   - La position est calculée par `World.position`, donc la même pour la logique, l'optique et le rendu.
   - Les crans viennent de la manivelle (`stops`) ou du levier qui pilote la coulisse.
   - Un seul niveau de montage. Le mécanisme monté n'est ni solide, ni saisissable, ni lui-même une coulisse.
   - Une coulisse qui porte une optique devient une commande optique pour la détection des cycles.
   - Les identifiants suivent les prefabs, les salles de présentation et la duplication.
2. **Miroir à cardan.** `mirror.gimbal` (v11, axe Y) ajoute l'entrée angulaire `tilt` : tangage autour de l'axe horizontal du miroir.
   - Le repère optique (`gimbalFrame`) et le visuel (ordre d'Euler YXZ) sont calculés à partir des mêmes valeurs.
3. **Pince.** Elle accepte et fait tourner par pas de 15° les optiques non solides de 24 cm au plus : miroirs, lentilles, séparateurs, prismes et diaphragmes d'axe Y, ainsi que les filtres. L'angle est gardé à la pose.
4. **Pas de physique de support.** Rail, chariot et supports sont des contraintes cinématiques déjà existantes (coulisse, manivelle, levier).
5. **Assets** : `optical-rail` (gradué), `optical-carriage`, et la `optical-table` existante. Pièces du catalogue : chariot, miroir à cardan, lentille à saisir.

## Conséquences

- Le socket « support » qui garderait l'objet inséré actif optiquement n'a pas été ajouté. La pince et le montage sur chariot couvrent le banc. Un socket cache toujours son objet.
- Le champ `mount` se règle en JSON dans le Studio : l'inspecteur n'a pas encore de sélecteur de chariot.
