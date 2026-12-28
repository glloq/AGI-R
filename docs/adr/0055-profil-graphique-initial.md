# ADR 0055 — Profil graphique d'un premier lancement

Date : 2026-12-03. Statut : **implémenté et testé** ; seuils non qualifiés sur matériel. Détail : [docs/engine/21](../engine/21-profil-graphique-initial.md). Suit l'ADR [0048](0048-resolution-adaptative.md) (résolution adaptative) et le contrat [docs/14](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/14-adaptive-loading.md) (profil local, 7 jours, pas d'empreinte matérielle).

## Contexte

Le Player ouvrait toujours en « Normal » et ne gardait pas le choix du joueur. L'audit du chargement (docs/32, M2) relevait qu'« Économique » tient 20 images par seconde là où « Normal » en fait 12 à 13 sur la machine d'essai : un ancien PC commençait sa visite sous la cadence. La session connaissait déjà deux signaux : le rendu logiciel (`session.environment.software`, lu dans le nom du moteur de rendu) et l'intervalle entre deux images dessinées (utilisé par le régulateur de résolution).

## Décision

- **Le choix du joueur prime et est gardé**, sans limite de durée, dans le stockage local (clé `agi-r-graphics-profile`, JSON versionné).
- Sans choix : **« Économique » si le rendu logiciel est annoncé** ; sinon **« Normal », observé** par `ProfileAdvisor` sur les images dessinées. Si 75 % d'une fenêtre de 5 s de dessin passent sous 90 % de la cadence visée, le Player passe **une fois** en « Économique ». Trois fenêtres tenues : l'observation s'arrête.
- Le choix mesuré est gardé **7 jours**, avec les pixels de la vue ; il est oublié sur une vue au moins 1,5 fois plus petite. Le choix du rendu logiciel n'est pas gardé : il ne coûte aucune mesure.
- Le changement est **annoncé** dans la barre du jeu, avec le chemin pour le défaire.
- Rien n'est jugé quand la résolution adaptative est cochée ou qu'un profil a été choisi.
- **Le Lab ne choisit pas** : il reprend seulement un choix manuel.
- L'observateur est un module pur de `src/core`, testé sans navigateur ; la session n'apprend qu'une option (`onInterval`).

## Écarté

- **Démarrer en « Économique » et monter** (texte de M2). « Économique » plafonne à la cadence visée : l'intervalle entre images ne mesure pas la marge. Le temps de rendu de la carte n'est pas disponible partout. Une montée à l'aveugle ferait osciller le profil.
- **Se fier au classement du chargement** (`data-loading-mode`). docs/14 sépare les deux profils ; une connexion lente ou un disque lent ne disent rien de la carte.
- **Une liste de cartes lentes par leur nom.** À tenir à jour, fausse dès qu'un pilote change, et proche d'une empreinte matérielle.
- **Un banc d'essai avant le jeu** (quelques secondes de scène de test). Il retarderait la première image jouable pour tous, y compris les machines qui tiennent.
- **Appliquer le choix automatique au Lab.** Un auteur doit voir le profil par défaut tant qu'il n'a rien demandé ; les tests de chargement du Lab comparent des profils choisis.
- **Baisser plusieurs fois, ou corriger un choix du joueur.** Un profil qui change seul en cours de partie se remarque et s'explique mal.

## Conséquences

- En 1920×1080 sur la machine d'essai (rendu logiciel, NON QUALIFIÉ) : première visite 12,8–13,5 → 20,0 images par seconde, immédiatement ou après environ 7 s de dessin. En 1280×720, rien ne change.
- `play` +0,80 kB ; `session` +0,06 kB.
- Les tests navigateur du Player s'exécutent maintenant en « Économique » sous rendu logiciel, sauf ceux qui choisissent un profil.
- À qualifier sur HD 4400 / HD 520 avec la campagne matérielle (seuils, absence de bascule à tort).
