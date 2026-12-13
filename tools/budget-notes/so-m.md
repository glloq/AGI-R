# SO-M : mélodies plus agréables (+1,1 ko gz au jeu)

- **Quoi** : le réglage `tune` des haut-parleurs (schéma, gammes, calcul des notes et de la durée de l'annonce, `src/content/tune.ts`), les recettes des six instruments (`src/audio/instruments.ts`), la lecture des notes avec accompagnement et écho (`SoundPlayer.tune`).
- **Mesure** (2026-12-13, `node tools/bundle-budget.mjs`) : JavaScript initial 427,5 ko gz sur main (`f4f2f81`), 428,6 ko avec SO-M fusionné avec ce main (cible 450, limite 500).
- **À la demande** : le compositeur de l'atelier (`src/apps/sound-editor/tune-composer.ts`), ses modèles et ses libellés (`tune-presets.ts`) restent dans le module Lab chargé à la demande.
- **Pourquoi pas à la demande** : le jeu joue les mélodies et la durée d'une annonce (logique du monde) dépend du tempo et des durées.
