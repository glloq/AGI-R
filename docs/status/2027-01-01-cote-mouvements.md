# 2027-01-01 · Le côté des mouvements de R-01

- Demande de greg : les animations de R-01 changent de côté d'une lecture à l'autre, sans réglage visible.
- Fait : « Côté » dans la fiche d'un mouvement de R-01 (Personnages) : au hasard, toujours à l'endroit, toujours en miroir ; par forme comme le reste ; affiché seulement si le miroir change quelque chose. ▶ et le jeu le suivent. Un mouvement modifié se joue comme ses étapes, sauf choix contraire.
- Corrigé au passage : en miroir, les poignets de l'humanoïde tournaient dans le mauvais sens (« Regarde ses mains »).
- Champs nouveaux, facultatifs : `settings.robotMoodSides`, `settings.robotMoodSidesStanding`. Rien de réglé : R-01 joue comme avant.
- Où regarder : `scene=personnages`, onglet Personnages, R-01, « Regarde le joueur » ou « Se gratte la tête ». Rien de neuf dans Complexe : ses réglages restent au hasard.
- Poids : jeu à 448,7 ko au premier chargement (cible 450).
- Tests : typecheck, lint et tous les unitaires (7 591) ; navigateur, ciblé : `personnages` (R-01, boss), `coherence-personnages`, `robot-gestures`, `robot-mood`. La suite complète est laissée au groupe de fusion.
- Reste au hasard, sans réglage : l'écoute, le vertige et l'effort debout, que Personnages ne liste pas.
