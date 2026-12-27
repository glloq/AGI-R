# Petites animations de R‑01 : catalogue à prévoir

Statut : **implémenté en partie** le 2026-12-02 (lots AR‑1 à AR‑3 et une partie d’AR‑4, voir § 11 et [ADR 0043](adr/0043-humeurs-du-robot.md)). Testé en unitaire et en e2e (rendu logiciel). **Non qualifié matériel.**

Objectif : donner du caractère au robot (réussite, échec, ennui, sommeil, vertige, peur, étonnement…) sans toucher au gameplay ni au contrat de performance.

## 1. Ce qui existe déjà

| Élément | Où | Remarque |
|---|---|---|
| Accroupi et balancement pendant la charge du saut | `rendering/robot-lowpoly.ts` (`crouch`), [doc 26 §1](26-vue-robot.md) | |
| Suspension : chenille qui pend au-dessus d’un vide, bosse, enfoncement et rebond à l’atterrissage | `runtime/suspension.ts`, `rendering/suspension-rig.ts`, [ADR 0017](adr/0017-suspension-chenilles-et-saut.md) | Ressorts en sous-pas de 1/120 s, rendu demandé tant qu’ils bougent |
| Patins des chenilles entraînés par la distance parcourue | `robot-lowpoly.ts` (`update`) | |
| Tête : lacet, tangage, roulis ; cou télescopique | `pointHead`, [ADR 0025](adr/0025-visee-de-la-tete-dans-le-monde.md) | Pilotée par le joueur ; la visée fait partie de l’état du monde |
| Glissement de caméra entre 3e personne et vue robot (0,45 s) | [doc 26 §3](26-vue-robot.md) | |
| Sons synthétisés `success`, `error`, `thud`, `hop`… | `audio/cues.ts` | Déclencheurs réutilisables pour les réactions |

Le robot n’a aujourd’hui **aucune** animation d’humeur : ni inactivité, ni réaction à une réussite ou à un échec.

## 2. Décisions du concepteur (2026-12-02)

1. **Modèle simplifié seulement.** Les animations sont faites pour le modèle low poly (`robot-lowpoly.ts`). Le modèle détaillé (GLB) a été supprimé le 3 décembre 2026 ([ADR 0059](adr/0059-retrait-du-r01-detaille.md)) ; le low poly sera amélioré petit à petit, au rythme de la validation du game design. Aucune animation n’est prévue pour le GLB.
2. **Axes existants seulement.** On n’ajoute aucune articulation. Le bras, la pince articulée, la trappe et le projecteur escamotable sont mis de côté.
3. **Pas d’yeux dessinés.** L’expression passe par la tête (quelques axes) et la hauteur du cou. Pas de clignement, pas de forme d’yeux, pas de luminosité variable.
4. **Aucun changement de jeu.** Pas de freinage au bord du vide, pas de délai sur les commandes, pas de coût de batterie.
5. **Vertige seulement quand le joueur est absent.** La peur du vide ne se joue que si le robot est près d’un bord **et** que le joueur n’a touché ni le clavier ni la souris depuis un délai réglable de quelques dizaines de secondes. Le délai se règle dans l’éditeur, onglet Robot du panneau Niveau, sous les capacités du robot (§ 5).
6. **Seuil du vide : plus de 30 cm.** « Animations réduites » coupe aussi le vertige (décision du 2026-12-02).

## 3. Règles de conception

1. **Présentation seulement.** Une animation lit le monde et ne le modifie jamais. Elle n’entre ni dans le rejeu, ni dans l’instantané, ni dans la sauvegarde.
2. **La commande du joueur passe toujours avant.** Toute entrée (touche, mouvement de souris, clic, molette) interrompt une animation d’humeur en moins de 0,2 s. Les réactions courtes (≤ 0,6 s) se jouent sur le corps pendant que le robot obéit.
3. **La tête est un instrument.** La lampe, la caméra embarquée et le projecteur suivent la visée logique (`head-sight.ts`). Une animation ne décale donc la tête que :
   - en vue 3e personne ;
   - lampe et projecteur éteints (sinon le cône de lumière et la tête divergeraient) ;
   - d’un décalage additif borné, qui revient à zéro.
   En vue robot, le corps est caché : aucune humeur n’y est calculée ni dessinée.
4. **Rendu à la demande respecté.** Une animation demande des images pendant sa durée, comme les ressorts, puis le rendu revient à `idle`. Aucune boucle infinie : l’ennui et le sommeil sont des **épisodes** courts séparés de longues poses immobiles. Cadence 20 FPS, 30 au plus, interpolation indépendante des FPS.
5. **Moteur, pas salle.** Les déclencheurs viennent d’événements génériques (signaux, résultats d’action, terrain, batterie, inactivité), jamais d’un identifiant de salle.
6. **Lisibilité.** Aucune animation ne cache un indice ni ne fait croire à un état faux.
7. **Accessibilité.** Réglage joueur « animations réduites » : garde les réactions de réussite et d’échec, coupe l’inactivité, les tremblements et le sommeil.

## 4. Axes utilisés

Tous existent déjà dans `robot-lowpoly.ts`.

| Axe | Existant | Usage |
|---|---|---|
| Châssis : hauteur | `setPose` (suspension), `crouch` | Soupir, sursaut, affaissement, sommeil |
| Châssis : tangage (avant, arrière) | `setPose` | Recul de peur, effort, hochement du corps |
| Châssis : roulis et décalage latéral | `setPose`, `crouch` | Danse, frisson, balancement |
| Chenilles : hauteur et tangage, par côté | `setPose` | Tapoter, se cramponner, piétiner |
| Cou : hauteur | `pointHead` (`lift`) | Rentrer la tête, s’étirer, s’endormir |
| Tête : lacet, tangage, roulis | `pointHead` | Regarder, hocher, secouer, pencher |

**Non utilisés** : lacet du châssis par rapport aux chenilles, patins qui défilent sans déplacement, verres des yeux, voyants, lampe, mâchoires (elles restent un simple affichage « objet tenu »).

## 5. Inactivité et réglage dans l’éditeur

- **Inactivité** : aucune touche, aucun mouvement de souris, aucun clic, aucune molette. Comptée en temps réel de présentation, pas en ticks de simulation.
- **Réglage** proposé dans le Studio, onglet Robot du panneau Niveau, sous les capacités :
  - « Réactions d’inactivité : délai » en secondes, noté **D** ; défaut 30 s, de 10 à 120 s ;
  - « Désactivées » possible pour un niveau où l’on ne veut aucune animation d’attente.
- **Données** : un champ facultatif de `Room.settings` (nom provisoire `settings.idleReactions`), avec une version de schéma et une migration explicites. Absent = 30 s. C’est un réglage d’auteur, pas un état sauvegardé. Résolu à l’entrée de salle, jamais par image.
- **Paliers** dérivés de D, pour n’avoir qu’un seul réglage :

| Temps sans entrée | Près d’un bord ou en hauteur | Ailleurs |
|---|---|---|
| D | Vertige (T1) | Coup d’œil alentour (I1) |
| 1,5 D | — | Regarder le joueur (I2) |
| 2 D | Vertige repris de temps en temps | Soupir (I3), tapoter (I4) |
| 3 D | Somnolence (I5) | Somnolence (I5) |
| 4 D | Endormi (I6) | Endormi (I6) |

## 6. Catalogue

Priorité : **P1** bêta, **P2** après la bêta, **P3** bonus. Durées indicatives. Chaque mouvement n’utilise que les axes du § 4.

### 6.1 Vie de base

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| B1 | Regard vers l’objet proche | Robot immobile, entité interactive à portée vue pour la première fois | Tête vers l’entité, cou +1 cm, retour | 1,2 s | P2 |
| B2 | Écoute de la console | Une console IA parle ou change de visage, robot à portée | Tête vers l’écran, roulis léger | tant qu’elle parle | P2 |
| B3 | Démarrage | Début de niveau, reprise de sauvegarde | Cou monte par crans, tête balaie à gauche puis à droite, chenilles se soulèvent tour à tour | 1,0 s | P2 |

### 6.2 Inactivité, ennui, sommeil

Voir les paliers du § 5. Toute entrée réveille le robot immédiatement (I7).

| # | Animation | Mouvement | Durée | Prio |
|---|---|---|---|---|
| I1 | Coup d’œil alentour | Tête à gauche, à droite, retour | 2 s, toutes les 8 à 15 s | P1 |
| I2 | Regarder le joueur | Tête vers la caméra, roulis léger (« alors ? ») | 1,5 s | P1 |
| I3 | Soupir | Châssis descend de 1,5 cm puis remonte, tête baisse puis revient | 1,5 s | P1 |
| I4 | Tapoter de la chenille | Tangage d’une chenille : l’avant se lève et retombe 3 fois | 1,2 s | P2 |
| I5 | Somnolence | Cou qui descend un peu, tête qui pique du nez lentement puis se redresse d’un coup, 2 fois | 4 s | P1 |
| I6 | Endormi | Cou rentré, tête basse, châssis posé. Pose **immobile** ; un souffle du châssis (montée et descente lentes) de 3 s toutes les 10 s | boucle par épisodes | P1 |
| I7 | Réveil en sursaut | Première entrée pendant I5 ou I6 : cou remonte vite, petite secousse du châssis ; la commande s’exécute en même temps | 0,4 s | P1 |

Variantes P3 : bâillement (cou qui s’étire, tête en arrière), regarder ses chenilles.

### 6.3 Terrain et hauteur

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| T1 | Vertige | Inactivité ≥ D **et** sol devant le châssis (échantillons à 25 et 40 cm du centre) plus bas de plus de 30 cm | Châssis penché en arrière, tête qui regarde en bas puis recule, cou rentré, chenille avant qui se soulève, petit frisson en roulis. Aucun freinage, aucun recul réel | 2 s, repris de temps en temps | P1 |
| T2 | Perché | Inactivité ≥ D, robot sur un support à plus de 30 cm du sol de la pièce, sans vide juste devant | Cou rentré, regards rapides vers le bas | 2 s | P2 |
| T3 | Chute | `airborne` en descente depuis plus de 20 cm | Cou rentré, tête relevée ; les chenilles pendent déjà | pendant la chute | P1 |
| T4 | Atterrissage dur, étourdi | Atterrissage après une chute de plus de 30 cm | Rebond existant, puis tête qui décrit un petit cercle (tangage et roulis déphasés) | 0,8 s | P1 |
| T5 | Atterrissage réussi | Saut chargé qui atteint un rebord plus haut | Cou qui monte, tête haute | 0,5 s | P2 |
| T6 | Choc contre un obstacle | Déplacement bloqué à plus de la moitié de la vitesse | Châssis basculé en arrière un instant, tête secouée | 0,4 s | P1 |
| T7 | Effort | Poussée d’un bloc, ou poussée contre un obstacle immobile pendant plus de 1 s | Châssis penché en avant, petite vibration en roulis | tant que dure l’effort | P2 |
| T8 | Pente forte | Tangage du sol au-delà de la limite du châssis | Tête basse en montée, en arrière en descente | continu, additif | P3 |
| T9 | Ascenseur | Plateau d’ascenseur en mouvement sous le robot | Tête vers le haut ou le bas selon le sens, châssis abaissé | pendant le trajet | P3 |
| T10 | Entrée dans le noir | Passage d’une zone éclairée à une zone sombre, lampe éteinte | Cou rentré, tête qui balaie lentement | 1,2 s | P2 |

### 6.4 Réussite et échec

Déclencheurs : les mêmes que les sons (`cueForSignal`, `cueForAction`), plus la sortie déverrouillée.

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| R1 | Petit « oui » | Mécanisme activé avec succès : `click` utile, `insert`, `door-open`, `detect` | Hochement de tête | 0,5 s | P1 |
| R2 | Bonne réponse | `answer` acceptée, console `success` | Double hochement, rebond du châssis | 0,8 s | P1 |
| R3 | Victoire de salle | Sortie déverrouillée (`unlock`) | Petite danse : chenilles soulevées en alternance, roulis du châssis à gauche puis à droite, cou qui monte et descend, tête qui suit en opposition | 1,8 s | P1 |
| R4 | Objet saisi | `grip` réussi | Regard rapide vers l’objet, petit hochement | 0,4 s | P2 |
| R5 | Photo prise | `shutter` | Petit recul du châssis en tangage | 0,2 s | P3 |
| E1 | Petit « non » | Action refusée : `grip` vide ou bloqué, `set-step` refusé, console refusée | Tête secouée en lacet | 0,5 s | P1 |
| E2 | Mauvaise réponse | `answer` incorrecte | Tête basse, cou qui descend, châssis qui s’affaisse | 1,0 s | P1 |
| E3 | Découragement | 3 échecs en moins de 60 s | Soupir long, tête basse, puis regard vers le joueur | 1,8 s | P2 |
| E4 | Fausse piste Ghost | `answer` résultat `ghost` | Tête penchée en roulis d’un côté puis de l’autre, haussement du cou | 1,2 s | P2 |
| E5 | Hors de portée | `interact` sans cible à portée | Tête penchée, cou qui s’étire vers la cible | 0,6 s | P3 |

### 6.5 Émotions provoquées par le monde

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| S1 | Étonnement | Changement soudain près du robot (< 2 m) : porte, lumière qui s’allume, ascenseur qui part, objet qui tombe | Petit sursaut du châssis (1 cm), cou qui monte vite, tête vers la source | 0,6 s | P1 |
| S2 | Peur | Bruit fort très proche, pièce soudain noire, objet qui tombe à côté | Cou rentré, châssis penché en arrière puis frisson en roulis | 1,2 s | P2 |
| S3 | Curiosité | Objet ou marquage nouveau révélé (lampe, projection) | Tête penchée en roulis, cou qui s’étire | 1,0 s | P2 |
| S4 | Soulagement | Fin d’une peur ou d’un vertige (le joueur reprend la main, le robot s’éloigne du bord) | Châssis qui descend puis remonte | 0,8 s | P3 |

### 6.6 Énergie

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| N1 | Batterie faible | Niveau < 20 % (salles à batterie) | Tête un peu plus basse et cou un peu plus bas au repos | état continu, pas d’images en plus | P2 |
| N2 | Panne | Batterie vide (`body.empty`) | Extinction : cou qui descend par crans, tête qui tombe, châssis posé | 1,5 s, puis immobile | P1 |
| N3 | Remise en marche | Recharge ou reprise | Comme B3 | 1,0 s | P2 |

## 7. Fonctionnement proposé

- **Module pur** `runtime/robot-mood.ts` (nom provisoire) : reçoit des événements (résultats d’action, signaux proches, terrain, batterie, temps sans entrée) et rend l’animation courante, sa phase et sa priorité. Testable sans rendu.
- **Priorités** : énergie (N) > terrain et chute (T) > réussite et échec (R, E) > émotions (S) > inactivité (I) > vie de base (B). Une animation plus prioritaire coupe la précédente ; chaque famille a un délai de réarmement (par exemple, pas deux R1 en moins de 1 s).
- **Sortie : des décalages additifs** sur les axes du § 4, appliqués après la suspension et le `crouch` dans `robot-lowpoly.ts`. Courbes simples (sinus amortis, rampes), aucune keyframe ni clip.
- **Aléatoire** : un générateur de présentation local, séparé de la simulation ; il n’influe jamais sur le monde.
- **Sons** (facultatif) : quelques cues synthétisés de plus dans `audio/cues.ts` (bip content, bip triste, ronflement), même pipeline, aucun fichier audio.

## 8. Tests et qualification

- **Vitest** :
  - choix de l’animation par événement, priorités, interruptions ;
  - paliers dérivés de D, valeur par défaut, désactivation ;
  - vertige seulement avec inactivité ≥ D **et** bord devant ; jamais pendant une commande ;
  - réveil à la première entrée ;
  - aucun décalage de tête quand la lampe ou le projecteur sont allumés, ni en vue robot ;
  - retour exact à la pose neutre ;
  - mêmes poses à 20 et à 30 Hz ;
  - instantané, rejeu et position du robot identiques avec ou sans animations.
- **Schéma** : migration de `Room.settings`, validation des bornes de D, export Studio.
- **E2E** :
  - `data-render-state="idle"` atteint entre deux épisodes d’ennui et en sommeil ;
  - une mauvaise réponse au terminal joue E2 sans bloquer la conduite ;
  - le réglage de l’onglet Robot change le délai effectif.
- **Scène Lab** « Humeurs de R‑01 » : un bord de vide, une caisse haute, un terminal, une porte, une salle à batterie, et un sélecteur qui joue chaque animation à la demande.
- **Mesure** : coût CPU par image et nombre d’images demandées par minute d’inactivité, sur machine cible. Rien n’est qualifié tant que ce n’est pas mesuré.

## 9. Ordre suggéré

1. **AR‑1** : module d’humeur, décalages additifs, réglage D dans l’onglet Robot, I1 à I7 (le robot attend et s’endort).
2. **AR‑2** : R1 à R3, E1 et E2 (réussite et échec), branchés sur les déclencheurs des sons.
3. **AR‑3** : T1 (vertige), T3, T4, T6, N2.
4. **AR‑4** : S1 à S3, puis le reste en P2 et P3.

## 10. Questions tranchées

- Seuil du vertige : **plus de 30 cm**.
- « Animations réduites » coupe aussi le vertige : **oui**.

## 11. État de l’implémentation (2026-12-02)

| Élément | Où | État |
|---|---|---|
| Module d’humeur, priorités, fondus de 0,18 s, poses fonction du temps seul | `runtime/robot-mood.ts` | Implémenté, testé |
| Décalages sur les axes existants du low poly | `LowPolyRobot.express`, `View.draw` (`RobotLook.mood`) | Implémenté |
| Vide devant le robot | `World.dropAhead()` (lecture seule) | Implémenté, testé |
| Réglage du niveau `settings.idleReactions` (schéma v17) et onglet Robot | `content/room.ts`, `content/level-settings.ts`, `apps/level-dialog.ts` | Implémenté, testé, exporté |
| « Animations réduites » (Réglages, Player et Lab) | `apps/layout.ts`, `apps/studio-shell.ts` | Implémenté, testé |
| Scène Lab « Humeurs de R‑01 » (`scene=humeurs`) | `content/mood-lab.ts` | Implémenté |
| Attente : I1 à I7 | | Implémenté |
| Terrain : T1 vertige, T3 chute, T4 étourdi | | Implémenté |
| Réussite et échec : R1 (objet posé), R2, R3, E1, E2 | `reactionForAction`, sortie déverrouillée | Implémenté |
| R4 objet saisi, E3 découragement, E4 fausse piste Ghost (2026-12-06) | `robot-mood.ts` : humeurs `grabbed`, `discouraged`, `ghost` | Implémenté, testé. E3 suit le troisième échec (non, erreur, Ghost) en moins de 60 s ; un succès entre deux remet le compte à zéro ; pas sous « animations réduites », qui garde R4 et E4 |
| T6 choc contre un obstacle (2026-12-06) | `World.bumps` et `World.bumpedBackward` (lecture seule, ni sauvegardés ni rejoués), humeur `bump`, fait `bumped` lu par la session | Implémenté, testé. Choc : à plus de la moitié de la vitesse, un pas qui ne couvre presque rien de son chemin (< 10 %) juste après un pas qui en couvrait au moins la moitié. Longer un mur en biais, pousser un bloc ou rester appuyé contre le mur n’en est pas un, ni avancer les derniers centimètres jusqu’au mur (25 cm de chemin libre entre deux chocs). La coque bascule à l’opposé de l’obstacle : en arrière pour l’avant, en avant à reculons. Priorité d’une surprise : coupe une surprise, jamais une réussite ni un échec ; pas en l’air ni sous « animations réduites » |
| T5 rebord atteint, T7 effort (2026-12-06) | `robot-mood.ts` : humeurs `proud`, `strain` ; `World.straining` (lecture seule) | Implémenté, testé. T5 : atterrir plus de 10 cm au‑dessus du sol quitté (plus qu’une marche) ; un atterrissage dur garde T4. T7 : une caisse glisse devant le robot pendant ce pas, ou le robot appuie depuis plus d’une seconde contre ce qui ne bouge pas ; la pose tremble tant que dure l’effort (images dessinées, plafond de rendu inchangé), un choc ou une réaction passe devant puis l’effort revient. Ni l’un ni l’autre sous « animations réduites » |
| B3 démarrage, E5 hors de portée, S4 soulagement, N1 batterie faible (2026-12-06) | `robot-mood.ts` : humeurs `boot`, `reach`, `relief`, `RobotMood.boot`, fait `low` ; session | Implémenté, testé. B3 : une fois par session, quand la salle est prête à jouer, en vue de dessus seulement (la reprise d’une sauvegarde ouvre une session). E5 : E sans aucune cible. S4 : une entrée pendant le vertige ou la pose au bord. N1 : batterie sous 20 % (salles à batterie, pas vide) ; décalage ajouté sous toutes les humeurs, fondu à l’entrée et à la sortie, puis aucune image de plus. Aucun sous « animations réduites », sauf N1 qui est un état |
| B1 regard vers l’objet proche, S3 curiosité (2026-12-06) | `robot-mood.ts` : humeurs `notice`, `curious` ; session | Implémenté, testé. B1 : robot immobile et sans autre humeur, la cible de E vue pour la première fois de la visite ; la tête se tourne vers elle et revient (1,2 s, priorité la plus basse). S3 : un marquage révélé (lampe ou lumière, `reveal` autre que `always`) à moins de 3 m ; tête tournée vers lui et penchée (1 s). Ni l’un ni l’autre sous « animations réduites » |
| B2 écoute de la console (2026-12-06) | humeur `listen`, fait `listening` (session : une console IA à moins de 3 m dont le programme parle, `World.terminalFace`) | Implémenté, testé. Tête vers l’écran, léger roulis, tant qu’elle parle ; tournée de nouveau si le robot a tourné de plus de 15° ; une réaction passe devant puis l’écoute reprend. Pas sous « animations réduites » |
| S2 peur, cas « pièce soudain noire » (2026-12-06) | humeur `fear` ; session | Implémenté, testé. La dernière lumière (`light`) de la salle s’éteint : cou rentré, coque en arrière, puis frisson (1,2 s). Passe devant une surprise, jamais devant une réussite. Bruit fort et objet qui tombe : pas encore |
| T2 perché (2026-12-06) | humeur d’attente `perched`, fait `perched` (pieds à plus de 30 cm du sol de la pièce, pas de vide devant, pas en l’air) | Implémenté, testé. Au premier palier de l’attente (après D), à la place des coups d’œil : cou rentré, deux regards rapides vers le bas (2 s) ; le vertige au bord passe avant ; une entrée l’arrête |
| T9 ascenseur (2026-12-06) | `World.riding` (lecture seule : le sol sous le robot immobile monte ou descend pendant ce pas), humeur tenue `lift` | Implémenté, testé. Tête vers où il va, coque un peu abaissée ; pose tenue (aucune image à elle : le trajet redessine déjà la vue) ; un changement de sens la rejoue ; une réaction passe devant puis le trajet se montre de nouveau. Pas sous « animations réduites » |
| R5 photo prise | | Sans objet tant que la photo ne se prend qu’en vue robot : le corps n’y est pas dessiné |
| Émotions : S1 étonnement (porte, coulisse, lumière, lampe, ascenseur à moins de 2 m, 1,5 s après la dernière entrée) | | Implémenté |
| Énergie : N2 panne, N3 remise en marche (réveil) | | Implémenté |
| T8 pente forte (2026-12-06) | `World.groundPitch()` (lecture seule : angle de la rampe ou de l’escalier sous le robot dans son sens de marche), `inclineOf`, `STEEP_SLOPE` = 0,19 rad ; fait `incline` | Implémenté, testé. Au‑delà de 19 cm par mètre (rampes jusqu’à 30 cm/m, escaliers jusqu’à 60 cm/m) : tête plus basse en montée, levée en descente, cou un peu rentré. Ajouté à l’humeur jouée comme N1, en fondu, tenu (aucune image de plus). Rien en l’air ni en animations réduites. Note : la limite du châssis (`CHASSIS.maxPitch` 0,18 à 45 % de la pente) n’est jamais atteinte par les rampes autorisées ; le seuil est donc pris sur la pente du sol. Exposé en `data-robot-incline` |
| T10 entrée dans le noir (2026-12-06) | `World.inDark()` (lecture seule) ; humeur `dark` (1,2 s) ; session | Implémenté, testé. Seulement dans une salle sombre (sans soleil, ambiance ≤ 0,6, `DIM_AMBIENT`) qui a des lumières : lampe du robot éteinte, aucune lumière allumée n’atteint l’œil (mêmes tests géométriques que les capteurs de lumière). Regardé de nouveau tous les 10 cm parcourus ; oublié quand une lumière ou la lampe change (la pièce qui s’éteint autour du robot immobile est S2). Cou rentré, tête qui balaie d’un côté puis de l’autre. Mesure (Node) : `inDark` 0,036 ms médiane, 0,56 ms max avec 16 lumières et 100 obstacles |
| S2 (bruit fort, objet qui tombe) | | Sans objet dans le moteur actuel (2026-12-06) : aucun objet ne tombe (les objets n’ont pas de gravité, seul le robot tombe) et les sons ne sont pas situés dans la salle (pas de distance à mesurer). Quand une salle fait un bruit fort par une animation, l’auteur ajoute « Réagir → peur » au même instant (piste Robot d’Animer ou réaction d’Automatiser). À reprendre si des objets tombants ou des sons situés arrivent |

Tests :
- `tests/robot-mood.test.ts` : paliers de l’attente, réveil, interruption en moins de 0,2 s, vertige seulement au bord après D, animations réduites, priorités et panne, chute, surprise, cou jamais au-dessus de sa hauteur, mêmes poses à 20 et à 30 Hz, réactions aux actions, `dropAhead` sans effet sur l’état, schéma v15.
- `tests/robot-mood.test.ts` (2026-12-06) : E4 et R4 finis et revenus au neutre, gardés par « animations réduites », tête penchée des deux côtés (E4), regard vers le bas (R4) ; E3 au troisième échec en moins d’une minute (soupir puis regard), compte remis à zéro après, pas d’E3 pour des échecs étalés, avec un succès entre deux, ni réduit ; cou jamais au‑dessus de sa hauteur pour les trois.
- `tests/drive.test.ts` (2026-12-06, T6) : un choc lancé contre le mur, un seul en restant appuyé, aucun en arrivant lentement ni en avançant les derniers centimètres, un deuxième relancé, un choc arrière à reculons ; aucun en longeant un mur en biais. `tests/robot-mood.test.ts` : bascule en arrière (avant en reculant), retour au neutre en 0,4 s, pas sous une réussite, coupe une surprise, rien en l’air ni réduit.
- `tests/contact-push.test.ts` (T7) : effort en poussant la caisse, pas en roulant, oui après plus d’une seconde contre le mur, fini à l’arrêt. `tests/robot-mood.test.ts` : T7 penché et tremblant, choc par‑dessus puis retour de l’effort, rien réduit ; T5 tête haute en arrivant 15 cm plus haut, rien sur place ni pour une marche de 7 cm, ni réduit.
- `tests/robot-mood.test.ts` (B3, E5, S4, N1) : poses jouées puis neutres, cou par crans et tête qui balaie (B3), relâché au bord (S4), rien réduit, B3 jamais sur la panne ; N1 tenu sans image, signature distincte, sous une réaction, rendu neutre à la recharge.
- `tests/e2e/robot-mood.spec.ts`, « démarrage (B3)… hors de portée (E5) » : `boot` à l’arrivée (observé dès la première image), puis E sans cible : `reach`, aucun panneau.
- `tests/e2e/robot-mood.spec.ts`, « effort (T7) » : scène `poussee`, `strain` pendant la poussée avec des images dessinées, puis le neutre en lâchant ; `contact-push.spec.ts` garde son plafond d’ombres (5 par seconde).
- `tests/e2e/robot-mood.spec.ts`, « choc (T6) » : aux archives, reculer contre le mur donne une fois `bump` (observé par un `MutationObserver`), rester appuyé 1,5 s n’en redonne pas.
- `tests/e2e/robot-mood.spec.ts`, « découragement (E3) » : trois mauvaises réponses au terminal des archives, puis `discouraged`, puis le neutre.
- `tests/e2e/robot-mood.spec.ts` : vertige puis pose tenue sans image dessinée et sans déplacement, une touche l’arrête ; animations réduites (ni attente ni vertige, mais E2 et R2 au terminal) ; délai réglé dans l’onglet Robot et exporté.

Limites : coût par image et nombre d’images dessinées par minute d’attente non mesurés sur machine cible. Le modèle GLB détaillé n’a pas d’humeur (il sera retiré).

## 12. Gestes de R‑01 faits par l’auteur (2026-12-06)

L’auteur compose ses propres gestes de R‑01 dans « Animer » › Robot › « Gestes de R‑01 ». Un geste est une suite de poses clés des articulations du robot. Il se joue :
- par l’action « Geste » d’une piste Robot ;
- par l’action robot « Geste » d’une réaction (Automatiser).

Schéma de salle **v48** (`animations.gestures`, migration v47 → v48 à l’identique). ADR 0112. Sons des clés : schéma **v49** (§ 12.6).

### 12.1 Canaux et bornes

Chaque clé donne un instant (0 à 10 s) et tout ou partie des canaux ci‑dessous. Un canal absent d’une clé est au repos. Les unités du document sont celles de l’auteur ; le moteur convertit en mètres et radians.

| Groupe | Canal | Bornes |
|---|---|---|
| Tête et cou | tourner (gauche +) | ±90° |
| | lever (haut +) | ±35° |
| | pencher (droite +) | ±25° |
| | rentrer le cou | −8 à 0 cm (jamais au‑dessus de sa hauteur) |
| | fermer les yeux (v51) | 0 à 100 % |
| Coque | hauteur | ±3 cm |
| | cabrer, pencher | ±8° |
| | glisser | ±3 cm |
| Chenilles (gauche, droite) | lever | 0 à 3 cm |
| | cabrer | −6 à 12° |
| Bras, mains, jambes (2026-12-27) | voir `docs/202` | |

Les bornes reprennent celles des humeurs (§ 4). Un geste ne peut ni enfoncer la tête dans la coque, ni pencher le robot plus que sa suspension sur une marche.

Autres limites :
- 16 gestes par salle et 16 clés par geste ;
- clés strictement dans l’ordre du temps ;
- arrivée à une clé : douce (par défaut), régulière, ou sèche (le robot tient la pose précédente jusqu’à l’instant de la clé).

### 12.2 Règles

- **Présentation seulement**, comme les humeurs :
  - un geste ne déplace pas le robot dans le monde ;
  - il ne change ni le rejeu, ni la sauvegarde, ni une énigme ;
  - l’action « Geste » ne retient pas l’animation : le moteur émet un signal (`cue` `gesture`) et passe à l’action suivante.
- **Humeur `gesture`**, de priorité 3. Elle passe :
  - après la batterie vide et les chutes ;
  - avant l’attente et les réactions de réussite.
- **Animations réduites** : le geste est joué quand même. C’est un contenu voulu par l’auteur, pas une animation d’ambiance.
- **Validation** : une action « Geste », d’animation ou de réaction, doit nommer un geste de la salle. Un geste utilisé ne se supprime pas ; l’atelier dit où il sert.

### 12.3 Atelier

- **Modèles de départ** : « Salut », « Montre à gauche », « S’incline », « Impatient », « Clin d’œil », « S’assoupit » (ces deux derniers ferment les yeux, v51), quatre modèles avec bras et jambes (`docs/202`), ou une pose libre.
- **Clés** : une ligne de boutons ; ajouter une clé copie la pose choisie, un peu plus tard.
- **Curseurs** : un par canal. Glisser montre la pose sur le robot de la vue tout de suite ; relâcher écrit la clé, ce qui fait une seule étape d’annulation.
- **Lecture et cadrage** :
  - « Jouer » joue le geste dans la vue, à une pose toutes les 50 ms, jamais plus ;
  - « Cadrer R‑01 » met la vue de l’aperçu sur le robot.
- **Aperçu de la Timeline** : une animation dont la piste Robot contient « Geste » le joue sur le robot de la vue, puis le robot revient au repos.
- **Retour au repos** : en quittant l’onglet Robot et en fermant l’atelier.

### 12.4 Tests et mesures

- `tests/robot-gesture.test.ts` (13, dont 3 pour les sons, § 12.6) :
  - schéma et migration ;
  - validation dans les animations et les réactions ;
  - poses : valeurs exactes aux clés, arrivées douce et sèche, maintien après la dernière clé, chenilles gauche et droite ;
  - humeur : fin, animations réduites, batterie vide prioritaire ;
  - moteur : signal sans retenue de l’animation ;
  - commandes et utilisations.
- `tests/e2e/robot-gestures.spec.ts` couvre la chaîne entière :
  - créer, cadrer, choisir une clé, curseur (pose visible), ajouter une clé ;
  - animation avec l’action à 0 s, jouée aussi par l’aperçu après « Début » ;
  - aperçu de la Timeline (le geste puis le repos) ;
  - son d’une clé : entendu au choix, ♪ sur la clé, réentendu par « Jouer » ;
  - en jeu (humeur `gesture` puis retour, son de la clé entendu). Le geste est court et peut commencer pendant que les panneaux se replient : le test relève les humeurs dès avant le passage en jeu ;
  - dans Automatiser : verbe « geste » d’une action « Faire agir R-01 », phrase de la fiche, « Essayer » joue le geste en jeu.
- **Mesure** (1366 × 768, SwiftShader) :
  - curseur : 0,1 ms de JavaScript par événement en médiane, 0,4 ms au plus ;
  - « Jouer » : environ 18 images par seconde, sous les 20.

  Non qualifié sur matériel.

### 12.5 Limites

- **Pas de bras** : les gestes portent sur les articulations du low poly, et le robot n’a pas de bras.
- **Un son par clé** au plus, parmi les sons de l’animation (pas de son importé). Son volume se règle depuis la v53 (§ 12.6).

### 12.6 Sons des clés (schéma v49, 2026-12-06)

Une clé peut nommer un **son** (`sound`), entendu quand le geste atteint la clé : un ronronnement de moteur au départ, un clic à l’arrêt de la tête. Les sons sont ceux des animations (`content/animation/cues.ts`, les noms de `audio/cues.ts`) : aucun nouveau fichier, aucune nouvelle voie de lecture.

- **Schéma** : champ optionnel de la clé ; migration v48 → v49 à l’identique (aucun son avant).
- **Moteur** (`runtime/robot-gesture.ts`, `gestureSounds`) : les sons des clés franchies entre deux instants, dans l’ordre. Fonction pure du temps du geste :
  - une clé à 0 s sonne au départ ;
  - une image qui saute plusieurs clés les entend toutes ;
  - un geste coupé par une humeur prioritaire (chute, batterie) n’en fait plus entendre.
- **Jeu** (`apps/session.ts`) : à chaque mise à jour des humeurs, les sons des clés franchies depuis la précédente passent par le lecteur de sons de la session, avec le réglage « Son » du joueur et les mêmes limites que les autres sons. Présentation seulement : ni le rejeu ni la sauvegarde ne changent.
- **Atelier** :
  - liste « Son » de la clé (Aucun, puis les sons), qui fait entendre le son choisi ;
  - ♪ sur le bouton d’une clé qui a un son ;
  - « Jouer » fait entendre les sons aux instants des clés ;
  - l’aperçu de la Timeline fait aussi entendre les sons des pistes Son, qui étaient muets jusqu’ici.

  Ces aperçus passent par un lecteur de sons de l’atelier, soumis au même réglage « Son ».
- **Tests** : 3 tests unitaires (schéma et migration, clés franchies et ordre, geste coupé), et le parcours navigateur de § 12.4.
- **Mesure** : aucun rendu en plus ; le coût est un filtre de 16 clés au plus par mise à jour des humeurs. Non qualifié sur matériel (son compris).
- **Volume par clé (schéma v53, 2026-12-07)** :
  - champ `volume` de la clé : 10 à 100 %, par dizaines ; il n'existe qu'avec un son (le schéma refuse un volume seul, et retirer le son retire le volume) ; 100 % s'écrit par l'absence du champ ; migration v52 → v53 à l'identique ;
  - `gestureSounds` rend `{ cue, volume }` (0,1 à 1) ; le lecteur de sons (`SoundPlayer.play(cue, now, volume)`) multiplie le gain de chaque note par ce volume, et ne programme rien à 0 ;
  - atelier : liste « Volume » à côté de « Son », grisée sans son ; le choix fait entendre le son à ce volume ; le miroir, la durée, le copier-coller de pose et la duplication le gardent ;
  - diagnostics : `data-sound-volume` (jeu) et `data-anim-sound-volume` (atelier) donnent le volume du dernier son, sans changer `data-sound-cues` ni `data-anim-sounds` ;
  - tests : `robot-gesture.test.ts` (bornes, dizaines, volume sans son refusé, migration ; volume entendu, gardé par le miroir, la durée, la pose) ; la chasse `robot-gesture-chaos.test.ts` règle des volumes au hasard (dont des refusés) et vérifie qu'aucun volume n'existe sans son ; e2e `robot-gestures.spec.ts` (30 % entendu au choix et par « Jouer », grisé sur une clé sans son).

### 12.7 Outils d’animation des gestes (2026-12-06)

Ce qu’un animateur attend pour composer, sans changer le schéma (v49) :

| Outil | Ce qu’il fait | Écrit |
|---|---|---|
| **Temps** (curseur) | montre sur le robot la pose à n’importe quel instant du geste, entre les clés | rien (vue seulement) |
| **Durée (s)** | plus vite ou plus lentement : toutes les clés gardent leur place relative, au centième de seconde ; refusé si deux clés se rejoindraient | une étape |
| **Dupliquer** | une copie « … (copie) » juste après, choisie : le départ d’une variante | une étape |
| **Miroir** | la gauche devient la droite : tête tournée et penchée, coque penchée et glissée de l’autre côté, chenilles échangées ; « gauche » et « droite » échangés dans le nom. Deux miroirs rendent l’original | une étape |
| **Copier la pose / Coller** | les canaux d’une clé, collés sur une autre clé (du même geste ou d’un autre). L’instant, l’arrivée et le son de la clé restent les siens | une étape (coller) |
| **Repos** | tous les canaux de la clé à zéro | une étape |
| **Frise des clés** | les clés posées à leur instant (♦ ; point au centre : clé avec son). Un clic choisit une clé ; la glisser change son instant, par pas de 0,05 s (Ctrl : au centième), jamais au‑delà de ses voisines. La tête de lecture suit « Jouer » et le curseur « Temps ». Les boutons des clés restent le chemin sans pointeur | une étape au relâcher |
| **Viser** | puis un clic dans la vue : sur un objet (la boîte la plus proche, murs coupés par la caméra exclus), sinon sur le sol, la tête de la clé tourne et se lève vers ce point, depuis l'œil de R‑01 à la hauteur du cou de la clé (`aimToward`, l'inverse exact de `headSight`). Au‑delà de la course de la tête, le message le dit et l'angle reste au bout. Les autres canaux de la clé restent. Échap ou le bouton à nouveau : annulé ; le clic ne choisit pas d'objet. **Avant le clic** (2026-12-06), la tête suit le pointeur dans la vue : la pose de la clé visée est montrée sur R‑01, rien n'est écrit, et Échap rend la pose de la clé (coût d'un mouvement du pointeur mesuré dans Chromium, 300 mouvements : p95 0,1 ms, max 1,2 ms, la résolution de l'horloge étant 0,1 ms) | une étape (au clic) |
| **Poser** | à côté de « Viser » : dans la vue, glisser une partie de R‑01 pose la clé choisie. Le survol nomme la partie sous le pointeur (tête, coque, chenille gauche ou droite). **Tête** : à droite ou à gauche elle tourne, vers le haut elle se lève ; avec Maj, elle penche et le cou monte. **Coque** : vers le haut elle monte, de côté elle penche ; avec Maj, elle cabre et glisse. **Chenille** : vers le haut elle se lève ; avec Maj, elle cabre. Chaque canal suit le pas et les bornes de son champ (`dragPose`, `content/animation/gesture.ts`), le sens suivant le côté d'où la caméra regarde R‑01. La pose se montre pendant le glisser ; un glisser commencé hors du robot tourne la caméra. Échap pendant le glisser rend la pose (rien d'écrit) ; sinon Échap ou le bouton arrête l'outil. Coût d'un mouvement du pointeur mesuré dans Chromium (200 survols, 200 mouvements en glisser) : p95 0,1 ms, max 1,2 ms | une étape au relâcher |
| **Pelure** | pelure d'oignon : R‑01 est dessiné en traits bleu pâle à la clé d'avant et à celle d'après la clé choisie, pour régler une pose entre ses voisines. Ce sont quatre boîtes orientées (coque, tête, chenilles), calculées dans la hiérarchie même du modèle (`LowPolyRobot.outline`). Elles sont recalculées seulement quand une pose ou le robot change, puis dessinées dans un seul appel. Le bouton à nouveau, ou un autre onglet, les retire. Coût mesuré : 0,02 ms pour deux silhouettes (médiane, Node) | rien (vue seulement) |
| **Exporter, Importer** | ⤓ à côté du geste : le geste seul dans un fichier `agi-r-animations` v2 (`exportLibrary(…, [], [id])`). « Importer… » à côté de « Nouveau geste » lit un tel fichier, ou des animations exportées avec les gestes qu'elles jouent : un identifiant pris est renommé (`nod` → `nod-2`) et les actions « Geste » suivent ; au‑delà de 16 gestes, le surplus est nommé, pas importé. Même chemin que l'import de la bibliothèque (`library-import.ts`) | une étape (import) |
| **Ralenti, Boucle** | à côté de la durée : « Jouer » montre le geste à vitesse réelle, ou au ralenti ×0,5 ou ×0,25, pour étudier une pose ; « Boucle » le reprend à son début jusqu'à ce qu'on l'arrête. Les sons des clés sont entendus à chaque tour. « Jouer » à nouveau pendant la lecture l'arrête et remontre la clé choisie. Ces réglages ne valent que dans l'atelier : un geste joué par une animation ou en jeu l'est toujours à sa vitesse, une fois (`playbackTime`). La vitesse, « Boucle » et « Pelure » sont gardés par le navigateur d'une visite à l'autre (`KeptPrefs`, clé `agi-r-animer-prefs`) ; une vitesse inconnue relue revient à la vitesse réelle | rien (vue seulement) |
| **Courbes** | sous la frise, à la même échelle : la valeur de chaque canal utilisé au fil du temps, chacun contre sa propre borne (0 sur la ligne du milieu), les clés en traits fins ; une clé « sèche » fait une marche droite. Lues dans la pose même du robot (`gestureCurves`, `runtime/robot-gesture.ts`). Un clic ou un glisser sur les courbes déplace le **Temps** ; un canal de la légende se montre seul, un second clic les remontre tous. **Points de clé** (2026-12-07) : chaque clé est un point sur chaque courbe montrée (sur la seule courbe choisie dans la légende, pour viser juste). Le glisser vers le haut ou le bas règle ce canal de la clé, au pas du canal (Ctrl : au dixième du pas), dans ses bornes ; la pose de R‑01 et la courbe suivent le pointeur, et la valeur est écrite au relâcher. Échap pendant le glisser rend la valeur. Au clavier : ↑ ↓ d'un pas (Ctrl : un dixième), ← → passent à la clé voisine, le focus reste sur la courbe. Un canal ramené à 0 est retiré de la clé (`setKeyChannel`, `content/animation/gesture.ts`). Le graphe est le composant partagé `apps/curve-graph.ts` | rien pour le temps ; une étape par point relâché ou par flèche |

Dans la **Timeline**, l’action « Geste » d’une piste Robot porte le nom du geste et une barre de sa durée : on voit où il chevauche l’action suivante. Un geste absent est écrit « (absent) ». Le **Diagnostic** signale un geste coupé (`gesture-cut`, docs/39) : un geste, ou une réaction autre que « surprise », placé avant la fin du geste précédent de la même piste le remplace. L’avis donne l’instant de fin du geste coupé.

Fonctions pures dans `content/animation/gesture.ts` : `duplicateGesture`, `mirrorGesture` (et `mirrorKey`, `mirrorLabel`), `retimeGesture`, `keyPose`, `withPose`. Dans `runtime/robot-gesture.ts` : `gestureCurves` (points à 80 instants réguliers, à chaque clé et juste avant une clé sèche) et `poseChannel` (un canal d'une pose du robot, rendu aux unités de l'auteur, exact aux bornes). Les bornes des canaux échangés ou inversés par le miroir sont symétriques, donc un miroir est toujours valide.

Tests :
- `tests/robot-gesture.test.ts`, 4 tests :
  - miroir pose par pose aux instants clés et entre eux ;
  - durée, avec la pose à l’instant mis à l’échelle égale à l’originale ;
  - dupliquer, limite de 16 ;
  - copier et coller, repos ;
  - courbes : canaux utilisés seulement, chaque point égal à la pose du robot, marche droite d'une clé sèche, aucune courbe au repos.
- `tests/robot-gesture-chaos.test.ts` (8 graines × 300 commandes au hasard : ajouter, dupliquer, miroir, durée, canal, point de courbe glissé (jamais refusé), insérer, supprimer, glisser ou taper un instant, arrivée, son, copier / coller, renommer) : après chaque commande, gestes valides et dans leurs limites, pose et courbes finies et dans les bornes de chaque canal à tout instant, pose exacte aux clés, deux miroirs rendent les mêmes poses, chaque son entendu une fois ; un refus ne change rien ; la salle les garde à l'identique. Une passe plus longue (8 × 3 000) n'a rien trouvé.
- `tests/e2e/robot-gestures-monkey.spec.ts` : 120 actions au hasard (graine fixe) dans le panneau et la vue, dont 22 sur les points des courbes (glissers, Échap, flèches, depuis le 2026-12-07), sans aucune erreur JavaScript.
- `tests/head-aim.test.ts` : viser est l'inverse exact de la ligne de visée (200 cas au hasard), point touché sur la boîte la plus proche.
- `tests/e2e/robot-gestures.spec.ts`, un parcours :
  - pose à 0,2 s entre deux clés ;
  - courbes des deux canaux de « Montre à gauche », clic à 1 s (pose tenue, tête de lecture), un canal seul puis tous ;
  - durée doublée ;
  - pose copiée puis remise au repos ;
  - copie en miroir, puis Ctrl+Z ;
  - clé glissée d’une seconde sur la frise, puis butée contre sa voisine ;
  - tête de lecture pendant « Jouer ».
- `tests/e2e/robot-gestures.spec.ts`, « Viser » : armé puis Échap (rien d'écrit) ; clic à gauche de R‑01 cadré, tête tournée à gauche, penché de « Salut » gardé, une étape d'annulation.
- `tests/robot-gesture.test.ts`, « Poser » : chaque canal suit le pas, s'arrête à sa borne, revient à zéro et disparaît de la clé ; Maj donne les seconds canaux.
- `tests/e2e/robot-gestures.spec.ts`, « Poser » : tête glissée de côté (±30°), Ctrl+Z ; coque levée à 1,5 ; chenille cabrée à 6 avec Maj ; Échap pendant un glisser rend la pose, puis arrête l'outil.
- `tests/robot-lowpoly.test.ts`, silhouette : quatre boîtes qui enveloppent le modèle des pieds au haut de la tête ; tête tournée et levée de 10 cm, seule sa boîte bouge (+10 cm) ; coque levée de 3 cm par une humeur, les chenilles restent.
- `tests/animation-gestures-kept.test.ts` (8) : aucune modification des animations ne perd les gestes (objet supprimé, pistes réattribuées, copie retargetée, caméra ou clip supprimé, ambiance posée et retirée, import) ; fichier v2 : un clip emporte les gestes qu'il joue, un geste s'exporte seul, renommage et actions qui suivent, fichier v1 lu, action vers un geste absent retirée, plafond de 16.
- `tests/e2e/robot-gestures.spec.ts`, « un geste exporté seul se réimporte » : fichier `.geste.json` v2, réimport renommé et choisi, fichier abîmé refusé sans rien ajouter.
- `tests/e2e/robot-gestures.spec.ts`, « vitesse, Boucle et Pelure retrouvés après un rechargement » : ralenti ×0,5, Boucle et Pelure choisis, page rechargée, les trois retrouvés.
- `tests/e2e/robot-gestures.spec.ts`, « Pelure » : première clé, une silhouette ; clé du milieu, deux ; bouton à nouveau, aucune ; autre onglet, aucune ; aucune erreur JavaScript.
- `tests/robot-gesture.test.ts`, `playbackTime` : ralenti ×0,5 et ×0,25, fin, boucle et tours comptés, geste de durée nulle.
- `tests/robot-gesture.test.ts`, points de courbe : au pas du canal et au dixième, dans les bornes, 0 retire le canal, l'instant, l'arrivée, le son et les autres canaux tenus ; pour chaque canal, 40 valeurs au hasard donnent une clé valide dont la pose montre cette valeur.
- `tests/e2e/robot-gestures.spec.ts`, « courbes » : 8 points (4 clés × 2 canaux) ; la tête glissée de 60° à 30° (pose suivie avant le relâcher), écrit, curseur du canal d'accord, Ctrl+Z (une étape) ; ↑ (65°), → (clé suivante, focus gardé), ↓ (55°, pose montrée) ; Échap pendant un glisser : « rien changé », valeur rendue ; aucune erreur JavaScript.
- **Mesure** (1366 × 768, SwiftShader, « S'assoupit » : 4 courbes, 5 clés, 200 mouvements) : 0,2 ms médiane, 0,3 ms p95, 0,8 ms max de JavaScript par mouvement du pointeur (courbe recalculée, pose montrée). Non qualifié sur matériel.
- `tests/e2e/robot-gestures.spec.ts`, ralenti et boucle : au quart de la vitesse, toujours en cours après la durée du geste ; « Jouer » à nouveau l'arrête et remontre la clé ; en boucle, toujours en cours après deux durées ; une fois, fini après sa durée.

### 12.8 « Réagir » : les humeurs au choix de l’auteur (schéma v50, 2026-12-06)

L’action « Réagir » d’une piste Robot (Animer) et d’une réaction (Automatiser) proposait six humeurs (seize désormais) : oui, non, réponse, erreur, surprise, victoire. Elle propose aussi, depuis le schéma v50, celles que le jeu joue de lui‑même :

| Choix | Humeur | Ce que fait R‑01 |
|---|---|---|
| Fausse piste | E4 `ghost` | tête penchée d’un côté puis de l’autre |
| Objet saisi | R4 `grabbed` | regard vers le bas, petit hochement |
| Découragé | E3 `discouraged` | long soupir, tête basse, regard au joueur |
| Choc | T6 `bump` | bascule en arrière, tête secouée |
| Fier | T5 `proud` | coque soulevée, tête haute |
| Hors de portée | E5 `reach` | tête penchée, coque tendue vers l’avant |
| Démarrage | B3 `boot` | cou par crans, regard à gauche puis à droite, chenilles tour à tour |
| Soulagé | S4 `relief` | coque qui descend puis remonte |
| Curieux | S3 `curious` | tête penchée, coque qui se penche en avant (sans direction : devant lui) |
| Peur | S2 `fear` | cou rentré, coque en arrière, frisson |

- Les états tenus (vertige, effort, sommeil, panne) ne se demandent pas : ils suivent le monde.
- Mêmes règles que les six premières : priorités du § 7, rien en vue robot. « Animations réduites » ne garde que les humeurs essentielles (réussites, échecs, fausse piste, objet saisi). Pour montrer un mouvement au joueur quoi qu’il arrive, faire un geste (§ 12).
- Migration v49 → v50 à l’identique. Une application v49 refuse une salle v50.
- Aperçu dans Animer : choisir une humeur dans « Réagir » (liste de la piste Robot ou inspecteur) la joue une fois sur R‑01 dans la vue. Quand la Timeline lit une action « Réagir », R‑01 joue l’humeur dans la vue de l’atelier, avec la pose même du jeu (`moodPose`, fonction du temps seul, une pose toutes les 50 ms), puis revient au repos. Comme pour les gestes, l’aperçu ne connaît pas les priorités du jeu : une action suivante remplace la précédente.
- Tests : `tests/robot-react-moods.test.ts` (migration ; les 16 humeurs acceptées dans une animation et dans une réaction, une inconnue refusée ; mots dans Animer et Automatiser, durée, lecture).
- Navigateur : `tests/e2e/robot-gestures.spec.ts`, « Réagir propose les humeurs… » (16 choix ; « Fier » choisi : joué une fois dans la vue ; « Choc » choisi, lu depuis la Timeline : la pose de R‑01 change, puis repos).

### 12.9 Les yeux de R‑01 (schéma v51, 2026-12-06)

Les deux lentilles de la visière se ferment : écrasées autour de leur milieu, il en reste un trait (15 % de leur hauteur), pour qu'un robot endormi se lise encore comme un robot.

- **Gestes** : canal « Yeux : fermer », de 0 % (ouverts) à 100 % (fermés), dans le groupe Tête. Il s'interpole comme les autres canaux (arrivée douce, régulière ou sèche). Le miroir d'un geste le garde tel quel. Courbe bleu clair dans l'aperçu des courbes.
- **Humeurs** (`MoodPose.eyes`, 0 ouverts à 1 fermés) :
  - endormi, respiration du sommeil, panne : fermés ; s'endormir et s'éteindre les ferment peu à peu ;
  - somnolent : à 60 % ; en somnolant, les paupières tombent à chaque hochement et se rouvrent au sursaut ;
  - coup d'œil : un clignement au milieu ; réveil : un clignement ;
  - étourdi après une chute, découragé : mi‑clos ;
  - batterie faible (N1) : au moins 35 %, sous toutes les humeurs.
- **Modèles** : « Clin d’œil » (tête penchée, yeux fermés 0,2 s, 0,7 s) et « S’assoupit » (la tête tombe, les yeux se ferment, sursaut à 1,8 s, 2,2 s).
- **Coût** : aucune image de plus. Les yeux bougent seulement pendant des humeurs déjà animées, ou restent fixes (tenue).
- **Schéma v51** : `eyes` est un canal optionnel des clés ; migration v50 → v51 à l'identique.
- **Tests** : `tests/robot-eyes.test.ts` (4 : canal, bornes, migration, miroir ; pose d'un geste ; humeurs ; le modèle écrase les lentilles autour de leur milieu) ; e2e `robot-gestures.spec.ts` « Yeux : fermer » (le curseur ferme les yeux de R‑01 dans la vue, `data-edit-robot-eyes`, la clé le garde).
- **Limite** : pas de paupière dessinée ni d'expression des yeux (colère, surprise) ; seulement l'ouverture.

### 12.10 « Mes gestes » : des gestes pour toutes les salles (2026-12-07)

Un geste de R‑01 se garde **dans le navigateur**, hors de toute salle, et se met dans une autre salle sans passer par un fichier (l'export reste pour changer de navigateur ou partager).

- **Atelier** (Animer › Robot › Gestes, sous « Nouveau geste ») :
  - liste « Mes gestes », les plus récemment gardés d'abord ;
  - « **Mettre dans la salle** » ajoute le geste choisi aux gestes de la salle (16 au plus) ; un id déjà pris est renommé (`clin-d-oeil-2`, « Clin d'œil (2) ») ; une étape d'historique de la salle ;
  - « **Retirer** » l'ôte de Mes gestes (les salles qui l'ont le gardent) ;
  - « **Garder** » range le geste ouvert (un geste gardé de nouveau sous le même id est mis à jour, pas doublé).
- **Stockage** : magasin `gestures` de la base `agi-r-assets` (version 6, ajout seul : les magasins existants gardent leurs enregistrements), un enregistrement versionné par geste (`{ version: 1, gesture, savedAt }`), **64 au plus**. Chaque enregistrement est validé à la lecture par le schéma des gestes ; un enregistrement abîmé est écarté et compté (info-bulle de la liste). Rien dans localStorage.
- **Modules** : `content/animation/gesture-library.ts` (pur : lecture validée, garder, mettre dans la salle), `loading/gesture-store.ts` (IndexedDB), le volet des gestes pour l'affichage.
- **Correctif** : l'identifiant d'un geste garde les ligatures (« Clin d'œil » → `clin-d-oeil`, et non `clin-d-il`).
- **Tests** : `tests/gesture-library.test.ts` (4 : lecture et abîmés écartés, garder et remplacer et limite, mettre dans la salle et renommer et limite, ligatures) ; e2e `gesture-library.spec.ts` (garder « Clin d'œil » dans une salle, mis à jour sans doublon ; dans une autre salle, mis deux fois, renommé, ses yeux fermés à la clé 2 ; retiré, la salle garde ses deux gestes ; aucune erreur JavaScript).
- **Limite** : pas de classement ni de dossiers ; pas de partage entre navigateurs autrement que par fichier.

