# 62 — Programmer les mécanismes : une seule réponse à « qui fait quoi ? » (lots PM-1 à PM-8)

Demande du concepteur (2026-12-09) : rendre les mécanismes existants plus faciles à programmer et
compréhensibles malgré la complexité accumulée (circuits, réactions, animations pilotées,
terminal, mémoires, objectifs), et faire de l'atelier « Automatiser » et de ses liens avec
« Animer », « Terminaux » et « Construire » un ensemble lisible.

Chaque lot est fusionné sur `main` une fois vérifié ; les questions de retour sont en fin de
document. Études précédentes : [docs/45](45-audit-et-refonte-automatiser.md) (réactions),
[docs/46](46-etude-mouvements-et-mise-en-scene.md) (mouvements), [docs/47](47-terminaux-programmables.md)
et [docs/48](48-audit-ux-terminaux.md) (terminal).

**Méthode.** Lecture du code des ateliers (`src/apps/automation-editor/`, `animation-editor/`,
`terminal-editor`, inspecteur de `sandbox-editor.ts`), du format (`src/content/reactions.ts`,
`terminals.ts`, `room.ts`, `animation/usage.ts`), captures de l'état actuel en 1440 × 900
(rendu logiciel). Aucun essai par un auteur : c'est toujours la limite principale (docs/45 § 16).

## 1. Constat : sept façons d'écrire un comportement, chacune chez elle

Depuis docs/45, l'écriture s'est beaucoup améliorée atelier par atelier. Mais un même objet peut
aujourd'hui être commandé, ou lu, par sept systèmes, écrits dans cinq endroits différents :

| Système | Où il s'écrit | Ce qu'il fait | Qui le relit |
|---|---|---|---|
| **Réactions** (v33) | Automatiser › Réactions | Quand un événement : faire une liste d'actions | La fiche ; l'inspecteur de Construire (réactions qui nomment l'objet) |
| **Fils et blocs logiques** | Automatiser › Câblage avancé ; inspecteur › Connexions | Tant qu'un état : un autre état | Le graphe, « Règles », Connexions |
| **Animations pilotées** | Animer (Mécanismes, Séquences, Logique) | Une animation lancée par un signal, ou qui envoie des signaux | Animer › Logique |
| **Ambiance d'un objet** | Inspecteur de Construire | Une boucle, toujours ou « tant que » un objet est allumé | L'inspecteur |
| **Terminal du niveau** | Terminaux | Dialogues, commandes, réponses ; écrit des mémoires, envoie des messages | La page Terminaux |
| **Mémoires et messages** | Automatiser › Mémoires ; Terminaux | Le « bus » commun : drapeau, compteur, étapes ; messages nommés | La fiche de la mémoire (réactions seulement) |
| **Objectifs** | Réglages du niveau | Observe des signaux et des mémoires | Réglages du niveau |

Conséquences pour l'auteur :

1. **La question la plus courante n'a pas de réponse en un endroit** : « Qu'est-ce qui ouvre cette
   porte ? » La réponse peut être un fil (Connexions), une réaction (liste de l'inspecteur), une
   piste de signal d'une séquence (Animer › Logique) ou un effet du terminal passant par une
   mémoire puis une réaction. Il faut connaître les quatre pour être sûr.
2. **Les liens entre ateliers sont invisibles.** Le terminal écrit la mémoire « Code trouvé » ; une
   réaction la lit ; un objectif l'observe. Aucune page ne montre cette chaîne. La fiche d'une
   mémoire liste les réactions qui l'utilisent, pas le terminal ni les objectifs.
3. **Dans « Automatiser », la colonne de gauche est l'arborescence de Construire** (murs, sols,
   lumières), alors que l'auteur y cherche ce qu'il a programmé. La liste des réactions est dans
   le panneau du bas, à côté de la fiche, sans les autres systèmes.
4. **Rien ne signale les incohérences entre ateliers** : un message envoyé que personne n'attend,
   une mémoire écrite que rien ne lit, une animation « Mécanisme » que rien ne lance, un objet
   commandé à la fois par un fil et par une piste de signal.
5. **« Tant que » ne s'écrit qu'en circuit** (RX-6 non fait) : l'auteur qui veut « la porte est
   ouverte tant que la plaque est pressée » doit passer dans le câblage avancé.
6. **Les règles et suites anciennes restent dans le circuit** (RX-7 non fait) : pas de
   « Convertir en réaction ».
7. **« Pourquoi ? » s'arrête aux réactions** : il explique un fil, pas une porte ouverte par la
   3ᵉ action d'une réaction.

## 2. Principe : une question, une réponse, à un seul endroit

- **Pour le niveau** : une page « Logique du niveau » qui liste **tout ce qui programme le niveau**,
  quel que soit l'atelier qui l'a écrit, rangé par système, avec les liens entre eux (mémoires et
  messages : qui écrit, qui lit). Chaque ligne s'ouvre là où elle se modifie.
- **Pour un objet** : la même page, filtrée sur l'objet choisi dans la vue : « Ce qui le commande »,
  « Ce qu'il déclenche », « Qui le lit ». Une seule liste, quelle que soit la source.
- **Un vocabulaire** : *Quand* (un instant), *Tant que* (un état), *Faire* (des actions). Les sept
  systèmes se relisent avec ces trois mots.
- **Pas de nouveau format** pour lire : l'index est calculé depuis la salle (fonction pure,
  `src/content/level-logic.ts`), jamais stocké. Il reste dans le code de l'éditeur, hors du paquet
  du jeu (budget du jeu : 411,8 ko sur 412).

## 3. Lots

| Lot | Contenu | Dépend de | Fichiers principaux |
|---|---|---|---|
| **PM-1** | **Logique du niveau** : index pur des sept systèmes (`level-logic.ts`), onglet « Logique » à gauche dans Automatiser (l'arborescence reste un onglet), filtre « objet choisi », chaque ligne ouvre sa fiche (réaction, mémoire, règle du câblage, animation dans Animer, terminal, objectifs), contrôles croisés « À vérifier » | — | `content/level-logic.ts`, `automation-editor/logic-index.ts`, `studio-shell.ts` (un onglet) |
| **PM-2** | **« Tant que » dans la fiche** (RX-6) : « + Lien d'état » écrit un fil direct ou un comparateur, relu exactement en « La porte est ouverte tant que la plaque est pressée » ; liste « Liens d'état » dans Réactions | PM-1 | `reactions-panel.ts`, `wiring-rules.ts` |
| **PM-3** | **Convertir en réaction** (RX-7) : une règle à sens d'événement (garder, basculer, impulsion, N fois) ou une suite d'actions devient une réaction, sur demande | PM-2 | `wiring-stack.ts`, `rules-view.ts` |
| **PM-4** | **« Pourquoi ? » à travers les réactions** : l'état d'un objet commandé par une réaction est expliqué par la réaction, l'action et l'instant (journal causal borné) | — | `runtime/reactions.ts` (lecture seule), `why-dialog.ts` |
| **PM-5** | **Copier une logique** : dupliquer un objet propose de dupliquer ses réactions (objets renommés) ; copier-coller d'actions entre fiches | — | `reactions-panel.ts`, `reaction-words.ts` |
| **PM-6** | **Clic droit dans la vue** en Automatiser : « Nouvelle réaction quand… », « Le commander… », « Ce qui le commande » (filtre de PM-1) | PM-1 | `automation-editor/index.ts` |
| **PM-7** | **Fiche de mémoire et de message complète** : écrite par (réactions, terminal), lue par (réactions, terminal, objectifs, fils) ; renommer partout | PM-1 | `reactions-panel.ts` |
| **PM-8** | **« Je veux… »** : un guide de choix dans l'aide d'Automatiser et l'accueil d'une salle vide (« quand le joueur fait X » → réaction ; « tant que » → lien d'état ; « en boucle » → ambiance ; « dialogue » → terminal) | PM-2 | `reactions-panel.ts`, docs/42 |

**État au 2026-12-09** : PM-1, PM-2 et PM-3 implémentés et testés (unitaires, navigateur en rendu
logiciel), non qualifiés sur matériel ; PM-4 et PM-8 implémentés et testés aussi ; PM-7 fait pour les mémoires
(messages et « renommer partout » à faire) ; PM-5 fait pour une réaction (copier pour
d'autres objets du même genre, copier-coller d'actions ; la proposition au moment de dupliquer un
objet dans Construire reste à faire) ; PM-6 fait (menu du clic droit sur un objet de la vue
dans Automatiser).

L'ordre suit la valeur pour l'auteur : d'abord **voir** (PM-1), puis **écrire sans circuit**
(PM-2, PM-3), puis **comprendre en jouant** (PM-4), puis les gestes de confort.

## 4. PM-1 en détail : « Logique du niveau »

### 4.1 Ce qui est listé

| Section | Une ligne par | Texte | Ouvre |
|---|---|---|---|
| Réactions | réaction | nom ; « Quand … → n actions » ; groupée par énigme | la fiche dans Réactions |
| Liens d'état | règle du câblage (fil vers un objet) | la phrase relue (« Quand … : … ») | la règle dans Câblage avancé › Règles |
| Animations pilotées | animation non « ambiance » | nom, sorte ; ce qui la lance (réaction, fil, ambiance « tant que ») | l'animation dans Animer |
| Terminal | programme | objet, rôle ; mémoires écrites, messages envoyés, animations lancées | la page Terminaux |
| Mémoires | mémoire | sorte ; « écrite par n · lue par n » (réactions, terminal, objectifs) | la fiche de la mémoire |
| Messages | message nommé | « envoyé par … · reçu par … » | la première réaction qui l'envoie ou le reçoit |
| Objectifs | étape | libellé ; signal observé | Réglages du niveau › Objectifs |

### 4.2 Filtre par objet

Une case « Seulement l'objet choisi » (cochée par défaut quand un objet est choisi dans la vue)
ne garde que les lignes qui nomment l'objet, et ajoute en tête un résumé en trois lignes : **Le
commandent**, **Il déclenche**, **Le lisent**. C'est la réponse à « qu'est-ce qui ouvre cette
porte ? ».

### 4.3 Contrôles croisés (« À vérifier »)

Calculés à chaque changement, en tête de la page quand il y en a :

- un message envoyé que rien n'attend, ou attendu que rien n'envoie ;
- une mémoire écrite que rien ne lit, ou lue que rien n'écrit (hors valeur de départ voulue) ;
- une animation « Mécanisme » ou « Séquence » que rien ne lance ;
- un objet commandé à la fois par un fil et par une animation (le dernier qui écrit gagne : surprise).

### 4.4 Coût

- Code d'éditeur seulement : chargé avec l'atelier, jamais dans le jeu.
- Calcul en un passage sur la salle (objets ≤ 150, réactions ≤ 64, fils ≤ 150) : mesuré au lot.

## 4 bis. PM-2 en détail : « Liens d'état »

- Onglet « Liens d'état » dans la liste de « Réactions », avec « + Lien d'état » en tête.
- Fiche d'un nouveau lien : **Faire** [ce qui est commandé] (une entrée d'objet qu'aucune
  réaction ne commande ; une entrée déjà reliée par un fil est offerte avec « remplace le fil
  de … ») ; **tant que** [objet ou état d'animation] [est actif / inactif, ou comparaison d'un
  nombre] ; jusqu'à trois conditions, toutes ou au moins une ; pour un nombre commandé par un
  oui/non, ses deux valeurs.
- L'écriture passe par `writeRule` (`hold: 'while'`) : un fil direct quand c'est possible, sinon
  un comparateur, un inverseur ou une porte en coulisses, exactement comme la phrase du câblage.
  Rien de nouveau n'est stocké ; le lien se relit par les phrases du câblage
  (`content/state-links.ts`, pur).
- Fiche d'un lien existant : sa phrase « …, tant que … », « Ouvrir dans « Câblage avancé » »,
  « Supprimer le lien » (`deleteRule`, qui retire aussi les blocs en coulisses devenus inutiles).

## 4 ter. PM-3 en détail : « Convertir en réaction »

- Bouton **Convertir en réaction** dans la fiche d'une règle (« Câblage avancé › Règles ») et dans
  celle d'un lien d'état, seulement quand la conversion est exacte :
  - « … et le garder » (mémoire posée) → « Quand la source passe à oui : Ouvrir » ;
  - « … en l'inversant à chaque fois » (bascule) → « Basculer » ;
  - « … pendant N s » (minuterie d'impulsion) → « Ouvrir, attendre N s, fermer », relancée à
    chaque montée comme la minuterie ;
  - une suite d'actions (ADR 0077) → ses étapes, avec « Répéter » si la suite tournait plusieurs
    fois ; le contrôleur, les lecteurs et l'animation de la suite sont retirés.
- La source doit être un objet (ou l'inverse d'un objet : « passe à non »). Refus motivés : une
  condition à plusieurs sources ou calculée, une mémoire avec remise à zéro, un bloc partagé par une
  autre règle, une suite qui commande un bloc logique (compter), une règle « tant que » (elle reste
  un lien d'état).
- `content/rule-conversion.ts` (pur) ; même jeu avant et après vérifié en simulation
  (`tests/rule-conversion.test.ts` : porte 4 s, bascule, sas en cinq temps).

## 5. Questions de retour pour le concepteur

1. **Onglet par défaut** : dans Automatiser, la colonne de gauche s'ouvre sur « Logique »
   plutôt que sur l'arborescence. Est-ce le bon choix, ou préférez-vous garder l'arborescence
   par défaut ?
2. **Filtre automatique** : quand un objet est choisi dans la vue, la page se filtre sur lui.
   Utile, ou gênant quand on veut garder la vue d'ensemble ?
3. **Contrôles croisés** : les quatre alertes du § 4.3 sont-elles les bonnes ? D'autres cas vous
   ont-ils déjà surpris ?
5. **Convertir en réaction** : faut-il proposer de convertir **toutes** les règles convertibles
   d'un coup (une salle ancienne entière), ou garder le geste règle par règle ?
6. **Liens d'état** : le mot « tant que » et la fiche à trois lignes (Faire / tant que / + condition)
   sont-ils clairs ? Faut-il aussi les proposer depuis l'inspecteur de Construire (« Ce qui le
   commande ») ?
7. **Doublon** : la liste des réactions apparaît à gauche (« Logique ») et dans le panneau du bas.
   Faut-il, à terme, retirer celle du bas pour donner toute la largeur à la fiche ?
