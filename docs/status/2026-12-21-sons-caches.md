# SONS-CACHES : tous les sons des assets visibles et réglables dans Sons (2026-12-21)

Demande de greg (2026-12-21, fil « Montrer tous les sons des assets dans Sons ») : d'anciens assets, comme les tapis roulants, font du bruit en jeu sans apparaître dans l'onglet Sons. Principe : aucune logique cachée.

## Recensement (ce qui sonnait sans être listé)
- **Tapis roulants** (mécanisme `conveyor`) : le jeu leur donne d'office un frottement en boucle (SONS-1) tant que la bande défile, mais l'atelier ne listait que les objets qui sonnent sur un signal. Concernés : convoyeurs d'Industrie, tapis au sol, volées des cages à tapis montant, tapis des conduits (`plan-duct-…-belt-N`).
- **Machines sans son de manœuvre** (animation, assemblage articulé…) avec un « son de machine » (`soundEvents`) ou un bruit de fond : jouées en jeu, absentes de la liste.
- **Sons écrits dans des séquences** : clés « son » des clips d'Animer, étapes « son » des réactions d'Orchestrer et du terminal, sons des clés des gestes de R-01. Joués là où est le robot, sans place sur le plan.
- Déjà visibles et réglables avant : chocs des caisses et des objets (Matières), roulement des chenilles (Matières), sons d'action et chocs de R-01 (nœud Robot), haut-parleurs, ZIA.

## Fait
- Une règle partagée par le jeu et l'atelier : `playsLoop` / `loopKindOf` (`src/content/sound-loops.ts`) ; `session.ts` la lit au lieu de sa condition écrite à la main.
- `isSoundSource` (`source-kind.ts`) : un objet est une source dès qu'il sonne sur un signal, joue une boucle en jeu ou a des phases de machine. Un tapis ou une machine qui ne fait que tourner est de type « Continu ».
- Inspecteur d'un tapis : « Aucun son de manœuvre : le tapis fait son bruit tant qu'il défile », bruit de fond « D'office · Tapis roulant » (écoutable), son de machine, volume (0 = silencieux), portée, transmission.
- Nouveau nœud **« Sons programmés · animations, réactions »** sous « Robot » (`scripted-sounds.ts`) : chaque son écrit dans un clip, une réaction, le terminal ou un geste, rangé par atelier et nommé par son clip/réaction ; changer le son réécrit la séquence, Écouter, Modifier (le son pour tout le niveau).
- Budget des sons : les tapis comptent dans « Sons continus » ; une source à volume 0 n'y compte pas. Conseil complété (« mettre son volume à 0 », « le jeu n'en joue que N à la fois, les plus fortes »).
- Plan 2D : un objet du plan redessiné (volée, tapis de conduit) garde aussi son bruit de fond et son son de machine (`SOUND_FIELDS` de `floor-plan.ts`).
- **Complexe** (`parties/85-sons.ts`) : les volées 1 et 3 du tapis montant à volume 0, comme prévu (« un moteur pour les trois ») ; elles frottaient en cachette. Budget « PC modeste » des sons continus : 4 / 4 (ventilation, volée 2, deux convoyeurs), tous entendus, marqué « Proche de la limite ».
- Pas de champ de schéma, pas de migration, rien d'ajouté au poids du jeu hors une fonction de quelques lignes.

## Tests
- Complets : typecheck, lint, `npm test` (vert).
- Nouveaux : `tests/sons-caches.test.ts` (toute boucle du jeu est une source, tapis « continus », sons programmés trouvés et réécrits, geste), `tests/e2e/sons-caches.spec.ts` (tapis listé et réglé, nœud Sons programmés).
- Mis à jour : `sound-budget.test.ts`, `sound-source-kind.test.ts`, `e2e/sounds-editor.spec.ts` (SO-U2, SO-U4, SO-U5 : listes et comptes avec les tapis).
- Navigateur ciblé : `sounds-editor`, `sons-caches`, `sons-machine`, `sons-budget`, `sons-groupe`, `sons-machines-jeu` verts. Suite complète : CI de la PR.

## Où tester dans Complexe
1. Onglet Sons, arbre « Accueil » : les trois volées et les deux convoyeurs sont listés en orange (Continu) ; cliquer « Convoyeur standard », écouter le bruit de fond, mettre le volume à 0.
2. Nœud « Sons programmés » sous « Robot » : les sons des clips (Animer) et des réactions (Orchestrer) ; changer l'un, puis rouvrir Animer pour voir le changement.
3. En jeu, hall : les convoyeurs frottent quand ils défilent ; dans la cage, un seul moteur pour le tapis montant.

## Limites
- Les sons programmés jouent sans place (là où est le robot) : pas de point sur le plan.
- Le volume 0 est le seul moyen de taire un tapis ; il n'y a pas d'option « Aucun » dans le bruit de fond d'un tapis.
