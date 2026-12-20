# 119. Ramener le jeu sous 450 ko (lot OPTIM-2)

Demande de greg (2026-12-19) : le jeu sans le Neural Boot pesait **473 ko** gzip de JavaScript
initial (`npm run budget:game`), au-dessus de la cible de 450 ko (limite 500). Règle du lot : rien
ne change à l'écran ni en jeu ; ce qui ne sert pas à la première image d'une salle arrive à la
demande (ADR 0191).

## Où va le poids (mesure du 2026-12-19, main 039b44e, `npm run budget:parts`)

| Partie | ko gz | Remarque |
|---|---|---|
| three | 107,4 | bibliothèque, déjà élaguée par le bundler |
| contenu (schémas, zod 11,8) | 104,6 | validé au chargement du niveau |
| jeu-interface (session, son, HUD) | 70,5 | dont lecteur de sons 11,9 |
| moteur-monde | 57,0 | `world.ts` 28 ko, photo et optique ~12 ko imbriquées |
| rendu-kit, rendu-vue, robot, lumière | 103,6 | |

## Lots

- **OPTIM-2a** : le lecteur de sons (`audio/sound-player.ts` et ses voix, chunk de 11,9 ko) passe en
  import dynamique (`audio/sound-loader.ts`). Le jeu le demande dès son départ, en parallèle du
  niveau ; une session créée avant son arrivée est muette (`silentSounds`) puis prend le vrai
  lecteur. Le Lab l'attend avec ses familles (`loadStudioFamilies`). **473,0 → 463,6 ko.**
- Suite (pistes mesurées, à faire dans l'ordre du gain) : photo et optique en famille à la demande
  (~12 ko, niveaux sans projecteur ni capteur photo) ; modèles de la borne d'arcade et des mini-jeux
  (~4 ko) ; aides d'édition de `view.ts`/`session.ts` hors du jeu (~4 ko) ; logique des mots-clés
  de ZIA séparée de son schéma (~2 ko).
