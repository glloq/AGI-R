# 48 — Audit UX de la gestion des terminaux (Lab)

> **2026-12-06 — étude.** Audit complet de l'interface auteur des terminaux programmables (page « Terminaux », inspecteur de « Construire », catalogue, Réglages niveau, liens avec Automatiser), demandé après essai par l'auteur : « il semble y avoir un bon système, mais toute la logique UI et UX est vraiment nulle ». Aucun code n'est modifié par cette étude. Le correctif du bouton « Tester » depuis un atelier, constaté pendant le même essai, est livré à part (STATUS, 2026-12-06).
>
> Contrainte rappelée par l'auteur : **un seul terminal par niveau, dans tous les cas.**

## 1. Verdict

Le moteur est riche et sûr ; l'interface expose le moteur au lieu de servir l'auteur.

- **On ne sait pas par où entrer.** Trois endroits parlent de terminaux (inspecteur de l'objet, page « Terminaux », Réglages niveau) avec trois modèles différents, et aucun ne mène aux autres (§ 4.A).
- **La page est un tableau de bord de développeur.** Dix onglets, un arbre qui les répète, un inspecteur de neuf listes qui copient des identifiants, 85 à 93 commandes visibles à la fois, des chemins internes (`commands › 0 › responses › 0 › if`) et des noms anglais (`neutral`, `hybrid`) à l'écran (§ 4.B, 4.C, § 9).
- **La salle disparaît.** La page couvre toute la vue 3D : on programme une console qu'on ne voit plus, sans savoir laquelle (§ 4.B).
- **La tâche la plus courante est la plus longue.** « Le bon mot de passe ouvre la porte » demande au moins une vingtaine d'actions dans trois ateliers et trois notions (message, demande, confirmation) ; l'ancien « Terminal à questions » le fait en six (§ 5.3).
- **Tout est construit pour plusieurs terminaux par salle** (liste des programmes, « console libre », dupliquer, importer sur un autre objet) alors qu'il n'y en aura qu'un.

Ce qui est bon et doit rester : le moteur et ses garanties (pas d'exécution de la saisie, pas d'IA générative, données validées), le validateur qui mène à l'endroit fautif, le simulateur sans la salle, la table des signaux (qui envoie, qui écoute), l'aperçu des visages, l'annulation commune.

## 2. Méthode

- Parcours réel dans l'application construite (`npm run build`, prévisualisation), fenêtre 1 440 × 900 puis 1 366 × 768, scène « Terminaux programmables » puis salle vide ; captures dans [`assets/audit-terminaux/`](assets/audit-terminaux/).
- Lecture du code des points d'entrée : `src/apps/lab-editing.ts` (montage de la page), `src/apps/object-panel.ts` (inspecteur), `src/apps/level-dialog.ts` (Réglages niveau), `src/apps/terminal-editor/` (page), `src/apps/automation-editor/reactions-panel.ts` (Automatiser).
- Mesures : nombre de commandes (boutons, champs, listes) par onglet, hauteur à faire défiler (§ 9).
- Grille de lecture : visibilité de l'état, correspondance avec le langage de l'auteur, cohérence, reconnaissance plutôt que rappel, divulgation progressive, prévention des erreurs.

Limite : un seul auteur a essayé l'interface ; les durées et nombres d'actions du § 5.3 sont comptés sur l'interface, pas chronométrés.

## 3. Carte des accès aujourd'hui

| Où | Ce qu'on y règle | Ce qui manque |
| --- | --- | --- |
| **Catalogue** (« Construire ») | Recherche « terminal » : seul « Terminal à questions » (ancien modèle). La « Console AGI-R » n'apparaît qu'en cherchant « console » ([capture](assets/audit-terminaux/20-catalogue-terminal.jpg), [capture](assets/audit-terminaux/21-catalogue-console.jpg)). | Rien n'indique qu'un objet posé peut recevoir un programme. |
| **Inspecteur d'un terminal** | Question, réponses acceptées, indice, anciens codes (mécanisme `terminal` d'origine), après Config Mesh, Apparence… ([capture](assets/audit-terminaux/03-inspecteur-terminal.jpg)) | Ces champs **n'ont plus d'effet** quand un programme existe (docs/47 § 1 : le programme remplace le mécanisme), sans le dire. Aucun lien vers la page « Terminaux » : la fonction prévue pour ça (`open(entity)`) n'est appelée nulle part. |
| **Inspecteur d'une console AGI-R** | Allumée au départ, visage de repos, message d'accueil, visages possibles, disquettes acceptées ([capture](assets/audit-terminaux/02-inspecteur-console.jpg)) | Les mêmes réglages existent dans la page (« Allumé au départ », « Expression au repos », « Accueil à chaque connexion », onglet « Animations ») : deux sources, sans dire laquelle gagne. |
| **Atelier « Terminaux »** (barre du haut) | Toute la page | Icône seule tant que l'atelier n'est pas ouvert (fenêtres ≤ 1 600 px) ; la page cache la salle. |
| **Réglages niveau** | Tableau des terminaux (réponses, anciens codes « Ghost Protocol »), essai d'un code | Ancien modèle seulement ; ignore les programmes. |
| **Automatiser** | Déclencheur « Quand le terminal… », action « Commander un terminal » | Aucun lien vers le programme ; « aucun terminal programmé (page « Terminaux ») » quand il manque. |

## 4. Constats

Gravité : **B** bloquant (l'auteur ne peut pas faire ce qu'il veut ou fait une erreur sans le voir), **M** majeur (il y arrive, mal ou lentement), **m** mineur.

### A. Accès et modèle mental

| # | Gr. | Constat | Preuve |
| --- | --- | --- | --- |
| A1 | B | **Deux modèles de terminal coexistent** : le « Terminal à questions » (question / réponses dans l'inspecteur) et le programme (page « Terminaux »). Ils ne se connaissent pas : l'inspecteur continue d'afficher question et réponses alors que le programme les a remplacées. | [03](assets/audit-terminaux/03-inspecteur-terminal.jpg), docs/47 § 1 |
| A2 | B | **L'objet ne mène pas à son programme.** Sélectionner la console dans la vue n'offre ni « Programmer », ni résumé, ni état (« programmé / pas programmé »). | [02](assets/audit-terminaux/02-inspecteur-console.jpg) |
| A3 | M | **Réglages en double** entre l'inspecteur de la console et la page (allumage, visage de repos, accueil, visages). | [02](assets/audit-terminaux/02-inspecteur-console.jpg), [04](assets/audit-terminaux/04-page-general.jpg) |
| A4 | M | **Création à l'aveugle** : en salle vide, la page dit « choisissez un modèle et une console libre » ; la liste des consoles est vide (« aucune console libre ») sans dire qu'il faut d'abord poser un objet, ni lequel. 9 modèles sans description. | [19](assets/audit-terminaux/19-salle-vide-terminaux.jpg) |
| A5 | M | **Le catalogue cache la console** : chercher « terminal » ne trouve pas la console AGI-R, le seul objet qui affiche un visage. | [20](assets/audit-terminaux/20-catalogue-terminal.jpg) |
| A6 | M | **Pensé pour plusieurs terminaux** : liste des programmes, « + Terminal », « console libre », « Dupliquer », « Importer… » vers un autre objet, en permanence dans l'en-tête — inutiles avec un terminal par niveau. | [04](assets/audit-terminaux/04-page-general.jpg) |
| A7 | M | **Réglages niveau** parle encore de l'ancien modèle (réponses, Ghost Protocol) et ignore le programme. | `level-dialog.ts` |
| A8 | m | Le bouton d'atelier « Terminaux » est une icône sans nom tant que l'atelier est fermé (choix du correctif d'en-tête 2026-12-05). | barre du haut |

### B. Architecture de la page

| # | Gr. | Constat | Preuve |
| --- | --- | --- | --- |
| B1 | B | **La salle disparaît** : la page occupe tout l'espace de la vue 3D. On ne voit ni la console programmée, ni ce que verra le joueur. | [04](assets/audit-terminaux/04-page-general.jpg) |
| B2 | M | **Dix onglets découpés par type de donnée** (Général, Dialogues, Commandes, Conditions, Indices, Réactions, Signaux, Animations, Variables, Test), pas par question de l'auteur (« que dit-il ? que peut-on lui demander ? que fait-il dans la salle ? »). | [04](assets/audit-terminaux/04-page-general.jpg) |
| B3 | M | **Deux navigations pour la même chose** : l'arbre de gauche (Dialogues, Commandes, Indices, Réactions, Variables) répète les onglets. | [06](assets/audit-terminaux/06-onglet-commands.jpg) |
| B4 | M | **« Inspecteur » de droite pour développeurs** : neuf listes « Insérer une référence » qui copient un identifiant dans le presse-papiers ; « Utilisé par » en chemins internes. Il prend un quart de la largeur sur chaque onglet. | [05](assets/audit-terminaux/05-onglet-dialogues.jpg) |
| B5 | M | **Onglet « Conditions »** : toutes les conditions du programme à la suite, titrées par leur chemin interne (`greeting › 0 › if`, `commands › 0 › responses › 1 › if`), hors de leur contexte. 1 817 px à faire défiler. | [07](assets/audit-terminaux/07-onglet-conditions.jpg) |
| B6 | M | **Le graphe des dialogues est une vignette** : zone de 180 px de haut, nœuds illisibles ; la fiche du nœud passe dessous et pousse les sorties hors de l'écran. | [05](assets/audit-terminaux/05-onglet-dialogues.jpg) |
| B7 | M | **En-tête sur deux lignes** (« Fermer » seul sur la seconde à 1 440 px, « Tester dans la salle » et « Fermer » à 1 366 px) : 13 commandes, dont 7 pour gérer plusieurs programmes. | [04](assets/audit-terminaux/04-page-general.jpg), [16](assets/audit-terminaux/16-page-1366.jpg) |
| B8 | m | Barre d'état en bas qui répète en permanence « Page « Terminaux » : les programmes de la salle… ». | toutes |

### C. Langage

| # | Gr. | Constat | Preuve |
| --- | --- | --- | --- |
| C1 | M | **Identifiants et chemins à l'écran** : `commands › 8 › responses › 0`, `welcome › door-open`, `greeting › 0`. | [05](assets/audit-terminaux/05-onglet-dialogues.jpg), [11](assets/audit-terminaux/11-onglet-animations.jpg) |
| C2 | M | **Valeurs anglaises** : expressions `neutral`, `happy`, `curious` ; mode `hybrid` dans l'état du simulateur ; `true` / `false` pour les mémoires. | [04](assets/audit-terminaux/04-page-general.jpg), [15](assets/audit-terminaux/15-test-simulateur.jpg) |
| C3 | M | **Vocabulaire du moteur** : « Stratégie : gardée + avis discret », « Réévaluer à la livraison », « Pas deux fois en attente », « Réactions gardées au plus », « Reconnaître : texte (majuscules, accents, espaces ignorés) ». | [09](assets/audit-terminaux/09-onglet-inbound.jpg), [06](assets/audit-terminaux/06-onglet-commands.jpg) |
| C4 | M | **« Réactions »** désigne ici ce qu'un terminal fait quand la salle change, et dans Automatiser les règles « Quand… faire… » : même mot, deux choses. | [09](assets/audit-terminaux/09-onglet-inbound.jpg) |
| C5 | m | Badge « 0 ✖ · 0 ⚠ · 0 ✎ » sans légende. | en-tête |

### D. Édition

| # | Gr. | Constat | Preuve |
| --- | --- | --- | --- |
| D1 | B | **La tâche n° 1 traverse trois ateliers** : un mot de passe qui ouvre une porte passe par une commande ou un dialogue, un effet « Envoyer un message (demande) », une réaction d'Automatiser qui ouvre la porte puis confirme, et l'attente de la confirmation dans le terminal. Rien ne guide ce parcours depuis la page. | § 5.3 |
| D2 | M | **Tout est visible au même niveau** : identifiant, priorité, utilisations max., réponse si verrouillée, réponse épuisée, arguments, deux blocs de conditions, puis les réponses tout en bas (hors écran) — pour une commande qui, neuf fois sur dix, répond un texte. | [06](assets/audit-terminaux/06-onglet-commands.jpg) |
| D3 | M | **Les réponses d'une commande** (le cœur : « si … alors répondre … et faire … ») sont en bas de la fiche, repliées, sous les réglages rares. | [06](assets/audit-terminaux/06-onglet-commands.jpg) |
| D4 | M | **Indices** : chaque indice est une fiche de 10 champs ; l'échelle (niveau 1 → solution) ne se voit pas d'un coup d'œil. | [08](assets/audit-terminaux/08-onglet-hints.jpg) |
| D5 | m | « Tout le détail (JSON) » reste proposé sur les fiches : utile en secours, mais il invite à écrire du JSON. | [08](assets/audit-terminaux/08-onglet-hints.jpg) |

### E. Test

| # | Gr. | Constat | Preuve |
| --- | --- | --- | --- |
| E1 | M | **Le simulateur ne ressemble pas au jeu** : texte brut sur fond noir, pas l'écran stylisé ni le visage que verra le joueur ; l'aide s'y affiche en un seul paragraphe. | [15](assets/audit-terminaux/15-test-simulateur.jpg) |
| E2 | M | **Saisie grisée tant qu'on n'a pas cliqué « Connecter »**, parmi onze boutons (Réinitialiser, Connecter, Déconnecter, Indice, Pas, +1 s, Lecture, Événement suivant, Sauver l'état, Restaurer, Rejouer). | [15](assets/audit-terminaux/15-test-simulateur.jpg) |
| E3 | M | **Journal de développeur** : « input traitement terminé — 600 µs », corrélations, types `sim` / `command` / `rejected`. | [15](assets/audit-terminaux/15-test-simulateur.jpg) |
| E4 | M | **Le test est un onglet** : on ne voit jamais en même temps ce qu'on écrit et ce que ça donne. | — |
| E5 | B | **« Tester » depuis l'atelier laissait la page sur le jeu** (corrigé le 2026-12-06, voir STATUS). | — |

### F. Mise en page

| # | Gr. | Constat | Preuve |
| --- | --- | --- | --- |
| F1 | M | Formulaires en deux colonnes « libellé / champ » sur toute la largeur : champs de 670 px pour un nombre, lecture en zigzag. | [04](assets/audit-terminaux/04-page-general.jpg) |
| F2 | m | Le panneau central défile, la page aussi par endroits ; l'en-tête reste, l'arbre et l'inspecteur restent vides sous leur contenu. | [04](assets/audit-terminaux/04-page-general.jpg) |

## 5. Besoins de l'auteur

### 5.1 Qui

Un auteur de niveau qui fabrique une énigme : il sait ce que le terminal doit **dire** et **permettre**, et ce qu'il doit **changer dans la salle**. Il ne veut pas apprendre un modèle de données. Il teste souvent, par petites touches.

### 5.2 Ce qu'il fait, et à quelle fréquence

| Besoin | Fréquence | Doit être |
| --- | --- | --- |
| Poser **le** terminal du niveau et lui donner un rôle (mot de passe, conversation, commandes, lecture d'archives, terminal en panne) | 1 fois par niveau | à 1 clic de l'objet, guidé |
| Écrire ce qu'il dit (accueil, aide, réponses) | très souvent | visible tout de suite, en voyant le rendu |
| Définir ce que le joueur peut taper ou choisir (commandes, choix) | souvent | une liste, chaque entrée lisible en une phrase |
| Relier à la salle : ouvrir une porte, allumer, réagir à un objet ou à une disquette | à chaque énigme | une phrase « quand… alors… », sans passer par trois ateliers pour les cas courants |
| Doser l'aide (indices du plus vague à la solution) | à chaque énigme | une échelle visible d'un coup |
| Tester une phrase, une commande, un parcours | en continu | à côté de ce qu'on édite, rendu du jeu |
| Régler l'apparence (thème, visage, défilement, caméra) | rarement | regroupé, avec aperçu |
| Réglages fins (priorités, files, expirations, variables, regex, scénarios automatiques) | rarement | repliés en « Avancé » |
| Vérifier que tout est cohérent | avant de livrer | un voyant, et une liste qui mène à la correction |

### 5.3 Le parcours de référence, compté

« **Le bon mot de passe ouvre la porte** », en salle vide, aujourd'hui (actions comptées sur l'interface) :

1. chercher l'objet (« console », pas « terminal »), le poser ;
2. ouvrir l'atelier par son icône ; choisir un modèle parmi 9 sans description ; choisir la console dans « console libre » ; « + Terminal » ;
3. trouver où se demande le mot de passe (mode « Authentification », nœud « Saisie » d'un dialogue ou commande à argument) et l'écrire ;
4. dans la réponse acceptée, ajouter l'effet « Envoyer un message (demande) » et nommer un message ;
5. ouvrir Automatiser, « + Réaction » : quand ce message arrive, ouvrir la porte, puis envoyer un message de confirmation ;
6. revenir aux Terminaux pour que le terminal annonce l'ouverture à la confirmation ;
7. « Tester ».

Soit **au moins une vingtaine d'actions, trois ateliers, trois notions nouvelles**. Avec l'ancien « Terminal à questions » : poser, écrire question et réponse dans l'inspecteur, relier la sortie à la porte (Câblage) — six actions environ. L'effet « Sortie oui / non du terminal » existe dans le catalogue des effets et permet ce câblage direct, mais rien ne le propose.

Cible : **six actions au plus**, dans un seul écran, pour ce parcours et pour « la console dit autre chose quand la disquette est insérée ».

## 6. Proposition

### 6.1 Principes

1. **Un terminal par niveau** : l'interface parle du « terminal du niveau », jamais d'une liste de programmes.
2. **L'objet est la porte d'entrée** : on programme ce qu'on a sélectionné ; l'objet sélectionné montre l'état du programme et « Programmer ».
3. **Un seul modèle** : le programme remplace la question / réponses de l'inspecteur ; un « Terminal à questions » posé devient un programme en mode « Mot de passe » (migration explicite).
4. **Phrases avant formulaires** : chaque commande, réponse, réaction, indice se lit en une phrase (« `open` — si la porte est alimentée : répondre « Ouverture… » et ouvrir la porte »), comme les règles d'Automatiser ; le formulaire s'ouvre au clic.
5. **Le rendu à côté** : l'aperçu du terminal tel que le joueur le verra (écran stylisé, visage, thème) reste à droite et répond à la saisie.
6. **Divulgation progressive** : réglages rares repliés en « Avancé » ; JSON seulement dans « Avancé ».
7. **Pas d'identifiant à l'écran** : noms, libellés français ; les identifiants se règlent dans « Avancé ».

### 6.2 Accès cible

| Où | Ce qu'on y voit | Où ça mène |
| --- | --- | --- |
| **Objet sélectionné** (console ou terminal) | Carte « Terminal du niveau » en tête de l'inspecteur : rôle, nombre de commandes, voyant de cohérence ; ou « Ce terminal n'est pas programmé — Programmer… » | La page, sur ce terminal |
| **Catalogue** | « Console AGI-R » et « Terminal » trouvés par « terminal » ; mention « programmable » | Posé : proposition « Programmer » |
| **Barre du haut** | Atelier « Terminal » (singulier) ; s'il n'y a pas de terminal, la page propose d'en poser un | La page |
| **Automatiser** | Dans une règle qui cite le terminal : « Ouvrir dans Terminal » | La commande ou le message concerné |
| **Réglages niveau** | Ligne « Terminal du niveau » (rôle, voyant) au lieu du tableau de l'ancien modèle ; Ghost Protocol rangé dans « Avancé » du terminal | La page |
| **Validation** | Voyant unique dans l'en-tête de la page et dans la carte de l'inspecteur | L'élément fautif |

### 6.3 Écran cible

```
┌ Terminal du niveau : Console de maintenance ▾ ── ● cohérent ── Rôle : commandes ▾ ── ↶ ↷ ── Tester ┐
│ Sections        │ Contenu de la section (phrases, une fiche ouverte à la fois)  │ Aperçu (jeu)      │
│ ▸ Accueil & aide│  Commandes du joueur                                           │ ┌──────────────┐ │
│ ▸ Commandes  12 │  status   — répond l'état de la porte                          │ │ écran stylisé│ │
│ ▸ Conversations │  open     — si alimentée : « Ouverture… » et ouvre la porte    │ │ + visage     │ │
│ ▸ Dans la salle │  aurore   — secrète : déverrouille « diag »                    │ └──────────────┘ │
│ ▸ Indices     4 │  + Commande                                                    │ > saisie…        │
│ ▸ Apparence     │  ── fiche ouverte : Quand on tape… / Répondre… / Et faire… ──  │ [Recommencer]    │
│ ▸ Avancé        │     Avancé ▸ (priorité, utilisations, arguments, conditions)    │ Mini-vue 3D ▢    │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

La page ne couvre plus la salle en entier : vignette 3D de la console dans la colonne d'aperçu (ou panneau latéral sur la vue), comme les autres ateliers.

### 6.4 Où va chaque chose

| Aujourd'hui | Cible |
| --- | --- |
| Général (nom, mode, invite, départ, aide, hors tension, verrouillé, comparaison de saisie, accueil, inconnue…) | **Accueil & aide** (accueil, aide, réponse inconnue) + **Rôle** dans l'en-tête + **Avancé** (comparaison de saisie, file des réactions, identifiant) |
| Dialogues (graphe vignette + fiche dessous) | **Conversations** : graphe en grand quand la section est ouverte, fiche du nœud en panneau latéral |
| Commandes (fiche de 20 champs) | **Commandes** : liste de phrases ; fiche « Quand on tape / Répondre / Et faire » ; le reste dans « Avancé » |
| Conditions (toutes, par chemin) | **Supprimé** : chaque condition se règle là où elle est écrite ; le validateur liste les problèmes |
| Indices (fiche de 10 champs par indice) | **Indices** : échelle visible (niveau 1 → solution), une ligne par indice, détails au clic |
| Réactions (entrantes) | **Dans la salle** : « Quand la plaque s'allume → le terminal dit… » et « La commande open → ouvre la porte » ; recettes (§ 6.6) |
| Signaux | **Dans la salle**, en tableau « envoie / écoute » replié (il est bon, il est rare) |
| Animations (visages) | **Apparence** (thème, visage de repos, visages possibles, défilement, caméra) — les réglages de l'inspecteur de la console y vont aussi |
| Variables | **Avancé** |
| Test (simulateur + diagnostic + scénarios) | **Aperçu** permanent à droite ; journal et scénarios dans **Avancé › Vérifier** |
| Inspecteur « Insérer une référence » | **Supprimé** ; les listes de choix des fiches proposent déjà les noms |
| En-tête (liste, modèle, console libre, + Terminal, Dupliquer, Supprimer, Exporter, Importer) | Nom du terminal ; « Changer de rôle… » ; « Supprimer le programme » et export / import dans un menu « ⋯ » |
| Inspecteur de l'objet : question, réponses, indice ; allumage, visage, accueil | Carte « Terminal du niveau » + « Programmer » ; les réglages vont dans la page |

### 6.5 Création guidée

Sur un objet non programmé, « Programmer » demande **le rôle** en une question illustrée, puis le minimum :

| Rôle | Questions posées | Ce qui est créé |
| --- | --- | --- |
| Mot de passe | la question, la ou les réponses, ce qui s'ouvre | mode authentification, réponse acceptée → effet sur l'objet choisi |
| Conversation | la première réplique | un dialogue d'accueil à compléter |
| Terminal de commandes | une commande et sa réponse | aide automatique + la commande |
| Lecture d'archives | le texte | mode lecture |
| Terminal en panne | ce qui le répare | mode verrouillé + réaction à l'objet |

Les 9 modèles actuels deviennent ces rôles ; un rôle se change ensuite sans perdre le contenu.

### 6.6 Relier à la salle sans trois ateliers

La règle d'architecture reste (ADR 0088 : un terminal envoie des intentions, Automatiser agit et confirme). L'interface l'habille de **recettes** :

- « **Et faire : ouvrir la porte de maintenance** » dans une réponse crée en une fois le message, la réaction d'Automatiser qui ouvre et confirme, et la réplique du terminal à la confirmation ; la phrase reste une seule ligne dans la page, avec « Voir dans Automatiser » ;
- la recette se défait d'un coup (annulation commune) ; modifier la réaction à la main la détache de la recette (signalé) ;
- cas plus simples : « Sortie oui / non du terminal » proposée comme « Activer la sortie (à câbler) ».

À décider : recettes générant des réactions d'Automatiser (garde l'ADR 0088) **ou** effets directs sur la salle depuis le terminal (plus simple, change l'ADR) — § 8.

### 6.7 Tester

- L'aperçu à droite **est** l'écran du jeu (même rendu CSS, même visage, même thème) ; connecté d'office ; « Recommencer » seul visible.
- Les objets et mémoires que le programme lit sont réglables sous l'aperçu (« Porte alimentée : oui ▾ »).
- Le journal, la corrélation, le pas à pas, les scénarios automatiques vont dans « Avancé › Vérifier ».
- « Tester dans la salle » = le bouton « Tester » du Studio (un seul bouton).

## 7. Lots proposés

Chaque lot : livrable utilisable, tests unitaires et navigateur, captures avant / après, mesure § 9 refaite.

| Lot | Contenu | Critère d'acceptation |
| --- | --- | --- |
| **U1 — Entrée par l'objet** | Carte « Terminal du niveau » + « Programmer » dans l'inspecteur ; champs de l'ancien modèle masqués quand un programme existe (avec la mention) ; réglages de console en double renvoyés à la page ; catalogue : la console trouvée par « terminal » | Depuis la console sélectionnée, la page s'ouvre sur son programme en 1 clic ; plus aucun champ sans effet affiché |
| **U2 — Un terminal par niveau** | En-tête réduit (nom, rôle, voyant, annuler, Tester) ; liste / console libre / dupliquer / importer dans « ⋯ » ; validation : un second programme est signalé | En-tête sur une ligne à 1 366 px ; 13 → 6 commandes dans l'en-tête |
| **U3 — Sections et phrases** | 10 onglets + arbre → 7 sections ; commandes, réponses, réactions, indices lus en phrases ; « Avancé » replié ; suppression de l'onglet Conditions et de l'inspecteur des références | ≤ 35 commandes visibles par section (85–93 aujourd'hui) ; aucun identifiant ni chemin interne à l'écran hors « Avancé » |
| **U4 — Aperçu permanent** | Colonne d'aperçu = rendu du jeu, connectée, réglage des objets lus ; vignette de la console ; la page ne couvre plus toute la salle | Taper une commande dans l'aperçu sans changer d'onglet ; rendu identique au jeu (test de capture) |
| **U5 — Création guidée** | « Programmer » sur un objet non programmé : choix du rôle et questions minimales ; migration « Terminal à questions » → rôle Mot de passe | Parcours § 5.3 en ≤ 6 actions ; une salle ancienne se relit à l'identique pour le joueur |
| **U6 — Recettes salle** | « Et faire : ouvrir / allumer / activer… » ; création et retrait atomiques ; « Voir dans Automatiser » | Mot de passe → porte sans ouvrir Automatiser ; un seul Ctrl+Z défait la recette |
| **U7 — Traduction** | Visages, modes, valeurs, stratégies en français ; badge de validation légendé ; vocabulaire « Réactions » → « Quand la salle change » | Aucune valeur anglaise à l'écran hors identifiants avancés |

Ordre conseillé : U1 → U2 → U3 → U4 → U5 → U6, U7 en continu. U1 et U2 sont petits et lèvent les blocages A1, A2, A6 ; U3 et U4 sont la refonte de la page.

## 8. Décisions de l'auteur (2026-12-06)

1. **Un terminal par niveau** : oui, sans exception. La validation signale un second programme comme une **erreur** (il reste lisible pour qu'une salle ancienne puisse être corrigée) ; la page ne permet plus d'en créer un second (U2).
2. **Ancien « Terminal à questions »** : **converti** en programme « Mot de passe » (U5). Point d'attention : Ghost Protocol (anciens codes) est lu sur l'objet terminal par le monde (`World.submitAnswer`), pas par le moteur des programmes. Mis en œuvre (U5) : un terminal **sans** codes Ghost Protocol est converti ; un terminal **avec** des codes n'est pas converti et garde son comportement à l'identique (décision 5), ce qui évite de recopier ou de modifier Ghost Protocol.
3. **Relier le terminal à la salle** : oui (U6). Les recettes écrivent des réactions d'Automatiser (ADR 0088 conservé ; choix par défaut appliqué, ADR 0091).
4. **Place de la page** : sans réponse de l'auteur, la recommandation A est appliquée (U4) : la page à droite, la salle visible à gauche avec le terminal cadré ; le bouton « Pleine largeur » rend la page couvrante d'avant.
5. **Réglages niveau et Ghost Protocol** : **inchangés**. Les Réglages niveau restent tels quels ; les champs Ghost Protocol de l'objet terminal restent affichés et modifiables comme avant, programmé ou non.

## 8 bis. Avancement

| Lot | État | Ce qui est fait | Limites |
| --- | --- | --- | --- |
| U1 | implémenté, testé (unitaires + navigateur) | Inspecteur de « Construire » : carte « Terminal du niveau » sur toute console AGI-R et tout terminal — « Programmer… » (page ouverte sur la création, objet déjà choisi), « Ouvrir le terminal du niveau », « Déplacer le programme ici » (une étape d'annulation). Terminal programmé : question, réponses, indice et essai masqués avec une mention (les données restent dans le fichier) ; Ghost Protocol affiché comme avant. Catalogue : « terminal » trouve la Console AGI-R. | Les réglages de console en double (visage de repos, accueil) ne sont pas encore renvoyés à la page : à traiter avec U3. |
| U2 | implémenté, testé (unitaires + navigateur) | Contenu : `addProgram` refuse un second programme, `moveProgram` (déplacer sans perdre id ni scénarios), `importProgram` remplace le programme du niveau ; `copyProgram` retiré. Validation : un second programme est une erreur qui nomme le terminal du niveau. Page : titre « Terminal du niveau — « objet » — programme » ; sans programme, un panneau de création (objet, modèle et ce qu'il fait, « Programmer ») au lieu d'onglets vides ; « Placer ailleurs / Exporter / Remplacer par un fichier / Supprimer » dans « ⋯ » ; « Tester dans la salle » retiré (le « Tester » du Studio fait la même chose et la page revient avec « Éditer ») ; badge de validation légendé (infobulle et nom accessible). Démo « Terminaux programmables » : un seul terminal (le terminal des archives et son rapport sont retirés). | Supprimer le programme est refusé tant qu'une réaction d'Automatiser le vise (message du schéma affiché). |
| U3 | implémenté, testé (unitaires + navigateur) | Six sections (Accueil & aide, Commandes, Conversations, Dans la salle, Indices, Apparence) et « Avancé » replié (Variables, Toutes les conditions, Messages de la salle, Vérifier), avec leur nombre d'éléments ; arbre, barre d'onglets et inspecteur des références retirés. Chaque élément en une phrase (`terminal-sentences.ts`) : « scan — si sa condition est vraie : répond « Balayage lancé. », envoie « scan-demande » ». Fiche de commande : « Quand le joueur tape » et « Le terminal répond » d'abord, le reste replié ; identifiant et JSON repliés. Réglages de console (visage de repos, frappe, approche) dans « Apparence ». | Critère « ≤ 35 commandes visibles par section » atteint dans 3 sections sur 10 seulement (§ 9) : les listes en phrases comptent un bouton par élément et la fiche ouverte reste longue. |
| U4 | implémenté, testé (navigateur, captures 1 366 et 1 920 px) | La page à droite (largeur 720 à 1 280 px), la salle à gauche avec le terminal cadré ; « Pleine largeur ». Aperçu permanent : l'écran du jeu (mêmes classes, même thème), connecté d'office, avec les réactions de la salle ; saisie, choix, « Indice », « Recommencer » ; mémoires oui / non de la salle réglables dessous ; rejoué à chaque modification ; le temps avance 8 s après chaque action (minuteur de 0,25 s, aucune boucle d'image). | Pas de vignette 3D de la console ; le visage n'est pas montré dans l'aperçu (texte seulement). Pas de test de capture « identique au jeu » : même CSS, vérifié à l'œil. |
| U5 | implémenté, testé (unitaires + navigateur) | Création : « Que doit faire le terminal ? » — Mot de passe, Conversation, Terminal de commandes, Lecture d'archives, Terminal en panne — puis « Autres modèles ». Mot de passe : question, réponses (une par ligne), indice demandés d'emblée ; nouveau modèle `password`. Conversion : « Convertir en mot de passe » dans l'inspecteur d'un terminal à question (une étape d'annulation), ou création « Mot de passe » sur ce terminal : question, réponses et indice repris, sortie oui / non activée à la bonne réponse, accents comptés comme avant. Terminal à codes Ghost Protocol : pas de conversion, mention dans la page. | Les questions minimales des autres rôles (première réplique, commande, texte, réparation) ne sont pas posées : le modèle se crée tel quel et se complète dans les sections. Pas de « Changer de rôle ». La conversion est manuelle : une salle ancienne n'est pas convertie au chargement (elle se joue comme avant). |
| U6 | implémenté, testé (unitaires + navigateur) | « Et faire dans la salle… » dans toute réponse (commandes, accueil, réactions) : tous les ordres oui / non des objets de la salle (sauf le terminal). Un choix écrit le message, la réaction d'Automatiser (groupe « Terminal du niveau ») qui agit puis confirme, et l'attente de la réponse avec « « Porte » : ouvrir, c'est fait. » ; un Ctrl+Z défait le tout. Joué dans l'aperçu : la porte s'ouvre, le terminal confirme. | Une recette par réponse. Pas de bouton « Voir dans Automatiser » ; une réaction modifiée à la main n'est pas signalée comme détachée. Retirer l'effet ne retire pas la réaction. |
| U7 | implémenté, testé (navigateur) | Visages, types de nœuds, sons et faces affichés en français dans les fiches, le graphe et les listes ; badge de validation légendé (U2). | Les identifiants restent visibles dans « Avancé », les messages et la fiche JSON. |

## 9. Mesures de référence (avant refonte)

Scène « Terminaux programmables », 1 440 × 900, terminal « Maintenance » (12 commandes, 2 dialogues, 4 indices, 4 réactions). Commandes = boutons, champs et listes de la page.

| Onglet | Commandes dans la page | Visibles sans défiler | Hauteur du contenu (px) / hauteur visible |
| --- | --- | --- | --- |
| Général | 141 | 89 | 1 301 / 703 |
| Dialogues | 90 | 87 | 712 / 703 |
| Commandes | 138 | 88 | 883 / 703 |
| Conditions | 146 | 93 | 1 817 / 703 |
| Indices | 87 | 85 | 673 / 703 |
| Réactions | 98 | 84 | 1 143 / 703 |
| Signaux | 68 | 67 | 287 / 703 |
| Animations | 61 | 60 | 946 / 703 |
| Variables | 75 | 74 | 233 / 703 |
| Test (connecté) | 206 | 84 | 1 159 / 703 |

Le cadre commun (en-tête, onglets, arbre, inspecteur des références) compte à lui seul une cinquantaine de commandes sur chaque onglet.

### 9 bis. Mesures après U1–U7 (2026-12-06)

Même scène, même fenêtre (1 440 × 900). Le premier comptage ci-dessus prenait aussi les champs des blocs repliés (`<details>` fermés, qui gardent une taille dans Chromium). Les deux versions sont donc recomptées avec `checkVisibility()` : boutons, champs et listes réellement visibles à l'écran, sans défiler. Avant = commit `38a3b9a` ; après = U1–U7.

| Section (avant : onglet) | Avant | Après | dont en-tête / navigation / section / aperçu (après) |
| --- | --- | --- | --- |
| Accueil & aide (Général) | 53 | 36 | 5 / 11 / 14 / 6 |
| Commandes | 74 | 54 | 5 / 11 / 32 / 6 |
| Conversations (Dialogues) | 64 | 49 | 5 / 11 / 27 / 6 |
| Dans la salle (Réactions) | 63 | 44 | 5 / 11 / 22 / 6 |
| Indices | 63 | 48 | 5 / 11 / 26 / 6 |
| Apparence (Animations) | 35 | 25 | 5 / 11 / 3 / 6 |
| Variables | 48 | 29 | 5 / 11 / 7 / 6 |
| Toutes les conditions | 68 | 52 | 5 / 11 / 30 / 6 |
| Messages de la salle (Signaux) | 42 | 28 | 5 / 11 / 6 / 6 |
| Vérifier (Test, non connecté) | 65 | 43 | 5 / 11 / 21 / 6 |

En-tête : 13 → 5 commandes. Le critère de U3 (≤ 35) n'est atteint que pour Apparence, Variables et Messages de la salle. Ce qui reste : un bouton par élément dans les listes en phrases (11 commandes dans la démonstration) et les outils de la fiche ouverte (dupliquer, monter, copier, coller, supprimer). Pistes : outils de la fiche dans un menu, listes longues filtrées.
