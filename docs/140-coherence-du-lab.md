# 140 — Cohérence du Lab (lots LIENS)

Objectif de base du projet (greg, 2026-12-22) : garder la cohérence entre toutes les parties du Lab
et mieux aider à créer des niveaux simples et complexes, avec toute la logique voulue par l'auteur.
Les découvertes sont partagées avec greg au fil de l'eau. L'intérieur de « Construire » et de
l'inspecteur appartient au lot INSPECTEUR-4 ; ce chantier regarde les passages entre les parties.

## Ce que l'audit a montré (2026-12-22)

1. Les parties ne disaient pas la même chose. Complexe affichait « Aucun problème » dans
   « Construire » et « À vérifier (2) » dans « Orchestrer ».
2. Un niveau impossible à finir passait pour bon : porte que rien n'ouvre, commande sans effet,
   pièce sans accès, aucune fin.
3. Une remarque ne menait pas toujours à l'endroit où elle se règle. Un message envoyé par un mot-clé
   de ZIA ouvrait les objectifs.
4. L'objet choisi n'était pas repris par tous les ateliers : Meshs le perdait, ZIA l'ignorait.
5. Un objet cité ailleurs ne pouvait pas être supprimé, et le refus ne menait pas à ce qui le cite.

## Règles

- **Une seule liste à vérifier** : `levelReview` (`src/content/level-review.ts`). « Construire »,
  « Réglages du niveau › Vérification » et « Orchestrer » en montrent les lignes. Une vérification
  nouvelle s'ajoute là, jamais dans un seul atelier.
- **Prudence** : une vérification se tait dans le doute. Un objet nommé quelque part compte comme
  utilisé, un passage fermé compte comme un accès. Ne rien signaler ne prouve pas que le niveau est
  soluble.
- **Trois gravités** : erreur (ne se joue pas), avertissement (sans doute un oubli), à finir (rien de
  cassé, pas compté comme un problème).
- **Un seul chemin d'ouverture** : `openLogic(target)` (`src/apps/lab-editing.ts`) mène d'un atelier
  à la ligne qui règle le point.
- **La sélection appartient à l'auteur** : un atelier peut la mettre au repos (Meshs), il la rend en
  partant.
- **Un refus propose la suite** : dire où l'objet sert (`entityUses`), y mener, ou tout retirer en une
  étape d'annulation (`withoutEntities`). Une réaction qui perdrait tous ses déclencheurs, toutes ses
  actions ou toute sa condition disparaît, plutôt que de se lancer sans raison.

## Lots

| Lot | Contenu | État |
| --- | --- | --- |
| LIENS-1 | Liste commune, « Ouvrir », liens entre ZIA et « Orchestrer » | fait |
| LIENS-2 | L'objet choisi suit l'auteur : premier dans l'accueil de Meshs, repris en revenant ; dans ZIA, ses dialogues et « parle quand il… » | fait |
| LIENS-3 | Suppression d'un objet cité : dire où, y mener, ou supprimer avec ses liens | fait |
| LIENS-4 | « Créer et relier » : porte, voyant ou sortie créés depuis la commande et déjà reliés | fait ; retenu sans l'avis de greg, à confirmer (q. 1880) |
| LIENS-5 | « Sortie du niveau » dans Outils, réaction neuve ouverte à côté du graphe, icône des réglages du niveau | fait |
| LIENS-6 | Orchestrer vide propose les énigmes toutes prêtes et dit ce qu’il faut poser ; deux objets du même modèle ont deux noms | fait |
| LIENS-7 | Une porte qui s’ouvre à l’approche se propose aux boutons, réactions et énigmes ; la commander arrête l’ouverture automatique | fait |
| LIENS-8 | Commandes murales posées à hauteur de R-01, voyant à côté de sa commande, « La lancer quand… » dans Animer | fait |
| LIENS-9 | ZIA : « Faire… » à côté de chaque réponse écrit le message et la réaction ; un nœud ajouté se relie à la fin de la conversation | fait |
| LIENS-10 | Sons : une ambiance démarre aussi sur un bouton ou un capteur ; un son programmé ouvre sa réaction ou son animation, et le retour | fait |
| LIENS-11 | Un assemblage posé est choisi aussitôt, sur la pièce à régler ; la vue ne cache plus un meuble haut et étroit posé au centre | fait |
| LIENS-12 | Étages : un clic dans la pièce pose l'ascenseur ou la cage derrière le mur le plus proche ; une pièce tracée contre eux s'ouvre dessus | fait |
| LIENS-13 | Meshs : « Poser » publie l'objet et le pose dans Construire ; les messages de Meshs, Animer et Orchestrer ne passent plus sous la barre du bas | fait |
| LIENS-14 | Un second clic pose la commande à côté de la première, plus dessus ; énigme « Trois boutons dans l'ordre » ; une sortie que l'on commande se verrouille | fait |
| LIENS-15 | Orchestrer peut faire perdre la partie (`lose`, écran de fin avec la raison de l'auteur) ; énigme « Un compte à rebours » | fait |
| LIENS-16 | Retirer du plan une porte, une pièce ou un conduit que le niveau utilise dit où et propose de retirer aussi les liens (`planRemoval`) | fait |
| LIENS-17 | Une caméra est un capteur partout (`detects`), un clic la pose en hauteur au mur ; énigme « Repéré par une caméra » | fait |
| LIENS-18 | « Copier / Coller » de Construire et la duplication d'Orchestrer prennent les fils, réactions et mémoires des objets copiés (`logic-copy.ts`) ; ce qui sert aussi à autre chose est nommé, pas copié | fait |
| LIENS-19 | Ctrl+Z et Ctrl+Y agissent où que soit le clavier dans le Lab, sauf dans un texte ou une fenêtre ; Ctrl+Maj+Z rétablit partout | fait |
| LIENS-20 | Énigme « Attrapé par un slime » (retirée le 2026-12-31 : le contact d'un chasseur retire de la batterie, [147](147-etude-slime.md)) ; « À vérifier » signale un contact impossible (slime curieux, ou endormi que rien ne réveille)  ; « Lien d'état » ne tombe plus en erreur dans un niveau avec un slime | fait |
| LIENS-21 | Contrôle de tous les objets des Outils : une affiche toujours visible n'est plus prise pour un capteur, une clé et un bloc à pousser ont leur volet « Liens » ; états dits comme on les voit (« s'ouvre », « s'allume », « est ramassé ») au lieu de « passe à oui » (`stateWords`) | fait |
| LIENS-22 | Bâtiment de plusieurs pièces : le plafond d'une pièce ajoutée se masque comme les autres (`showNow`), et l'on pose sur les murs et le sol de toutes les pièces, plus derrière un plafond masqué (`cutaway`) | fait |
| LIENS-23 | Un mécanisme posé hors des pièces (mauvais côté d'un mur) est dit à la pose et dans « À vérifier » (`outsideRooms`) | fait |
| LIENS-24 | Une flèche vue par la pointe n'est ni dessinée ni saisie (`endOn`) : de dessus, glisser un petit objet le déplace au lieu de le soulever ; pareil dans Meshs | fait |
| LIENS-25 | « Tester » donne le clavier au jeu ; la vue du jeu reste là sous 900 px de large ; un clic sur « Tester » pendant l'ouverture n'est plus annulé | fait |
| LIENS-26 | Volet « Son » de l'inspecteur : le son de chaque moment de l'objet, choisi sur place (`object-sounds.ts`, mêmes données que Sons), et un bouton vers Sons sur le même objet | fait |
| LIENS-27 | Bibliothèque des Meshs : sections « Meubles réglables » et « Plateformes » (avant, seulement par la recherche) | fait |
| LIENS-28 | Un levier, une manivelle ou un sélecteur commande à un cran choisi ; ce qui est déjà commandé peut prendre une seconde condition (« les deux », « l'un ou l'autre ») ; « + Sortie » se pose dans la pièce de la commande (`command-from.ts`) | fait |
| LIENS-29 | Orchestrer montre tous les objets qui décident d'un lien, même derrière un bloc « et » | fait |
| LIENS-30 | ZIA : « Lancer quand… » sur le Départ d'un dialogue écrit la réaction d'Orchestrer ; le Départ dit ce qui le lance ; « Faire… » nomme les objets déjà commandés par un fil (`launchCues`, `wiredTargets`) | fait |
| LIENS-31 | Orchestrer dit « voit son jeu gagné » d'une borne et « reçoit la bonne réponse » d'un terminal, au lieu de « passe à oui » | fait |
| LIENS-32 | En jeu, le panneau d'un levier s'ouvre à côté du téléphone de ZIA, plus dessous | fait |
| LIENS-33 | Une sortie verrouillée ne prend plus la touche E à la commande voisine ; « + Sortie » laisse à R-01 la place de se tenir devant | fait |
| LIENS-34 | Un message envoyé par une IA au tout début du niveau est toujours annoncé, même quand sa fenêtre finit de charger après lui | fait |
| LIENS-35 | Un levier, une manivelle, un sélecteur se lisent par leurs crans partout (« est au cran 3 ») ; une réaction créée depuis une borne vise d'abord un autre objet que son voyant ; un nœud ajouté après une question suit « Oui », et la fin passe derrière | fait |
| LIENS-36 | Une « Cible laser » dans Outils › Actionneurs et au Catalogue, avec l'aspect d'une cible ; « À vérifier » dit quand rien ne tire dans le niveau et donne le laser à R-01 en un clic ; « reçoit un rayon » dans Orchestrer et ZIA | fait |
| LIENS-37 | Un détecteur peut rester allumé après un tir (« Reste allumé après un tir laser », coché sur la cible) : avant, une sortie ou une porte reliée se refermait après une demi-seconde | fait |
| LIENS-38 | Un bouton cliqué juste après la saisie d'un champ répond du premier coup, dans tous les ateliers (`kept-press.ts`) | fait |
| LIENS-39 | Un objet ajouté d'un clic se pose à côté de ce qui est déjà là, jamais dessus ni sous R-01 (une table porte encore plus petit qu'elle) ; « + Interrupteur » et « + Plaque au sol » depuis une sortie, une porte ou un voyant (`source-place.ts`) ; le niveau se renomme d'un clic sur son titre (`level-title.ts`) | fait |
| LIENS-40 | « Annuler » marche encore après « Tester » ; un niveau modifié garde son titre en test, sans la consigne de la scène de départ ; la fenêtre « Exporter » dit à quoi sert chaque fichier et comment le jouer | fait |
| LIENS-41 | « À vérifier » prévient quand un bouton temporisé referme la sortie ou la porte avant que R-01 y arrive, et règle la durée d'un clic (`shortTimers`) | fait |

L'assistant « nouveau niveau en 3 étapes » (NIVEAU-1) a été refusé par greg le 2026-12-21.
