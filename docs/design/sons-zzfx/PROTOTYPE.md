# Prototype exécutable

Ouvrir `AGI-R-Compositeur-ZzFX.html` dans un navigateur. Aucun serveur ni dépendance réseau. Enregistrer télécharge un JSON de travail du prototype ; le Lab ne l’importe pas encore. La banque de démonstration reprend les onze familles ZzFX du Lab. Une recette ZzFX peut aussi être collée comme tableau ou appel, sans exécuter le texte fourni.

## Contrat d’intégration

- Le HTML autonome embarque des copies compilées du générateur et des presets AGI-R pour être essayable seul. À l’intégration, importer `src/audio/zzfx.ts` et les presets existants ; ne pas conserver une seconde copie.
- Extraire l’interface dans l’éditeur Sons, puis adapter ses séparateurs au mécanisme de volets du Lab. Lire les sons de la banque de la salle et utiliser le commit/annulation du Lab.
- Gain, hauteur, départ et répétitions ont déjà leur équivalent dans `SoundPart`. Rognage/fondus sont ici des champs **du prototype**. Ne pas les enregistrer dans des niveaux AGI-R avant validation du schéma, du lecteur et de l’export joueur.
- L’aperçu utilise un seul contexte audio, un cache mono de 12 recettes (22,05 kHz, quatre secondes maximum par son), la programmation native du gain d’une voix pour les fondus, sans filtre supplémentaire par piste. Une modification experte ne change que la copie locale. Le lecteur du jeu ne reçoit aucun des fichiers de ce dossier.
- L’échantillon illustre trois pistes et cinq lectures ; les limites restent 8 pistes, 16 lectures par piste et 32 au total. Le prototype n’ajoute pas d’étirement temporel ni de chaîne d’effets à l’exécution.

## Vérification

`node docs/design/sons-zzfx/test-compositeur.mjs` (Node 22+). Tests de logique avec DOM et Web Audio simulés : démarrage, recettes, cache, édition en copie, annulation, bornes du rognage, reprise dans un bloc et export. Aucune écoute ni mesure de coût réel dans ces tests. À vérifier ensuite sous Firefox/Chromium avec Web Audio réel, puis sur l’ancien PC avant de choisir les budgets.
