# docs/248 · Animer par étapes

Demande : greg, 2026-12-31 (« Animer », maquettes validées à 23 h 30 UTC, « Oui, comme la maquette »). Questions 4080 à 4099 : aucune posée. Choix de fond : [ADR 0325](adr/0325-etapes-lues-dans-les-cles.md).

## Le parcours

1. **Choisir.** Animer s'ouvre sur la liste des objets. L'objet choisi montre ses animations : image, nombre d'étapes, durée, lecture, ce qui la lance, « ▶ Voir » et « Modifier ». Un objet que le moteur anime déjà a un lien vers son cycle ; un personnage, vers Personnages.
2. **Créer.** « + Nouvelle animation » propose deux chemins : **Par étapes** (« Commencer par sa pose actuelle ») et **Tout prêt** (les gestes du personnage et les seuls mouvements qui conviennent à cet objet).
3. **Régler.** Une image par étape, avec le temps pour y arriver entre les deux. On touche une étape, on change sa pose dans la vue 3D ou à droite : elle est écrite aussitôt, sans « Poser une clé ». À droite, dans l'ordre : nom, pose, temps pour y arriver, pause avant la suite, allure (doux, régulier, brusque), son, « Retirer cette étape ».
4. **Lancer.** La phrase « Quand … jouer … » est au-dessus des étapes. « Voir dans Orchestrer » ouvre la réaction.
5. **Timeline détaillée.** Le bouton montre les volets d'avant, inchangés (Comportements, Cycles, Timeline, Robot, Logique, Diagnostic). « ‹ Étapes » en revient. Animer se rouvre là où l'auteur travaille : par étapes, ou sur la timeline s'il l'a demandée.

## Ce qu'est une étape

Rien de nouveau dans le niveau (`apps/animation-editor/step-edit.ts`, sans dessin, essayé par `tests/animer-etapes.test.ts`) :

| À l'écran | Dans l'animation |
| --- | --- |
| une étape | un instant où des pistes ont une clé |
| sa pause | une seconde clé de la même pose ; après la dernière étape, ce qui reste de la durée |
| son nom | un repère de la timeline au même instant |
| son allure | l'allure des clés de cet instant (doux `smoothstep`, régulier `linear`, brusque `ease-out`) |
| son son | un événement « son » au même instant |

- Changer un temps décale tout ce qui suit : clés, événements, repères, mouvements tout prêts, durée.
- Une pose ne change que son étape. Une pièce bougée pour la première fois garde sa place de repos dans les autres.
- « + Étape » ajoute après l'étape choisie, une seconde plus tard, dans la même pose. À la fin, l'animation s'allonge.
- Animer sans animation ouverte ne déplace plus l'objet dans le niveau : le message renvoie à Construire.

## Ce qui s'ouvre sur la timeline

Une animation de plusieurs objets, avec une caméra, avec R-01, qui en contient une autre, ou dont une piste est verrouillée. Le message dit pourquoi.

## Ce qui la lance

La phrase écrit la réaction simple d'Orchestrer (« quand cet objet, jouer cette animation ») et la remplace quand on change d'avis. Une réaction que l'auteur a enrichie est citée et jamais retirée (`clipStart`, `withClipStart`).

## Téléphone

La liste des objets, la vue (elle reste en haut pendant qu'on défile), les étapes, puis les réglages de l'étape choisie.

## Limites

- Les images montrent l'objet dans son niveau, sous un seul angle.
- Une animation faite dans la timeline avec des clés très décalées d'une pièce à l'autre donne beaucoup d'étapes.
- Personnages garde sa propre bande d'étapes.

## Dans l'aide du Lab

Le chapitre « Animer » de l'aide ([docs/247](247-aide-du-lab.md)) suit les étapes et trouve sa zone dans les deux présentations. Il n'ouvre jamais la timeline lui-même : ce choix appartient à l'auteur et il est mémorisé. `tests/e2e/aide-du-lab.spec.ts` joue le chapitre à la première ouverture et avec la timeline ouverte.

## Une image par étape, sans mur devant

Une image part de trois quarts, devant l'objet (`pictureShot`, `step-pictures.ts`). Ce qui se trouve entre la caméra et la boîte de l'objet est coupé. Si quelque chose le cache encore, l'image est prise d'un autre côté. La boîte d'une animation comprend aussi une rotation autour d'un pivot décalé (barrière levée, dalle qui penche), dans la vue comme dans les images (`clipBounds`).

Dans Complexe, le bras orange était posé dans le muret de briques : il est maintenant à côté, avec sa pédale.
