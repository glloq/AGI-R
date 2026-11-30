# AGI-R — Artificial General Intelligence Research

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu solo de chasse au trésor et d'énigmes 3D sur navigateur. Un petit robot à chenilles, équipé de jumelles, se réveille dans un complexe inconnu. Une IA communique via des terminaux, reçoit les réponses et propose des indices facultatifs. Le joueur explore des salles, ouvre des portes, manipule des mécanismes, collecte des objets et relie des indices parfois éloignés dans le donjon.

## Jouer, tester et créer

| Accès | À quoi il sert |
|---|---|
| [Jouer au prototype](https://glloq.github.io/AGI-R/#/play) | Parcourir l’atelier et son annexe pour essayer le pilotage et les mécanismes en situation de jeu. |
| [Tester les mécanismes dans le Lab bêta](https://glloq.github.io/AGI-R/#/lab) | Choisir une scène, reproduire une énigme et observer ses signaux. |
| [Ouvrir le Studio de création](https://glloq.github.io/AGI-R/?page=studio) | Construire une salle, relier ses mécanismes et l’essayer avec « Jouer ici ». |
| [Ouvrir le Benchmark](https://glloq.github.io/AGI-R/#/benchmark) | Mesurer le rendu et exporter les résultats. |

Pour suivre le développement, consulter [l’état du moteur et des prochaines étapes](docs/STATUS.md), le [guide des tests bêta](docs/11-beta.md) et les [résultats de la CI et archives bêta](https://github.com/glloq/AGI-R/actions/workflows/ci.yml).

Les liens GitHub Pages suivent le dernier déploiement réussi de `main`.

## Priorité : le moteur avant le contenu

Construire un moteur générique, modulaire, déterministe autant que possible, piloté par des données. Le Player et le Studio utilisent exactement le même runtime. Les nouvelles salles combinent des composants existants, sans scripts spécifiques. Les effets 3D (perspective, ombres, reflets, filtres, moiré, projections, géométrie) sont des mécanismes de jeu, pas uniquement des décorations.

## Contrat de performance

- **20 FPS en fonctionnement normal**, soit une période de rendu cible de 50 ms.
- **30 FPS maximum**, y compris sur PC puissant. Aucun profil à 60 FPS. Le scheduler de simulation est indépendant du rendu.
- Cible initiale proposée : 1920 × 1080 natif, DPR plafonné à 1, anciens PC à GPU intégré et 4 à 8 Go de RAM. Le mode économique peut réduire la résolution interne, jamais la lisibilité des indices indispensables.
- Une seule salle pleinement active, ressources réutilisées, éclairage principalement précalculé, physique cinématique prioritaire, traitements événementiels.
- Les performances doivent être mesurées sur matériel réel ; aucune garantie matérielle n'est revendiquée à ce stade.

## Périmètre du prototype

Three.js + WebGL 2, TypeScript strict, Vite, glTF/GLB, IndexedDB ; physique dynamique optionnelle, pas de LLM ni backend obligatoire. Import/export Blender bidirectionnel avec métadonnées de jeu séparées et identifiants stables. Déploiement statique GitHub Pages visé : https://glloq.github.io/AGI-R/.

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

## Démarrage

Avec Node.js 24 LTS et npm :

```sh
npm ci
npm run dev
```

Ouvrir `#/lab` pour choisir une scène et suivre les signaux. Le laboratoire propose un interrupteur et sa porte, une transmission angulaire, un module à déposer dans un socle, un rayon à orienter vers un détecteur, une double commande temporisée, une combinaison plaque-compteur, une séquence A → C → B et une mémoire à rétroaction. Dans les deux vues, **Q/D** ou **←/→** font pivoter le châssis, et **Z/S** ou **↑/↓** font avancer ou reculer dans son axe. Combine les touches pour braquer en roulant. **A** change la vue sans modifier la conduite. Dans la vue du robot, glisse à la souris pour viser, utilise **+ / −** pour zoomer et appuie sur **E** pour prendre la photo. **P** affiche la dernière photo sur la première surface visée et la masque au second appui. En reculant, la projection grandit jusqu’aux bords disponibles. Sous un angle oblique, elle se déforme avec la perspective. La photo ajoute de la lumière à la surface, dont la texture reste visible. Le zoom de la caméra agit sur le cadrage de la photo. Hors de la vue du robot, **E** interagit avec les mécanismes.

**& / é** monte ou descend la tête, **" / '** la tourne vers Y− ou Y+. **B** active les jumelles en vue extérieure et **F** allume la lampe. La photo est conservée lors des changements de salle du Player pendant la visite.

Dans le Lab, ouvre « Pince et miroir mobile ». **G** saisit un petit objet devant le châssis ou le pose au sol. **R/T** tourne le miroir tenu par crans de 15°. Dans cette scène, saisis le miroir, appuie trois fois sur **T**, puis pose-le avec **G** pour éclairer le détecteur. Le Studio propose « Objet à saisir » et « Miroir à saisir » dans le menu des éléments.

Dans `#/play`, l’interrupteur ouvre l’accès à l’annexe. Le Player enregistre la salle active, la position du robot et les interrupteurs dans IndexedDB. Après rechargement, la visite reprend au dernier point enregistré, y compris après un aller-retour par l’annexe.

`?page=studio` ouvre l’éditeur 2D. « Jouer ici » ouvre une page séparée avec le moteur partagé. « Retour au Studio » restaure le JSON et le GLB utilisés pour l’essai. Le [guide de construction](docs/13-audit-construction.md) décrit le parcours. Studio valide aussi le JSON v1. Exporter le GLB et le JSON séparément. Dans Blender, importer le GLB, garder chaque propriété personnalisée `agirId` sur sa racine et activer l’export des propriétés personnalisées lors du retour. Réimporter le modèle dans Studio. Les positions des racines, les collisions et les signaux du jeu suivent le JSON.

`#/benchmark` affiche et exporte des mesures du rendu en direct. Pour vérifier le build de production sous `/AGI-R/` :

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Consulter [l’état des lots et les limites](docs/STATUS.md).

Pour composer ou ajouter un mécanisme, consulter le [guide Studio et signaux](docs/10-mecanismes.md).

Pour les parcours à tester et l’archive CI, consulter le [guide de la bêta](docs/11-beta.md).
