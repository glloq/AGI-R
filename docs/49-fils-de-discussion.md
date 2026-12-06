# 49 — Fils de discussion du terminal du niveau

> **2026-12-06 — implémenté et testé** (unitaires, navigateur en rendu logiciel). Non qualifié sur matériel. ADR 0092. Salle v44.
>
> Demande de l'auteur : « une interface qui permet de construire facilement des fils de discussion en fonction de certaines variables déclencheurs (première interaction, énigme / action X résolue / activée, dans une zone spécifique, etc.) ; réutiliser les éléments de logique déjà existants et ceux des autres onglets ; pas beaucoup de commandes, mais des éléments de logique de type automate ou Scratch / Arduino, pour une modularité qui construit une bonne base des besoins ».

## 1. Principe

Un **fil de discussion** est ce que le terminal raconte de lui-même, sans que le joueur tape une commande. Il se lit comme un bloc de Scratch :

| Carte | Contenu | Exemple |
|---|---|---|
| **QUAND** | `à la connexion` ou `dès que c'est vrai` | dès que c'est vrai |
| **SI** | une condition faite de pièces (ET, OU, NON, trois niveaux) | le robot est dans « Plaque centrale » |
| **ALORS** | une réponse : mots (variantes), visage, effets, conversation ouverte | répond « Je te vois au centre de la salle. » |
| **RÉGLAGES** | nom, groupe, une seule fois, priorité | une seule fois |

Un **bloc logique** est une condition nommée, écrite une fois et lue partout : par un fil, une commande, un indice, une réaction entrante ou un nœud de conversation. C'est le « bloc personnalisé » de Scratch. Un bloc peut lire d'autres blocs, mais un cycle est refusé par le validateur (« Le bloc « A » se lit lui-même : a → b → a. »).

Aucune nouvelle commande n'est ajoutée. Les fils et les blocs reprennent le même arbre de conditions, le même formulaire de réponse et les mêmes effets que le reste de la page.

## 2. Réutiliser les autres onglets

Les pièces de condition lisent ce que la salle a déjà ; rien n'est recopié.

| Pièce | Vient de | Lu en jeu par |
|---|---|---|
| Le robot est dans une zone | Construire : zone, plaque, plaque à poids, capteur d'orientation, caméra | signal de présence de l'objet |
| Étape d'objectif atteinte | Réglages niveau › Objectifs | le contrôle des objectifs du niveau (`SandboxCheck`) |
| Objet ou mémoire allumé / éteint | Construire, Automatiser › Mémoires et **les portes logiques du câblage** (ET, OU, bascule… : « (câblage) ») | signaux du monde |
| Drapeau, compteur, étape d'une énigme | Automatiser › Mémoires | mémoires |
| Message reçu | Automatiser, commandes (messages de la salle) | boîte du terminal |
| Le robot porte, disquette, capacité | Construire, Réglages niveau | joueur |
| Fil déjà raconté, bloc logique | ce terminal | moteur |

Dans l'autre sens, Automatiser peut réagir à un fil raconté : déclencheur « terminal … raconte un fil de discussion « id » » (`event: 'topic'`).

## 3. Règles du moteur (`src/runtime/terminal-engine.ts`)

- **À la connexion** : après l'accueil, les messages gardés et les réactions « le joueur se connecte », le terminal raconte **un seul fil**. C'est d'abord un fil « dès que » en attente ; sinon le premier fil « à la connexion » dont la condition est vraie, par priorité puis par ordre de la liste. Une conversation suspendue passe avant, et aucun fil n'est alors raconté.
- **Dès que** : sur un front montant de la condition (fausse → vraie). Le fil est mis en attente, puis raconté tout de suite si le joueur est connecté et qu'aucune conversation n'est en cours ; sinon après la conversation, ou à la prochaine connexion. Un fil qui n'est pas « une seule fois » est réarmé quand sa condition redevient fausse.
- **Écoute** : les signaux et les messages qu'un fil « dès que » lit, blocs compris (`expandedTerms`), sont ajoutés à ce que le terminal écoute sur le bus. Le reste (variables, objets portés, objectifs, temps) est relu toutes les **0,25 s** par `step()`, jamais à chaque image. Pendant un contrôle, chaque bloc n'est évalué qu'une fois.
- **Une seule fois** (par défaut) : le fil raconté est gardé dans l'état (`told`). L'état sauvegardé garde aussi les fils en attente (`pending`) et armés (`armed`). Un état d'avant la v44 se restaure sans eux.
- Un fil émet l'événement `terminal.topic <id>` et répond comme toute réponse : effets, `goto`, demande à confirmer.

## 4. Interface (page « Terminaux »)

Deux sections suivent « Accueil & aide » : **Fils de discussion** et **Blocs logiques**. Chaque élément se lit en une phrase, par exemple « Dès que « Porte ouverte avec autorisation » est vrai : répond « … » (une seule fois) ».

**Fiche d'un fil** (`fiches.ts › topicFiche`), en quatre cartes colorées :

- **QUAND** : `à la connexion` ou `dès que c'est vrai`, avec une phrase qui explique le choix. Le menu **« Partir de »** remplace le moment et la condition en un clic. Il propose :
  - première rencontre ;
  - à chaque retour ;
  - le robot entre dans une zone ;
  - une énigme est résolue (objet, mémoire ou porte logique à oui) ;
  - une étape d'objectif est atteinte ;
  - un message de la salle est arrivé ;
  - après un autre fil ;
  - un bloc logique devient vrai ;
  - après une minute dans la salle.

  Ce qui manque est dit en mots, par exemple « aucune zone, plaque ni caméra dans la salle ».
- **SI** : la condition lue en phrase, puis l'arbre de pièces habituel. Le bouton **« Garder comme bloc logique »** crée un bloc avec cette condition et fait lire ce bloc par le fil, en une étape d'annulation.
- **ALORS** : ce qui est dit (une variante par ligne), l'expression, les effets et la conversation ouverte. **« Créer une conversation »** fait passer les mots du fil dans un nouveau dialogue que le fil ouvre. Tous les autres réglages de la réponse (variantes, condition, demande à confirmer, recette « Et faire dans la salle… ») sont repliés dessous.
- **RÉGLAGES** : nom, groupe, une seule fois, priorité.

**Fiche d'un bloc** (`blockFiche`) : nom, note, la condition en phrase et en pièces, et **« Lu par »** en mots (« le fil « Au centre » »).

**Aperçu** : en plus des mémoires oui / non, il propose de mettre le robot dans les zones que lit le programme. Un fil « dès que » s'essaie donc sans jouer.

**Vérifier** (`terminal-lint.ts`) signale trois cas :

- un fil « dès que » sans condition, qui serait raconté à la première occasion ;
- un bloc lu par personne ;
- un fil « à la connexion » toujours caché par un fil plus prioritaire, sans condition et répété.

## 5. Données (salle v44)

```json
"blocks": [{ "id": "door-done", "label": "Porte ouverte avec autorisation",
  "if": { "all": [{ "memory": "access", "is": true }, { "memory": "door-open", "is": true }] } }],
"topics": [{ "id": "door-opened", "label": "La porte est ouverte", "when": "live",
  "if": { "block": "door-done", "is": true },
  "response": { "id": "opened", "text": ["Porte de maintenance ouverte. Il reste le diagnostic."], "face": "complete" } }]
```

Nouvelles pièces de condition :

- `{ zone, is }` ;
- `{ objective, done }` ;
- `{ block, is }` ;
- `{ topic, told }`.

Valeurs par défaut :

- `when: 'connection'` ;
- `priority: 0` ;
- `once: true` ;
- `topics` et `blocks` vides.

Plafonds : 32 fils, 24 blocs. La migration v43 → v44 ne change que la version.

Le validateur refuse :

- une zone absente, ou un objet qui ne détecte pas le robot ;
- une étape d'objectif absente ;
- un bloc absent ;
- un fil absent ;
- un cycle de blocs.

## 6. Guide rapide

1. Section **Fils de discussion**, puis **+ fil**.
2. **Partir de** : choisir le moment (par exemple « Le robot entre dans une zone »), puis choisir la zone dans la carte SI.
3. **ALORS** : écrire ce que dit le terminal ; au besoin, **Créer une conversation** pour un échange à choix.
4. Si la même condition sert ailleurs : **Garder comme bloc logique**, puis la reprendre par la pièce « Bloc logique » dans une commande, un indice ou un autre fil.
5. Essayer dans l'aperçu : cocher la mémoire ou la zone ; le fil s'affiche.

## 7. Démonstration et tests

- Démo (`scene=terminals`) :
  - le bloc « Porte ouverte avec autorisation » ;
  - le fil « La porte est ouverte » (dès que ce bloc est vrai) ;
  - le fil « Rappel du diagnostic » (à la connexion, si le fil précédent a été raconté et que `diag` n'a pas encore servi).
- Unitaires (`tests/terminal-topics.test.ts`, 17) :
  - priorité et « une seule fois » ;
  - zone en direct ;
  - fil hors connexion puis gardé ;
  - attente de la fin d'une conversation ;
  - objectif et conversation ouverte ;
  - blocs de blocs, cycle refusé ;
  - références ;
  - sauvegarde et état d'avant v44 ;
  - réaction d'Automatiser ;
  - catalogue et portes logiques du câblage ;
  - phrases ;
  - vérifications ;
  - déclencheurs rapides ;
  - « Garder comme bloc » ;
  - « Créer une conversation » ;
  - éléments vierges valides ;
  - fils de la démo.

  `tests/terminal-parts.test.ts` couvre aussi les nouvelles pièces.
- Navigateur (`tests/e2e/terminal-topics.spec.ts`) :
  - un fil partant de « Le robot entre dans une zone », lu en phrase ;
  - sa condition gardée comme bloc, « Lu par » ;
  - l'aperçu qui raconte le fil quand le robot est mis sur la plaque, puis le fil de la démo quand la porte s'ouvre ;
  - l'annulation du bloc en une étape.

## 8. Mesures

Contrôle des fils « dès que » (`checkTopics`), mesuré sous Node, Xeon 2,1 GHz, 20 000 contrôles, 3 essais :

| Programme | Avant le cache des blocs | Après |
|---|---|---|
| Plafonds : 32 fils, chacun lisant une chaîne de 24 blocs | 245–350 µs | **15–22 µs** |
| Démo : 1 fil « dès que », 1 bloc | — | **0,7 µs** |

À quatre contrôles par seconde, le pire cas reste sous 0,01 % d'un cœur, sans travail par image ni rendu supplémentaire.

Taille (build de production) : `terminal-editor` 116,85 → 129,99 kB (43,08 kB gzip), chargé seulement à l'ouverture de la page ; module joueur `terminal-ui` inchangé (14,41 kB).

## 9. Limites

- L'aperçu ne calcule pas le câblage (portes logiques) ni les objectifs à partir des objets. Il ne simule que les mémoires et les zones qu'on y règle ; une porte logique se vérifie avec « Tester ».
- « Partir de » remplace toute la condition. Pour ajouter un déclencheur à une condition existante, on passe par « + et… ».
- La pièce « Bloc logique » d'un bloc propose aussi ce bloc lui-même ; le choisir est refusé par le validateur, avec le message du cycle.
- Pas de glisser-déposer de pièces : on choisit dans des menus, comme partout dans la page.
- Rien n'est qualifié sur matériel.
