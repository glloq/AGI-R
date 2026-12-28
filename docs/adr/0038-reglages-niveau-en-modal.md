# ADR 0038 — « Réglages niveau » : un modal à onglets, écran de chargement et Browser Protocol par niveau

Date : 2026-12-02. Statut : accepté. Conception et décisions du concepteur : [docs/33](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/33-modal-reglages-niveau.md).

## Contexte

Les réglages propres au niveau étaient dispersés : section « Niveau » de l'inspecteur sans sélection (remplacée au premier clic dans la vue), ambiance en double dans l'inspecteur et le panneau « Éclairage », titre et consommations de batterie sans interface, aucun état effectif des capacités ni vérification. Le concepteur veut un seul bouton qui ouvre un modal d'au moins ¾ de la page, et deux réglages nouveaux : les messages du chargement et des messages console / cookies propres au niveau.

## Décision

- **Interface** : bouton « Réglages niveau » (édition seulement) ; modal `apps/level-dialog.ts`, onglets Général, Ambiance, Robot, Ghost Protocol, Browser Protocol, Chargement, Vérification. Chaque changement passe par `editor.commit` (validation, une étape d'annulation, brouillon) ; Ctrl+Z / Ctrl+Y dans le modal (`editor.undo` / `redo`) ; pied : compteur de vérification, message de l'éditeur, « Aperçu dans la vue » (le modal devient un panneau latéral), « Tester le niveau », « Exporter… ». Module et CSS chargés au premier clic, montés par les outils d'édition (`lab-editing.ts`, eux-mêmes chargés à « Éditer »).
- **Bouton « Éclairage » retiré de l'en-tête** : le panneau flottant « Sources lumineuses » (lampes de la salle) s'ouvre depuis l'onglet Ambiance ; l'ambiance n'existe plus qu'une fois. L'inspecteur sans sélection affiche un résumé et « Réglages niveau… ». Les lignes de lumière globale de l'arborescence ouvrent l'onglet Ambiance à la bonne partie.
- **Pas de départ ni d'orientation du robot dans l'onglet Général** : le robot se place dans la scène comme un objet.
- **Vérification** : `content/level-checks.ts`, fonction pure, calculée et jamais stockée. Erreur : départ du robot dans un objet solide. Avertissements : capacité « par disquette » sans disquette ou sans console, disquette de capacité décorative, capacité interdite qu'un mécanisme attend, salle sombre sans lampe, Ghost activé sans terminal ou anciens codes en sommeil, chargement « niveau seulement » sans message.
- **Schéma v14** (migration identité) : `settings.loading` (`title`, `mode` `mix` | `level`, 0 à 12 textes de 160 caractères) et `settings.browserProtocol` (`console` : 12 messages au plus, niveau `log` / `info` / `warn`, style pris dans une liste fermée ; `cookies` : 4 au plus, nom `agi-r-…`, valeur RFC 6265, 1 à 7 jours ou session). Déclencheurs `enter` ou `signal` d'une sortie booléenne. Un cookie égal à une vraie réponse de terminal est refusé par le schéma.
- **Chargement par niveau, dès le premier chargement** : la session envoie `BootUpdate.level` juste après la construction du World, avant la première image ; l'écran de chargement change d'étiquette et affiche aussitôt le premier message du niveau (sans le délai de 1,5 s de la carte compacte), puis les suivants dans l'ordre de l'auteur (`levelSequence`). Aucun délai ajouté : un message de chargement n'est jamais indispensable.
- **Browser Protocol en écriture seule** (`apps/browser-protocol.ts`, importé seulement si le niveau en déclare) : rien en édition ni en Benchmark ; chaque élément une fois par session ; cookies `Path` = base du jeu, `SameSite=Strict`, `Secure` en HTTPS. Le jeu ne relit jamais console ni cookies : monde, sauvegarde, rejeu et empreinte inchangés.

## Conséquences

- Chunk de démarrage : +0,18 Kio gzip de JavaScript (écran de chargement), CSS de démarrage inchangé. Outils d'édition : −0,8 Kio gzip. Modal : 9,0 Kio JS + 1,2 Kio CSS gzip à la demande. Browser Protocol : 0,86 Kio gzip, seulement pour les niveaux qui le déclarent. Mesures de build, pas de mesure de démarrage sur matériel.
- Le Player n'a pas de « Nouvelle partie » : les cookies du jeu s'effacent par leur durée (session ou 7 jours au plus) ou par le bouton du Studio.
- Restent : export des archives fictives depuis l'onglet Ghost (GP-3), objectifs de la scène dans l'onglet Général, manifeste de campagne dans la vérification (une salle est vérifiée seule).
