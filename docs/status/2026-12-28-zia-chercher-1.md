# 2026-12-28 · ZIA-CHERCHE-1 · Chercher un nœud, en choisir plusieurs

Branche `claude/project-thread-o6503c`, docs/226.

## Ce qui change dans le Lab

- ZIA › Dialogues : « Chercher un mot… » en haut à droite du graphe. Les nœuds trouvés s'éclairent, Entrée passe au suivant, « Ailleurs » ouvre les autres conversations qui portent le mot.
- Maj + clic, un cadre (Maj + glisser) ou le bouton ⬚ : plusieurs nœuds choisis, déplacés ou retirés ensemble, en une seule annulation.

## Schéma, jeu, Complexe

Aucun changement : l'atelier seul est touché. Les conversations de Complexe suffisent pour essayer.

## Tests

- En entier : typecheck, lint, unitaires (7 025 verts).
- Ciblés, l'onglet ZIA seul étant touché : e2e `zia-chercher` (3, nouveaux), `zia-ux`, `zia-dialogues`, `zia-logique`, 21 verts. La suite navigateur complète est jouée avec le groupe de PR avant la fusion.
