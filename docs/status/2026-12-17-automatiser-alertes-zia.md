# Automatiser · fausses alertes des messages ZIA (2026-12-17)

Fil « Améliorer l'onglet Automatiser », relance après la refonte de greg (PR 231).

- **Fait** : l'index de Logique (`src/content/level-logic.ts`) compte comme envoyeurs les choix d'une étape ZIA (`choices[].send`) et les mots-clés de ZIA (`ziaKeywords.entries[].send`).
- **Effet sur Complexe** : « À vérifier » passe de 8 à 2 alertes. Les 7 « attendu, mais rien ne l'envoie » des messages zia-* disparaissent. Il reste 2 alertes réelles : « zia-code-demande » envoyé sans réaction qui l'attend, et la mémoire « Réussi : Écran Taquin » que rien ne lit.
- **Test** : `tests/level-logic.test.ts` (choix ZIA + mot-clé).
- **À tester en direct** : Complexe → Automatiser → Logique → « À vérifier (2) » ; dans Messages, « zia-oui » affiche « envoyé par réaction « ZIA salue R-01 » ».
- **Suite** : liste des manques dans le fil (logique cachée des objets posés, listes en double, déclencheurs ZIA en « toutes les 2 s ») ; greg précise ce qui le gêne le plus (question 920).
