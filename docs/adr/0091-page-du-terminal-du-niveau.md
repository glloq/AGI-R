# ADR 0091 — La page du terminal du niveau : sections en phrases, aperçu à côté de la salle, création par rôle, recettes qui écrivent des réactions d'Automatiser

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/48 § 6 à § 9](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/48-audit-ux-terminaux.md).

## Contexte

L'audit docs/48 a constaté une page « Terminaux » pensée pour plusieurs terminaux, en dix onglets plus un arbre, couvrant toute la salle, avec des identifiants et des valeurs anglaises à l'écran, et un parcours « mot de passe → porte » en une vingtaine d'actions réparties sur trois ateliers. L'auteur a décidé (docs/48 § 8) : un seul terminal par niveau ; l'ancien terminal à question converti en mot de passe ; le terminal relié à la salle ; Réglages niveau et Ghost Protocol inchangés. La question de la place de la page (4) est restée sans réponse : la recommandation A (panneau latéral) est appliquée, avec une bascule.

## Décision

1. **Sections et phrases** (U3) : six sections (Accueil & aide, Commandes, Conversations, Dans la salle, Indices, Apparence) et un « Avancé » replié (Variables, Toutes les conditions, Messages de la salle, Vérifier). Chaque élément se lit en une phrase (`src/content/terminal-sentences.ts`, pur) ; cliquer ouvre sa fiche ; identifiant et JSON sont repliés dans la fiche.
2. **Panneau latéral et aperçu permanent** (U4) : la page occupe la droite (largeur bornée), la salle reste visible à gauche avec l'objet programmé cadré ; « Pleine largeur » rend l'ancienne disposition. L'aperçu (`preview.ts`) est le moteur des programmes dans le simulateur, avec les vraies réactions de la salle, rendu avec les classes et le thème de l'écran du jeu. Il est rejoué sur chaque nouvelle version. Le temps avance par un minuteur pendant 8 s après une action, jamais par image.
3. **Création par rôle** (U5) : le panneau de création propose d'abord cinq rôles (Mot de passe, Conversation, Terminal de commandes, Lecture d'archives, Terminal en panne), chacun associé à un modèle existant, puis les autres modèles. « Mot de passe » est un nouveau modèle (`passwordProgram`) : question, réponses, indice demandés d'emblée. Les accents comptent, comme sur le terminal à question.
4. **Conversion du terminal à question** (U5) : il devient un programme « Mot de passe » avec sa question, ses réponses et son indice. Sa sortie oui / non s'active à la bonne réponse, ce que ses liaisons attendaient déjà, et la salle reçoit `<id>-ok`. Les réglages simples restent sur l'objet : retirer le programme les rend. **Un terminal à codes Ghost Protocol n'est jamais converti**. Ses anciens codes ne sont lus que sur la réponse simple (`World.submitAnswer`), et la décision 5 interdit d'y toucher.
5. **Recettes** (U6, ADR 0088 conservé) : « Et faire dans la salle… » dans une réponse écrit, en une seule étape d'annulation, trois choses : le message envoyé, une réaction ordinaire d'Automatiser (groupe « Terminal du niveau ») qui agit puis confirme, et l'attente de la confirmation par la réponse. Une recette par réponse : une réponse n'a qu'une attente. Seuls les ordres oui / non des objets sont proposés.
6. **Valeurs en français** (U7) : visages, types de nœuds et sons sont affichés par leur libellé ; les identifiants ne changent pas dans les données.

## Options écartées

- **Effets directs sur la salle depuis le terminal** (plus court) : un second chemin d'action, hors d'Automatiser, contraire à l'ADR 0088 ; les recettes donnent le même nombre d'actions pour l'auteur.
- **Marquer la réaction générée comme « recette »** dans le schéma : une migration pour un simple repère ; le groupe suffit, et la réaction modifiée à la main reste une réaction normale.
- **Convertir aussi les terminaux à codes Ghost Protocol** en reproduisant les anciens codes dans le programme : ce serait recopier Ghost Protocol, interdit par la décision 5.
- **Aperçu rendu dans la vue 3D** (seconde caméra) : coût de rendu ; le DOM suffit et suit le même CSS que le jeu.

## Conséquences

- Aucune migration de schéma ; aucun changement du moteur des programmes, du monde ni de Ghost Protocol.
- Taille (build de production) : `terminal-editor` 103,37 → 116,85 kB (38,88 kB gzip), chargé seulement à l'ouverture de la page ; `terminal-roles` 1,08 kB ; module joueur `terminal-ui` inchangé (14,41 kB).
- Commandes visibles par section (docs/48 § 9) : 25 à 54, contre 35 à 74 avant, avec la même méthode. Le critère « ≤ 35 » de U3 n’est atteint que dans trois sections sur dix (Apparence, Variables, Messages de la salle ; Accueil & aide : 36).
- Prochain ADR libre : 0092.
