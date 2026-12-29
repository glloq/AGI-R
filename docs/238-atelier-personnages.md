# 238 · L'atelier Personnages

Demande de greg (2026-12-29) : un onglet spécialisé pour les animations et les réactions des personnages, ennemis ou non, et de R-01, afin que leurs réglages puissent grandir. Le cadrage complet (cahier des charges, étude, maquette, plan) est dans [docs/personnages](personnages/plan-de-travail.md). Ce document dit ce qui existe.

## Étape 1 (PERS-A) : l'atelier

- Bouton **Personnages** entre Animer et Orchestrer, ou `atelier=personnages` dans l'adresse.
- **À gauche** : R-01, puis les personnages du niveau rangés par pièce, avec recherche et famille (robots mobiles, personnages animés, slimes). « + Personnage… » ouvre l'outil Personnages de Construire.
- **Au centre** : la vue 3D de Construire, ses outils et sa sélection. Rien n'est dessiné en plus.
- **À droite** : la fiche du personnage choisi. Déplacement, suivre et porter, réaction à R-01, gestes à chaque moment, sorties de CLERK, comportement du slime, ou tous les réglages de R-01.
- Sous les réglages, **Dans la logique du niveau** : ce qu'il fait de lui-même, ce qui part de lui, ce qui le commande. Chaque ligne s'ouvre là où elle se règle.
- Construire garde ses réglages et gagne « Régler dans Personnages › ».

## Règles

- **Rien n'est copié.** La fiche montre les sections mêmes de Construire (`robotSection`, `companionSection`, `puppetGesturesSection`, `slimeSection`, `robotSettings`), sur le même document et le même historique.
- **Un personnage se reconnaît à ce que le moteur sait jouer** (`src/content/characters.ts`), jamais à son nom. Un décor n'a pas de fiche.
- **R-01 n'est pas un objet du niveau** : il se choisit par `selectRobot()`.
- L'atelier est du code du Lab : le jeu ne le charge pas.
- **Un seul atelier ouvert** : `leaveAteliers` (`lab-editing.ts`) ferme les autres. Si l'auteur en demande un second pendant qu'un premier se charge, le dernier demandé gagne.

## Écart avec la maquette

La maquette empile trois rangées de boutons au-dessus d'un plan. Ici les réglages sont dans l'inspecteur et la vue 3D garde toute la place : les points d'un trajet s'y tracent et s'y déplacent déjà.

## Pas encore fait

Réactions simples regroupées par personnage, comportements à états (PERS-C), conduite de R-01 (PERS-D), diagnostic pendant un test (PERS-E). Les phrases « Intégré aux objets » d'Orchestrer ouvrent encore Construire.
