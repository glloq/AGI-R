# 2026-12-28 · Obstacles qui tournent avec leur objet

Demande de greg du 2026-12-28 (point 1 de sa liste). [docs/224](../224-obstacles-qui-tournent.md), ADR 0296. Branche `claude/project-thread-3fyary`. Aucune question posée (plage 3500-3519).

## Fait

- L'obstacle d'un solide simple tourne avec lui : il arrête R-01 là où on le voit, s'arrête devant lui et devant les caisses, l'emporte quand il tourne à plat.
- Lab : l'avertissement d'Animer ne reste que là où l'obstacle ne tourne pas.
- Complexe : barrière et pale dans le local perché (2 objets de plus).

## Tests

- `tests/turned-obstacles.test.ts`, `tests/complexe-obstacles-tournants.test.ts` ; cas repris dans `animation-advice` et l'e2e `animation-editor`.
- Le garde-fou d'objets de cinq tests de Complexe passe de 250 à 260, comme les autres depuis la PR 624.

## Limites

- Robots mobiles, objets à mécanisme et échelle : la boîte ne change pas.
- Non mesuré sur le PC de greg.
