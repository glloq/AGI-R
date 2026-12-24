# 184 — Un jeu prêt à héberger, et une ligne pour le montrer

Demande de greg (2026-12-24) : exporter un seul .zip (moteur et niveaux) à déposer dans n'importe quel dossier d'un site, et une seule ligne à coller dans une `div`. ADR 0256.

## Pour l'auteur

Lab › « Exporter » › « Assembler le jeu… » :

1. « Exporter le jeu (.zip) » : le jeu complet. Son contenu va dans un dossier du site ; le jeu s'ouvre à l'adresse de ce dossier.
2. « Adresse du dossier » : la ligne à coller se met à jour, « Copier » la prend.

« Niveaux seuls (.zip) » garde l'ancien export, pour le dossier `game/` d'un jeu déjà en ligne. « Ouvrir un jeu (.zip) » lit les deux.

L'export demande le Lab en ligne (ou `npm run build` puis `npm run preview`) : avec `npm run dev`, il n'y a pas de moteur construit à copier, et la fenêtre le dit.

## Ce que contient le .zip

| Fichier | Rôle |
|---|---|
| `index.html` | la page du jeu, à son titre |
| `assets/`, `robot/` | le moteur, seulement les fichiers que les niveaux utilisent |
| `game/` | les niveaux et leur manifeste |
| `AI_README.md` | la notice aux IA, à la racine et dans `game/` |
| `LISEZ-MOI.txt` | la marche à suivre et la ligne à coller |

## Seulement ce que les niveaux utilisent

- Le build du jeu écrit `engine-files.json` (`tools/engine-files.ts`) : les fichiers de tous les jeux, puis ceux de chaque partie. La liste se déduit du build : chaque rangée de `runtime/families.ts` et `rendering/visuals.ts`, chaque objet de la bibliothèque (un fichier par objet, docs/153), chaque affiche est une partie, sans rien à tenir à jour.
- `src/apps/engine-parts.ts` ajoute les parties hors de ces registres : bornes, mini-jeux, écran des terminaux, interface et voix des IA, camisole, bras jaune.
- Le Lab choisit les parties avec les règles du jeu lui-même (`partsOf`, `src/apps/hosted-game.ts`). Un fichier qu'aucune partie ne réclame va dans tous les jeux : un oubli coûte du poids, jamais un niveau cassé.

## Le jeu dans la page d'un autre site

| Point | Résultat (Chromium) |
|---|---|
| Clavier | après un clic dans le jeu ; les touches ne font plus défiler la page autour (`loading/embedded.ts`) |
| Son | démarre avec ce clic |
| Plein écran | bouton de l'engrenage, permis par la ligne |
| Android | propose le plein écran ; les boutons tiennent dans le cadre |
| iPhone | pas de plein écran possible dans un cadre : propose d'ouvrir le jeu dans son onglet |
| Sauvegarde | gardée, à part pour chaque dossier (deux jeux d'un même site ne s'écrasent plus) |
| Sauvegarde refusée par le navigateur | le jeu se joue ; les redémarrages restent connus jusqu'à la fermeture de la page |

Android et iPhone sont émulés, pas essayés sur de vrais appareils. Safari et Firefox ne sont pas essayés : Safari peut effacer la sauvegarde d'un jeu montré par un autre site. Mettre le jeu et la page sur le même site l'évite.

## Limites

- Un double-clic sur `index.html` ne lance pas le jeu : les navigateurs refusent les modules hors d'un site.
- Déplacer le jeu dans un autre dossier repart sans les anciennes sauvegardes.
