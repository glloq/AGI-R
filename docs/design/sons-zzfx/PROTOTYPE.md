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

## Catalogue par familles et pistes multi-clips (V4)

- Le volume d’écoute a une icône haut-parleur et conserve son libellé pour les lecteurs d’écran.
- Familles repliables : Machines et mécanismes, Impacts et chocs, Signaux et interfaces, Souffles et ambiances, Mouvement et effets. Mes créations reste à part. La recherche inclut les noms et la famille ; cette première classification n’est pas un remplacement de la taxonomie audio du projet.
- Préécoute avec ▶. Glisser le nom du son sur une piste pose le clip au point voulu ; vert si le dépôt est possible, rouge en cas de collision. Alternative au clavier : le bouton + insère à la tête de lecture sur la piste sélectionnée. Créer une piste avec + Piste si nécessaire.
- Une piste peut contenir plusieurs clips successifs qui partagent gain, Solo et Muet. Les répétitions ne peuvent pas non plus chevaucher un clip sur la même piste. Mettre des sons sur deux pistes pour les superposer. Remplir fenêtre s’arrête devant le prochain clip de la piste s’il y en a un.
- Le JSON du prototype (v2) contient maintenant un identifiant `lane`. Il reste distinct du format de niveau.

## Outils à conserver et coût prévisible

| Outil | Geste et complexité pour l’auteur | Coût joueur envisagé |
| --- | --- | --- |
| Catalogue, glisser-déposer, grille/zoom, annulation | Déposer à l’instant voulu, sans écran de plus ; faible | Interface d’édition uniquement |
| Gain de piste, déplacement | Curseur ou glisser ; faible | Gain et départ à exporter sur les clips ; pas de mixeur supplémentaire |
| Solo/muet, écoute isolée | Comparer des parties ; faible | Préécoute seulement |
| Répétitions | Un intervalle ou Remplir fenêtre ; faible | Une lecture planifiée par occurrence, sans doubler le tampon ZzFX |
| Rognage/fondus | Bords pour couper, coins pour les fondus ; faible avec la légende | Lecture d’une portion du tampon et gain programmé ; prise en charge joueur à valider séparément |
| Variation ZzFX | Quelques contrôles, expert replié ; moyenne | Générer une recette différente à la préparation ou au cache miss, sans chaîne d’effets en temps réel |
| Étirement à hauteur constante, fondus croisés automatiques, effets continus par piste | Plus de gestes, de réglages et de règles de chevauchement | Non retenus pour ce premier lot |

### Budget : pistes, clips, voix ne sont pas la même chose

- Choix actuel : **8 pistes visuelles, 8 clips au total, 16 répétitions par clip et 32 lectures**. Les pistes organisent le Lab. L’export pourra aplatir les clips en `SoundPart` et appliquer le gain de piste à chaque partie, sans ajouter de notion de piste au joueur. Les 8 parties et 32 lectures sont des limites du format existant ; garder une marge pour le reste du jeu.
- Le [lecteur](../../../src/audio/sound-player.ts) compte chaque occurrence à l’avance, même quand les sons ne se chevauchent pas. Il partage un plafond de 32 voix d’effets. Les profils encadrent aussi le nombre d’effets (instances) et la taille du cache, ce qui n’est pas la même limite. Le pied du prototype montre le total programmé **et** le pic théorique de lectures simultanées ; son avertissement (plus de 4 simultanées ou 16 lectures) est une recommandation pour le montage, pas une mesure ni une limite du moteur.
- Un tampon mono float à 22 050 Hz coûte **environ 86 Kio/s** hors surcoûts. Une même recette et graine réutilisent le tampon ; une autre recette peut demander un tampon de plus. Un montage de 30 secondes n’approche pas 30 secondes de PCM si les événements sont des recettes courtes réutilisées.
- Avant de monter les limites : mesurer d’abord plusieurs effets d’un même puzzle puis avec le son du décor actif ; suivre le pic de voix, le total réservé, les refus et les PCM sur le vieux PC. Si la réservation gêne réellement, comparer une programmation à l’approche du début de chaque clip à un mixage mis en cache par niveau. Aucun des deux n’est nécessaire au prototype.

## Enveloppe interactive (V5)

- **A – attaque :** déplacer horizontalement pour régler le temps de montée.
- **D – déclin :** gauche/droite pour la durée du déclin, haut/bas pour le niveau tenu.
- **T – tenue :** déplacer la fin du plateau. La durée du relâchement reste inchangée et se règle dans son champ dédié.
- Affichage en direct : attaque, déclin, tenue et son niveau, relâchement, écho éventuel et durée de la source. Il s’agit de l’enveloppe de synthèse, pas des fondus du montage.
- Souris et tactile : un seul enregistrement à la fin du geste. Au clavier : gauche/droite par 5 ms (Maj : 50 ms), haut/bas sur D pour le niveau. Annulation du pointeur : aucun enregistrement. L’original du catalogue n’est pas modifié ; une durée qui chevaucherait un autre bloc est refusée.
- Pendant le geste, seul le tracé change. La synthèse et la forme d’onde sont actualisées à la validation, sans ajouter de traitement au joueur.

## Inspecteur simplifié (V6)

Le graphe reste visible, avec ses trois poignées et les valeurs de l’enveloppe. Les curseurs numériques **Attaque, Déclin, Tenue et Relâchement** sont regroupés sous **Expert → Enveloppe et niveau** pour éviter le doublon. Le relâchement, qui n’a pas de poignée, reste indiqué sous le graphe.

L’accès direct conserve la forme d’onde, la fréquence et le bruit, et ajoute quatre réglages de caractère natifs ZzFX : **Glissement**, **Modulation**, **Filtre** (− coupe les aigus, + coupe les graves) et **Grain numérique** (bitcrush). Ces commandes agissent sur la recette locale, pas sur le lecteur du jeu.

## Vérification

`node docs/design/sons-zzfx/test-compositeur.mjs` (Node 22+). Tests de logique avec DOM et Web Audio simulés : vingt-sept scénarios, dont déplacement, clic de rognage de chaque côté, poignées de fondu, inspecteur, reprise dans un bloc et export. Aucune écoute ni mesure de coût réel dans ces tests. À vérifier ensuite sous Firefox/Chromium avec Web Audio réel, puis sur l’ancien PC avant de choisir les budgets.
