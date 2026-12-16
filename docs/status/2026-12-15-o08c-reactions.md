# O08c · Copier les réactions locales · 15 décembre 2026

Suite de f4217e7a. Dans Complexe, choisir une réaction locale et sélectionner tous ses objets dans Câblage avancé. Ouvrir Maj+F10 puis l’aperçu. Vérifier les exclusions avant d’activer l’option. Ctrl+D conserve son comportement antérieur. [Guide](../42-guide-automatiser.md).

Le candidat inclut les objets et les fils de duplicateMontage. Pour les réactions retenues, retargetReaction attribue de nouveaux identifiants et remplace les références aux objets dans les déclencheurs, conditions et étapes. Le commit reste soumis aux validations du Lab. Une limite atteinte refuse le lot de réactions entier et laisse la copie simple disponible.

Les réactions avec commandes externes, mémoire, message, verrou ou ressource à réaffecter sont écartées. Le remappage de ces références reste à concevoir par type. Aucun ajout à Room. Le dernier build mesure 447,9 ko JS gzip hors boot et 473,7 ko avec boot. Le module différé Automatiser atteint 101 261 octets gzip. Les variations de quelques octets entre builds ne démontrent aucun gain de performance.

## Tests

Le premier contrôle TypeScript a détecté des enfants facultatifs incompatibles avec dialog.append. Le dialogue utilise désormais uniquement des éléments ou du texte. Le scénario Playwright de copie locale a réussi en 43,2 s sur Chromium logiciel. Les trois tests ciblés montage-reactions ont réussi, y compris les deux exécutions de World. Le test utilise une salle adaptée. La revue de Complexe par un auteur et les mesures sur ancien PC restent ouvertes.

Lint, typecheck, build et budget réussis. Vitest complet avec trois workers et délai de 30 secondes, 392 fichiers, 4 297 tests réussis et 2 ignorés. Sur le dernier build, les cinq scénarios montage de mesure-o03 ont réussi en 1,2 min sans relance. La répartition des 544 tests navigateur sur dix groupes est vérifiée. La suite intégrale navigateur reste à exécuter.
