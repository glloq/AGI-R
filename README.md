# AGI-R — Artificial General Intelligence Research

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu solo de chasse au trésor et d'énigmes 3D sur navigateur. Un petit robot à chenilles, équipé de jumelles, se réveille dans un complexe inconnu. Une IA communique via des terminaux, reçoit les réponses et propose des indices facultatifs. Le joueur explore des salles, ouvre des portes, manipule des mécanismes, collecte des objets et relie des indices parfois éloignés dans le donjon.

## Priorité : le moteur avant le contenu

Construire un moteur générique, modulaire, déterministe autant que possible, piloté par des données. Le Player et le Studio utilisent exactement le même runtime. Les nouvelles salles combinent des composants existants, sans scripts spécifiques. Les effets 3D (perspective, ombres, reflets, filtres, moiré, projections, géométrie) sont des mécanismes de jeu, pas uniquement des décorations.

## Contrat de performance

- **20 FPS en fonctionnement normal**, soit une période de rendu cible de 50 ms.
- **30 FPS maximum**, y compris sur PC puissant. Aucun profil à 60 FPS. Le scheduler de simulation est indépendant du rendu.
- Cible initiale proposée : 1920 × 1080 natif, DPR plafonné à 1, anciens PC à GPU intégré et 4 à 8 Go de RAM. Le mode économique peut réduire la résolution interne, jamais la lisibilité des indices indispensables.
- Une seule salle pleinement active, ressources réutilisées, éclairage principalement précalculé, physique cinématique prioritaire, traitements événementiels.
- Les performances doivent être mesurées sur matériel réel ; aucune garantie matérielle n'est revendiquée à ce stade.

## Périmètre du prototype

Three.js + WebGL 2, TypeScript strict, Vite, glTF/GLB, IndexedDB ; physique dynamique optionnelle, pas de LLM ni backend obligatoire. Import/export Blender bidirectionnel avec métadonnées de jeu séparées et identifiants stables. Déploiement statique GitHub Pages visé : https://glloq.github.io/AGI-R/ (non déployé à ce stade).

Quatre entrées envisagées : Player, Studio, Lab (mécanismes isolés), Benchmark. Le premier livrable est un laboratoire jouable, pas une campagne complète.

## Documentation de référence

- [AGENTS.md](AGENTS.md) — instructions permanentes de développement pour Codex.
- [Vision et game design](docs/01-vision.md)
- [Architecture moteur](docs/02-architecture.md)
- [Performances et qualification](docs/03-performance.md)
- [Composants et mécanismes](docs/04-mechanisms.md)
- [Pipeline Blender et assets](docs/05-blender.md)
- [Format des salles et persistance](docs/06-content.md)
- [Player, Studio et outils](docs/07-tools.md)
- [Roadmap et critères d'acceptation](docs/08-roadmap.md)
- [Mission d'implémentation Codex](docs/09-codex.md)

## État

Documentation initiale. Aucun moteur, benchmark ou déploiement n'est encore implémenté. Les décisions techniques proposées peuvent être affinées par ADR documentée ; le contrat 20 FPS normal / 30 FPS maximum est une contrainte ferme.
