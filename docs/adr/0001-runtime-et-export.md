# 0001 — Runtime partagé et séparation des données GLB

- Date : 2026-11-29
- État : adopté pour la tranche initiale

## Architecture

Le dépôt comporte une seule application Vite et un seul lockfile npm. Node 24 LTS sert au build et aux tests. Les versions exactes sont dans `package.json` et `package-lock.json`. TypeScript strict, Three.js direct, Zod, Vitest et Playwright couvrent respectivement les contrats, WebGL 2, les données v1 et les tests. Le routage hash charge les interfaces séparément et permet l’accès direct sur un hôte statique à la base `/AGI-R/`.

`core` contient la chronologie, la géométrie de segment et les bus sans dépendance DOM ou graphique. `runtime` applique les commandes au monde validé. `rendering` possède les ressources GPU. Une seule session intervient à la fois et chaque entrée utilise le même monde, le même rendu et la même horloge. La simulation avance à 30 Hz, avec trois ticks de rattrapage maximum. Les échéances de rendu gardent leur phase fractionnaire. Les intervalles peuvent varier avec la fréquence de rafraîchissement. La mesure compte les soumissions réelles, avec une cible soutenue distincte de la cadence d’affichage.

## Données et géométrie

Le schéma initial décrit une scène de primitives avec une liste fermée de mécanismes. Les liaisons autorisées sont unidirectionnelles, de type booléen ou angle, avec un seul producteur par port d’entrée. Les opérateurs à une ou plusieurs entrées sont évalués dans un ordre topologique stable. La validation refuse les cycles combinatoires et les producteurs multiples par port. Les entrées des mémoires tick-delay sont échantillonnées au tick et retirées du graphe combinatoire. Le transport d’un objet unique et la pose dans le socle sont des transferts atomiques. Les détecteurs optiques produisent des booléens et ne peuvent pas piloter les angles des miroirs. Le calcul optique ignore les portes mobiles pour éviter les boucles entre occultation, détection et déplacement de porte sans mémoire explicite.

Un GLB local remplace les représentations graphiques par identifiant `agirId` sur les racines. Le JSON conserve les translations racines du runtime, les boîtes de collision et les liaisons. Le modèle source conserve ses transforms pour le réexport. Les formats plus riches pourront introduire des proxys ou des anchors explicites via une évolution du schéma. L’import initial accepte un GLB autonome jusqu’à 25 Mio avec textures de 4096 px maximum et refuse les références URI.
