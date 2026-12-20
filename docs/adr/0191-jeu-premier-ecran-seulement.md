# ADR 0191 : le jeu ne charge d'avance que ce que demande la première image

- **Date** : 2026-12-20 (lot OPTIM-2, docs/119)
- **Contexte** : le jeu pesait 473 ko gzip de JavaScript initial pour une cible de 450 ko (greg).
- **Décision** : un module qui ne sert pas à la première image d'une salle (son, mécanismes rares,
  aides d'édition) est importé dynamiquement. S'il sert à tous les niveaux (le son), le jeu le
  demande dès son départ, en parallèle du niveau, et un remplaçant sans effet tient sa place les
  quelques images avant son arrivée ; sinon il rejoint les familles à la demande (ADR 0101 DP4).
- **Deux constructions** (OPTIM-2c) : le jeu et le Lab sont construits l'un après l'autre
  (`--mode game`, `--mode studio`) ; ensemble, leurs chunks communs portaient dans le jeu ~25 ko
  d'exports dont seul le Lab se sert.
- **Conséquences** : le chiffre de `budget:game` baisse sans rien retirer ; le Lab attend ces modules
  à son ouverture (`loadStudioFamilies`) pour rester identique au jeu.
