# ADR 0069 — Catalogue compact : rangement en données, modèles fonctionnels, choix du modèle

Date : 2026-12-04. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel. Détail : [docs/engine/31](../engine/31-catalogue.md).

## Contexte

Les lots d’assets ont porté le catalogue à 586 éléments. 408 d’entre eux tombaient dans une catégorie « Décor » de repli, que l’interface rangeait avec des listes écrites à la main. Les portes et commandes du kit s’ajoutaient inertes. Le concepteur arrête les ajouts et demande un catalogue « compact et facile d’utilisation ». Il a choisi :

- un rangement par pièce, avec un filtre par fonction ;
- des modèles fonctionnels dès l’ajout ;
- des vignettes plus petites, des groupes repliables et des variantes regroupées.

## Décision

1. **Rangement en données** (`content/catalog-sections.ts`). Les familles, les sections, les groupes de variantes, les fonctions du décor et les mécanismes par défaut y sont décrits. Un test vérifie que chaque entrée de la palette y figure une fois exactement.
2. **Fonctionnels à l’ajout.** Un modèle du kit qui a un mécanisme par défaut crée l’objet qui marche : porte, commande, clavier, haut-parleur, lampe UV. Rien ne change dans le schéma (v30) : c’est la même entité que celle d’un assemblage.
3. **Une entrée par objet, l’apparence ensuite.** L’inspecteur propose « Modèle » : les variantes, puis les modèles compatibles avec le mécanisme. La section « Porte » règle les gonds (`swing`) aussi bien que la course.
4. **Panneau compact** :
   - sections repliées avec leur compteur ;
   - vignettes de 48 px, trois ou quatre par ligne ;
   - badge « +N » pour les variantes ;
   - seconde rangée de pastilles pour les fonctions du décor.

## Écarté

- **Une pièce de palette par modèle fonctionnel** (« porte battante bois », « porte battante hublot »…) : elle multiplierait les entrées que l’auteur veut voir regroupées.
- **Tags de pièce sur chaque asset dans `asset-kit.ts`** : le rangement est une décision d’interface, pas une propriété du modèle. Un seul fichier se relit d’un coup.
- **Virtualisation de la liste** : 10 ms pour un rendu complet, à la seule action de l’auteur, ne la justifie pas.

## Conséquences

- Un nouvel asset doit être rangé, sinon le test de couverture échoue.
- Les portes du kit posées seules n’ont ni mur ni commande. Les assemblages restent le chemin le plus court pour une porte complète.
- Les entrées `data-catalog-item` gardent leurs valeurs. Les familles changent d’identifiant (`furniture` devient `decor`, `mechanisms` devient `controls` et `logic`).
