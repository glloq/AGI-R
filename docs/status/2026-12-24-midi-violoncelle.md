# MIDI-VIOLONCELLE : un violoncelle ZzFX jouable dans le Lab

Base : `49b6f06009d4bf10bd93cd3c7d5bb38a1a11ccbc`. Branche dédiée, sans fusion.

- Dans **Lab → Sons**, sélectionner un haut-parleur avec une musique et choisir **Violoncelle** sur la piste. Dans Complexe, la **Musique de l’accueil** est un point de départ existant ; aucune scène n’est modifiée.
- Une piste General MIDI **Cello** (programme 43, octet 42) prend automatiquement le nouveau timbre à l’import. Les autres instruments et la batterie gardent le comportement actuel. Choisir ensuite un style remplace les instruments.
- L’identifiant `violoncelle` étend l’énumération existante ; aucune migration des niveaux existants. Une ancienne version du Lab n’a pas ce timbre.
- Échantillon généré par ZzFX, avec un corps stable et des harmoniques plus présentes pendant le début de l’attaque. La boucle ne répète pas la portion d’attaque de 160 ms, y compris si le tampon vient du cache. Pas de nouvelle ressource audio à télécharger, ni d’effet par note.
- Le timbre est synthétique. Le naturel à l’écoute et les performances sur un vieux PC restent à valider.

## Validation ciblée

`vitest run tests/music.test.ts` : 15 tests verts, dont import GM, aller-retour du score et réutilisation de la boucle en Normal et Éco. Le scénario navigateur couvre le premier import, la sélection dans le Lab et le lancement de l’écoute. Pas de fusion avant vérification CI de la branche.
