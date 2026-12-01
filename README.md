# AGI-R — Artificial General Intelligence Research

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu solo de chasse au trésor et d'énigmes 3D sur navigateur. Un petit robot à chenilles, équipé de jumelles, se réveille dans un complexe inconnu. Une IA communique via des terminaux, reçoit les réponses et propose des indices facultatifs. Le joueur explore des salles, ouvre des portes, manipule des mécanismes, collecte des objets et relie des indices parfois éloignés dans le donjon.

## ▶ AGI-R Studio — un seul lien

**[Ouvrir AGI-R Studio](https://glloq.github.io/AGI-R/)** — le lien ouvre la **vitrine** : une salle de 12 × 10 m où chaque station présente une mécanique (poids, clé, coffre à code, photo, levier, rampe, lumière, passage bas, rayon et miroir, console AGI-R) et où des panneaux muraux montrent les commandes, touches du clavier dessinées.

Une seule interface pour jouer, construire une salle, régler ses énigmes et la tester immédiatement. En jeu, la vue occupe tout l’écran sous une barre de boutons. En édition apparaissent le catalogue en images à gauche (glisser-déposer dans la vue 3D) et **les réglages de la sélection à droite** (adaptés au type : apparence de la face cliquée, lumière, interaction, capteur, affichage, console…) ; les outils de test s’ouvrent sous la vue. « Éditer » met la simulation en pause et rend la salle modifiable ; « Jouer » la relance. « Nouvelle salle » part d’un modèle choisi par image (salle vide, laboratoires technique et optique, atelier, bureau, salle de pause, salon, réserve). Guide complet : [AGI-R Studio](docs/20-agir-studio.md).

| En jeu | En édition |
|---|---|
| **Z/Q/S/D** ou flèches : conduire · **A** : vue du robot · glisser : tourner la caméra (vers le haut : plafond) · molette : distance · **E** : interagir · **G** : saisir · **F** : lampe · **P** : projeter la photo · **&/é** : tête | barre d’outils de la vue : **Sélection**, **Déplacer** (flèches X/Y/Z), **Tourner** (anneaux, quarts de tour, décor couché sur X/Z), **Vue** · clic : choisir un objet et sa face (Maj+clic : plusieurs) · **K** : lier la sélection à l’objet actif, **Maj+K** : délier (onglet Arborescence) · **R** : quart de tour · **Suppr** · **Ctrl+Z/Y** · vue : glisser dans le vide pour tourner, clic droit ou **Z/Q/S/D** pour déplacer, molette pour zoomer, barre **Dessus / ¾ / Face / Robot** et curseurs angle, hauteur, distance |

### Salles de présentation, par famille

Chaque salle est **fermée** (plafond, murs jusqu’au plafond, portes encadrées d’un linteau) et regroupe les exemples d’une même famille. Chaque montage a sa cellule ou sa baie et son panneau d’instructions. Le menu « Station » du Studio place le robot devant le montage choisi. « Éditer » montre comment la salle est construite. Les anciens liens par mécanique (`scene=switch`, `scene=elevators`…) ouvrent la salle de leur famille devant la bonne station.

- **Vitrine** — [Vitrine AGI-R](https://glloq.github.io/AGI-R/?page=studio&scene=showcase) : la salle d’accueil du lien public.
- **Portes et commandes** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=portes) : interrupteur, double commande temporisée, plaque et compteur, terminal et indice, coulisse et sélecteur.
- **Mémoire, séquences et capteurs** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=logique) : mémoire, séquence, minuterie et bascule, alignement du robot, levier et transmission.
- **Objets, modules et console** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=objets) : module et socle, deux modules, bloc et plaque de poids, console AGI-R et disquettes.
- **Rayons, miroirs et filtres** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=optique) : réflexion, manivelle et miroir, somme de manivelles, obturateur, miroir vers le plafond, pince et miroir mobile, filtre rouge.
- **Photo et secrets visuels** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=photo) : indice photographique, moiré en deux trames, secret en deux images.
- **Lumières et marquages** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=lumieres) : lampes, ombre-indice et capteur de lumière, marquages révélés par une lampe.
- **Hauteurs et passerelles** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=hauteurs) : trois niveaux sous 4 m, escaliers, mezzanine suspendue, passerelle, ascenseurs cyclique et automatique, chute, blocs qui tombent, s’empilent et montent en ascenseur.
- **Plateformes, ascenseurs et mezzanine** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=plateformes) : rampes, plateforme, passage bas, trois ascenseurs et mezzanine.
- **Terrain accidenté** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=accidente) : dévers, bosse, lattes, escalier et plateforme, marche de 12 cm à sauter (Espace) ; chaque chenille suit son sol, le châssis reste presque droit.
- **Une seule lampe** — [la salle](https://glloq.github.io/AGI-R/?page=studio&scene=lampe) : salle noire, un interrupteur allume la lampe du centre et ses ombres ; la lampe du robot porte les siennes.
- **Robot et échelle** — [Exploration à batterie limitée](https://glloq.github.io/AGI-R/?page=studio&scene=battery) · [Bureau à taille humaine](https://glloq.github.io/AGI-R/?page=studio&scene=demo) · [Galerie du kit low poly](https://glloq.github.io/AGI-R/?page=studio&scene=kit).

Outils secondaires pour le développement : le plan 2D (JSON, GLB, packs Blender) s’ouvre depuis le panneau Tests sur la salle en cours et la rapporte dans le Studio ; [campagne « Complexe R‑01 »](https://glloq.github.io/AGI-R/#/play) (sept salles enchaînées, sauvegarde locale).

[État du moteur](docs/STATUS.md) · [Assets à prévoir](docs/21-assets-a-prevoir.md) · [Suivi d’avancement](docs/17-suivi-avancement.md) · [Tester sur GitHub Pages](docs/18-github-pages.md) · [Console AGI-R](docs/19-terminal-interactif.md) · [Interactions focalisées (étude)](docs/22-interactions-focalisees.md) · [Spécification Sandbox](docs/15-sandbox-objectives.md) · [Validation technique](docs/16-validation-sandbox.md) · [Guide de la pré-bêta](docs/11-beta.md) · [Chargement adaptatif](docs/14-adaptive-loading.md)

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
