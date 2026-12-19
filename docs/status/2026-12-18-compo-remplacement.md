# Atelier ZzFX — Remplacer le son

Le 18 décembre 2026 sur COMPOUI, base b9d8812. Dans le Lab, ouvrir Éditer → Sons → Création → Composer un son. Sélectionner un bloc puis « Remplacer le son ». Le bouton de lecture auditionne, le nom valide, Échap quitte le choix. Le sélecteur de piste partage le contrôle et l’historique.

La référence seule change. La durée suit la source, la hauteur et la coupe selon le calcul de la timeline. Le départ reste limité à 4 s, la fin peut dépasser. Les collisions avec un autre bloc et les compositions imbriquées incompatibles avec une coupe ou un fondu sont refusées avant modification. Aucun changement de schéma, du moteur ni de Complexe.

## Tests

- npm run build (TypeScript et Vite), ESLint sur les trois fichiers TypeScript modifiés, git diff --check.
- npm test -- tests/audio-v2-timeline.test.ts tests/audio-v2-zzfx-presets.test.ts (17 réussites).
- Playwright Chromium sur le build local, sons-timeline.spec.ts, filtre « remplacer un bloc|catalogue et inspecteur|composer un son sur la ligne » (3 réussites). Le nouveau test couvre l’entrée Lab, l’audition sans mutation, le conflit, l’annulation, le remplacement par une recette, annuler/rétablir et la réouverture.
- Passe ciblée sur le modal. Suite complète, écoute matérielle et poids du jeu non mesurés.
