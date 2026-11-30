# AGI-R — Artificial General Intelligence Research

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu solo de chasse au trésor et d'énigmes 3D sur navigateur. Un petit robot à chenilles, équipé de jumelles, se réveille dans un complexe inconnu. Une IA communique via des terminaux, reçoit les réponses et propose des indices facultatifs. Le joueur explore des salles, ouvre des portes, manipule des mécanismes, collecte des objets et relie des indices parfois éloignés dans le donjon.

## ▶ AGI-R Studio — un seul lien

**[Ouvrir AGI-R Studio](https://glloq.github.io/AGI-R/)** — le lien ouvre la **vitrine** : une salle de 12 × 10 m où chaque station présente une mécanique (poids, clé, coffre à code, photo, levier, rampe, lumière, passage bas, rayon et miroir, console AGI-R) et où des panneaux muraux montrent les commandes, touches du clavier dessinées.

Une seule interface pour jouer, construire une salle, régler ses énigmes et la tester immédiatement. En jeu, la vue occupe tout l’écran sous une barre de boutons. En édition apparaissent le catalogue en images à gauche (glisser-déposer dans la vue 3D) et **les réglages de la sélection à droite** (adaptés au type : apparence de la face cliquée, lumière, interaction, capteur, affichage, console…) ; les outils de test s’ouvrent sous la vue. « Éditer » met la simulation en pause et rend la salle modifiable ; « Jouer » la relance. « Nouvelle salle » part d’un modèle choisi par image (salle vide, laboratoires technique et optique, atelier, bureau, salle de pause, salon, réserve). Guide complet : [AGI-R Studio](docs/20-agir-studio.md).

| En jeu | En édition |
|---|---|
| **Z/Q/S/D** ou flèches : conduire · **A** : vue du robot · glisser : tourner la caméra (vers le haut : plafond) · molette : distance · **E** : interagir · **G** : saisir · **F** : lampe · **P** : projeter la photo · **&/é** : tête | barre d’outils de la vue : **Sélection**, **Déplacer** (flèches X/Y/Z), **Tourner** (anneaux, quarts de tour, décor couché sur X/Z), **Vue** · clic : choisir un objet et sa face (Maj+clic : plusieurs) · **K** : lier la sélection à l’objet actif, **Maj+K** : délier (onglet Arborescence) · **R** : quart de tour · **Suppr** · **Ctrl+Z/Y** · vue : glisser dans le vide pour tourner, clic droit ou **Z/Q/S/D** pour déplacer, molette pour zoomer, barre **Dessus / ¾ / Face / Robot** et curseurs angle, hauteur, distance |

### Salles prêtes, par thème

Chaque lien ouvre le Studio sur une salle préparée qui montre une mécanique existante ; « Éditer » permet de voir comment elle est construite.

- **Vitrine** — [Vitrine AGI-R](https://glloq.github.io/AGI-R/?page=studio&scene=showcase) (salle d’accueil du lien public).
- **Démo** — [Bureau à taille humaine](https://glloq.github.io/AGI-R/?page=studio&scene=demo) (R‑01 de 38 cm sous 2,50 m de plafond, module, planche, interrupteur, porte).
- **Signaux et logique** — [Interrupteur et porte](https://glloq.github.io/AGI-R/?page=studio&scene=switch) · [Double commande temporisée](https://glloq.github.io/AGI-R/?page=studio&scene=timed) · [Plaque et compteur](https://glloq.github.io/AGI-R/?page=studio&scene=plate) · [Mémoire et réinitialisation](https://glloq.github.io/AGI-R/?page=studio&scene=memory) · [Séquence de commandes](https://glloq.github.io/AGI-R/?page=studio&scene=sequence) · [Minuterie et bascule](https://glloq.github.io/AGI-R/?page=studio&scene=relay).
- **Objets, socles et poids** — [Module et socle](https://glloq.github.io/AGI-R/?page=studio&scene=socket) · [Deux modules et deux socles](https://glloq.github.io/AGI-R/?page=studio&scene=inventory) · [Bloc poussable et plaque de poids](https://glloq.github.io/AGI-R/?page=studio&scene=weight) · [Pince et miroir mobile](https://glloq.github.io/AGI-R/?page=studio&scene=grip).
- **Mécanique et transmissions** — [Manivelle et miroir](https://glloq.github.io/AGI-R/?page=studio&scene=angle) · [Somme de deux manivelles](https://glloq.github.io/AGI-R/?page=studio&scene=alignment) · [Coulisse et sélecteur](https://glloq.github.io/AGI-R/?page=studio&scene=slider) · [Levier et transmission](https://glloq.github.io/AGI-R/?page=studio&scene=transmission) · [Alignement du robot](https://glloq.github.io/AGI-R/?page=studio&scene=facing).
- **Optique, photo et lumière** — [Réflexion et détecteur](https://glloq.github.io/AGI-R/?page=studio&scene=optics) · [Filtre rouge et détecteur](https://glloq.github.io/AGI-R/?page=studio&scene=filter) · [Miroir vers le plafond](https://glloq.github.io/AGI-R/?page=studio&scene=vertical-light) · [Projecteur et obturateur](https://glloq.github.io/AGI-R/?page=studio&scene=shutter) · [Indice photographique](https://glloq.github.io/AGI-R/?page=studio&scene=photo-lock) · [Moiré en deux trames](https://glloq.github.io/AGI-R/?page=studio&scene=moire) · [Secret visuel en deux images](https://glloq.github.io/AGI-R/?page=studio&scene=cipher) · [Lampes, ombres et capteurs](https://glloq.github.io/AGI-R/?page=studio&scene=lighting).
- **Déplacement du robot** — [Rampes, plateformes et passage bas](https://glloq.github.io/AGI-R/?page=studio&scene=terrain) · [Ascenseurs et mezzanine](https://glloq.github.io/AGI-R/?page=studio&scene=elevators) · [Exploration à batterie limitée](https://glloq.github.io/AGI-R/?page=studio&scene=battery).
- **Console, terminaux et IA** — [Console AGI-R et disquettes](https://glloq.github.io/AGI-R/?page=studio&scene=console) · [Terminal et indice](https://glloq.github.io/AGI-R/?page=studio&scene=terminal).
- **Matériaux, kit et rendu** — [Matériaux et marquages (métal, reflets)](https://glloq.github.io/AGI-R/?page=studio&scene=materials) · [Galerie du kit low poly](https://glloq.github.io/AGI-R/?page=studio&scene=kit).

Outils secondaires pour le développement : le plan 2D (JSON, GLB, packs Blender) s’ouvre depuis le panneau Tests sur la salle en cours et la rapporte dans le Studio ; [campagne « Complexe R‑01 »](https://glloq.github.io/AGI-R/#/play) (six salles enchaînées, sauvegarde locale).

[État du moteur](docs/STATUS.md) · [Assets à prévoir](docs/21-assets-a-prevoir.md) · [Suivi d’avancement](docs/17-suivi-avancement.md) · [Tester sur GitHub Pages](docs/18-github-pages.md) · [Console AGI-R](docs/19-terminal-interactif.md) · [Spécification Sandbox](docs/15-sandbox-objectives.md) · [Validation technique](docs/16-validation-sandbox.md) · [Guide des tests bêta](docs/11-beta.md) · [Chargement adaptatif](docs/14-adaptive-loading.md)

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

Ouvrir l’adresse affichée : la page d’accueil est AGI-R Studio (`?page=studio&scene=<clé>` ouvre une salle prête). Dans la vue du robot (**A**), glisser vise, **+/−** zoome et **E** prend une photo ; **P** la projette sur la surface visée : sa taille suit la distance, et **Page↑/Page↓** élargit ou resserre l’angle de projection. En vue du robot, un cadre montre la partie gardée par la photo. **B** active les jumelles en vue extérieure. Tête baissée (**é**), le R‑01 passe sous les obstacles de 32 cm. Les touches sont lues par position (sur QWERTY, **WASD** conduit).

La campagne (`#/play`) enregistre l’état logique de chaque salle dans IndexedDB et reprend au dernier point. Le plan 2D (`?page=atelier`) exporte la salle en JSON et en GLB pour Blender (`agirId` sur chaque racine) ; « Exporter le pack de kit GLB » produit les assets du kit à remodeler, `tools/blender/kit_roundtrip.py` et `tools/blender/texture_roundtrip.py` montrent les allers-retours automatisés.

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
