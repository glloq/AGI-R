# AGI-R

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu d'énigmes en 3D dans le navigateur, livré avec son éditeur de niveaux, le **Lab**. On y conduit R‑01, un petit robot à chenilles, guidé par des IA qui parlent mais ne peuvent rien toucher.

## Essayer

**[▶ Jouer au niveau 1 · Recrutement](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=niveau-1)**

**[▶ Jouer au niveau 2 · Qualification](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=niveau-2)**

**[Niveau 3 · Relève de nuit V13](docs/niveau-3/README.md)** — carte jouable du Lab avec procédure photo H03.

**[🛠 Ouvrir le Lab](https://glloq.github.io/AGI-R/Lab)** : une pièce vide, prête à construire.

### Niveaux de test

| Niveau | Contenu | Liens |
|---|---|---|
| Complexe | Les dernières nouveautés du moteur | [Jouer](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=complexe) · [Lab](https://glloq.github.io/AGI-R/Lab/complexe) |
| Usine | Une ligne de production complète | [Jouer](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=usine) · [Lab](https://glloq.github.io/AGI-R/Lab/usine) |
| Atelier des cubes | Deux lignes courtes à copier | [Jouer](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=cubes) · [Lab](https://glloq.github.io/AGI-R/Lab/cubes) |
| Noir | Un sous-sol sans aucune lampe | [Jouer](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=noir) · [Lab](https://glloq.github.io/AGI-R/Lab/noir) |
| Acoustic Lab | Le banc du moteur sonore | [Jouer](https://glloq.github.io/AGI-R/studio/?page=jouer&scene=acoustic-lab) · [Lab](https://glloq.github.io/AGI-R/Lab/acoustic-lab) |
| Campagne R‑01 | Sept salles enchaînées, avec sauvegarde | [Jouer](https://glloq.github.io/AGI-R/studio/#/play) |

Les niveaux 1 et 2 s'ouvrent aussi dans le Lab : [niveau 1](https://glloq.github.io/AGI-R/Lab/niveau-1), [niveau 2](https://glloq.github.io/AGI-R/Lab/niveau-2). La [racine du site](https://glloq.github.io/AGI-R/) joue le niveau 1.

## Commandes

| Action | Touches (AZERTY, lues par position) |
|---|---|
| Conduire, sauter, boost | **Z Q S D** ou flèches, **Espace**, **Maj** |
| Forme compacte, tank, humanoïde | **1**, **2**, **3** |
| Interagir | **E** |
| Sortir les bras, saisir | **R**, **G** |
| Lampe | **F** |
| Vue du robot | **A** |
| Téléphone | **C** |

Chaque niveau n'active que ce dont il a besoin. La liste complète est dans **Réglages › Aide**, en jeu.

## Le Lab

| Atelier | Rôle |
|---|---|
| **Construire** | Pièces, objets, lumières et outils de tracé, en 3D ou sur plan |
| **Animer** | Mouvements, cycles et cinématiques |
| **Orchestrer** | La logique du niveau : quand… si… faire… |
| **ZIA** | Dialogues, voix et humeurs des IA |
| **Meshs** | Modeler, peindre et assembler des objets |
| **Sons** | Bruitages, musiques et ambiances |

**Tester** joue le niveau en cours, **Éditer** y revient. **Exporter** enregistre le niveau ou assemble un [jeu prêt à héberger](docs/184-jeu-pret-a-heberger.md).

## Développer

TypeScript, Three.js (WebGL 2) et Vite, sans serveur. Il faut Node.js 24.

```sh
npm ci
npm run dev
```

Vérifications :

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Le jeu vise les anciens PC : 20 images par seconde en normal, 30 au plus. Ces cibles restent à mesurer sur du vrai matériel.

## Documentation

- [Règles de développement](AGENTS.md) et [décisions (ADR)](docs/adr/)
- [Vision](docs/01-vision.md), [architecture](docs/02-architecture.md), [performances](docs/03-performance.md)
- [Norme du Lab](docs/103-norme-du-lab.md) et [cartes d'exemple](docs/63-cartes-exemple.md)
- [Comptes rendus des lots](docs/status/) : ce qui a changé, au jour le jour
