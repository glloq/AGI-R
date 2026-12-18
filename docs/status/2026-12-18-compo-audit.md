# COMPOUI · Audit final du 18 décembre 2026

**Prêt.** Base aeeb6ec3. Sons → Création → Composer un son → Parlé → Syllabes. À 430 px, le filtre de famille se réduisait à 12 px derrière Récents. Les volets superposés ont maintenant une largeur minimale de 264 px dans la limite de 70 % de la fenêtre. Le filtre mesure environ 163 px sur Chromium. Après réduction d’une grande fenêtre, replier les volets ouverts par leurs flèches pour revenir au transport.

- Playwright Chromium local, 23 scénarios réussis sur sons-audit, sons-budget, sons-groupe et sons-timeline. À 430 px, Tab et Entrée pour les commandes, édition de Fois, Muet, Solo, volume, Ctrl + Espace sur chaque départ, déplacement, annulation, rétablissement, Échap et reprise du brouillon. Le test contrôle aussi que le centre des commandes est accessible.
- Vitest ciblé, 29 tests réussis (audio-ucs-catalogue, audio-v2-timeline, game-export). Pour /pa pi pu/, six blocs partagent quatre recettes. Deux essais inutilisés sont retirés. TypeScript, lint, Vite et contrôle du budget réussis. Mesure reproductible dans [les coûts Lab](../couts/lab.md). Depuis 524615a6, +3 861 octets gzip pour les trois fichiers de l’atelier et aucune différence dans le JS initial joueur après neutralisation des métadonnées.

**Reste à écouter.** Tester les contrastes /i y u/, /s ʃ/ et /p t k/ avec le [banc aveugle](../../tools/compoui/README.md). Aucune intelligibilité validée.

**Hors périmètre.** Synthèse de texte, nouveau lecteur, modification du format et qualification sur PC modeste. La suite navigateur complète du dépôt n’a pas été rejouée localement.
