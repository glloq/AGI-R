# COMPOUI · Déplacement groupé — 18 décembre 2026

Base 43bc3f1a. Dans Sons → Création → Composer un son, placer deux blocs ou une syllabe. Cliquer un départ puis Ctrl + clic sur un autre. Au clavier, Tab puis Ctrl + Espace sur chaque départ. Glisser un membre ou utiliser ← → (10 ms, Maj 100 ms) et ↑ ↓ (piste visible voisine). Alt conserve le geste fin de la timeline. Échap sur un départ désélectionne. L’aide est repliée dans l’inspecteur.

Les départs sont translatés ensemble au millième. La première occurrence entraîne toutes ses répétitions. La deuxième conserve son rôle de réglage de l’intervalle. Une destination hors piste ou hors de 0 à 4 s, ou une collision avec une occurrence étrangère, invalide tout le déplacement. Les fantômes deviennent rouges. Ctrl + Z et Ctrl + Y réévaluent le groupe complet avant application. Seules les nouvelles positions sont enregistrées. Le groupe est temporaire, l’inspecteur reste individuel. Pas de modification de Parlé, du format ou du lecteur.

- npm run typecheck, npm run lint, vite build (avertissement sur certains modules volumineux), node tools/bundle-budget.mjs --check réussis. Mesures dans docs/couts/lab.md.
- Vitest run --testTimeout=20000, 4 356 réussites et deux tests ignorés. Test de projection sur pistes non consécutives, collision sur la seconde répétition, bords et retour devenu impossible.
- Chromium local sur build Vite, Playwright sons-timeline et sons-groupe, 21 réussites avec deux workers et délai de 90 s. Déplacement de la paire /pa/, écart de 23 ms, refus sans mutation, clavier, historique, sauvegarde et réouverture. La suite navigateur intégrale et les mesures sur PC modeste restent hors de cette vérification.
