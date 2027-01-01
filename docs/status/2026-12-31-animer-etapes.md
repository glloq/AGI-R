# ANIMER-12 : animer un objet par étapes

- **Demande** : greg, 2026-12-31, maquettes validées (« Oui, comme la maquette »).
- **Fait** : [docs/248](../248-animer-par-etapes.md), [ADR 0325](../adr/0325-etapes-lues-dans-les-cles.md). Animer s'ouvre sur l'objet choisi et ses animations ; création par étapes ou tout prêt ; étapes en images avec nom, pose, temps, pause, allure et son ; phrase « Quand… jouer… » ; la timeline entière derrière « Timeline détaillée ».
- **Niveaux enregistrés** : format inchangé.
- **Poids du jeu** : inchangé, tout est dans le Lab.
- **À tester en direct** : `/AGI-R/Lab/complexe`, atelier Animer. Choisir un objet, « + Nouvelle animation », « Commencer par sa pose actuelle », « + Étape », le déplacer dans la vue, « ▶ Voir ».
- **Tests** : voir la pull request. Nouveaux : `tests/animer-etapes.test.ts`, `tests/liens-8.test.ts` (ce qui lance une animation), `tests/e2e/animer-etapes.spec.ts`. Les autres essais d'Animer partent de la timeline détaillée (réglage de départ dans `playwright.config.ts`).
