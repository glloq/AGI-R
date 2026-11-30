# AGI-R — Artificial General Intelligence Research

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu solo de chasse au trésor et d'énigmes 3D sur navigateur. Un petit robot à chenilles, équipé de jumelles, se réveille dans un complexe inconnu. Une IA communique via des terminaux, reçoit les réponses et propose des indices facultatifs. Le joueur explore des salles, ouvre des portes, manipule des mécanismes, collecte des objets et relie des indices parfois éloignés dans le donjon.

## AGI-R Studio

- [AGI-R Studio](https://glloq.github.io/AGI-R/?page=studio) — une seule interface pour construire une salle, configurer ses énigmes et tester les mécaniques : catalogue en glisser-déposer, vue 3D, inspecteur, outils de test, passage immédiat de « Éditer » à « Jouer » ([guide](docs/20-agir-studio.md)).
- [Démo : bureau à taille humaine](https://glloq.github.io/AGI-R/?page=studio&scene=demo) — R‑01 (38 cm) dans un bureau de 2,50 m sous plafond.
- [Plan 2D et fichiers](https://glloq.github.io/AGI-R/?page=atelier) — outil secondaire du Studio : plan vu de dessus, JSON, GLB, packs de kit et de textures, essai dans une page séparée.
- [Campagne « Complexe R-01 »](https://glloq.github.io/AGI-R/#/play) — six salles à traverser, de l’atelier au cœur du complexe, avec sauvegarde locale complète.

[État du moteur](docs/STATUS.md) · [AGI-R Studio](docs/20-agir-studio.md) · [Suivi d’avancement et étapes suivantes](docs/17-suivi-avancement.md) · [Tester sur GitHub Pages](docs/18-github-pages.md) · [Console AGI-R](docs/19-terminal-interactif.md) · [Spécification Sandbox](docs/15-sandbox-objectives.md) · [Validation technique](docs/16-validation-sandbox.md) · [Guide des tests bêta](docs/11-beta.md) · [Chargement adaptatif](docs/14-adaptive-loading.md)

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

Le premier livrable réunit un prototype Sandbox jouable et un Studio de création. Le Player et le Benchmark restent des outils de développement.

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
- [Objectifs et qualification Sandbox](docs/15-sandbox-objectives.md)

## Démarrage

Avec Node.js 24 LTS et npm :

```sh
npm ci
npm run dev
```

Ouvrir `?page=sandbox` pour choisir une scène et suivre les signaux. La scène « Galerie du kit low poly » montre les 47 assets du kit. « Vérifier le rejeu » rejoue les actions depuis l’état initial et compare l’état final ; « Exporter l’état et le rejeu » produit le JSON correspondant. Le laboratoire propose un interrupteur et sa porte, une transmission angulaire, un module à déposer dans un socle, un rayon à orienter vers un détecteur, une double commande temporisée, une combinaison plaque-compteur, une séquence A → C → B et une mémoire à rétroaction. Dans les deux vues, **Q/D** ou **←/→** font pivoter le châssis, et **Z/S** ou **↑/↓** font avancer ou reculer dans son axe. Combine les touches pour braquer en roulant. **A** change la vue sans modifier la conduite. Dans la vue du robot, glisse à la souris pour viser, utilise **+ / −** pour zoomer et appuie sur **E** pour prendre la photo. **P** affiche la dernière photo sur la première surface visée et la masque au second appui. En reculant, la projection grandit jusqu’aux bords disponibles. Sous un angle oblique, elle se déforme avec la perspective. La photo ajoute de la lumière à la surface, dont la texture reste visible. Le zoom de la caméra agit sur le cadrage de la photo. Hors de la vue du robot, **E** interagit avec les mécanismes.

**& / é** monte ou descend la tête, **" / '** la tourne vers Y− ou Y+. Les touches sont lues par position : sur un clavier QWERTY, **WASD** conduit, **Q** change de vue et **1 à 4** règlent la tête. En vue extérieure, glisser à la souris tourne et incline la caméra et la molette l’éloigne. La caméra reste toujours dans la pièce. Tête baissée (**é**), le R‑01 passe sous les obstacles de 32 cm. Le Sandbox propose aussi des rampes, des ascenseurs (bouton, cyclique, automatique), des lampes commandables avec ombres et capteurs de lumière, et une exploration à batterie limitée : la jauge est au dos du robot. **B** active les jumelles en vue extérieure et **F** allume la lampe. La photo est conservée lors des changements de salle du Player pendant la visite.

Dans le Lab, ouvre « Pince et miroir mobile ». **G** saisit un petit objet devant le châssis ou le pose au sol. **R/T** tourne le miroir tenu par crans de 15°. Dans cette scène, saisis le miroir, appuie trois fois sur **T**, puis pose-le avec **G** pour éclairer le détecteur. Le Studio propose « Objet à saisir » et « Miroir à saisir » dans le menu des éléments.

Dans `#/play`, l’interrupteur ouvre l’accès à l’annexe, qui mène à la salle des relais, à la baie optique, à la chambre forte puis au cœur du complexe. Chaque salle se quitte aussi vers l’arrière : un indice de la chambre forte se trouve dans la salle des relais. Le Player enregistre dans IndexedDB l’état logique complet de chaque salle (sauvegarde v2) et migre les anciennes sauvegardes v1. Après rechargement, la visite reprend au dernier point enregistré.

`?page=atelier` ouvre le plan 2D et les fichiers. « Jouer ici » ouvre une page séparée avec le moteur partagé. « Retour au plan 2D » restaure le JSON et le GLB utilisés pour l’essai. Le [guide de construction](docs/13-audit-construction.md) décrit le parcours. Studio valide aussi le JSON v1. Exporter le GLB et le JSON séparément. Dans Blender, importer le GLB, garder chaque propriété personnalisée `agirId` sur sa racine et activer l’export des propriétés personnalisées lors du retour. Réimporter le modèle dans Studio. Les positions des racines, les collisions et les signaux du jeu suivent le JSON. Les salles utilisent par défaut le kit low poly ; l’inspecteur propose un « Modèle low poly » compatible et le menu « Élément » ajoute du décor. « Exporter le pack de kit GLB » produit `agi-r-kit-v1.glb`, une racine `agirAsset` par asset, à remodeler dans Blender puis à réimporter avec « Importer un pack de kit GLB » : le pack sert à « Jouer ici » et à l’export GLB de la salle. Le script `tools/blender/kit_roundtrip.py` montre un aller-retour automatisé.

**AGI-R Studio.** « Nouvelle salle » part d’un modèle (salle vide, laboratoire technique, atelier industriel, laboratoire optique) aux dimensions choisies. Le catalogue se glisse dans la vue : une caisse se pose sur le sol ou une table, un interrupteur se fixe au mur face à la pièce, un plafonnier au plafond, un matériau sur la seule face visée ; l’aperçu est vert ou rouge. « Viser une cible » oriente un spot ou un projecteur vers un point cliqué. « Éditer » met la simulation en pause et rend la salle modifiable dans la vue 3D. Un clic choisit un objet, un glisser le déplace sur la grille, **R** le tourne d’un quart de tour, **Suppr** le retire, **Ctrl+Z/Ctrl+Y** annulent ou rétablissent. L’inspecteur règle le matériau de chaque face (béton, briques, carrelage, bois, métal, etc., à leur taille réelle), les marquages peints et les signaux. « Jouer » relance la salle modifiée. Les marquages peuvent être des indices garantis lisibles en mode économique, ou n’apparaître que sous la lampe du robot ou sous une lampe donnée. Le Studio importe vos images (PNG, JPEG, WebP, 2 048 px au plus) dans « Textures importées ». Il les exporte en pack GLB de textures, à retoucher dans Blender (`tools/blender/texture_roundtrip.py`) puis à réimporter : les salles qui utilisent une texture affichent l’image retouchée. La scène « Matériaux et marquages » montre tout cela.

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
