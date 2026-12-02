# Petites animations de R‑01 : catalogue à prévoir

Statut : **proposition** du 2026-12-02, décisions du concepteur intégrées (§ 2). Rien n’est implémenté au-delà de ce que liste la section 1. Aucune ligne de code n’accompagne ce document.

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

1. **Modèle simplifié seulement.** Les animations sont faites pour le modèle low poly (`robot-lowpoly.ts`). Le modèle détaillé (GLB) sera supprimé à terme ; le low poly sera amélioré petit à petit, au rythme de la validation du game design. Aucune animation n’est prévue pour le GLB.
2. **Axes existants seulement.** On n’ajoute aucune articulation. Le bras, la pince articulée, la trappe et le projecteur escamotable sont mis de côté.
3. **Pas d’yeux dessinés.** L’expression passe par la tête (quelques axes) et la hauteur du cou. Pas de clignement, pas de forme d’yeux, pas de luminosité variable.
4. **Aucun changement de jeu.** Pas de freinage au bord du vide, pas de délai sur les commandes, pas de coût de batterie.
5. **Vertige seulement quand le joueur est absent.** La peur du vide ne se joue que si le robot est près d’un bord **et** que le joueur n’a touché ni le clavier ni la souris depuis un délai réglable de quelques dizaines de secondes. Le délai se règle dans l’éditeur, onglet Robot du panneau Niveau, sous les capacités du robot (§ 5).

## 3. Règles de conception

1. **Présentation seulement.** Une animation lit le monde et ne le modifie jamais. Elle n’entre ni dans le rejeu, ni dans l’instantané, ni dans la sauvegarde.
2. **La commande du joueur passe toujours avant.** Toute entrée (touche, mouvement de souris, clic, molette) interrompt une animation d’humeur en moins de 0,2 s. Les réactions courtes (≤ 0,6 s) se jouent sur le corps pendant que le robot obéit.
3. **La tête est un instrument.** La lampe, la caméra embarquée et le projecteur suivent la visée logique (`head-sight.ts`). Une animation ne décale donc la tête que :
   - en vue 3e personne ;
   - lampe et projecteur éteints (sinon le cône de lumière et la tête divergeraient) ;
   - d’un décalage additif borné, qui revient à zéro.
   En vue robot, seules les animations du **châssis** et des **chenilles** sont permises.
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
| D | Vertige (T1) ou perché (T2) | Coup d’œil alentour (I1) |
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
| T1 | Vertige | Inactivité ≥ D **et** sol devant (échantillon à environ 25 cm, dans le sens de la tête) plus bas de plus de 15 cm, soit plus que le saut maximal | Châssis penché en arrière, tête qui regarde en bas puis recule, cou rentré, chenille avant qui se soulève, petit frisson en roulis. Aucun freinage, aucun recul réel | 2 s, repris de temps en temps | P1 |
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

## 10. Questions ouvertes

- Seuil du bord pour le vertige : 15 cm (plus que le saut maximal) ou la hauteur du robot (38 cm) ?
- Le réglage « animations réduites » du joueur doit-il aussi couper le vertige ?
