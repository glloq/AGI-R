# 154 — La fenêtre de chargement du Lab

Demande de greg (2026-12-22) : plus de Neural Boot dans le Lab ; une petite fenêtre avec son cube AGI-R / LAB, une barre et ce qui charge, dans le style du terminal du Neural Boot ; retirer aussi l'ancien affichage qui revenait de temps en temps ; ne montrer un chargement que s'il est nécessaire.

## Ce qui remplace quoi
| Avant | Maintenant |
|---|---|
| Neural Boot à l'ouverture du Lab, avec entrée dans le cube | la fenêtre, qui s'efface dès que le Lab est prêt |
| carte compacte V5 (changement de niveau, « Tester », « Éditer », contexte WebGL perdu) | la même fenêtre |
| rien pendant le téléchargement d'un atelier | la même fenêtre si le téléchargement dépasse 0,6 s |

Le jeu publié garde son Neural Boot. L'auteur le règle et le voit toujours dans Réglages du niveau → Chargement → « Aperçu du Neural Boot ». Les messages de chargement du niveau ne se voient plus que dans le jeu et dans cet onglet.

## Quand elle se montre
- La durée de chaque chargement (page, essai ou édition d'un niveau) est gardée dans le navigateur (`agi-r-lab-load-times`, 60 entrées).
- Durée inconnue ou d'au moins 0,5 s : la fenêtre se montre tout de suite. Une attente courte la dernière fois : rien, sauf si elle dépasse cette fois 0,6 s.
- À partir de 2 s, le temps de la dernière fois est annoncé (« environ 4 s »). En dessous, aucun temps.
- La barre avance aux vraies étapes, jamais au temps. Le cube et la barre ne bougent que par `transform` : le navigateur peut les animer pendant que la construction d'une salle bloque la page.

## Ce qui demande vraiment un chargement
Mesuré sur Complexe (208 objets), rendu logiciel, donc bien plus lent qu'un PC avec carte graphique :

| Action | Durée | Pourquoi |
|---|---|---|
| Ouvrir le Lab | 4 à 6 s | téléchargement, salle, shaders |
| « Tester », première fois | 8,6 s | nouvelle vue, premiers shaders de jeu, première image |
| Revenir à l'édition | 1,3 s | nouvelle vue, shaders simples |
| Passer d'un atelier à l'autre | moins de 0,6 s | aucun chargement à montrer |

## Chargements supprimés
- La vue d'édition était refaite à chaque réglage du niveau, même invisible. Elle ne l'est plus pour les sons, voix, lexique, messages de chargement, chutes, Ghost et Browser Protocol et budgets de ressources. « Tester » construit toujours la salle depuis le document complet.
- Les pauses de 0,45 s laissées au mini-monde du Neural Boot disparaissent du Lab.
- Les outils d'édition se téléchargent pendant la lecture du niveau, plus après.

## Le premier « Tester », préparé au repos
« Tester » et « Éditer » construisent chacun une nouvelle vue ; le contexte WebGL et les programmes compilés sont gardés de l'une à l'autre (`renderer-pool.ts`). Mesuré sur Complexe, un seul passage est long : le premier essai après l'ouverture, parce que la vue d'édition (lumière de travail, rendu simple) n'utilise pas les mêmes programmes que le jeu. Il en compile une quarantaine, et beaucoup de pilotes ne les finissent qu'à leur premier dessin.

`src/apps/play-warmup.ts` les prépare quand l'auteur ne fait rien depuis 2 s :
- une vue de jeu est construite hors écran, sur le même moteur de rendu mais avec un canevas et une image à elle (`src/rendering/play-warmup.ts`) ;
- ses programmes sont compilés un par un, chaque sorte d'objet est dessinée une fois sur une image de 16 pixels, puis la première image entière ;
- tout est rendu à la fin : il ne reste que les programmes. L'essai construit sa vue et son monde comme avant, donc repart toujours d'un état propre.

Un geste la suspend une demi-seconde, « Tester » ou un changement de niveau l'arrête aussitôt. Elle ne recommence que si le niveau, le profil graphique, le plan ou une lampe change. Ce que toutes les vues partagent (masque des pièces, largeur du trait) est remis en place après chaque étape. Si elle échoue, l'essai compile ce qui manque, comme avant. Rien de ce module n'est dans le jeu publié.

| Complexe, rendu logiciel | Avant | Après |
|---|---|---|
| Premier « Tester » | 6,6 à 7,2 s | 1,4 à 1,7 s |
| Programmes compilés par ce premier essai | 41 | 6 |
| « Tester » suivants | 0,5 à 0,7 s | inchangé |
| Retour à l'édition | 0,6 s | inchangé |

La préparation dure environ 10 s ici, sans carte graphique ; son plus long blocage de la page est de 0,4 s (construction de la vue). Mémoire stable (33 à 37 Mo) sur les allers-retours.

Les navigateurs pilotés par les tests s'en passent, sauf si `agi-r-play-warmup` vaut `on` dans le stockage local ; `off` la coupe partout.
