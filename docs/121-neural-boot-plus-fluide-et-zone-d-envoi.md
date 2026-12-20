# 121 — Neural Boot plus fluide et zone d'envoi autour du cube

Demande de greg (2026-12-20, 1 h) : refaire une passe sur le Neural Boot pour limiter encore les
ralentissements pendant le chargement du jeu, et ajouter près du cube qui tourne une zone (un cercle
rouge ou noir) où le joueur attend : il est envoyé seul dans le monde quand les ressources sont
prêtes, et un message le dit.

## BOOT-1 : moins de gels pendant le chargement

Mesure (tools/boot-bench.mjs, Chromium SwiftShader, processeur ÷4, 3 passes, médianes, gels =
tâches longues avant « niveau prêt ») :

| | tâches longues | durée cumulée | la plus longue | niveau prêt |
|---|---|---|---|---|
| main (039b44e) | 18 | 2 939 ms | 550 ms | 6 183 ms |
| BOOT-1 | 18 | 2 333 ms | 321 ms | 6 236 ms |

Profil (CDP) du plus long gel : la construction de la salle (`startSession`) peignait les images
procédurales des surfaces (moquette 54 ms, dalles, béton, plâtre : ~130 ms à ÷4) dans la même tâche.

- `prepaintSurfaces` (rendering/surfaces/procedural.ts) peint à l'avance les images des surfaces
  nommées par la salle, **une par tranche**, le boot dessinant entre deux (`sliceGap`) ;
  `paintSurface` reprend l'image peinte d'avance une seule fois (pas d'image gardée pour rien : une
  nouvelle passe vide les restes).
- `prepaintRoom` / `roomSurfaceIds` (rendering/surfaces/prepaint.ts) : les matières procédurales
  citées par la salle (toute chaîne `id` ou `id|rugosité|…` du document).
- Appelé par le lecteur (apps/player.ts) seulement derrière un Neural Boot (`bootPacing()`), avant
  la 1re salle et avant chaque salle rouverte par le boot.
- R-01 bêta (rendering/robot-beta.ts) : une tranche de boot entre la lecture du GLB et l'ajustement
  du modèle (deux morceaux de ~100 ms au lieu d'un de ~300 ms à ÷4).

Restent (mesurés, non traités) : l'évaluation des schémas (zod) au démarrage (~0,5 s à ÷4, avant la
salle), la construction de la vue elle-même (~0,3 s), le 1er vrai dessin et les dessins de
réchauffement sous rendu logiciel (SwiftShader : ~150 ms chacun, bien moins sur une vraie carte
graphique). Poids du jeu : +0,3 ko (473,3 ko), boot +0,5 ko (26,3 ko sur 30).

## BOOT-2 : zone d'envoi autour du cube

- Un cercle au sol autour du cube (rayon 2,15 ; la barrière du cube reste à 1,18) : **rouge en
  pointillés** dans le noir avant que le monde soit prêt, **noir** dans la lumière (monde binaire),
  plein et rempli quand la boule est dedans, couleur du thème une fois prêt.
- Boule dans le cercle et lumière allumée + salle prête → capture et envoi automatiques (plus besoin
  de toucher le cube). Entrer dans le cercle après coup envoie aussi.
- Message sous le cercle (`#zoneNote`, `data-state` outside / inside / ready) :
  « Entre dans le cercle : tu seras envoyé automatiquement dans le monde dès que les ressources sont
  prêtes », « Reste dans le cercle : … », « Monde prêt : entre dans le cercle ».
- L'invite de départ devient « Avance avec Z jusqu'au cercle » (au lieu de « vers la lumière »).
- Modifié dans la référence public/demos/AGI-R_NeuralBoot_V77_runtime.html, moteur régénéré par
  tools/neural-boot-extract.mjs (ADR 0193), empreinte mise à jour dans tests/neural-boot.test.ts et
  docs/neural-boot-v77-integration.md.

## Tests

- e2e neural-boot.spec : nouveau scénario « la zone autour du cube… » (fichier de salle retenu, la
  boule attend dans la zone, puis envoi seul sans touche) ; 7/7 verts.
- vitest : 461/463 fichiers ; les deux échecs (mini-jeux-fiche hors repères, solveur de caisses en
  délai dépassé) existent sans ce lot.
- loading.spec:40, :190, :229 échouent en local sur main aussi (sans lien).
