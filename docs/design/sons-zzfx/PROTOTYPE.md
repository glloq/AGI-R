# Prototype exécutable

Ouvrir `AGI-R-Compositeur-ZzFX.html` dans un navigateur. Aucun serveur ni dépendance réseau. Enregistrer télécharge un JSON de travail du prototype ; le Lab ne l’importe pas encore. La banque de démonstration reprend les onze familles ZzFX du Lab. Une recette ZzFX peut aussi être collée comme tableau ou appel, sans exécuter le texte fourni.

## Contrat d’intégration

- Le HTML autonome embarque des copies compilées du générateur et des presets AGI-R pour être essayable seul. À l’intégration, importer `src/audio/zzfx.ts` et les presets existants ; ne pas conserver une seconde copie.
- Extraire l’interface dans l’éditeur Sons, puis adapter ses séparateurs au mécanisme de volets du Lab. Lire les sons de la banque de la salle et utiliser le commit/annulation du Lab.
- Gain, hauteur, départ et répétitions ont déjà leur équivalent dans `SoundPart`. Rognage/fondus sont ici des champs **du prototype**. Ne pas les enregistrer dans des niveaux AGI-R avant validation du schéma, du lecteur et de l’export joueur.
- L’aperçu utilise un seul contexte audio, un cache mono de 12 recettes (22,05 kHz, quatre secondes maximum par son), la programmation native du gain d’une voix pour les fondus, sans filtre supplémentaire par piste. Une modification experte ne change que la copie locale. Le lecteur du jeu ne reçoit aucun des fichiers de ce dossier.
- L’échantillon illustre trois pistes et cinq lectures ; les limites restent 8 pistes, 16 lectures par piste et 32 au total. Le prototype n’ajoute pas d’étirement temporel ni de chaîne d’effets à l’exécution.

## Gestes de montage (V2)

- **Déplacer :** saisir le corps d’un bloc. Si le son se répète, toute la série se déplace ensemble. La grille s’applique au montage, Alt permet de déplacer ou couper sans aimantation.
- **Rogner :** tirer une poignée grise, ou activer Rogner et cliquer dans le premier bloc. La moitié gauche enlève le début ; la moitié droite enlève la fin. L’autre bord reste fixe. Le rognage reste non destructif et les hachures ne se jouent pas. Une coupe au milieu serait un outil distinct « Scinder », à étudier seulement si un besoin apparaît : l’actuel modèle à une source par piste garde le montage simple.
- **Fondus :** saisir le carré turquoise au coin supérieur correspondant ; le côté est déduit de la poignée, aucun sélecteur. Les rampes s’affichent directement sur le bloc et ne changent pas sa durée. Les clips trop courts pour afficher leurs poignées peuvent être agrandis au zoom ou réglés via le menu Bloc.
- **Clavier :** flèches sur le bloc ou ses poignées (10 ms, Alt 1 ms, Maj 100 ms). Aucun changement ne se valide lors d’un geste tactile annulé.
- **Inspecteur :** forme d’onde, fréquence en Hz, bruit, enveloppe en ms et comparaison de la recette originale avec la copie. Groupes experts pour timbre, modulation et effets de synthèse ; le Trémolo est indisponible tant que son Cycle interne est nul. Pas de nouveau nœud audio par effet ZzFX : les paramètres changent la génération de la recette.

## Timeline longue (V3)

- Rognage au clic ponctuel : après le clic, retour au déplacement. Les poignées restent disponibles pour corriger ou restaurer une coupe sans activer d’outil. Glisser le corps ne rogne jamais. Le gris plein marque l’atténuation des fondus ; les hachures identifient les portions rognées, hors lecture.
- Le zoom −/+ change le temps affiché (0,5 à 30 s). La tête de lecture reste au même instant ; si le montage ne tient plus à l’écran, la timeline se parcourt horizontalement. L’en-tête n’affiche plus de durée.
- **Remplir fenêtre** applique au bloc sélectionné des répétitions finies jusqu’au bord droit visible. L’intervalle est conservé si possible ; il est ajusté si nécessaire pour remplir dans la limite de 16 lectures par piste et 32 au total. Ce n’est ni une boucle infinie ni un nouveau PCM par répétition. Le résultat ne suit pas les prochains changements de zoom ; une seule action peut s’annuler.
- Le placement jusqu’à 30 s et les intervalles étendus sont des capacités du **prototype**, pas une modification du schéma de niveau ou des budgets du jeu. Adapter ou valider les valeurs à l’intégration.

## Vérification

`node docs/design/sons-zzfx/test-compositeur.mjs` (Node 22+). Tests de logique avec DOM et Web Audio simulés : dix-huit scénarios, dont déplacement, clic de rognage de chaque côté, poignées de fondu, inspecteur, reprise dans un bloc et export. Aucune écoute ni mesure de coût réel dans ces tests. À vérifier ensuite sous Firefox/Chromium avec Web Audio réel, puis sur l’ancien PC avant de choisir les budgets.
