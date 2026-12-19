# COMPOUI · Compteurs et refus — 18 décembre 2026

Base aeeb6ec3. Dans Sons → Création → Composer un son, déplier la ligne sous les pistes pour lire la règle des répétitions. Le compteur présente les blocs sur 8, les lectures sur 32, la fin du montage et les pistes. Le zoom indique la durée affichée. Les valeurs proviennent des constantes du format et du calcul de durée du montage. Aucun changement du lecteur, de Parlé ou du niveau.

Le champ Fois suit le bloc actif même sur une piste partagée. Les refus distinguent collision, départ au-delà de 4 s, maximum de 16 lectures par bloc, plafond global, blocs ou bibliothèque. Le clavier et le glisser préservent le départ si la destination est hors limites.

- npm run build, npm run typecheck, npm run lint, node tools/bundle-budget.mjs --check réussis. Avertissement Vite de taille de modules. Voir docs/couts/lab.md.
- Vitest run --testTimeout=20000, 4 356 réussites, deux tests ignorés.
- Premier essai Chromium lancé en parallèle du build interrompu par un délai sur Création. Sur le build terminé, Playwright local sons-budget, sons-groupe et sons-timeline, 22 réussites avec deux workers et délai de 90 s. Paire /pa/, refus de collision, de départ, de 17 lectures sur un bloc et de duplication à 32 lectures, contrôle du pied et de la sélection à 430 px, sauvegarde et réouverture. Suite navigateur intégrale et PC modeste non qualifiés.
