# 2026-12-27 — LAB-NIVEAUX lot 4 : décompte de la course

Demande de greg : le décompte à l'écran manque au modèle « course » d'Orchestrer. Le modèle écrit maintenant « 3, 2, 1, GO ! » au départ et montre le temps restant au joueur (champ `hud` et message `big`, venus du niveau 02). Détail : docs/200, § Lot 4.

- Schéma : rien de nouveau. Une course déjà posée dans un niveau ne change pas : retirer l'énigme et la remettre pour avoir le décompte.
- Complexe : non modifiée (outil du Lab seulement).
- Tests : `tests/lab-niveaux-2.test.ts`, `tests/e2e/lab-niveaux.spec.ts`.
