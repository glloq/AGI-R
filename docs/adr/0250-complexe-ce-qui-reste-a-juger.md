# ADR 0250 · Complexe ne garde que ce que greg n'a pas validé

Date : 2026-12-24. Statut : accepté. Lot COMPLEXE-3, docs/178.

## Contexte

Chaque lot ajoute sa démonstration à Complexe et rien n'en sortait : 241 objets, 207 % du budget « PC modeste ». greg y teste les nouveautés et veut aller plus vite.

## Décision

Une partie que greg a explicitement validée quitte `complexe/parties/` pour `tests/fixtures/maps/complexe-valides/`. `complexeOf(plan, id, parties)` assemble la carte ; le niveau de test `complexe-valides` remet les parties validées sur la carte courante, pour que leurs tests jouent toujours.

## Conséquences

Ces parties ne sont plus livrées avec le Lab. Leurs essais restent dans la suite unitaire. Sans oui explicite de greg, une partie reste dans la carte.
