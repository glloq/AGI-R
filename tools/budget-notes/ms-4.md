# MS-4 : bruit de roulement de R-01 selon le sol (docs/78)

- **Quoi** : la voix de roulement du lecteur de sons (`SoundPlayer.roll`) et les sept recettes de
  synthèse par sol (`src/audio/rolling.ts`). Elle s'appuie sur la liste des sols et son repli
  (`content/surface-presets.ts`), qui passent ainsi dans le jeu. Le moteur gagne `World.groundEntity`
  et la session un appel par image.
- **Combien** : +1,3 ko de JavaScript initial par rapport à main mesuré en local (410,6 → 411,9 ko).
  La CI compte +1,8 ko : sa référence de main (49fd153) date d'avant MS-3 (PR 125, environ +0,5 ko).
- **Pourquoi pas à la demande** : le bruit suit le robot dès son premier mouvement, à chaque image,
  et le sol sous les chenilles peut changer à tout instant. Charger le module au premier mouvement
  retarderait le premier bruit, et ajouterait un module et une requête pour environ un kilo-octet.
