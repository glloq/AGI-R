# 227 — Sons et courbes libres dans Animer

Demande de greg (2026-12-28) : entendre les sons dans « Voir tourner », et dessiner librement une courbe de mouvement.

## Les sons de « Voir tourner »

- Animer › Cycles › « Voir tourner » : on entend les machines, les tapis, les portes, les ascenseurs, les haut-parleurs, la musique, et les sons que jouent les animations et les réactions.
- On écoute **depuis l'endroit que la vue regarde**, pas depuis R-01 qui reste à son départ. Rapprocher la vue d'une machine la fait entendre mieux ; les murs et les portes fermées étouffent, comme en jeu.
- La case « Sons », à côté du bouton, les coupe. Le choix est gardé. Si les sons sont coupés dans les réglages, la case le dit.
- Un réglage changé pendant la marche ne coupe pas l'écoute. « Arrêter », un autre volet ou un onglet du navigateur caché : silence.

## La courbe dessinée

- Une clé choisie, « Arrivée à cette clé » › **Dessinée** : un cadre s'ouvre sous la liste, avec la courbe de l'allure d'avant.
- Un **trait** dans le cadre redessine la courbe sur le temps qu'il couvre. Un **clic** ajoute un point. Un point se tire, ou se déplace aux flèches ; un double-clic ou Suppr le retire. Échap abandonne le geste. Un geste = une annulation.
- Les deux lignes pointillées sont la valeur de la clé d'avant et celle de cette clé. Passer au-dessus : le mouvement dépasse, puis revient.
- Vaut pour les clés d'un objet, d'un signal à nombre et d'un plan de caméra. Plusieurs clés choisies : « Interpolation » propose aussi la courbe dessinée de l'une d'elles, pour la donner à toutes.
- Un mouvement passé dans une réaction garde sa courbe. Orchestrer la nomme « dessinée dans « Animer » » ; elle se retouche dans Animer.

## Code

- `content/animation/easing.ts` : `EaseShape` est un nom ou une liste de points `[part du temps, part du chemin]`, entre (0, 0) et (1, 1) qui ne sont pas écrits. 16 points au plus. Champ élargi, sans migration ([ADR 0299](adr/0299-courbe-dessinee-par-points.md)).
- `content/animation/draw-curve.ts` : trait, points, simplification. Lab seulement. `ease-pad.ts` : le cadre.
- `apps/world-ears.ts` : ce qu'on entend d'un monde depuis un endroit (`WorldEars`), sorti de `session.ts` et partagé par le jeu et `live-sounds.ts`.

## Limites

- « Voir tourner » ne joue pas les chocs des caisses, les sons de R-01, de CLERK, des slimes et des Z-PET, ni la voix des IA. « Tester » reste le vrai essai.
- À vitesse × 2 ou × 4, les sons se suivent plus vite, sans changer de hauteur.
- L’action « Porté : tourner » de R-01 garde la liste des allures.

## Tests

`drawn-curve`, `live-sounds` ; navigateur : `animer-sons-courbes`. À voir dans Complexe : « Bras orange : prendre et ramener », la clé de la tourelle à 4,2 s.
