# ADR 0101 — Produit final : un jeu autonome, nourri par les exports du Studio

Date : 2026-12-06. Statut : accepté (décisions) ; rien n'est implémenté. Détail, mesures de départ et lots : [docs/52](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/52-produit-final-jeu.md).

## Contexte

Le produit livré est un jeu pour navigateur, léger, qui tourne sur un ancien PC et garde des mécaniques complexes là où un niveau en a besoin, sans coût pour les autres. Aujourd'hui le site s'ouvre sur le Lab, le jeu est une route (`#/play`) qui télécharge 520 Ko compressés de JavaScript (moteur entier, toutes les mécaniques, tout le décor, les migrations), joue une campagne écrite en TypeScript, ne sait pas ouvrir ce que le créateur exporte, et suit l'état IndexedDB du Studio (pack de kit actif).

## Décisions

1. **Deux points d'entrée, un seul moteur** : le jeu et le Studio partagent runtime, rendu et registres ; aucun module d'atelier, scène du Lab ou code d'édition n'est atteignable depuis l'entrée du jeu (vérifié en CI).
2. **Le jeu ne lit que ce que le Studio exporte** : un manifeste de campagne (schéma versionné) et **un fichier par niveau** (`.agir`, ou `.json` sans ressource), chargé à l'entrée de la salle. Plus de campagne écrite en code.
3. **La compilation est faite par le créateur, à l'export** (retrait du non-utilisé, images, plans générés, masques de faces cachées, besoins du niveau, version courante). Le jeu **ne contient aucune migration** : il refuse un niveau d'une autre version avec un message ; le Studio garde les migrations et réexporte. Validation unique à la frontière du jeu.
4. **Mécaniques et décor chargés par famille selon le niveau** (registre des mécaniques) ; une famille absente ne coûte ni téléchargement, ni initialisation, ni tick. Une famille requise qui manque empêche le niveau de démarrer (jamais un niveau sans son mécanisme).
5. **Le jeu ne dépend que de ses fichiers** ; IndexedDB ne garde que la sauvegarde et les préférences du joueur.
6. **Interface de jeu** (accueil, menu, pause, réglages, aide, carnet) ; **aucun accès au Studio depuis le jeu** ; points de test hors du paquet publié.
7. **Contrat de poids et de temps vérifié en CI** ; valeurs proposées (≤ 350 Ko de JavaScript initial, ≤ 40 Ko par famille, entrée dans une salle ≤ 1 s sur la machine de référence) à confirmer par mesure, ajustables par ADR. Contrat FPS inchangé.
8. **Sauvegarde liée à l'identifiant et à la version de la campagne.**
9. **Publication** : le jeu à la racine du site, le Studio sous `/studio/`, même dépôt ; **pas de hors-ligne en première version** (le format le permettra).
10. **Règles d'AGENTS.md inchangées dans le jeu** : aucun indice perdu, Éco compris.

## Options écartées

- **Un seul fichier pour toute la campagne** : tout télécharger avant de jouer ; l'entrée dans une salle n'est plus mesurable séparément.
- **Lien vers le Studio dans le jeu**, **deux sites séparés** : choix de l'auteur.
- **Migrations dans le jeu** : du code et du temps payés par chaque joueur pour des fichiers que le créateur peut réexporter.
- **Mode hors ligne immédiat** : reporté.

## Conséquences

- Lots G1 à G10 de docs/52, dans cet ordre ; G1 (assainir le socle : profils uniques, comparateur hors migration, salles livrées en version courante, chargeur et validation uniques) en premier.
- Les anciens fichiers restent lisibles par le Studio, plus par le jeu.
- Prochain ADR libre : 0102.
