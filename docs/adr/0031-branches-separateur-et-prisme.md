# ADR 0031 — Branches de faisceau : séparateur et prisme

Date : 2026-12-01. Statut : accepté. Lot O5 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Décision

1. **Mécanismes v11.**
   - `splitter` : un plan semi-réfléchissant tourné par son entrée angulaire. Il renvoie la part `reflect` (0,05–0,95) et laisse passer le reste.
   - `prism` : il tourne la lumière de `deviation` autour de son axe haut. `dispersion` écarte les couleurs d'un laser : le rouge moins, le bleu plus.
2. **Lasers.**
   - Le traceur suit une **file de faisceaux**, de façon déterministe : la branche transmise d'abord, puis les branches mises en attente.
   - Il y a **8 branches au plus par source**, dans tous les profils, et toujours 4 réflexions au plus par branche. Au-delà, la branche n'est pas créée.
   - Chaque branche porte son intensité : un séparateur 50/50 donne 0,5 et 0,5.
   - Un prisme dispersif découpe un faisceau blanc en trois faisceaux d'un seul canal.
3. **Photo.**
   - Le séparateur donne une image comme un miroir, avec sa part de lumière. La lumière directe le traverse : son maillage ne porte pas d'ombre.
   - Le prisme fait tourner **toute la projection** autour de son centre (rotation rigide). Il n'y a **pas de dispersion d'une photo** : elle demanderait trois spots à ombre, hors budget (docs/27 § 3, point 5).
   - Le lecteur photo suit la lumière transmise par un séparateur.
4. **Plaque transparente.** Elle ne fait pas l'objet d'un mécanisme : son décalage latéral est négligeable à cette échelle. On utilise un filtre neutre (`optical-filter.rgb`).

## Conséquences

- Les projections photo restent plafonnées à 3, ce qui limite les combinaisons séparateur, miroir et lentille d'une même photo.
- Le modèle du prisme est à déviation constante : elle ne dépend pas de l'incidence.
- Le prisme dévie toujours vers sa base, quel que soit le côté d'où vient la lumière.
- Une couleur seule (après un filtre) tourne de son propre angle, comme dans un faisceau blanc.
- Au-delà du plafond, la part réfléchie d'un séparateur n'est ni tracée ni retirée.
- Tourner un prisme d'axe Y ne change pas sa déviation.
