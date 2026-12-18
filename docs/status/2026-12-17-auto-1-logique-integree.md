# AUTO-1 · logique intégrée des objets dans Automatiser (2026-12-17)

Fil « Améliorer l'onglet Automatiser » (docs/97, questions 920-939). Principe de greg : aucune logique cachée.

- **Fait** : nouvelle section « Intégré aux objets » dans Logique du niveau (`src/content/builtin-logic.ts`, lue par `level-logic.ts`). Elle dit en phrases ce que font seuls les objets posés : dalles piégées (effondrement, `trap.on` sur un interrupteur), plateformes mobiles (`route` cycle/auto/signal), tremplins (`spring`), convoyeurs et escalators (`conveyor`), capsule (départ, recharge). L'objet suivi (`on`) est compté : filtrer sur l'« Interrupteur de la dalle » montre les deux dalles qu'il commande. Une mémoire lue par un objet n'est plus signalée « rien ne la lit ». Une source disparue est signalée dans « À vérifier ».
- **Clic sur une ligne** : ouvre Construire sur l'objet (sa fiche, où le comportement se règle).
- **Complexe** : 9 objets listés (3 volées d'escalator, capsule, plateforme mobile, 3 dalles, tremplin). Pas de changement de la carte.
- **Pas de schéma touché**, code du Lab seulement (pas de poids ajouté au jeu).
- **Tests** : `tests/builtin-logic.test.ts` (Complexe) ; Vitest complet 406 fichiers / 4 341 tests ; `logique-niveau.spec.ts` 16/16 (le cas « guide compact » 1024×600 dépasse parfois l'attente locale de 5 s au chargement de Complexe, il passe seul ; la CI attend 10 s).
- **À tester** : Complexe → Automatiser → Logique → section « Intégré aux objets » ; cliquer « Tremplin » → Construire s'ouvre sur sa fiche ; Arborescence → choisir « Interrupteur de la dalle » → Logique montre les deux dalles.
- **Suite** : AUTO-2 inspecteur à droite, AUTO-3 capacités à gauche, AUTO-4 graphe unique (docs/97).
