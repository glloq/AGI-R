# Catalogue compact du Studio : familles, pièces, fonctions, variantes

Date : 2026-12-04. Statut : implémenté et testé (rendu logiciel) ; non qualifié matériel. Décision : [ADR 0069](../adr/0069-catalogue-compact.md). Interface : [docs/20](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/20-agir-studio.md#catalogue-et-placement).

## Pourquoi

Après 26 lots d’assets, le catalogue comptait 586 éléments. 408 d’entre eux tombaient dans une catégorie « Décor » de repli : la famille « Mobilier et objets » montrait 449 vignettes, deux par ligne. Les modèles de portes et de commandes du kit s’ajoutaient comme décor inerte. Il fallait passer par un assemblage pour qu’ils fonctionnent.

Le concepteur a choisi trois options :

- **rangement** par pièce, avec un filtre par fonction ;
- **modèles fonctionnels** dès l’ajout ;
- **compacité** : vignettes plus petites, groupes repliables, variantes regroupées.

## Données : `src/content/catalog-sections.ts`

Une seule source décide de l’ordre et du rangement. Il n’y a plus de listes écrites dans l’interface.

| Notion | Donnée | Exemple |
|---|---|---|
| Famille (pastille) | `catalogFamilies[].label` | Construction · Portes · Commandes · Logique · Lumière, optique · Indices · Décor · Assemblages · Mes modèles |
| Section (titre repliable) | `sections[].label`, `items` | Décor › Bureau, Infirmerie, Serre et hydroponie… |
| Groupe de variantes | entrée tableau `[premier, …autres]` | `kits('swing-door', 'porthole-door', 'wooden-door', 'low-gate')` |
| Fonction (filtre du décor) | `decorFunction(asset)` + pose | Meubles, Rangement, Appareils, Petits objets, Plantes, Au mur, Au plafond, Au sol (plat) |
| Modèle fonctionnel | `functionalKit[asset](size)` | `swing-door` → porte à gonds `-x`, s’ouvre vers `-z` |
| Doublon masqué | `hiddenEntries` | `kit:wall-speaker` : la pièce « Haut-parleur » le montre déjà, fonctionnelle |

### Les familles

Le décor est rangé en 16 pièces : Partout, Bureau, Archives et courrier, Accueil et réunion, Cuisine/cantine/pause, Laboratoire (labo photo compris), Infirmerie, Sanitaires, Dortoir et buanderie, Atelier et outillage, Électricité et machines, Robotique, Serre et hydroponie, Sécurité et contrôle, Toit et extérieur, Abandon.

Les autres familles sont rangées par usage :

- **Portes** : battantes, coulissantes, qui montent, trappes et barrières, encadrements.
- **Commandes** : boutons, leviers, claviers, plaques, capteurs, haut-parleurs, objets à prendre.
- **Assemblages** : portes prêtes, énigmes de porte, optique, ateliers.

### Le test de couverture

`tests/catalog-sections.test.ts` vérifie que chaque entrée de la palette (pièces, décor du kit, prefabs) apparaît **une fois exactement** ou est déclarée doublon. Un nouvel asset oublié dans le rangement fait échouer le test.

## Fonctionnels à l’ajout

`createPiece('kit:<modèle>')` donne au modèle son mécanisme par défaut quand `functionalKit` en a un :

- **portes** battantes, coulissantes et levantes, trappes, pont-levis, lisse ;
- **commandes** : interrupteurs, boutons, volant, cadran, digicode, clavier ;
- **haut-parleurs** ;
- **lampe UV**.

Ces valeurs reprennent celles des prefabs qui utilisent ces modèles. La course d’une porte suit la taille de référence du modèle. Une porte est solide ; une commande ne l’est pas. Tous ces éléments passent la validation de la salle (test). Le décor reste du décor.

Restent décoratifs les modèles qui demandent une référence à un autre objet. Ils fonctionnent dans les assemblages, où cette référence est posée :

- socle à fusible, boîte à fusibles ;
- lecteur de badge, serrure ;
- imprimante.

## Inspecteur : « Modèle »

Sous « Apparence », le choix **Modèle** propose :

1. les variantes du catalogue ;
2. pour un objet qui fonctionne, tous les autres modèles du kit qui acceptent son mécanisme (`kitAssetFits`).

Changer de modèle garde la boîte, le mécanisme, les réglages et les connexions. La couleur suit le nouveau modèle, sauf si l’auteur l’avait changée. Les collisions du modèle sont recalculées.

La section « Porte » de « Fonctionnement » règle aussi le **mouvement** :

- « Coulisse ou monte » : direction et distance ;
- « Pivote sur des gonds » : côté des gonds et côté d’ouverture (`swing`, [docs/engine/28](28-portes-animees.md)).

Une porte battante ajoutée depuis le catalogue se règle donc entièrement sans assemblage.

## Panneau : `src/apps/studio-catalog.ts`

- **Pastilles de familles** sur deux lignes. La famille « Mes modèles » n’apparaît qu’avec des modèles importés.
- **Sections repliées par défaut** (`<details>`), avec leur compteur. Le panneau retient l’ouverture tant qu’il est affiché. Une famille d’une seule section est ouverte.
- **Vignettes de 48 px**, trois par ligne dans le panneau de 260 px, quatre au-delà. Le nom court est écrit dessous sur deux lignes au plus ; l’info-bulle donne le nom complet.
- **Variantes** : une vignette par groupe, avec un badge « +N ». Le badge déplie les variantes à la suite, en pointillés.
- **Filtre par fonction** (famille Décor) : une seconde rangée de pastilles. Les sections qui ont des résultats s’ouvrent seules.
- **Recherche** dans toutes les familles. Chaque variante qui correspond est montrée à part, et les sections concernées s’ouvrent.

## Mesures

Le rendu complet du panneau (584 vignettes dans le document) prend **10,4 ms** en médiane et 13,7 ms au pire. Mesure : 20 frappes dans la recherche, Chromium SwiftShader, 4 cœurs.

Ce rendu n’a lieu qu’à une action de l’auteur (pastille, recherche, badge), jamais par image. Les vignettes sont toujours rendues une fois, progressivement, celles qui sont à l’écran d’abord ([docs/32](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/32-audit-chargement.md)).

## Limites

- Une porte du kit ajoutée seule n’a pas de mur ni de commande. L’auteur la pose dans une ouverture et la relie. Les assemblages « Portes prêtes » restent le chemin le plus court.
- Le filtre « Au sol (plat) » liste ce sur quoi le robot roule, petits objets plats compris.
- Le rangement par pièce est une proposition du moteur. Un élément ne figure que dans une pièce, même s’il sert ailleurs ; la recherche le retrouve.
