# 0161 — Feuilles de références dans Automatiser

Décision de branche du 15 décembre 2026, réversible avant fusion.

Les auteurs veulent retrouver des mécanismes ensemble après réouverture du fichier. Dupliquer une règle donnerait deux endroits où la modifier. Une préférence du navigateur perdrait ce classement au partage du fichier.

Le champ optionnel `Room.logicSheets` contient au plus 32 feuilles avec identifiant, libellé et jusqu’à 256 références typées par feuille. Les clés des réactions et des liens restent celles des mécanismes natifs. L’éditeur utilise son historique ordinaire. Les anciens fichiers sans ce champ restent lisibles. La suppression de la dernière feuille retire le champ.

La vue Mixte filtre la projection de la logique du niveau. Le jeu supprime les feuilles dans `gameLevel` avant collecte des ressources. Aucun comportement du joueur ne dépend du classement. Retirer le champ permet de revenir au format antérieur en perdant le classement. La lecture par d’anciennes versions du Lab d’un document avec feuilles reste à vérifier.

Preuves dans `tests/logic-sheets.test.ts` et `tests/e2e/automatiser-qualification.spec.ts`. Cette décision ne définit aucune instance partagée.
