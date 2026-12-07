# Terminaux programmables

> **2026-12-06** — audit UX de l'interface auteur : [docs/48](48-audit-ux-terminaux.md) (constats, besoins, refonte proposée en lots U1–U7).
>
> **2026-12-06** — fils de discussion et blocs logiques (salle v45) : [docs/49](49-fils-de-discussion.md), ADR 0093.

Date : 2026-12-05. Branche `claude/gifted-hopper-8nghgz`. Décision : [ADR 0088](adr/0088-terminaux-programmables.md).

**État : implémenté et testé (unitaire, navigateur en rendu logiciel). Coût mesuré sur la machine de développement (non qualifiant, docs/03). Pas qualifié sur matériel. Aucun auteur humain ne l'a encore essayé.**

Un terminal programmable est une console AGI-R ou un terminal de la salle auquel l'auteur attache un **programme** : dialogues, commandes, réponses conditionnelles, indices, réactions à ce qui se passe dans la salle, variables. Tout est **donnée** (JSON versionné, validé à la frontière) : aucun JavaScript par énigme, aucune expression évaluée, aucune IA générative pour choisir une réponse. Le Player, le Studio et le Lab partagent le même moteur.

## 1. Audit de l'existant (avant ce lot)

| Existant | Ce qu'il faisait | Réutilisé ? |
| --- | --- | --- |
| `EventBus` (`src/core/bus.ts`) | file + `flush` à limite fixe (exception au-delà) | **Étendu** sans casser l'interface (§ 3) |
| Mécanisme `terminal` (`answers`) | une question, des réponses acceptées, un signal | Conservé ; un programme le **remplace** sur son objet |
| Console AGI-R (`ai-console`) | visages, disquettes, alimentation, écran dessiné | Conservée ; son écran affiche le visage et la bouche du programme |
| Panneaux focalisés (docs/22) | E ouvre un panneau HTML par commande | Conservés pour les objets sans programme |
| Réactions d'Automatiser (docs/45, ADR 0078) | Quand / Seulement si / Faire, mémoires, messages | **Partagées** : mêmes conditions (`termHolds`), mêmes mémoires, messages = signaux personnalisés |
| Instantané du monde, rejeu (`replay.ts`) | sauvegarde, rejeu déterministe | Étendus : l'état des terminaux en fait partie |
| Caméra orbitale du Player | suit le robot | Réutilisée pour la vue sur l'écran du terminal (aucun second rendu) |

Il n'existait ni moteur de dialogue, ni interpréteur de commandes, ni simulateur, ni validateur de contenus narratifs.

## 2. Architecture

```
 content/ (données, sans DOM ni three)                runtime/ (logique, pas fixe 30 Hz)
 ┌───────────────────────────────┐                   ┌────────────────────────────────────────┐
 │ terminals.ts   schéma v41     │──── programme ───▶│ terminal-engine.ts  un moteur / terminal│
 │ terminal-lint.ts  validateur  │                   │   dialogues, commandes, file, indices   │
 │ terminal-templates.ts modèles │                   │ terminals.ts  registre de la salle      │
 │ terminal-edit.ts  opérations  │                   │ world.ts  approche, actions, instantané │
 │ terminals-lab.ts  scène démo  │                   │ reactions.ts  Automatiser (partagé)     │
 └───────────────────────────────┘                   │ terminal-sim.ts  simulateur + scénarios │
                                                     └───────────────┬────────────────────────┘
                     world.events : EventBus<WorldEvent>             │ intentions (messages)
        signal · message · terminal.<événement>  ◀───────────────────┤ confirmations (signaux,
                                                                     │ mémoires, messages)
 apps/ (DOM)                                       rendering/ (three)│
 ┌────────────────────────────────────────┐       ┌─────────────────┴──────────────┐
 │ terminal-ui.ts  écran partagé du joueur│       │ view.ts  décalage d'objectif    │
 │ terminal-editor/  page « Terminaux »   │       │ console-screen  visage, bouche  │
 │   index · graph · test-panel · css     │       └────────────────────────────────┘
 └────────────────────────────────────────┘
```

Couches respectées (`npm run audit:imports`) : `content` ne connaît ni le DOM ni three ; le moteur ne touche jamais un objet de la salle.

### Modules

| Fichier | Rôle |
| --- | --- |
| `src/core/bus.ts` | bus d'événements (abonnements uniques, filtres, propriétaires, report, profondeur, garde de boucle, journal) et `Registry` |
| `src/runtime/world-events.ts` | type `WorldEvent`, clé de la garde de boucle, **registre des événements** listés par le Lab |
| `src/content/terminals.ts` | schéma, limites (`TERMINAL_LIMITS`), conditions, effets, normalisation de la saisie, validation des références, `gameTerminals` |
| `src/runtime/terminal-engine.ts` | le moteur d'un terminal : session, modes, nœuds, commandes, réponses, indices, file des réactions, diagnostics |
| `src/runtime/terminals.ts` | les moteurs d'une salle, leur abonnement au bus (propriétaire `terminals`), instantané |
| `src/runtime/world.ts` | approche du robot, actions `terminal` (approche, connexion, saisie, choix, indice, sortie), hôte des moteurs |
| `src/runtime/terminal-sim.ts` | simulateur léger (moteur réel + exécuteur de réactions réel), scénarios, rejeu |
| `src/content/terminal-lint.ts` | validateur : erreurs, avertissements, suggestions, chacun avec son chemin |
| `src/content/terminal-templates.ts` | neuf modèles, duplication indépendante |
| `src/content/terminal-edit.ts` | opérations pures de la page du Lab (ajout, copie, renommage suivi, graphe, usages, tables) |
| `src/apps/terminal-ui.ts` | interface du joueur |
| `src/apps/terminal-editor/` | page « Terminaux » du Studio (chargée à la demande) |

## 3. Bus d'événements, états et intentions

- **Événement ≠ état.** Un événement dit qu'il s'est passé quelque chose à un instant (`terminal.command`, `message`) ; un état dure (signal d'un objet, mémoire, variable). Les conditions ne lisent que des états ; les déclencheurs ne réagissent qu'à des événements.
- **Bus du monde** (`world.events`) : vidé à la fin de chaque pas, dans l'ordre d'émission ; abonnés dans l'ordre d'abonnement. Au plus 1 024 événements par pas, le reste est **reporté** au pas suivant (`overflow: 'defer'`). Profondeur de cascade ≤ 32. **Garde de boucle** : un même message (même source, même nom) délivré plus de 30 fois en 90 pas est abandonné et journalisé (test « 16 — une boucle terminal ↔ Automatiser est coupée »).
- **Abonnements** : `once`, `filter`, `owner` ; `release(owner)` libère tout ce qu'un propriétaire tenait (changement de salle : test « 18 — sans abonnement résiduel »).
- **Journal** : anneau de 256 entrées, éteint par défaut (aucun coût en jeu), allumé par les diagnostics.
- **Registre** : `worldEventTypes` décrit chaque événement (nom, sens, type transition/demande/confirmation, portée, données).
- **Intentions.** Un terminal **n'actionne jamais** un objet. Il envoie un message (« demande »), éventuellement en attente de confirmation (`await`) avec délai. Une réaction d'Automatiser vérifie ses conditions, agit, puis confirme (message, signal ou mémoire). Le terminal n'affiche « Porte ouverte » qu'à réception de la confirmation, ou dit que la demande a expiré.

## 4. Format des données (salle v43)

Migration v42 → v43 (§ 13) : caméra de la session calculée (`approach.camera.view` : `shoulder` par défaut, `screen`, ou `manual`) et thème du texte (`theme`) ; un programme dont l'auteur avait réglé la caméra à la main (distance ou hauteur autres que 0,35 et 0,1) devient `manual` et garde son cadrage. Migration v41 → v42 : identité (note facultative de l'auteur sur chaque nœud de dialogue, `note`, 300 caractères au plus, retirée à l'export pour le jeu comme `at`). Migration v40 → v41 : identité (deux listes facultatives ; une salle enregistrée en « v34 » sur la branche de développement se charge aussi, les étapes v34 → v40 → v41 ne changeant que la version). Les identifiants sont stables ; toute référence (dialogue, nœud, commande, indice, variable, mémoire, objet, visage, animation) est vérifiée par le schéma de la salle.

- `terminals[]` : un programme par objet (`entity` : console AGI-R ou terminal). Champs : `id`, `label`, `mode` (`dialogue`, `command`, `hybrid`, `reading`, `auth`, `diagnostic`, `locked`, `off`, `event`), `prompt`, `start`, `greeting`, `unknown`, `help` (`auto`, `custom`, `mixed`, `partial`, `off`), `typing`, `power`, `idleFace`, `approach` (distance, hauteur, champ, part du texte), `commands`, `dialogues`, `hints`, `inbound`, `variables`, textes hors tension / verrouillé.
- **Nœuds de dialogue** (17) : `message`, `choice`, `input`, `condition`, `branch`, `action`, `emit`, `wait-signal`, `wait`, `hint`, `animation`, `sound`, `set-var`, `mode`, `call`, `return`, `end`. Position `at` dans le graphe et note `note` de l'auteur (données d'éditeur, retirées à l'export pour le jeu).
- **Commandes** : nom, alias, correspondance (`normalized`, `exact`, `keywords`, `pattern` — expression régulière vérifiée : longueur bornée, pas de constructions coûteuses), arguments, disponibilité, visibilité dans l'aide (visible / secrète), priorité, utilisations max., réponses.
- **Réponses** : conditions (`all` / `any` / `not`, trois niveaux, huit termes), priorité, variantes (`always`, `once`, `cycle`, `evolve`, `random` reproductible), effets, demande à confirmer, réponse de secours.
- **Effets** (24) : `send`, `set-memory`, `add-memory`, `toggle-memory`, `set-var`, `add-var`, `face`, `sound`, `play`, `stop`, `image`, `mode`, `enable-command`, `disable-command`, `unlock-hint`, `hint`, `goto`, `print`, `output`, `power`, `lock`, `unlock`, `reset`, `close`.
- **Indices** : six niveaux (Orientation → Solution), après N secondes ou N erreurs, verrouillés jusqu'à un effet, obsolètes quand une condition tient.
- **Réactions entrantes** : sur un message, un signal, une mémoire, un événement de terminal ; stratégies `visual`, `sound`, `silent`, `store`, `notify`, `append`, `interrupt`, `priority`, `ignore` ; priorité, expiration, délai minimal, une fois, réévaluation à la livraison ; file bornée à 16.
- **Variables** : drapeau, nombre, texte ; portée `session`, `terminal` (sauvegardée avec la salle) ou `game` (une table partagée par toutes les salles de la partie, `Journey`).
- **Automatiser** : déclencheur « Quand le terminal… » (13 événements : connexion, déconnexion, commande, choix, accepté, rejeté, affiché, indice, début / fin de dialogue, variable, mode, reçu) et action « Terminal » (16 ordres : dire, ajouter, dialogue, mode, activer / désactiver une commande, débloquer un indice, visage, image, allumer, éteindre, verrouiller, déverrouiller, réinitialiser, fermer, régler une variable). Dans le panneau des réactions, le déclencheur se choisit par le sujet « Terminaux » et l'action par « + action » → « Commander un terminal ». **Verrou** : pendant une réaction qui prend la main (`lock: 'move'` ou `'all'`), le robot ne s'approche pas d'un terminal et n'y saisit rien ; une session ouverte est interrompue (« Session interrompue par la séquence en cours. ») ; quitter ou annuler reste toujours permis.
- `terminalScenarios[]` : scénarios de test (données d'éditeur, retirées à l'export pour le jeu).

**Limites** (`TERMINAL_LIMITS`, identiques dans tous les profils) : 16 terminaux, 32 dialogues, 96 nœuds, 48 commandes, 12 réponses, 6 variantes, 12 effets, 24 indices, 24 réactions entrantes, 24 variables, 64 nœuds ou effets par pas (un dialogue qui ne s'arrête jamais est stoppé et le diagnostic le dit), 8 appels imbriqués, 60 lignes d'historique gardées.

**Sécurité.** La saisie est normalisée puis comparée à des listes : elle n'est jamais exécutée (ni JavaScript, ni HTML — l'interface écrit des nœuds texte —, ni commande système). Test « la saisie n'est jamais interprétée comme du code ni du HTML ».

**Ce qui n'est pas protégé.** Les réponses, mots de passe et commandes secrètes sont dans le JSON de la salle, livré au navigateur. Ils se lisent dans les fichiers exportés et dans les outils de développement du navigateur. Rien ici ne les cache ni ne prétend le faire.

## 5. Côté joueur

- **E** sur un objet programmé : le robot **s'approche** — devant l'écran d'une console ou d'un terminal, même arrivé par le côté (en contournant le coin par un détour en L si la ligne droite frôle le meuble ; chemin vérifié tous les 5 cm, refus clair « Trop loin du terminal. » si l'accès est bloqué) —, se tourne vers l'écran, puis la session s'ouvre. Pendant la session, sa tête regarde l'écran (actions `aim` rejouables). Toute touche de déplacement annule l'approche et rend la main ; le joueur n'est jamais enfermé.
- **Écran partagé** : à gauche (≈ 60 %, bornes 55–65 % vérifiées en navigateur), le texte en surimpression HTML, stylisé en écran cathodique (§ 13) ; à droite, le vrai terminal en 3D, par le **seul** rendu existant (décalage d'objectif de la caméra, champ 55°), cadré par un calcul (§ 13), sans cadre ni étiquette par-dessus (docs/50). Sur un écran étroit, le texte passe en bas et l'image monte.
- Historique borné, défilement lettre par lettre désactivable (retenu) et passable (clic, Espace, Entrée), interlocuteurs distingués, choix numérotés (1–9, flèches, Entrée), saisie avec rappel des commandes (↑ ↓, 20), indicateur d'attente, **Indice** (💡 à gauche du champ), **Envoyer**, **✕**, Échap, clic à côté du texte (docs/50). Les contrôles du robot sont suspendus pendant la session et rendus à la fermeture.
- La console dessine le visage demandé et anime la bouche pendant que le texte défile.
- Une réaction stockée pendant l'absence du joueur s'annonce : « Nouveau message sur « … ». »

## 6. Page « Terminaux » du Lab

Bouton **Terminaux** dans les ateliers du Studio (un seul atelier ouvert à la fois). Trois colonnes :

- **Arbre** : terminaux de la salle et leurs éléments, recherche.
- **Onglets** : Général, Dialogues (liste + graphe : déplacer à la souris ou Alt+flèches, « Relier » en deux clics, sorties nommées sur les flèches, sélection multiple Ctrl+clic, déplacement en groupe, copier / coller / dupliquer / supprimer plusieurs nœuds (boutons ou Ctrl+C, Ctrl+V, Suppr), notes de l'auteur, zoom à la molette, « Tout voir », recherche qui estompe, nœuds signalés par le validateur), Commandes, Conditions (toutes, avec leur chemin, modifiables sur place), Indices, Réactions, Signaux (qui envoie / qui écoute chaque message de la salle ; renommer un message le renomme partout), Animations (visages demandés, dessinés ou non par la console, aperçu dessiné, « ajouter les visages manquants »), Variables, Test.
- **Fiches** : tout se règle par formulaires (§ 12) — général, commandes et leurs réponses, nœuds des dialogues avec leurs sorties, indices, réactions entrantes et leurs déclencheurs, variables, scénarios. « Tout le détail (JSON) » reste disponible, appliqué en bloc et validé par le schéma de la salle ; un refus laisse la salle intacte et dit pourquoi.
- **Liste** : ajouter, dupliquer, monter / descendre, copier / coller, supprimer. Chaque modification est un pas d'annulation de l'éditeur (↶ ↷, Ctrl+Z / Ctrl+Y).
- **Inspecteur** : où l'élément est utilisé, ce que le validateur en dit (cliquer y mène), sélecteurs qui insèrent un identifiant existant dans le JSON.
- **Un terminal par niveau** (docs/48 § 8, U1–U2) : sans programme, la page montre un panneau de création (objet : une Console AGI-R ou un terminal de la salle ; modèle et ce qu'il fait ; « Programmer »). Avec un programme, l'en-tête dit « Terminal du niveau — « objet » » ; « ⋯ » regroupe « Placer ici » (autre objet, sans perdre l'identifiant ni les scénarios), « Exporter le programme » (fichier `agi-r-terminal`, bibliothèque partageable), « Remplacer par un fichier… » et « Supprimer le programme ». Renommer : scénarios et réactions qui le nomment suivent. Pour jouer dans la salle : le « Tester » du Studio (la page revient avec « Éditer »). Un second programme (salle ancienne) est une erreur du validateur.
- **Depuis l'objet** : dans « Construire », l'inspecteur de toute console AGI-R et de tout terminal porte une carte « Terminal du niveau » — « Programmer… », « Ouvrir le terminal du niveau » ou « Déplacer le programme ici ». Un terminal programmé n'affiche plus sa question ni ses réponses simples (sans effet ; elles restent dans le fichier) ; Ghost Protocol et les Réglages niveau sont inchangés. Le catalogue trouve la Console AGI-R en cherchant « terminal ».

### Onglet Test

- **Simulateur** : le moteur réel et l'exécuteur de réactions réel, sans la salle 3D. Connecter, saisir, choisir, indice, injecter un message ou un signal, régler une mémoire, avancer d'un pas, d'une seconde ou jusqu'au prochain événement, lecture continue, sauver / restaurer / rejouer, Automatiser activé ou non. Le simulateur se reconstruit sur la salle éditée : modifier un dialogue puis « Rejouer » ne recharge rien.
- **Diagnostic** : chronologie fusionnée (moteur + simulateur), filtrable par sorte et par **numéro de corrélation** (cliquer un `#n` filtre la chaîne demande → réaction → confirmation).
- **Scénarios** : « + Scénario », dupliquer, lancer un ou tous, PASS / FAIL (l'étape en échec est marquée), supprimer, « Enregistrer la session comme scénario » (actions + dernière ligne attendue + messages attendus). « Modifier le scénario » : nom, identifiant, visites, signaux au départ, objets portés, capacités, étapes (16 sortes : saisir, choisir, indice, injecter, attendre…, et vérifications « attendu » avec « NON »), ajoutées, réordonnées ou retirées par formulaire.
- **Validation** : liste navigable.

### Validateur

Erreurs du schéma d'abord (références cassées, expressions refusées). Avertissements : dialogue jamais ouvert, nœud inaccessible, cycle sans nœud qui attend, choix tous conditionnels, saisie qui n'accepte rien, noms ou alias en double, commande nommée comme l'aide, commande sans réponse, réponse de même priorité jamais choisie, commande désactivée jamais réactivée, aide écrite sans texte, attente d'un message que personne n'envoie et sans délai, visage que la console ne dessine pas, indice verrouillé jamais débloqué, départ verrouillé ou éteint jamais rouvert, commandes dans un mode qui ne les lit pas, boucles de messages entre réactions et terminaux. Suggestions : variante « au hasard » unique, commande secrète sans description, pas de réponse aux commandes inconnues, message que personne n'écoute, pas d'indice « Solution », variable inutilisée, départ vide.

### Modèles

Narratif, informatique, maintenance, sécurité, archives, diagnostic, défectueux (aide incomplète), contrôle d'équipement, énigme textuelle. Chacun est une copie indépendante, validée.

## 7. Persistance

| Portée | Où | Sauvegarde |
| --- | --- | --- |
| `session` | le moteur, le temps d'une connexion | non |
| `terminal` | l'instantané du monde | avec la salle |
| `game` | une table partagée par les salles de la partie (`Journey`) | avec la partie |
| historique, conversation en cours, file, indices vus | instantané du monde | oui ; une conversation quittée en plein choix reprend |

## 8. Guide : créer une énigme de terminal sans code

1. **Construire** : posez une console AGI-R ou un terminal, une porte et son voyant.
2. **Terminal du niveau** : sélectionnez la console ou le terminal, « Programmer… » dans son inspecteur (ou l'atelier « Terminaux »), choisissez ce que doit faire le terminal (Mot de passe, Conversation, Terminal de commandes, Lecture d'archives, Terminal en panne, ou un autre modèle), puis « Programmer ». « Mot de passe » demande d'emblée la question, les réponses et l'indice ; un terminal à question les reprend (« Convertir en mot de passe » dans son inspecteur ; jamais un terminal à codes Ghost Protocol). La page s'ouvre à droite, la salle reste visible, l'aperçu joue le terminal comme en jeu (docs/48, ADR 0091).
3. **Général** : nom, mode (« Hybride » pour des commandes et des choix), invite, dialogue de départ, aide.
4. **Dialogues** : écrivez la question (nœud « saisie »), la réponse attendue (liste « accepter »), le texte d'échec, puis l'action qui envoie un message, par exemple `porte-demande` (« + effet » → « Envoyer un message »). Reliez les nœuds dans le graphe, ou par « Relier » dans la fiche, sortie par sortie. Aucun JSON n'est nécessaire.
5. **Relier à la salle** : dans une réponse, « Et faire dans la salle… » → « Porte : ouvrir » écrit en une étape le message, la réaction d'Automatiser (groupe « Terminal du niveau ») et l'attente de la confirmation ; la suite de ce point détaille ce qu'elle écrit, à faire à la main pour un cas plus riche. **Automatiser** : une réaction « Quand `porte-demande` est envoyé — Seulement si l'alimentation est là — Faire : ouvrir la porte, puis envoyer `porte-ouverte` ». Dans le terminal, la réponse attend `porte-ouverte` (`await`) avant de dire « Porte ouverte ».
6. **Indices** : du plus vague au plus précis ; « après 2 erreurs », « obsolète quand la porte est ouverte ».
7. **Test** : Connecter, jouez la solution, « Enregistrer la session comme scénario », « Lancer tous les scénarios » → PASS. Ouvrez la chronologie, cliquez le numéro de corrélation de la demande pour suivre la chaîne.
8. **Validation** : traitez erreurs et avertissements (cliquer mène à l'élément).
9. **Tester** (en haut), puis **Exporter pour le jeu** (sans scénarios ni positions du graphe ; plus généralement, seulement ce que le niveau utilise : ADR 0097).

La scène « Terminaux programmables » du Lab (`?page=sandbox&scene=terminals`) montre un exemple complet : console de maintenance hybride (mot de passe sur une affiche, demande d'ouverture confirmée par Automatiser, disquette qui débloque des commandes, indices, réaction à la plaque, messages d'Automatiser reçus même hors connexion). Un seul terminal par niveau : le terminal d'archives des premières versions de la scène est retiré.

## 9. Démonstrations et tests

| Démonstration | Test |
| --- | --- |
| 1 dialogue à choix, expressions | `terminals.test.ts` « 1 — dialogue simple… » |
| 2–4 commandes, HELP qui évolue, commande secrète | « 2, 3, 4 — … » |
| 5 réponse selon l'état d'une porte, réponses rejetées tracées | « 5 — … » |
| 6 demande, contrôle par Automatiser, confirmation réelle (simulateur et monde) ; expiration | « 6 », « 6 bis », « dans le monde : 6 » |
| 7 réaction autonome à un capteur, notification | « 7 — … » |
| 8 indices progressifs et obsolètes | « 8 — … » |
| 9, 11 disquette qui débloque, interruption puis reprise ; reprise à la visite suivante | « 9, 11 », « 11 bis » |
| 10 expressions | dans « 1 » |
| 12, 13 deux terminaux qui communiquent ; sauvegarde / restauration | « 12, 13 » |
| 14, 15 simulateur, scénarios, régression détectée, rejeu après modification | « simulateur et scénarios (14, 15) » |
| 16 boucle coupée par le bus | « 16 — … » |
| 18 changement de salle sans abonnement résiduel | « 18 — … » |
| 19 approche impossible : interaction annulée | « 19 — … » |
| variables de partie entre salles ; rejeu déterministe ; perte d'alimentation | tests dédiés |
| validateur (dont « un seul terminal par niveau ») | `terminal-lint.test.ts` (17 cas) |
| moteur, cas limites (appels, utilisations, variantes, file, attente, saisie inerte) | `terminal-engine.test.ts` (7) |
| opérations de la page du Lab | `terminal-edit.test.ts` (6), `terminal-parts.test.ts` (11) |
| recette « Et faire dans la salle » (réaction, attente, refus d'une seconde, jouée) | `terminal-recipes.test.ts` (2) |
| rôles, modèle « Mot de passe », conversion d'un terminal à question, Ghost Protocol laissé | `terminal-roles.test.ts` (5) |
| page du Lab par formulaires, sans JSON | `tests/e2e/terminal-forms.spec.ts` |
| joueur : approche, écran partagé, commandes, confirmation, Échap ; approche annulée puis reprise ; vue par-dessus l'épaule avec le robot, thème, regard du robot vers l'écran, vue « Écran » quand une image s'affiche, en-tête messagerie (✕ seul), envoyer, fermeture par clic à côté | `tests/e2e/terminals.spec.ts` (2) |
| cadrage : écran entier dans la partie libre, jamais caché par le robot, robot visible, écran étroit, salle qui bloque ; regard ; approche devant l'écran ; migration v43 | `terminal-framing.test.ts` (7), `terminals.test.ts` |
| énigme construite, modifiée, simulée, protégée par un scénario (PASS, FAIL, PASS), validée, exportée pour le jeu, jouée dans la salle ; depuis l'objet : programmer, ouvrir, déplacer, champs sans effet masqués | `tests/e2e/terminal-editor.spec.ts` (2) |

## 10. Performances (mesurées)

`npm run bench:terminals` → `docs/engine/data/terminals-bench.json`. Node 22, machine de développement, minimum de 5 passes après chauffe, 1 800 pas de 33,3 ms. **Non qualifiant pour le matériel (docs/03).**

| Mesure | Résultat |
| --- | --- |
| Salle « Terminaux programmables » sans ses programmes | 1,8–1,9 µs / pas |
| Même salle, programmes chargés, personne connecté | 1,6–1,9 µs / pas (écart dans le bruit) |
| Une session qui tape une commande par seconde | 3,1–3,4 µs / pas (+1,3 à 1,6 µs, < 0,005 % d'un pas) |
| Une saisie, de la touche Entrée au dernier effet (moteur seul) | 13–16 µs |
| Validateur sur la salle entière | 0,30–0,34 ms |
| Schéma de la salle (validation complète) | 0,77–0,87 ms |

**Avant / après sur les bancs existants** (même machine, mêmes commandes, base `86fea59` contre la branche, passes alternées) :

- `bench:reactions` (64 réactions au plafond, `AGI_R_BENCH_RUNS=15`) : base 51,1 / 52,0 / 52,8 µs par pas, branche 49,2 / 56,3 / 60,0 µs. Une première version du bus allouait un objet par événement : elle a été allégée (files parallèles, journal court-circuité quand il est éteint). L'écart restant est dans le bruit de la machine (la base seule varie de 43 à 83 µs d'une exécution à l'autre) ; au pire ≈ 4 µs, 0,012 % d'un pas.
- `bench:sim` (toutes les salles du Lab, 96 sur la base, 97 avec la nouvelle scène) : totaux au repos 320,9 → 301,7 µs / pas, en conduite 669,2 → 622,2 µs : pas de régression.

**Cadrage (§ 13)** : `frameTerminal`, Node 22, machine de développement : vue « épaule » 3,1–3,5 ms (≈ 1 600 candidats, les tests coûteux seulement pour un candidat meilleur), vue « écran » 0,02 ms. Calculé à l'ouverture, au changement de vue, à l'apparition d'une image et au redimensionnement de la fenêtre seulement — jamais par image. Taille : module joueur `terminal-ui` 7,93 → 14,41 kB (3,19 → 5,76 kB compressé) ; feuille de style principale 47,87 → 52,52 kB (10,71 → 11,75 kB compressé). **Non qualifiant pour le matériel.**

**Rendu** : aucun rendu supplémentaire. L'écran partagé utilise la caméra existante avec un décalage d'objectif ; la cadence reste 20 FPS (plafond 30). Le texte est du DOM, mis à jour au défilement des lettres (70 lettres / s) ; l'historique est borné. La page du Lab est un module chargé à la demande (`terminal-editor-*.js`), absent du jeu.

## 11. Limites connues

- **Références vers une bibliothèque avec surcharges locales : non implémenté.** Les modèles et les fichiers importés sont copiés (copie indépendante) ; modifier la bibliothèque ne met pas à jour les copies.
- Graphe de dialogue : pas de cadres ni de groupes visuels (les notes de nœud seulement) ; le copier-coller de nœuds reste dans la page (pas de presse-papiers du système) ; une sortie se relie une à la fois.
- Formulaires : les champs d'un terme ou d'un effet proposent les identifiants existants de la salle ; un identifiant tapé qui n'existe pas est refusé par le schéma (message affiché, salle intacte), pas créé à la volée.
- Le simulateur joue un terminal à la fois (les messages des autres terminaux s'injectent à la main) ; un niveau n'en prévoit qu'un (§ 13), ce n'est donc pas une gêne pour la campagne. « Intégré à la scène réelle » = « Tester dans la salle », qui ferme la page.
- Les réponses ne sont pas protégées contre la lecture (§ 4).
- Non qualifié sur matériel ancien ; l'interface n'a pas été essayée par un auteur.
- Sons (`sound`) : repères existants seulement (`animationCues`), pas de synthèse vocale.

## 12. Formulaires sans JSON (salle v42, ADR 0089)

Toute la page se règle par formulaires ; le JSON n'est plus qu'un recours. Les formulaires ne sont pas écrits à la main un par un : un **catalogue de données** (`src/content/terminal-parts.ts`) décrit chaque sorte de pièce — 24 effets, 19 termes de condition, 6 déclencheurs de réaction entrante, 16 étapes de scénario, les champs des nœuds simples — avec ses champs (texte, nombre, liste fermée, référence à un objet, un message, une mémoire, une variable, un visage…). Un seul rendu générique (`src/apps/terminal-editor/forms.ts`) en tire les champs ; chaque modification est un pas d'annulation, validé par le schéma de la salle.

- **Effets** : liste ordonnée (ajouter par sorte, monter, descendre, retirer) ; changer la sorte garde ce qui peut l'être. Un message tapé « Scan demande » devient l'identifiant `scan-demande`.
- **Conditions** : arbre « toutes / au moins une », NON par terme ou par groupe, trois niveaux (`conditionDepth`), termes ajoutés par sorte ; résumé lisible dans le titre replié.
- **Réponses d'une commande** : texte, variantes, interlocuteur, expression, priorité, délai, condition, effets, dialogue où aller, attente d'une confirmation (`await` : message attendu, texte, délai, texte si le délai passe) ; repliées sauf celle qu'on vient d'ajouter.
- **Réactions entrantes** : déclencheur (message, objet ou mémoire qui s'allume, s'éteint ou change, connexion, inactivité), stratégie, priorité, expiration, délai, une fois.
- **Nœuds** (`node-fiche.ts`) : 17 types ; choix (texte, identifiant, une fois, condition, effets, ordre), saisie (correspondance et effets), condition, branchement (branches ajoutées / retirées), action ; **Sorties** : chaque sortie (suite, alors, sinon, échec, délai, choix *i*, branche *i*) avec sa cible et « Relier » ; identifiant renommé avec les flèches qui le suivent ; note de l'auteur.
- **Graphe** (`terminal-nodes.ts`) : sortie choisie à la liaison quand un nœud en a plusieurs ; copier / coller (identifiants rendus uniques, flèches internes conservées, flèches vers l'extérieur gardées si la cible existe) ; suppression de plusieurs nœuds (les flèches qui y menaient sont retirées).
- **Scénarios** : formulaire complet (§ 6, Onglet Test).

Test navigateur : `tests/e2e/terminal-forms.spec.ts` (commande, réponse, effet, condition NON, scénario PASS puis FAIL, choix relié depuis la fiche, deux nœuds copiés et collés puis annulés, message renommé partout, visages dessinés). Tests unitaires : `tests/terminal-parts.test.ts` (11), `tests/terminal-edit.test.ts`.

## 13. Rendu de la session : cadrage, regard du robot, écran stylisé (salle v43, ADR 0090)

**Hypothèse de conception** : un niveau n'a qu'**un** terminal programmé. Le moteur en accepte plusieurs (la scène de démonstration en a deux pour montrer qu'ils se parlent), mais le rendu, le thème et le cadrage sont pensés pour une seule console par niveau.

- **Géométrie de l'écran** (`src/content/terminal-screen.ts`, sans Three.js) : centre, normale, axes et taille de l'écran réellement dessiné — console AGI-R (cadre cathodique), terminal (écran incliné vers l'arrière), autre objet (panneau du haut de sa face avant) ; quarts de tour et angle libre suivis. Les constructeurs du kit lisent la même géométrie (`console-layout.ts` la réexporte).
- **Cadrage calculé** (`src/runtime/terminal-framing.ts`, pur) : des candidats autour de l'écran (angle de côté, hauteur, distance) ; gardés seulement si l'écran **entier** est dans la partie libre de l'image (à droite du texte, ou au-dessus sur écran étroit) et si rien ne le cache — ni le robot (deux cylindres : chenilles, puis coque et tête), ni la salle (`world.obstruction`).
  - **`shoulder`** (défaut) : derrière le robot, de trois quarts ; le robot est dans l'image, à côté du texte, assez loin pour se lire comme un robot (≥ 0,45 m de sa tête) ; l'écran prend jusqu'à la moitié de la partie libre. Si le robot ne peut pas y être (place trop loin, coin étroit), l'écran est cadré seul.
  - **`screen`** : face à l'écran, le plus grand possible (jusqu'à 80 % de la partie libre). Quand une **image** apparaît sur l'écran (effet `image`), la vue y passe d'elle-même, et revient quand l'image est retirée : un indice en image reste lisible (règle « ne jamais retirer un indice nécessaire »).
  - **`manual`** : la distance et la hauteur de l'auteur, comme avant v43.
  - La caméra vise un point hors de la boîte de l'objet, sur la même ligne de visée (l'écran est en retrait du cadre) ; la caméra orbitale existante s'y place, avec son évitement des murs et son lissage.
- ~~Bouton « Vue » et touche V~~ : retirés en v46 (docs/50). La vue suit le programme, et se tourne seule vers l'écran quand une image s'affiche.
- **Regard du robot** : pendant la session, la tête vise le centre de l'écran (lacet et tangage dans les limites du cou) par les actions `aim` existantes, rejouables ; elle reprend la caméra à la fermeture. Corrige au passage un lacet absolu de la caméra pris pour un lacet de tête.
- **Zone de texte** : cadre d'écran cathodique (verre arrondi, vignette et lignes de balayage **statiques**, légère lueur du texte), barre d'état (voyant, nom, mode, ✕ — depuis docs/50 ; l'indice et l'envoi sont dans la barre du bas, le défilement dans « Réglages »), étiquettes `[SYS]` / `[ERR]`, invite du programme devant ce que tape le joueur, curseur clignotant au bout de la ligne qui s'écrit, choix numérotés en touches (surbrillance inversée), aide en touches (`kbd`), allumage bref à l'ouverture. **Thèmes** (`theme`) : phosphore vert (défaut d'un programme sans thème), ambre, bleu glacier, papier clair, et depuis v46 **messagerie** à en-tête vert ou marron (docs/50, thème des terminaux créés). `prefers-reduced-motion` coupe l'allumage, le curseur et le clignotement d'attente.
- **Côté 3D** : la vue seule. Les coins de caméra et l'étiquette « R-01 · VUE ARRIÈRE / ÉCRAN / VUE FIXE » ont été retirés (docs/50).
- **Lab** : fiche Général → « Apparence de l’écran » ; « Approche du robot et cadrage » → « Caméra » (épaule, écran, à la main ; distance et hauteur seulement à la main).
- **Démonstration** : console de maintenance, `plan` (carte à l'écran : la vue passe face à l'écran) et `effacer`. (Le terminal des archives, abordé par le côté, a été retiré avec la règle « un terminal par niveau » ; l'approche par le côté reste couverte par `terminals.test.ts`.)

Limites : le robot vu de dos reste le modèle bas-poly (pas d'animation de frappe) ; la place du robot n'est pas choisie pour la caméra (c'est la caméra qui s'adapte) ; le Lab sous 720 px de large n'affiche pas la scène (déjà le cas avant ce lot), la disposition étroite est donc vérifiée par le calcul (test unitaire) et non en navigateur ; non qualifié sur matériel ancien.

## 14. Fils de discussion et blocs logiques (salle v45, ADR 0093)

Ce que le terminal raconte de lui-même, construit en cartes QUAND / SI / ALORS : à la connexion ou dès qu'une condition devient vraie. Les conditions gagnent quatre pièces : robot dans une zone, étape d'objectif, bloc logique, fil déjà raconté. Les portes logiques du câblage sont proposées comme signaux. Un bloc logique est une condition nommée, réutilisable partout. Détail, règles du moteur et mesures : [docs/49](49-fils-de-discussion.md).
