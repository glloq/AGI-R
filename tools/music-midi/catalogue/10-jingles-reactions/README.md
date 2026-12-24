# AGI-R — Jingles MIDI de réaction

36 compositions musicales originales, 6 familles. Ce ne sont pas des presets d'effets ZzFX : chaque jingle contient des notes MIDI et 2 à 4 pistes instrumentales destinées à être jouées une fois lors d'un événement. Le HTML de préécoute est fourni séparément.

## Contenu
- 36 fichiers .mid, SMF type 1, 48 ticks par temps.
- scores-agir.json : 36 entrées avec le score musical compact du jeu (tempo, durée en temps, instrument, gain, notes encodées, echo). L'absence du champ loop signifie non bouclé dans le schéma musical actuel ; loop:false serait rejeté.
- arrangements.json : source éditable des notes, accords, pistes, vélocités et tempos.
- validation.json : durée musicale, durée de la préécoute (avec relâchement/écho), poids, pic PCM, gain de préécoute, etc.

Les instruments et le générateur MIDI sont repris du moteur de la préécoute précédente d'AGI-R. L'export .mid standard conserve les notes, le tempo, les canaux et les programmes GM approximatifs mais pas le mapping précis des instruments ZzFX (notamment console et triangle), ni les gains, ni l'écho. Preferer le score du jeu pour conserver l'arrangement exact ; si l'import MIDI recalcule une durée arrondie à quatre temps et active le loop, rétablir les valeurs du score. Les fichiers .mid sont lisibles par un lecteur MIDI classique, mais ce dernier ne produit pas les mêmes timbres.

## Intégration ciblée
Le système musical existant était prévu en premier lieu pour la musique de fond. Les jingles de réaction ne doivent pas passer par le même lecteur unique en remplaçant la musique ambiante. Prévoir un canal/lecteur de jingles one-shot séparé qui réutilise le moteur d'instruments ZzFX, son cache de timbres et l'AudioContext existant. Préparer les timbres des seuls jingles référencés par le niveau (préchargement asynchrone), sans exporter le catalogue entier. Partager le budget de voix, prioriser les retours importants, limiter les déclenchements répétés et éviter une coupure brutale de dernière note. Conserver le mix et le mute du jeu et prévoir un réglage volume individuel dédié aux jingles. Pour les anciennes réactions sonores (cue/click, etc.), ne rien modifier. Ajouter un choix MIDI one-shot distinct et une référence au score sélectionné, valider les références, et mettre à jour l'export/purge pour conserver uniquement les scores réellement joués. À traiter dans une branche dédiée après validation artistique ; le présent lot ne change pas le dépôt.

## Préécoute
Ouvrir le HTML en local. Lecture unique, filtre par famille, lecture de la liste, sélection/export JSON, téléchargement MIDI individuel. La préécoute utilise le générateur de timbres du moteur, son grain normal et une approximation mono de son enveloppe et de son écho. Le niveau renforcé est calculé par jingle (pics plafonnés à 0,87 avant le volume maître) ; on peut le désactiver pour comparer au gain non normalisé. Cela ne change pas les données MIDI ou les gains exportés. Les contrôles PCM et la compatibilité avec le lecteur/importeur musical extrait de la version précédente ont été testés ; la lecture réelle dans un navigateur et le mix vrai en jeu restent à vérifier.
