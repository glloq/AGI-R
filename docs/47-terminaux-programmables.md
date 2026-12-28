# Terminaux programmables : le moteur

Un terminal ou une console peut porter un **programme** : dialogues, commandes, indices, variables. Tout est donnée, rien n'est interprété comme du code. **L'atelier ZIA n'a plus d'éditeur pour ces programmes** : le moteur lit ceux qui sont enregistrés. Pour une conversation nouvelle, utiliser les dialogues en nœuds ([docs/108](108-onglet-zia-en-noeuds-par-ia.md)). Décision : [ADR 0088](adr/0088-terminaux-programmables.md). Parties de décembre retirées (audit, lots, tests) : voir [HISTORIQUE](HISTORIQUE.md). Les numéros de section n'ont pas changé.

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

## 7. Persistance

| Portée | Où | Sauvegarde |
| --- | --- | --- |
| `session` | le moteur, le temps d'une connexion | non |
| `terminal` | l'instantané du monde | avec la salle |
| `game` | une table partagée par les salles de la partie (`Journey`) | avec la partie |
| historique, conversation en cours, file, indices vus | instantané du monde | oui ; une conversation quittée en plein choix reprend |

## 11. Limites connues

- **Références vers une bibliothèque avec surcharges locales : non implémenté.** Les modèles et les fichiers importés sont copiés (copie indépendante) ; modifier la bibliothèque ne met pas à jour les copies.
- Graphe de dialogue : pas de cadres ni de groupes visuels (les notes de nœud seulement) ; le copier-coller de nœuds reste dans la page (pas de presse-papiers du système) ; une sortie se relie une à la fois.
- Formulaires : les champs d'un terme ou d'un effet proposent les identifiants existants de la salle ; un identifiant tapé qui n'existe pas est refusé par le schéma (message affiché, salle intacte), pas créé à la volée.
- Le simulateur joue un terminal à la fois (les messages des autres terminaux s'injectent à la main) ; un niveau n'en prévoit qu'un (§ 13), ce n'est donc pas une gêne pour la campagne. « Intégré à la scène réelle » = « Tester dans la salle », qui ferme la page.
- Les réponses ne sont pas protégées contre la lecture (§ 4).
- Non qualifié sur matériel ancien ; l'interface n'a pas été essayée par un auteur.
- Sons (`sound`) : repères existants seulement (`animationCues`), pas de synthèse vocale.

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

Ce que le terminal raconte de lui-même, construit en cartes QUAND / SI / ALORS : à la connexion ou dès qu'une condition devient vraie. Les conditions gagnent quatre pièces : robot dans une zone, étape d'objectif, bloc logique, fil déjà raconté. Les portes logiques du câblage sont proposées comme signaux. Un bloc logique est une condition nommée, réutilisable partout. Détail, règles du moteur et mesures : [docs/49](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/49-fils-de-discussion.md).
