# ADR 0160 — Aperçus jouables par branche, publication dès le build, suite complète sur la PR

Date : 2026-12-13. Statut : accepté (priorité n° 1 de greg, docs/90).

## Contexte

`main` était rouge sur un tiers de ses suites complètes (combinaisons de lots vues après la fusion) et
le site ne se publiait qu'après une suite complète verte : greg attendait de 30 min à 1 h 30 pour
tester une fusion, et ne pouvait jamais tester une branche avant sa fusion. Le dépôt est sur un compte
personnel : pas de file de fusion GitHub (organisation requise).

## Décisions

1. Le site Pages est assemblé à chaque build réussi (lint, types, unitaires, build) : `main` à la
   racine, chaque branche récente non fusionnée sous `apercu/<branche>/`, une page d'index `apercu/`.
2. Un aperçu est construit avec sa propre base (`AGI_R_BASE`) et un préfixe de stockage
   (`AGI_R_STORE_PREFIX`) : localStorage et IndexedDB d'un aperçu ne touchent pas ceux du site publié.
3. La publication n'attend plus les tests navigateur ; leur résultat reste dans Actions et sur l'index.
4. Une PR prête joue la suite complète sur le commit de fusion avec `main` ; les pushs de sa branche
   ne jouent plus la suite légère. Brouillon = suite légère.

## Conséquences

- Le site publié peut porter un `main` dont un test navigateur échoue (comme avant pour le Lab en local).
- Un aperçu pèse ~9 Mo ; 12 au plus, soit ~120 Mo par déploiement, sous les limites de Pages.
- Une PR prête coûte une suite complète (10 runners) par push : ouvrir la PR à la fin du lot.
