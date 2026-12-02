# Petites animations de R‑01 : catalogue à prévoir

Statut : **proposition** du 2026-12-02. Rien n’est implémenté au-delà de ce que liste la section 1. Aucune ligne de code n’accompagne ce document.

Objectif : donner du caractère au robot (réussite, échec, ennui, sommeil, vertige, peur, étonnement…) sans toucher au gameplay ni au contrat de performance.

## 1. Ce qui existe déjà

| Élément | Où | Remarque |
|---|---|---|
| Accroupi et balancement pendant la charge du saut | `rendering/robot-lowpoly.ts` (`crouch`), [doc 26 §1](26-vue-robot.md) | Modèle low poly seulement ; le GLB ne s’accroupit pas |
| Suspension : chenille qui pend au-dessus d’un vide, bosse, enfoncement et rebond à l’atterrissage | `runtime/suspension.ts`, `rendering/suspension-rig.ts`, [ADR 0017](adr/0017-suspension-chenilles-et-saut.md) | Ressorts en sous-pas de 1/120 s, rendu demandé tant qu’ils bougent |
| Patins des chenilles entraînés par la distance parcourue | `robot-lowpoly.ts` (`update`), `robot-visual.ts` | |
| Tête : lacet, tangage, roulis, cou télescopique | `pointHead`, [ADR 0025](adr/0025-visee-de-la-tete-dans-le-monde.md) | Pilotée par le joueur ; la visée fait partie de l’état du monde |
| Mâchoires visibles quand le robot tient un objet | `holdObject` | Simple visibilité, pas de mouvement |
| Glissement de caméra entre 3e personne et vue robot (0,45 s) | [doc 26 §3](26-vue-robot.md) | |
| 42 visages de console (heureux, endormi, surpris, inquiet, déçu…) | `content/console-faces.ts`, [ADR 0008](adr/0008-console-agir.md) | Pour les **écrans des salles**, pas pour le robot. Interpolation non animée |
| Sons synthétisés `success`, `error`, `thud`, `hop`… | `audio/cues.ts` | Déclencheurs réutilisables pour les réactions |

Le robot n’a aujourd’hui **aucune** animation d’humeur : ni clignement, ni inactivité, ni réaction à une réussite ou à un échec.

## 2. Règles de conception

1. **Présentation seulement.** Une animation lit le monde et ne le modifie jamais : pas de position, pas de collision, pas de batterie, pas de délai sur les commandes. Elle n’entre ni dans le rejeu, ni dans l’instantané, ni dans la sauvegarde.
2. **La commande du joueur passe toujours avant.** Toute entrée (déplacement, tête, action) interrompt une animation d’humeur en moins de 0,2 s, sauf les réactions courtes (≤ 0,6 s) qui se jouent sur le corps pendant que le robot obéit.
3. **La tête est un instrument.** La lampe, la caméra embarquée et le projecteur suivent la visée logique (`head-sight.ts`). Une animation ne décale donc la tête que :
   - en vue 3e personne ;
   - lampe éteinte et projecteur éteint (sinon le cône de lumière et la tête divergeraient) ;
   - d’un décalage additif borné, qui revient à zéro.
   En vue robot, seules les animations du **corps** sont permises, et jamais une secousse de caméra au-delà d’un léger tremblement désactivable.
4. **Rendu à la demande respecté.** Une animation demande des images pendant sa durée, comme les ressorts, puis le rendu revient à `idle`. Aucune boucle infinie : l’ennui et le sommeil sont des **épisodes** courts séparés de longues poses immobiles. Cadence 20 FPS, 30 au plus, interpolation indépendante des FPS.
5. **Moteur, pas salle.** Les déclencheurs viennent d’événements génériques (signaux, résultats d’action, terrain, batterie), jamais d’un identifiant de salle. Une salle peut au plus désactiver des catégories (option de niveau, plus tard).
6. **Lisibilité.** Aucune animation ne cache un indice ni ne fait croire à un état faux (par exemple : un robot « triste » après une action qui a réussi).
7. **Accessibilité.** Réglage « animations réduites » : garde le clignement et les réactions de réussite/échec, coupe l’inactivité, les tremblements et le sommeil.
8. **Deux modèles.** Chaque animation s’exprime avec des décalages communs (châssis, chenilles, cou, tête, yeux, voyants) et doit marcher sur le low poly ; le GLB ajoute ce qu’il a en plus (trappe, bras, projecteur, lampes latérales).

## 3. Articulations disponibles

| Canal | Low poly | GLB R‑01 V4.1 | Usage |
|---|---|---|---|
| Châssis : hauteur, tangage, roulis, petit décalage latéral | ✅ | ✅ (pose entière) | Soupir, sursaut, recul, danse, frisson |
| Chenilles : hauteur et tangage par côté | ✅ | ❌ (dans le maillage) | Tapoter, piétiner, se cramponner |
| Patins : défilement sans déplacement | possible | ✅ (24 patins par côté) | Patiner sur place, effort |
| Cou : hauteur | ✅ | ✅ (3 étages) | Rentrer la tête, s’étirer, s’endormir |
| Tête : lacet, tangage, roulis | ✅ | ✅ | Regarder, hocher, secouer, pencher |
| Yeux : deux verres lumineux | ✅ (deux boîtes) | à vérifier | Clignement (échelle verticale), luminosité |
| Voyants (4, batterie) | — | ✅ (décoratifs) | Respiration lente du sommeil, batterie faible |
| Trappe, bras, pince | mâchoires visibles seulement | ✅ | Agiter la pince, saluer |
| Projecteur, lampes latérales | — | ✅ | Clignotement de joie (lampes **latérales** seulement) |

**Yeux expressifs (à décider, futur ADR).** Les deux verres ne savent que s’ouvrir et se fermer. Pour lire « content », « inquiet » ou « endormi », on peut dessiner les yeux sur la visière avec le modèle `Eye` des visages de console (`bar`, `arc`, `line`, `chevron`, `dot`, `ring`) : une petite texture redessinée seulement quand l’expression change, sans atlas. C’est le levier le plus expressif pour le moins de triangles.

## 4. Catalogue

Priorité : **P1** bêta, **P2** après la bêta, **P3** bonus. Durées indicatives.

### 4.1 Vie de base

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| B1 | Clignement | Toutes les 3 à 7 s (aléatoire de présentation) ; double clignement parfois | Yeux fermés sur 2 à 3 images | 0,15 s | P1 |
| B2 | Regard vers l’objet proche | Robot immobile, entité interactive à portée vue pour la première fois | Tête vers l’entité, cou +1 cm, retour | 1,2 s | P2 |
| B3 | Écoute de la console | Une console IA parle ou change de visage, robot à portée | Tête vers l’écran, petit roulis | tant qu’elle parle | P2 |
| B4 | Démarrage | Début de niveau, reprise de sauvegarde | Yeux s’allument, cou monte par crans, chenilles avancent et reculent d’un cran | 1,0 s | P2 |

### 4.2 Inactivité, ennui, sommeil

Paliers comptés depuis la dernière entrée du joueur, en temps réel de présentation (pas en ticks de simulation). Toute entrée réveille le robot immédiatement (I6).

| # | Animation | Après | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| I1 | Coup d’œil alentour | 10 s | Tête à gauche, à droite, retour ; un clignement | 2 s, toutes les 8 à 15 s | P1 |
| I2 | Regarder le joueur | 20 s | Tête vers la caméra, roulis léger (« alors ? ») | 1,5 s | P1 |
| I3 | Soupir | 30 s | Châssis descend de 1,5 cm puis remonte, tête baisse puis revient | 1,5 s | P1 |
| I4 | Tapoter de la chenille | 45 s | Avant d’une chenille se lève et retombe 3 fois (pied qui tape) | 1,2 s | P2 |
| I5 | Petit tour sur soi | 60 s | Châssis tourne visuellement de ±15° sur les chenilles puis revient (cap logique inchangé) | 2 s | P3 |
| I7 | Somnolence | 90 s | Yeux mi-clos, tête pique du nez lentement puis se redresse d’un coup, 2 fois | 4 s | P1 |
| I8 | Endormi | 120 s | Cou rentré, tête basse, yeux en ligne ou éteints, châssis posé. Pose **immobile** ; épisode « zzz » (voyants qui respirent, souffle du châssis) de 3 s toutes les 10 s | boucle par épisodes | P1 |
| I6 | Réveil en sursaut | Première entrée pendant I7/I8 | Yeux s’ouvrent grand, cou remonte vite, petite secousse ; la commande s’exécute en même temps | 0,4 s | P1 |

Variantes P3 : bâillement (cou qui s’étire, tête en arrière), jouer avec ses lampes latérales (GLB), regarder ses chenilles. **Jamais** la lampe frontale : elle révèle des marquages et active des capteurs.

### 4.3 Terrain et hauteur

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| T1 | Peur du vide (vertige) | Robot lent ou arrêté, sol devant (échantillon à ~25 cm) plus bas que 15 cm, c’est-à-dire plus que le saut maximal | Châssis se penche en arrière, tête regarde en bas puis recule, chenille avant crispée, petit tremblement | 1,5 s, puis pose tenue tant qu’il reste au bord | P1 |
| T2 | Perché | Robot immobile sur un support à plus de 30 cm du sol de la pièce | Cou rentré, yeux plissés, regards rapides vers le bas | épisodes de 2 s | P2 |
| T3 | Chute | `airborne` en descente depuis plus de 20 cm | Cou rentré, yeux grands ouverts, chenilles pendantes (déjà) | pendant la chute | P1 |
| T4 | Atterrissage dur, étourdi | Atterrissage après une chute de plus de 30 cm | Rebond existant, puis tête qui tourne en petit cercle, clignements désordonnés | 0,8 s | P1 |
| T5 | Atterrissage réussi | Saut chargé qui atteint un rebord plus haut | Petit redressement de fierté, tête haute | 0,5 s | P2 |
| T6 | Choc contre un obstacle | Déplacement bloqué à plus de la moitié de la vitesse | Recul du châssis de 1 cm, tête secouée, clignement | 0,4 s | P1 |
| T7 | Effort | Poussée d’un bloc ou poussée contre un obstacle immobile plus de 1 s | Châssis penché en avant, petite vibration, patins qui défilent | tant que dure l’effort | P2 |
| T8 | Pente forte | Tangage du sol au-delà de la limite du châssis | Tête basse en montée, en arrière en descente | continu, additif | P3 |
| T9 | Ascenseur | Plateau d’ascenseur en mouvement sous le robot | Tête vers le haut ou le bas selon le sens, chenilles « cramponnées » | pendant le trajet | P3 |
| T10 | Entrée dans le noir | Passage d’une zone éclairée à une zone sombre, lampe éteinte | Arrêt d’hésitation visuel, tête qui balaie, yeux plus lumineux | 1,2 s | P2 |

### 4.4 Réussite et échec

Déclencheurs : les mêmes que les sons (`cueForSignal`, `cueForAction`), plus la sortie déverrouillée.

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| R1 | Petit « oui » | Mécanisme activé avec succès : `click` utile, `insert`, `door-open`, `detect` | Hochement de tête, yeux heureux | 0,5 s | P1 |
| R2 | Bonne réponse | `answer` acceptée, console `success` | Double hochement, rebond du châssis | 0,8 s | P1 |
| R3 | Victoire de salle | Sortie déverrouillée (`unlock`) | Petite danse : chenilles alternées, roulis gauche-droite, cou qui monte et descend ; GLB : pince qui s’agite, lampes latérales qui clignotent | 1,8 s | P1 |
| R4 | Objet saisi | `grip` réussi | Mâchoires se ferment, regard rapide vers l’objet | 0,4 s | P2 |
| R5 | Photo prise | `shutter` | Petit recul du châssis (pas de la tête en vue robot) | 0,2 s | P3 |
| E1 | Petit « non » | Action refusée : `grip` vide ou bloqué, `set-step` refusé, console refusée | Tête secouée de gauche à droite | 0,5 s | P1 |
| E2 | Mauvaise réponse | `answer` incorrecte | Tête basse, châssis s’affaisse, yeux tristes | 1,0 s | P1 |
| E3 | Découragement | 3 échecs en moins de 60 s | Soupir long, tête basse, regard vers le joueur | 1,8 s | P2 |
| E4 | Fausse piste Ghost | `answer` résultat `ghost` | Perplexité : roulis de tête, « ? » dans les yeux, puis haussement | 1,2 s | P2 |
| E5 | Hors de portée | `interact` sans cible à portée | Tête penchée, cou qui s’étire vers la cible | 0,6 s | P3 |

### 4.5 Émotions provoquées par le monde

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| S1 | Étonnement | Changement soudain près du robot (< 2 m) : porte, lumière qui s’allume, ascenseur qui part, objet qui tombe | Micro-saut du châssis (1 cm), cou monte vite, yeux grands, tête vers la source | 0,6 s | P1 |
| S2 | Peur | Bruit fort très proche, pièce soudain noire, objet qui tombe à côté | Cou rentré, châssis recule de 1 à 2 cm puis tremble, yeux petits | 1,2 s | P2 |
| S3 | Curiosité | Objet ou marquage nouveau révélé (lampe, projection) | Tête penchée, cou qui s’étire, approche visuelle de 1 cm | 1,0 s | P2 |
| S4 | Soulagement | Fin d’une peur ou d’un vertige (le robot s’éloigne du bord) | Expiration : châssis descend puis remonte | 0,8 s | P3 |
| S5 | Imitation de la console | La console passe en visage `happy`, `sad` ou `surprised` | Le robot reprend l’expression des yeux | 0,8 s | P3 |

### 4.6 Énergie

| # | Animation | Déclencheur | Mouvement | Durée | Prio |
|---|---|---|---|---|---|
| N1 | Batterie faible | Niveau < 20 % (salles à batterie) | Tête un peu plus basse au repos, voyants qui clignotent, yeux moins lumineux | état continu, pas d’images en plus | P2 |
| N2 | Panne | Batterie vide (`body.empty`) | Extinction : yeux qui baissent, cou qui descend par crans, châssis posé | 1,5 s, puis immobile | P1 |
| N3 | Remise en marche | Recharge ou reprise | Comme B4, avec un clignement des voyants | 1,0 s | P2 |

## 5. Fonctionnement proposé

- **Module pur** `runtime/robot-mood.ts` (nom provisoire) : reçoit des événements (résultats d’action, signaux proches, terrain, batterie, temps sans entrée) et rend un état d’humeur avec l’animation courante, sa phase et ses priorités. Testable sans rendu.
- **Priorités** : énergie (N) > terrain et chute (T) > réussite et échec (R, E) > émotions (S) > inactivité (I) > vie de base (B). Une animation de priorité plus haute coupe la précédente ; chaque famille a un délai de réarmement (par exemple, pas deux R1 en moins de 1 s).
- **Sortie : des décalages additifs** (châssis y, tangage, roulis ; chenilles ; cou ; tête ; ouverture et forme des yeux ; voyants) appliqués après la suspension et le `crouch`, dans `robot-lowpoly.ts` et `robot-visual.ts`. Courbes simples (sinus amortis, rampes), aucune keyframe ni clip glTF, comme le reste du rig.
- **Aléatoire** : un générateur de présentation local, séparé de la simulation ; il n’influe jamais sur le monde.
- **Sons** (facultatif) : quelques cues de plus synthétisés comme ceux d’`audio/cues.ts` (bip content, bip triste, ronflement, petit cri), même pipeline, aucun fichier audio.

## 6. Tests et qualification

- **Vitest** : sélection d’animation par événement, priorités et interruptions, réveil à la première entrée, aucun décalage de tête quand la lampe ou le projecteur sont allumés ou en vue robot, retour exact à la pose neutre, mêmes poses à 20 et à 30 Hz, instantané et rejeu inchangés avec ou sans animations.
- **E2E** : `data-render-state="idle"` atteint entre deux épisodes d’ennui et en sommeil ; une mauvaise réponse au terminal joue E2 sans bloquer la conduite.
- **Scène Lab** « Humeurs de R‑01 » : un bord de vide, une caisse haute, un terminal, une porte, une salle à batterie, et un sélecteur qui joue chaque animation à la demande.
- **Mesure** : coût CPU par image de l’animation et nombre d’images demandées par minute d’inactivité, sur machine cible. Rien n’est qualifié tant que ce n’est pas mesuré.

## 7. Ordre suggéré

1. **AR‑1** : module d’humeur, canaux additifs, B1, I1–I3, I7, I8, I6 (le robot vit et s’endort).
2. **AR‑2** : R1–R3, E1–E2 (réussite et échec), branchés sur les déclencheurs des sons.
3. **AR‑3** : T1, T3, T4, T6 (vertige, chute, choc), N2.
4. **AR‑4** : yeux expressifs sur la visière (ADR), S1–S3, puis le reste en P2 et P3.

## 8. Questions ouvertes

- Yeux dessinés sur la visière, ou seulement ouverture et luminosité des verres ?
- Le vertige (T1) doit-il **aussi** freiner le robot au bord du vide ? Ce serait un changement de gameplay, donc une capacité explicite, pas une animation.
- Délais d’inactivité réglables par niveau, ou globaux ?
- Le GLB détaillé doit-il recevoir les mêmes animations dès AR‑1, ou après le low poly ?
