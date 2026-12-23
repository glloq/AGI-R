# 13 — Contrat de l'ordonnanceur adaptatif

Code : `src/core/resolution-governor.ts`, branché dans `src/apps/session.ts`. Tests : `tests/resolution-governor.test.ts` (horloge simulée). Décision : [ADR 0048](../adr/0048-resolution-adaptative.md).

## Classement du travail

| Classe | Exemples | Peut être réduit sous charge ? |
|---|---|---|
| **Fonctionnel** | simulation à pas fixe, signaux, capteurs, optique logique, marquages, spot d'indice, projections photo (3), branches laser (8), entrées | **Jamais.** Mêmes valeurs dans tous les profils (`tests/optics-parity.test.ts`). |
| **Informatif** | voyants d'état, écrans de console, HUD, lampes de salle hors indice | Réduit par le **profil** seulement (budget de lumières), jamais par la charge ; un voyant garde toujours son état lisible. |
| **Décoratif** | bord doux des ombres, ombre du soleil et de la lampe hors salle sombre, reflets d'environnement, ombres de contact, résolution au-delà du lisible | Oui : par le profil, et pour la résolution par le régulateur. |

## Ce qui existe

| Mécanisme | Déclencheur | État |
|---|---|---|
| Rendu à la demande : aucune image tant que la signature de l'image ne change pas | par image | Implémenté et testé (antérieur) |
| Cartes d'ombre en cache, invalidées par lumière | mouvement d'un corps qui projette | Implémenté et testé (antérieur) |
| Budgets par profil (lumières, ombres, taille des cartes, reflets, échelle) | choix du joueur | Implémenté et testé (antérieur) |
| Filtrage d'ombre par profil et par niveau | profil, réglage du niveau | **Implémenté et testé (L06)** |
| Résolution adaptative | cadence mesurée | **Implémenté et testé (L14)**, non qualifié matériel |
| Sommeil de la boucle au repos : un réveil par passe au lieu d'un par rafraîchissement | dernière passe sans image dessinée | **Implémenté et testé (L14)**, [ADR 0052](../adr/0052-sommeil-de-la-boucle-au-repos.md), non qualifié matériel |
| Choix automatique du profil initial selon la machine (M2 de docs/32) | premier lancement | Absent |
| Fréquence réduite des écrans et effets secondaires | charge | Absent |

## Résolution adaptative : règles

1. **Facultative, activée par défaut** ([ADR 0135](../adr/0135-style-bd-nettete-ombres-aplats.md)) ; le joueur la coupe dans « Réglages ». Un niveau peut l'interdire (`settings.engine.adaptiveResolution: "off"`). Jamais en édition. Le Benchmark garde une résolution fixe, sauf `?adaptive=1`, inscrit dans le rapport ; la suite navigateur et les outils de mesure aussi (`playwright.config.ts`, `tools/engine-audit/fixed-resolution.mjs`).
2. **Ne touche qu'aux pixels de la vue 3D.** Ni la simulation, ni la cadence cible (20 ou 30), ni les lumières, ni l'interface (qui reste à la résolution native).
3. **Baisse sur preuve.** L'intervalle entre deux images dessinées dépasse la période cible de plus de 11 % pendant 1,5 s cumulée : un palier de 12,5 % par axe en moins. Plancher : 50 % des pixels de l'écran par axe, quel que soit le profil (`floorFor`) : 50 % de la résolution en Normal et en Qualité, 77 % de celle de l'Économique, qui n'en dessine déjà que 65 %.
4. **Remonte par essai.** La cadence étant plafonnée, tenir la cible ne dit pas la marge. Après 8 s à la cible, le régulateur essaie un palier de plus ; si l'essai échoue (0,75 s sous la cible), il revient et double l'attente avant le prochain essai, jusqu'à 2 min. Un palier tenu 30 s remet l'attente à 8 s ; perdu avant, il compte comme un échec (2026-12-23, docs/162).
5. **Stabilisation.** 0,75 s ignorée après chaque changement (les premières images à une nouvelle taille paient leurs tampons).
6. **Pauses.** Un intervalle de plus de 1,5 s (onglet caché, chargement) ou un retour de repos (rendu à la demande) n'est pas une cadence : les compteurs repartent de zéro, la résolution ne change pas.
7. **Visible.** `data-render-scale` sur le canevas ; affiché dans l'onglet du Lab et dans le rapport du Benchmark.
8. **Avant le profil.** Au premier lancement, le Player ne juge le profil « Normal » qu'une fois la résolution au plancher (ou coupée, ou interdite par le niveau) : la netteté baisse d'abord, « Économique » n'est conseillé que si cela ne suffit pas ([docs/engine/21](21-profil-graphique-initial.md)).

Vérifié sur horloge simulée : aucune action quand la cadence tient ; descente par paliers jusqu'au premier qui tient ; plancher respecté, y compris celui de l'Économique ; une saccade isolée toutes les 40 images ne déclenche rien ; sur une machine qui ne tient pas le palier supérieur, moins de 5 % du temps passé au-dessus et 3 à 8 essais en dix minutes ; retour à 100 % quand la charge disparaît.

## Sommeil au repos : règles

1. **Seulement au repos.** La dernière passe n'a rien dessiné, aucune entrée n'est arrivée depuis, la session n'est pas en rendu continu et la première image est faite. Dès qu'une image est dessinée, la boucle suit chaque rafraîchissement de l'écran, comme avant.
2. **Jusqu'à l'échéance, pas au-delà.** Le minuteur vise l'échéance de la passe suivante (`FrameClock.untilRender`) ; la grille des échéances n'est pas décalée, la simulation garde son pas fixe de 30 Hz. Sous 17 ms d'attente, pas de minuteur.
3. **Une entrée réveille.** Touche, clic, molette ou mouvement de souris : la boucle reprend au rafraîchissement suivant, sans attendre le minuteur.
4. **Ne change aucun état.** Ni tick sauté, ni image retardée : seul le nombre de réveils sans travail baisse (60 → ≈ 20 par seconde, [11 § 9](11-benchmarks.md)).

## Profil d'un premier lancement : règles

Détail : [21](21-profil-graphique-initial.md), ADR 0055.

- Le profil choisi par le joueur n'est jamais modifié par le moteur.
- Sans choix gardé, le Player part d'« Économique » si le rendu logiciel est annoncé, de « Normal » sinon ; « Normal » est alors observé sur les images dessinées et peut céder la place **une fois** à « Économique ».
- L'observateur lit le même intervalle que le régulateur de résolution, mais ne juge rien quand celui-ci est en service : un seul régulateur à la fois sur une même mesure.
- Un changement de profil s'applique après l'image en cours et ne crée ni boucle ni rendu de plus (docs/03).
- Le Lab ne choisit pas de profil.

## Limites connues

- Le régulateur juge la cadence, pas le temps GPU : sur un écran à 60 Hz, la quantification des intervalles (50 / 66,7 ms) peut retarder une décision d'une demi-seconde. À observer sur matériel.
- Pas de résolution différente par zone de l'image ni de mise à l'échelle des cartes d'ombre : non implémenté, non prévu sans mesure.
- Le sommeil repose sur `setTimeout` : un navigateur qui bride les minuteurs d'un onglet visible retarderait la passe au repos, pas une image en cours. Non observé ; Firefox NON MESURÉ.
- Le plancher de 50 % et les délais sont des valeurs de départ, non réglées sur matériel réel.
