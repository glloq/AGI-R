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
- **OPTIM-2b** : la borne d'arcade (builder et triangles Blender) passe dans le lot de décor 31,
  chargé avec les salles qui en ont une ; ses faces d'écran et de fronton, utiles dès la première
  image, vont dans `content/arcade-cabinet-faces.ts`. **463,6 → 461,9 ko.**
- **OPTIM-2c** : le jeu et le Lab sont construits à part (`vite build --mode game` puis
  `--mode studio`, même dossier). Construits ensemble, leurs chunks communs portaient dans le jeu
  les exports dont seul le Lab se sert (un module partagé est gardé entier pour les deux) : environ
  25 ko gz. **461,9 → 436,4 ko**, Neural Boot 25,7 → 24,8 ko. Le Lab n'a plus de fichier commun
  avec le jeu dans le cache du navigateur (deux produits, ADR 0101 DP1).
- **OPTIM-2d** (demande de greg, 2026-12-20) : photo et optique en famille à la demande
  (`runtime/photo-kit.ts`, famille `photo` de `families.ts`) : faisceaux, miroirs et lentilles,
  projections photo, photos lues. Une salle qui a un mécanisme optique ou photo (miroir, lentille,
  projecteur, récepteur, projecteur fixe, matrice, lecteur photo, capteur de lumière) l'attend avant
  de démarrer ; les autres la reçoivent en parallèle dès le départ du jeu (`preloadFamily`), avant
  que le joueur puisse prendre une photo ou allumer le projecteur ; jusque-là, l'appareil et le
  projecteur refusent l'action. Restent dans le jeu : la tête de lecture (`photo-sight`), l'état du
  projecteur (`robot-projector`), la photo du robot (`robot-photo`), les plafonds (`optics/limits.ts`)
  et le test « a de l'optique » (`optics/has-optics.ts`). **main 437,2 → 431,7 ko** (main avait
  repris 0,8 ko depuis OPTIM-2c).
- Pistes restantes (mesurées, gain exclusif) : lignes de ZIA (`zia-lines`, `cast-lines`, 4,5 ko) ;
  décalques et affiches (`decal.ts`, `artworks.ts`, 5 ko) ; écrans de console (2,9 ko) ; la photo du
  robot (`robot-photo.ts`, 3,3 ko, état partagé entre les salles, gros changement).
