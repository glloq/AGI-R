# NB-1 et NB-2 : Neural Boot V77 devant le jeu (+24,5 ko)

- Quoi : le moteur du mini-monde de démarrage (`src/loading/neural-boot/engine.js`, extrait de la référence V77 validée, styles et balisage compris) et son contrôleur (`index.ts`) : 23,4 ko gz pour la page d'entrée `game-*.js`, plus 1,1 ko d'aide au préchargement de Vite. Le reste du jeu n'a pas grossi (session +0,1 ko : la retenue jusqu'au transfert).
- Combien : jeu 411,7 → 436,2 ko gz au total (cible 450, limite 500). Avant la première image il ne reste que **25,2 ko** (au lieu de 411,7 ; le reste : lecture des réglages du boot dans le manifeste, NB-2) : tout le moteur, Three.js compris, est importé juste après la première image du boot.
- Mesure honnête : `tools/bundle-budget.mjs` compte désormais l'entrée **et** ce qu'elle importe aussitôt (`import('./game-runtime')`), pour que le passage en import différé ne fasse pas baisser le chiffre artificiellement.
- Pourquoi pas à la demande : c'est précisément la seule chose qui doit arriver avant tout le reste. Le boot est déjà minimal (aucune image, police, son ou dépendance ; sons synthétisés), et sa référence `public/demos/AGI-R_NeuralBoot_V77_runtime.html` pèse elle-même 25,6 ko gz.
- Piège : pas d'`await` de haut niveau dans `src/game.ts` : il fait éclater le moteur importé en 87 fichiers (+12,5 ko gz).
- Pistes : minifier `engine.js` (déjà compact) ne rapporterait que ~1 ko ; une langue de texte unique aussi.

Mise à jour du 2026-12-13 (fusion sur main, avec NB-3 et le boot du Lab) : main 427,0 → **452,3 ko gz** (+25,3 ko, toujours le seul boot ; 454,7 après la fusion de l’atelier ZIA et des mini-jeux), soit 2,3 à 4,7 ko au-dessus de la cible de 450 et 47,7 sous la limite. Le Lab : 5,6 → 29 ko gz de JavaScript initial (le même moteur, sa version Lab : couleurs et textes seulement).
