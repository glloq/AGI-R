# 2026-12-27 · Niveau 02 · Leçon de photo, Z-PET, CLERK

Branche `claude/project-thread-oyd9at` (PR 560, validée par greg le 2026-12-27).

- **Photo** : leçon pas à pas devant les symboles du test 05 (docs/198). Nouvelle opération de capacité `teach`, champ facultatif `taught` dans la sauvegarde : pas de montée de schéma.
- **Z-PET** (docs/199) : sur un socle dans la réserve ; il se tait pendant SIMONE, danse quand elle est satisfaite.
- **CLERK** : reprise de la PR 572 (une pose par image).
- **Fin** : le conduit continue derrière un fond invisible. **Test 04** : la planche 2 demande le cou télescopique.

## Vérifié

- `tests/photo-lesson.test.ts`, `tests/niveau-2.test.ts`, `tests/capability-hud.test.ts`, suite unitaire entière.
- À l'image, quatre étapes au clavier (1280 × 720) et au doigt (téléphone simulé couché).

## Limites

- Fluidité non mesurée sur une vraie carte graphique.

## Téléphone ouvert par les questions (TEL-2)

- La question du présentoir (test 05 B) attend que R-01 soit retourné voir et revenu au pupitre : elle ouvre le téléphone toute seule.
- Téléphone couché : la fenêtre est plus haute et plus large, la question reste visible au-dessus de ses réponses.

## Sortie de la boîte

- Demande de greg : R-01 lève la tête tout seul en sortant de sa boîte. Il se déplie donc en tank dès qu'il en est sorti (`start: 'tall'`, capsule sans `standUp: false`).
