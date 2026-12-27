# 2026-12-27 · LAB-NIVEAUX-1 · Des morceaux des niveaux 1 et 2 refaits dans le Lab

Détail : docs/200. Pour l'auteur : un conduit peut finir le niveau d'un clic, une zone couvre toute la pièce, la phrase d'une IA se lit en entier, une porte à deux vantaux est un seul objet, et une vingtaine de gênes en moins.

Lot 2 : modèles « Une course chronométrée », « Un Simon à quatre touches », « CLERK… montre la sortie » (Orchestrer) et « Examen » (ZIA) ; les objets d'une énigme se changent ou se retirent d'un coup.

Lot 3 : un dialogue se crée depuis Orchestrer et s'ouvre dans ZIA ; le repère d'une caisse se change avec les objets de l'énigme ; de loin, le « + » d'un conduit ne prend plus le clic.

- Schéma : rien de nouveau, aucune migration. Aucun code propre à un niveau.
- Complexe : non modifiée (rien de nouveau en jeu, seulement des outils).
- Tests : `tests/lab-niveaux.test.ts`, `tests/lab-niveaux-2.test.ts` (la course et le Simon joués jusqu'au bout), `tests/e2e/lab-niveaux.spec.ts`.
