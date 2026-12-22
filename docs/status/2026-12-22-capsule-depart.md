# Scène de départ en capsule : lampe, allumage, porte (CAPSULE-5)

Demande de greg (2026-12-22) : la base de la lumière était sur la porte (à inverser avec la batterie),
la boîte doit être éteinte au démarrage puis s'allumer (une pulsation, puis progressivement) une fois la
porte ouverte, et l'affichage du jeu (après le trait vert) doit coïncider avec la fin de l'ouverture de
l'avant de la boîte, en départ replié (façade seule).

- Avant : l'image arrivait à 1,85 s sur la porte fermée et déjà éclairée ; elle s'ouvrait jusqu'à 3,8 s.
- Maintenant : lampe sur le mur du fond de la boîte, batterie seule sur la porte ; la porte est à
  mi-course quand le trait vert a fini de s'écarter (1,85 s) et finit de se lever sous les yeux du
  joueur (2,65 s ; réponse de greg : « il faut voir la porte se lever sur la fin du mouvement ») ; la lampe, la jauge et la lumière de la capsule
  s'allument ensuite (pulsation 0,6 s, montée 1,4 s) ; R-01 est libre à 3,8 s, pendant la montée.
- La recharge ne tourne pas pendant le démarrage : la batterie annoncée à l'écran reste la bonne.
- La capsule « ouverture totale » (vue du dehors) garde son rythme et sa lueur ; ses lampe et jauge
  prennent les mêmes places.
- Données : aucun champ de niveau. Instantané : `capsules[].lighting` optionnel. Dessin : autant
  d'objets dessinés qu'avant.
- Code : `content/capsule.ts` (`capsuleLampLevel`), `runtime/capsules.ts` (`lamp`, `light`),
  `rendering/capsule-visual.ts`, `room-lights.ts`, `apps/robot-boot-sequence.ts` (`bootReveal`),
  `apps/session.ts` (`openCapsuleUnderBoot`).

## Où regarder

Complexe, page joueur : le tout début. Puis sortir, se retourner : la lampe au fond, la batterie sous la porte.

## Tests

Typecheck, lint et tests unitaires en entier ; `capsule.spec` et les départs de `maps.spec` en ciblé ;
suite navigateur complète par la CI de la PR.
