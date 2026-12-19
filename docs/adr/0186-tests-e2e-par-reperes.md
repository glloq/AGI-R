# 0186 — Les tests e2e visent les contrôles par des repères data-*, les mots sont vérifiés une fois

Décision du 19 décembre 2026 (docs/114, lot TESTS-5, demande de greg du 19 décembre).

Les scénarios Playwright visaient les boutons par leur nom affiché (`getByRole(…, { name })`) :
renommer un bouton cassait une dizaine de fichiers et ouvrait autant de conflits avec les autres
fils. Désormais un scénario passe par `tests/e2e/ui.ts`, qui range les repères `data-*` du Lab sous
des clés stables ; `tests/e2e/libelles.spec.ts` vérifie une seule fois que chaque repère porte le nom
attendu (ce que lisent l'auteur et un lecteur d'écran) ; `tests/e2e-reperes.test.ts` refuse le
retour des noms déjà convertis.

Écarté : `getByTestId` avec un attribut `data-testid` ajouté partout — le Lab a déjà ses repères
(utilisés par son propre code), en ajouter un second double le balisage sans rien protéger de plus.

Revenir en arrière : les repères n'enlèvent rien ; un scénario peut toujours viser un nom, le
garde-fou dit lesquels sont déjà couverts.
