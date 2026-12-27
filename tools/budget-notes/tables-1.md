# TABLES-1 (PR 536) : + 1,6 ko avec la PR 535

- **Ce lot : environ + 0,3 ko gz** (mesuré seul, docs/status/2026-12-25-tables-1.md) : le champ `terminal.table` du schéma, le verbe « Monter », les couleurs des tables et l'aiguillage vers la fenêtre. Ils sont lus avant toute ouverture d'une table.
- **Le reste, environ 1,3 ko, vient de la PR 535** (porter, traîner, pousser), que cette branche contient en attendant sa fusion. Une fois la 535 sur main, l'écart repasse sous 1,5 ko.
- Déjà à la demande : la fenêtre commune (5,1 ko gz), chaque table (1,7 à 2,9 ko gz) et le modèle 3D. Un niveau sans table n'en charge rien.
