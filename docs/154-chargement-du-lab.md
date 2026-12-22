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

## Reste possible
« Tester » et « Éditer » construisent chacun une nouvelle vue. Le contexte WebGL et les programmes déjà compilés sont, eux, gardés de l'une à l'autre (`renderer-pool.ts`). Ce qui coûte encore se mesure à part, dans le lot suivant.
