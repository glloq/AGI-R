# 2026-12-31 · CHIEN-4 · Le robot chien s'oriente avant d'avancer

- Demande : greg, 2026-12-31 (« le chien marche de biais quand il doit suivre le robot »).
- Cause : `runtime/couriers.ts` laissait avancer un robot vers son prochain point avec jusqu'à 25° d'écart. Mesuré : 21° de biais derrière R-01 qui tourne.
- Fait : il ne se déplace que dans la direction où il regarde (écart mesuré : 0°). Vaut pour tous les robots qui suivent ou portent. Rien à régler, rien de changé dans les niveaux.
- Où regarder : un robot chien, « Suivre et porter » › « Suit R-01 », « Tester », puis tourner autour de lui.
- Limite : il cale ses 3 derniers centimètres sans se tourner.
- Tests : `tests/robots-courier.test.ts` (chien, deux poses, deux vitesses, autour d'un pilier) ; suite unitaire, types et lint en entier.
